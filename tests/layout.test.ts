/**
 * P2-3 — 공개 셸(헤더·푸터·플로팅 문의) + semantic 간격/라운드/고도 토큰 계약 테스트.
 *
 * vitest 는 node 환경이다 — DOM 렌더 테스트용 패키지를 설치하지 않는다(브리프 §검증).
 * 여기서는 (1) 순수 데이터(LEGACY_MENU), (2) 소스 정적 검사, (3) CSS 토큰 규약만 잠그고,
 * 실제 렌더(로고 로드·메뉴 수·햄버거 토글·가로 스크롤 0)는 browse 로 실측해 보고서에 남긴다.
 *
 * 주의: 이 파일은 tests/ 아래라 세 게이트(check-no-pricing · check-legal-disclosures ·
 * check-temp-values)의 검사 대상이다. 금지어·임시값 마커 리터럴은 이스케이프로 조립한다
 * (tests/legal.test.ts · tests/gates.test.ts 와 같은 규약).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { LEGACY_MENU, type MenuItem } from "@/lib/legacy-menu-map";
import { LEGAL_LINKS } from "@/lib/legal/disclosures";

import { stripComments } from "./helpers/strip-comments";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const LAYOUT_DIR = "components/layout";
const SITE_LAYOUT = "app/[locale]/(site)/layout.tsx";
const ADMIN_LAYOUT = "app/admin/layout.tsx";
const MENU_MAP = "lib/legacy-menu-map.ts";

function read(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
}

function walk(absDir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(absDir)) {
    const p = path.join(absDir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const toPosix = (p: string) => p.split(path.sep).join("/");

/** components/layout/** 의 모든 파일 (상대경로, posix) */
const layoutFiles = walk(path.join(ROOT, LAYOUT_DIR)).map((p) => toPosix(path.relative(ROOT, p)));
const layoutTsx = layoutFiles.filter((f) => f.endsWith(".tsx"));
const layoutSources = layoutFiles.map((file) => ({ file, text: read(file) }));

/** components/** 의 모든 CSS Module (KrMap · legal · layout) */
const cssModules = walk(path.join(ROOT, "components"))
  .map((p) => toPosix(path.relative(ROOT, p)))
  .filter((f) => f.endsWith(".module.css"));

/** 주석을 걷어낸 코드. 제거기는 저장소에 하나뿐이다(`tests/helpers/strip-comments.ts` · P6-7/P6-8 · D7). */
const codeOf = (rel: string) => stripComments(read(rel), rel);

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;

/** `import { A, B } from "@/lib/legal/disclosures"` 에서 가져온 식별자 */
function ledgerImports(src: string): string[] {
  const names: string[] = [];
  const re = /import\s*\{([^}]*)\}\s*from\s*["']@\/lib\/legal\/disclosures["']/g;
  for (const m of src.matchAll(re)) {
    for (const raw of m[1].split(",")) {
      const n = raw.trim().split(/\s+as\s+/)[0].trim();
      if (n) names.push(n);
    }
  }
  return names;
}

// =============================================================================
// 1. LEGACY_MENU — 사이트 메뉴 목록의 실체 (P7-6: 사용자 결정으로 10개 → 8개)
// =============================================================================
/**
 * 사이트 메뉴 8개(위 메뉴 6 + 푸터 전용 이용안내 + env 의존 블로그) — 순서까지 박아 둔다.
 *
 * P6-3 때는 옛 사이트 좌측 메뉴 10개를 "삭제 금지, 재배치만" 으로 잠갔다. P7-6(2026-10-09) 에 **사용자가 직접** 그 규칙을 뒤집었다:
 * 찾아오시는 길은 회사소개 페이지의 한 구역(/about#location — 페이지 내용은 그대로)이라 메뉴에서 빼고, 차량운임료(/fares)는 페이지째
 * 지웠다(대표 노선은 홈 지도 #routes 에 그대로). 이용안내는 위 메뉴에서만 빠지고 푸터 고객센터 열에 남는다(tests/site-menu.test.ts 가 렌더로 잠근다).
 * 이 배열이 바뀌면 사용자 결정이 바뀐 것이다 — 결정 없이 고치지 마라.
 */
const MENU_LABELS = [
  "회사소개",
  "차량소개 · 보험내용",
  "견적 신청", // 시안 2차 10번(2026-12-29 사용자): 예전 "견적요청" — 버튼 "견적 신청하기" 와 이름을 맞췄다
  "예약확인",
  "공지사항",
  "이용안내",
  "갤러리",
  "네이버 블로그",
] as const;

/** 메뉴 항목의 경로. 외부 링크(블로그)는 env 로 주입되므로 빈 문자열이 정상이다. */
const EXPECTED_HREF: Record<string, string> = {
  about: "/about",
  fleet: "/fleet",
  // P3-8: 위저드(/quote) 폐지 — 견적요청은 홈 간편 견적 위젯 앵커로 간다.
  quote: "/#quote",
  reservationCheck: "/reservation/check",
  notices: "/notices",
  guide: "/guide",
  gallery: "/gallery",
  blog: process.env.NEXT_PUBLIC_NAVER_BLOG_URL ?? "",
};

/**
 * 구현된 라우트: /guide(P1-6) · /quote(P3-4 → P3-8 홈 #quote) · /reservation/check(P6-3a) · /about·/fleet·/notices·/gallery(P6-3).
 * 남은 것은 네이버 블로그(외부, URL 미수령)뿐이다.
 */
const EXPECTED_READY = new Set(["guide", "quote", "reservationCheck", "about", "fleet", "notices", "gallery"]);

/** 위 메뉴(머리글 · 휴대폰 패널)에 나오는 항목 — 사용자 결정 순서(P7-6). 블로그는 env 가 있을 때만 렌더된다. */
const EXPECTED_HEADER = ["about", "fleet", "quote", "reservationCheck", "notices", "gallery", "blog"] as const;

describe("1. LEGACY_MENU — 8개, 중복 없음, 사용자 결정(P7-6)과 1:1", () => {
  test("정확히 8개다", () => {
    expect(LEGACY_MENU).toHaveLength(8);
  });

  test("key 중복 0", () => {
    const keys = LEGACY_MENU.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("라벨이 메뉴 8개와 순서까지 1:1", () => {
    expect(LEGACY_MENU.map((m) => m.labelKo)).toEqual([...MENU_LABELS]);
  });

  test("위 메뉴(header:true)는 6개 + 블로그, 순서까지 1:1 — 이용안내만 빠진다", () => {
    expect(LEGACY_MENU.filter((m) => m.header).map((m) => m.key)).toEqual([...EXPECTED_HEADER]);
    expect(LEGACY_MENU.filter((m) => !m.header).map((m) => m.key)).toEqual(["guide"]);
  });

  test("찾아오시는 길 · 차량운임료는 메뉴에 없다 (P7-6 — 키·경로 둘 다)", () => {
    for (const m of LEGACY_MENU) {
      expect(["location", "fares"], m.key).not.toContain(m.key);
      expect(m.href.startsWith("/fares"), m.key).toBe(false);
      expect(m.href.includes("#location"), m.key).toBe(false);
    }
  });

  test("새 경로가 플랜 P6-3 매핑표와 일치한다", () => {
    for (const m of LEGACY_MENU) {
      expect(EXPECTED_HREF, `${m.key} 가 매핑표에 없음`).toHaveProperty(m.key);
      expect(m.href, m.key).toBe(EXPECTED_HREF[m.key]);
    }
  });

  test("ready 플래그는 구현된 라우트에만 켜져 있다 (집합 그대로)", () => {
    expect(LEGACY_MENU.filter((m) => m.ready).map((m) => m.key).sort()).toEqual([...EXPECTED_READY].sort());
    for (const m of LEGACY_MENU) {
      expect(m.ready, `${m.key} 의 ready 가 기대와 다름`).toBe(EXPECTED_READY.has(m.key));
    }
  });

  test("group 은 4종(company·fleet·quote·support)뿐이고 각 그룹이 비어 있지 않다", () => {
    const groups = new Set<MenuItem["group"]>(["company", "fleet", "quote", "support"]);
    for (const m of LEGACY_MENU) expect(groups, m.key).toContain(m.group);
    for (const g of groups) {
      expect(LEGACY_MENU.filter((m) => m.group === g).length, `${g} 그룹이 비었다`).toBeGreaterThan(0);
    }
  });

  test("외부 링크는 블로그 1건뿐이고, URL 은 env 에서 온다 (하드코딩 0)", () => {
    const ext = LEGACY_MENU.filter((m) => m.external);
    expect(ext.map((m) => m.key)).toEqual(["blog"]);
    const src = read(MENU_MAP);
    expect(src).toContain("NEXT_PUBLIC_NAVER_BLOG_URL");
    // 소스에 URL 리터럴을 박지 않는다 — 미회신 값을 지어내지 않았다는 증거
    expect(src.match(/https?:\/\/[^"'\s)]+/g) ?? []).toEqual([]);
  });

  test("labelKo 는 전부 비어 있지 않다", () => {
    for (const m of LEGACY_MENU) expect(m.labelKo.trim().length, m.key).toBeGreaterThan(0);
  });
});

// =============================================================================
// 2. 존재하지 않는 라우트로 링크하지 않는다
// =============================================================================
/** `/about#location` → app/[locale]/(그룹)/about/page.tsx 또는 app/[locale]/about/page.tsx 존재 여부 */
function routeExists(href: string): boolean {
  const clean = href.split("#")[0].replace(/^\//, "");
  if (clean === "") return existsSync(path.join(ROOT, "app/[locale]/(site)/page.tsx"));
  const localeDir = path.join(ROOT, "app", "[locale]");
  const candidates = [path.join(localeDir, clean, "page.tsx")];
  for (const entry of readdirSync(localeDir)) {
    if (entry.startsWith("(") && entry.endsWith(")")) {
      candidates.push(path.join(localeDir, entry, clean, "page.tsx"));
    }
  }
  return candidates.some((p) => existsSync(p.split("/").join(path.sep)));
}

describe("2. ready:false 는 링크를 만들지 않는다", () => {
  test("ready:true 인 내부 항목은 실제 라우트 파일이 있다 (404 링크 금지)", () => {
    for (const m of LEGACY_MENU) {
      if (!m.ready || m.external) continue;
      expect(routeExists(m.href), `${m.key} → ${m.href} 라우트 파일 없음`).toBe(true);
    }
  });

  test("ready:false 인 내부 항목의 라우트는 아직 없다 (플래그가 현실과 어긋나지 않는다)", () => {
    for (const m of LEGACY_MENU) {
      if (m.ready || m.external) continue;
      expect(routeExists(m.href), `${m.key} → ${m.href} 라우트가 생겼는데 ready 가 false 다`).toBe(false);
    }
  });

  test("Nav.tsx 에 aria-disabled 분기가 있고, ready 를 판정한다", () => {
    const src = read(`${LAYOUT_DIR}/Nav.tsx`);
    expect(src).toMatch(/aria-disabled=\{?["{]?true/);
    expect(src).toMatch(/\.ready/);
    // 외부 링크는 href(env) 유무로 숨긴다
    expect(src).toMatch(/\.external/);
  });

  test("components/layout/** 에 href=\"#\" 죽은 링크 0건", () => {
    // 주석에 목업 상태를 설명하는 것은 허용 — 검사 대상은 실제로 렌더되는 코드다
    for (const { file } of layoutSources) {
      expect(/href=\{?["']#["']\}?/.test(codeOf(file)), `${file} 에 href=\"#\"`).toBe(false);
    }
  });

  test("법정 링크는 원장 LEGAL_LINKS 를 쓰고, 그 내부 경로 3개는 실재한다", () => {
    const footer = read(`${LAYOUT_DIR}/Footer.tsx`);
    for (const k of ["privacy", "terms", "guide"] as const) {
      expect(footer, k).toMatch(new RegExp(`LEGAL_LINKS\\.${k}`));
      expect(routeExists(LEGAL_LINKS[k]), `${LEGAL_LINKS[k]} 라우트 없음`).toBe(true);
    }
    expect(footer).toMatch(/LEGAL_LINKS\.ftcBizInfo/);
  });
});

// =============================================================================
// 3. 문구는 전부 원장/i18n 에서 — components/layout 에 한글 리터럴 0건
// =============================================================================
describe("3. components/layout/** — 한글 리터럴 0건 + 원장 import", () => {
  test.for(layoutFiles.map((f) => [f] as const))("%s 에 한글 리터럴 없음 (주석 제외)", ([rel]) => {
    const code = codeOf(rel);
    const hits = code
      .split("\n")
      .map((l, i) => [i + 1, l] as const)
      .filter(([, l]) => HANGUL.test(l));
    expect(hits, "문구는 원장(lib/legal/disclosures.ts) 또는 messages/ 에서만 온다").toEqual([]);
  });

  // T2-2(2026-10-10, 사장님 요청 7 · 결정 3-2): 푸터에서 verbatim(VERBATIM.bookingNotice)을 뺐다 — layout/** 의 VERBATIM import 는 0 이다.
  test("원장 상수 3종을 import 하고(VERBATIM 은 import 하지 않는다), 원장 라벨(LEGAL_LABELS)은 ledgerUi 로 받는다 (P2-6)", () => {
    const imported = new Set(layoutSources.flatMap(({ text }) => ledgerImports(text)));
    for (const name of ["COMPANY", "RELATED_COMPANY", "LEGAL_LINKS"]) {
      expect(imported, `${name} import 없음`).toContain(name);
    }
    expect(imported, "VERBATIM import 가 남았다").not.toContain("VERBATIM");
    // 라벨은 로케일에 따라 원장 한국어(ko — LEGAL_LABELS 그대로) 또는 en.json legal.labels 가 된다.
    // ko 값이 LEGAL_LABELS 와 같은 글자라는 것은 tests/i18n-en.test.ts §4 가 잠근다. 셸은 라벨 리터럴을 갖지 않는다.
    const viaLedgerUi = layoutSources.filter(({ text }) =>
      /import\s*\{[^}]*\bledgerUi\b[^}]*\}\s*from\s*["']@\/lib\/i18n\/ledger-ui["']/.test(text),
    );
    expect(viaLedgerUi.map((s) => s.file).sort()).toEqual(
      ["components/layout/FloatingContact.tsx", "components/layout/Footer.tsx", "components/layout/Header.tsx"].sort(),
    );
  });

  test("푸터는 사업자 정보 3종(사업자등록번호·통신판매업신고·보호책임자)을 원장 필드로 렌더한다", () => {
    const src = read(`${LAYOUT_DIR}/Footer.tsx`);
    for (const field of [
      "COMPANY.bizRegNo",
      "COMPANY.mailOrderNo",
      "COMPANY.privacyOfficer",
      "RELATED_COMPANY.bizRegNo",
    ]) {
      expect(src, field).toContain(field);
    }
    // OF2-A(1, 사장님 요청): 푸터 맨 아래 계약·대금 주체 문장(RELATED_COMPANY.note)은 지웠다 — /guide 대금 지급 절에 남는다(전자상거래법 §13①1호).
    expect(stripComments(src, `${LAYOUT_DIR}/Footer.tsx`)).not.toMatch(/RELATED_COMPANY\.note/);
    // T2-2(2026-10-10): 접수 안내 verbatim 은 푸터에서 뺐다 — 주석을 걷은 코드에 그 참조가 없다.
    expect(stripComments(src, `${LAYOUT_DIR}/Footer.tsx`)).not.toMatch(/VERBATIM|bookingNotice|localizeVerbatim/);
  });

  test("실증 불가 수치·문구를 옮기지 않았다 (목업 상단바의 상담 가능 시간·운행 연차 등)", () => {
    // 목업 문구를 그대로 적지 않도록 이스케이프로 조립한다
    const UNPROVEN = [
      "연중무휴", // 연중무휴
      "24시간", // 24시간
      "운행 13년", // 운행 13년
      "대 보유", // 대 보유
      "누적", // 누적
    ];
    for (const { file } of layoutSources) {
      const code = codeOf(file);
      for (const w of UNPROVEN) {
        expect(code.includes(w), `${file} 에 실증 불가 문구`).toBe(false);
      }
    }
    // i18n 카탈로그도 같은 규칙 — 셸 네임스페이스(common·layout·errors)에 슬쩍 들어오지 못하게 한다.
    // home.* 는 tests/home.test.ts 가 따로 잠근다(플랜 §7 C4 "24시간 접수" 폴백 표현은 홈 신뢰 지표에만 허용 — P2-4).
    const ko = JSON.parse(read("messages/ko.json")) as Record<string, unknown>;
    for (const ns of ["common", "layout", "errors"]) {
      const text = JSON.stringify(ko[ns] ?? {});
      for (const w of UNPROVEN) expect(text.includes(w), `messages/ko.json ${ns} 에 실증 불가 문구`).toBe(false);
    }
  });

  // 스펙 §13.1 의 "헤더는 bestour 단독" 은 사장님 요청 2·14(2026-10-10 · 결정 1 간판 변경)로 뒤집혔다 — 헤더·푸터 로고는 best mobility 하나다.
  // 두 로고를 나란히 두지 않는다는 원칙(어느 회사와 계약하는지 흐려진다)은 그대로라, 옛 로고가 남지 않았는지도 함께 본다.
  test("헤더·푸터 로고는 best mobility 하나 — 옛 bestour 로고를 함께 두지 않는다 (사장님 요청 2 · 스펙 §13.13)", () => {
    for (const f of ["Header.tsx", "Footer.tsx"]) {
      const code = codeOf(`${LAYOUT_DIR}/${f}`);
      expect(code, f).toContain("/brand/logo-bestmobility.png");
      expect(code, f).not.toContain("logo-bestour");
    }
  });

  test("verbatim 문자열 리터럴 0건 — 문구는 원장 참조로만", () => {
    const fragments = ["45인승", "상담 후 확정", "결제 진행됩니다"];
    for (const { file, text } of layoutSources) {
      for (const f of fragments) expect(text.includes(f), `${file} 에 verbatim 조각`).toBe(false);
    }
  });
});

// =============================================================================
// 4. CSS Modules — px 리터럴·HEX·원시 토큰 직접 참조 금지
// =============================================================================
/**
 * 간격 역할을 가진 속성에는 px 리터럴을 쓰지 않는다(= semantic.css 의 역할 토큰을 쓴다).
 * 치수(width·height·min-width·max-width 등)·타이포(font-size)·선 두께(border-width·outline-offset·
 * stroke-width)는 토큰화 대상이 아니므로 px 를 허용한다 — 8px 그리드는 "간격"의 규칙이지 "크기"의 규칙이 아니다.
 */
const SPACING_PROP = /^(margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left|border-radius)(-[a-z]+)*$/;

/**
 * 허용 목록 — 원시 스케일(8px 배수)에 없는 목업 실측 수치.
 * 이 값들을 8px 로 반올림하면 KrMap·법정 페이지에 시각 회귀가 난다(브리프 §0: "시각적으로 변하지 않았음").
 * 새 파일(components/layout/**)에는 단 한 건도 없다 — 아래 테스트가 그것을 단언한다.
 */
const PX_ALLOW: ReadonlyArray<{ file: string; decl: string; why: string }> = [
  // ── KrMap (목업 variant-08 §대표 노선) ──
  // 사장님 요청 10(2026-10-10 · T1-1): 골드 범례(.caption · .swatch)와 공항 배지(.cardBadge)를 규칙째 지워
  // "margin-top: 10px" · "margin-right: 6px" · "border-radius: 2px" · "margin-top: 2px" 네 항목을 뺐다(아래 죽은 항목 검사가 요구한다).
  { file: "components/KrMap/KrMap.module.css", decl: "gap: 10px", why: "카드 리스트 간격 — 목업 .rcard" },
  { file: "components/KrMap/KrMap.module.css", decl: "gap: 12px", why: "카드 내부 3열 간격 — 목업 .rcard" },
  { file: "components/KrMap/KrMap.module.css", decl: "padding: 12px 14px", why: "카드 패딩 — 목업 .rcard" },
  { file: "components/KrMap/KrMap.module.css", decl: "margin-top: 14px", why: "CTA 여백 — 목업 .routes CTA" },
  { file: "components/KrMap/KrMap.module.css", decl: "padding: 12px 24px", why: "버튼 패딩 — 목업 .btn" },
  { file: "components/KrMap/KrMap.module.css", decl: "padding: 20px 16px", why: "빈 상태 패딩" },
  { file: "components/KrMap/KrMap.module.css", decl: "padding: 12px 16px", why: "고지 패딩 — 목업 .routes__disc" },
  // ── 법정 페이지 셸 (P1-6) ──
  { file: "components/legal/legal.module.css", decl: "padding: 40px 16px 56px", why: "본문 상·하 여백 56px — 하단 링크와의 거리" },
  { file: "components/legal/legal.module.css", decl: "margin-top: 4px", why: "연속 문단·목록 항목 간격" },
  { file: "components/legal/legal.module.css", decl: "padding: 12px 16px", why: "고지 박스 패딩" },
  { file: "components/legal/legal.module.css", decl: "padding: 8px 12px", why: "표 셀 패딩" },
  { file: "components/legal/legal.module.css", decl: "margin: 0 0 12px", why: "레코드 표 사이" },
  { file: "components/legal/legal.module.css", decl: "margin: 0 0 4px", why: "표 캡션 아래" },
  { file: "components/legal/legal.module.css", decl: "border-radius: 2px", why: "포커스 링 라운드" },
];

type Decl = { file: string; prop: string; value: string; decl: string };

/** 중괄호 블록 안쪽만 읽는다 — 선택자(.navLink:hover)나 at-rule prelude 를 선언으로 오인하지 않도록 */
function declarations(rel: string): Decl[] {
  const css = codeOf(rel);
  const out: Decl[] = [];
  for (const block of css.matchAll(/\{([^{}]*)\}/g)) {
    for (const m of block[1].matchAll(/([-a-z]+)\s*:\s*([^;]+)/g)) {
      const prop = m[1].trim();
      const value = m[2].trim();
      out.push({ file: rel, prop, value, decl: `${prop}: ${value}` });
    }
  }
  return out;
}

const allDecls = cssModules.flatMap(declarations);

describe("4. components/**/*.module.css — 토큰 규약", () => {
  test("검사 대상 CSS Module 이 실제로 있다 (빈 배열 통과 방지)", () => {
    expect(cssModules.length).toBeGreaterThanOrEqual(3);
    expect(cssModules).toContain("components/layout/Header.module.css");
    expect(cssModules).toContain("components/layout/Footer.module.css");
    expect(cssModules).toContain("components/layout/FloatingContact.module.css");
  });

  test("간격 속성에 px 리터럴 0건 (허용 목록 제외)", () => {
    const allow = new Set(PX_ALLOW.map((a) => `${a.file}|${a.decl}`));
    const hits = allDecls
      .filter((d) => SPACING_PROP.test(d.prop) && /\d(\.\d+)?px/.test(d.value))
      .filter((d) => !allow.has(`${d.file}|${d.decl}`))
      .map((d) => `${d.file} — ${d.decl}`);
    expect(hits, `역할 토큰으로 바꾸거나 PX_ALLOW 에 사유와 함께 등록하세요:\n${hits.join("\n")}`).toEqual([]);
  });

  test("허용 목록에 죽은 항목이 없다 (지워진 규칙이 남아 있지 않다)", () => {
    for (const a of PX_ALLOW) {
      const found = allDecls.some((d) => d.file === a.file && d.decl === a.decl);
      expect(found, `${a.file} 에 더는 없는 항목: ${a.decl}`).toBe(true);
    }
  });

  test("새 셸(components/layout/**)은 허용 목록 0건 — 간격이 전부 역할 토큰이다", () => {
    expect(PX_ALLOW.filter((a) => a.file.startsWith(LAYOUT_DIR))).toEqual([]);
  });

  test("HEX 리터럴 0건", () => {
    for (const rel of cssModules) {
      const css = codeOf(rel);
      expect(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], rel).toEqual([]);
    }
  });

  test("rgb()/rgba()/hsl() 0건 — 색은 역할 토큰만", () => {
    for (const rel of cssModules) {
      const css = codeOf(rel);
      expect(/\b(rgba?|hsla?)\(/.test(css), rel).toBe(false);
    }
  });

  test("원시 토큰(--s\\d · --r · --r-s · --r-xs · --sh-\\d · --maxw · --ease · --t) 직접 참조 0건", () => {
    const PRIMITIVE = /var\(\s*--(s[1-9]|r|r-s|r-xs|sh-[12]|maxw|ease|t)\s*[,)]/;
    for (const rel of cssModules) {
      const css = codeOf(rel);
      const hits = css.split("\n").filter((l) => PRIMITIVE.test(l));
      expect(hits, `${rel} 가 원시 토큰을 직접 참조한다`).toEqual([]);
    }
  });

  test("box-shadow 는 고도 토큰이거나 inset 링뿐이다", () => {
    for (const d of allDecls) {
      if (d.prop !== "box-shadow") continue;
      const ok = /var\(--elevation-/.test(d.value) || d.value.startsWith("inset");
      expect(ok, `${d.file} — ${d.decl}`).toBe(true);
    }
  });

  test("모든 var(--x) 참조가 styles/semantic.css 에 정의돼 있다", () => {
    const semantic = codeOf("styles/semantic.css");
    const defined = new Set([...semantic.matchAll(/(--[A-Za-z0-9-]+)\s*:/g)].map((m) => m[1]));
    for (const rel of cssModules) {
      const css = codeOf(rel);
      const refs = [...new Set([...css.matchAll(/var\(\s*(--[A-Za-z0-9-]+)/g)].map((m) => m[1]))];
      const missing = refs.filter((r) => !defined.has(r));
      expect(missing, `${rel} — semantic.css 에 없는 참조: ${missing.join(", ")}`).toEqual([]);
    }
  });
});

// =============================================================================
// 5. semantic.css — 간격·라운드·고도 역할 토큰 (P0-3 테스트 확장)
// =============================================================================
const ROLE_TOKENS = [
  "--space-inline-xs",
  "--space-inline-sm",
  "--space-inline-md",
  "--space-inline-lg",
  "--space-stack-xs",
  "--space-stack-sm",
  "--space-stack-md",
  "--space-stack-lg",
  "--space-stack-xl",
  "--space-section",
  "--space-page-x",
  "--radius-chip",
  "--radius-control",
  "--radius-surface",
  "--elevation-raised",
  "--elevation-overlay",
  "--layout-maxw",
  "--motion-ease",
  "--motion-base",
] as const;

describe("5. semantic.css — 역할 토큰 계약", () => {
  const semanticCss = codeOf("styles/semantic.css");
  const tokensCss = codeOf("styles/tokens.css");
  const primitives = new Set([...tokensCss.matchAll(/(--[A-Za-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const semanticDecls = [...semanticCss.matchAll(/(--[A-Za-z0-9-]+)\s*:\s*([^;}]+)[;}]/g)].map((m) => ({
    name: m[1],
    value: m[2].trim(),
  }));

  test.for(ROLE_TOKENS.map((t) => [t] as const))("%s 가 정의돼 있다", ([name]) => {
    expect(semanticDecls.some((d) => d.name === name)).toBe(true);
  });

  test("모든 역할 토큰의 값이 원시 토큰 참조다 (리터럴 하드코딩 금지)", () => {
    for (const d of semanticDecls) {
      expect(/^var\(\s*--[A-Za-z0-9-]+\s*\)$/.test(d.value), `${d.name} = ${d.value}`).toBe(true);
    }
  });

  test("semantic.css 의 모든 var(--x) 참조가 tokens.css 에 있다", () => {
    const refs = [...new Set([...semanticCss.matchAll(/var\(\s*(--[A-Za-z0-9-]+)/g)].map((m) => m[1]))];
    const missing = refs.filter((r) => !primitives.has(r));
    expect(missing, `tokens.css 에 없는 참조: ${missing.join(", ")}`).toEqual([]);
  });

  test("--space-page-x 는 데스크톱에서 넓어진다 (미디어쿼리 재정의)", () => {
    const occurrences = [...semanticCss.matchAll(/--space-page-x\s*:\s*var\(\s*(--[A-Za-z0-9-]+)\s*\)/g)].map(
      (m) => m[1],
    );
    expect(occurrences.length).toBe(2);
    expect(new Set(occurrences).size).toBe(2);
    expect(/@media[^{]*min-width[^{]*\{\s*:root\s*\{[^}]*--space-page-x/.test(semanticCss)).toBe(true);
  });

  test("번호 그림자 별칭(--shadow-N)은 남기지 않는다 — 역할 이름(--elevation-*)으로 통일", () => {
    expect(/--shadow-\d\s*:/.test(semanticCss)).toBe(false);
  });
});

// =============================================================================
// 6. 서버 컴포넌트 경계 — 'use client' 는 토글/경로 인지 컴포넌트만
// =============================================================================
// P2-6b: LocaleSwitch — 같은 경로의 다른 로케일로 가려면 현재 경로(usePathname)가 필요하다. 원장 import 0 은 아래 단언이 함께 본다.
// 시안 3(2026-12-28): ContactFrame — 견적 칸이 화면에 보이는지(IntersectionObserver)를 안다. 문구·링크는 서버 FloatingContact 가 넣는다.
const CLIENT_ALLOWED = [
  "components/layout/Nav.tsx",
  "components/layout/MobileMenu.tsx",
  "components/layout/LocaleSwitch.tsx",
  "components/layout/ContactFrame.tsx",
];

describe("6. 'use client' 경계", () => {
  test("Header.tsx · Footer.tsx · FloatingContact.tsx 최상위에 'use client' 가 없다", () => {
    for (const f of ["Header.tsx", "Footer.tsx", "FloatingContact.tsx"]) {
      const src = read(`${LAYOUT_DIR}/${f}`);
      expect(/^\s*["']use client["']/m.test(src), `${f} 가 클라이언트 컴포넌트다`).toBe(false);
    }
  });

  test("'use client' 는 허용된 파일에만 있다 (파일명으로 단언)", () => {
    const clients = layoutTsx.filter((f) => /^\s*["']use client["']/m.test(read(f)));
    expect(clients.sort()).toEqual([...CLIENT_ALLOWED].sort());
  });

  test("클라이언트 컴포넌트는 원장을 import 하지 않는다 (법정 문구가 번들로 새지 않는다)", () => {
    for (const f of CLIENT_ALLOWED) {
      expect(ledgerImports(read(f)), f).toEqual([]);
    }
  });

  test("next/link 직접 import 0건 — 로케일 프리픽스가 빠진다", () => {
    for (const { file, text } of layoutSources) {
      expect(/from\s+["']next\/link["']/.test(text), file).toBe(false);
    }
  });
});

// =============================================================================
// 7. 셸 배선 — (site) 만 헤더·푸터를 갖는다 (ADR-1)
// =============================================================================
describe("7. 셸 배선", () => {
  test("(site)/layout.tsx 가 Header·Footer·FloatingContact 를 렌더한다", () => {
    const src = read(SITE_LAYOUT);
    for (const c of ["Header", "Footer", "FloatingContact"]) {
      expect(src, c).toMatch(new RegExp(`<${c}\\s*/>`));
      expect(src, `${c} import`).toMatch(new RegExp(`from ["']@/components/layout/${c}["']`));
    }
  });

  test("/admin 은 공개 셸을 상속하지 않는다 (ADR-1 회귀 방지)", () => {
    const src = read(ADMIN_LAYOUT);
    expect(/components\/layout/.test(src), "admin 이 공개 셸을 import 한다").toBe(false);
    for (const c of ["Header", "Footer", "FloatingContact"]) {
      expect(src.includes(`<${c}`), `admin 에 ${c}`).toBe(false);
    }
  });

  test("(legal) 레이아웃도 공개 셸을 상속하지 않는다 (P1-6 유지)", () => {
    const src = read("app/[locale]/(legal)/layout.tsx");
    expect(/components\/layout\/(Header|Footer|FloatingContact)/.test(src)).toBe(false);
  });

  test("루트 레이아웃은 여전히 셸을 갖지 않는다", () => {
    expect(/components\/layout/.test(read("app/layout.tsx"))).toBe(false);
  });
});

// =============================================================================
// 8. FloatingContact — env 가 없으면 버튼을 만들지 않는다
// =============================================================================
describe("8. FloatingContact — 죽은 버튼 금지 · 네이버 라벨 금지", () => {
  const src = read(`${LAYOUT_DIR}/FloatingContact.tsx`);

  test("카카오·네이버 URL 을 env 에서 읽는다", () => {
    expect(src).toContain("NEXT_PUBLIC_KAKAO_CHANNEL_URL");
    expect(src).toContain("NEXT_PUBLIC_NAVER_TALK_URL");
  });

  test("env 가 비면 그 버튼을 렌더하지 않는다 (조건부 렌더가 소스에 있다)", () => {
    // 채널 배열을 만들고 href 가 있는 것만 남긴다
    expect(src).toMatch(/\.filter\(/);
    expect(src).toMatch(/href/);
  });

  // 시안 3(2026-12-28 사용자 컨펌): 휴대폰·태블릿에서는 아이콘 옆에 글자가 붙는다. 예전의 "글자를 올리지 않는다" 가 지키던 것 —
  // 채널 색(네이버 2.25:1) 위에 글자가 놓이지 않는다 — 은 그대로 잠근다: 채널 색은 아이콘 동그라미에만, 글자는 흰 막대 위 진한 색.
  test("채널 색 위에 글자를 올리지 않는다 — 색은 아이콘 동그라미에만, 글자는 흰 바탕의 진한 색 (네이버 2.25:1)", () => {
    const css = read(`${LAYOUT_DIR}/FloatingContact.module.css`);
    expect(src).toMatch(/<span className=\{`\$\{styles\.ico\} \$\{channel\.className\}`\}>\{channel\.icon\}<\/span>/);
    expect(src).toMatch(/<span className=\{styles\.text\}>\{channel\.text\}<\/span>/);
    expect(src).toMatch(/aria-label=\{channel\.label\}/);
    const colored = [...css.matchAll(/([^{}]*)\{[^{}]*background:\s*var\(--(?:channel|action-primary)[^)]*\)[^{}]*\}/g)].map((m) => m[1].trim().split("\n").pop()!.trim());
    expect(colored.sort()).toEqual([".icoKakao", ".icoNaver", ".icoTel"]);
    expect(css).toMatch(/\.floats\s*\{[^}]*background:\s*var\(--bg-surface\)/);
    expect(css).toMatch(/\.fbtn\s*\{[^}]*color:\s*var\(--text-primary\)/);
  });

  test("position: fixed + safe-area 하단 여백", () => {
    const css = read(`${LAYOUT_DIR}/FloatingContact.module.css`);
    expect(css).toMatch(/position:\s*fixed/);
    expect(css).toContain("env(safe-area-inset-bottom)");
  });

  // P1-7 — 전화 버튼은 예약·상담 전화(원장 COMPANY.consultTel · 영문 consultTelIntl)다 — 사이트의 전화번호는 이것 하나(P7-5).
  test("전화 버튼은 예약·상담 전화(consultPhone(locale))를 E.164 tel: 링크로 건다", () => {
    expect(src).toMatch(/consultPhone\(\s*locale\s*\)/);
    expect(src).toMatch(/href:\s*phone\.display\.trim\(\) === "" \? "" : phone\.href/);
    expect(src).not.toMatch(/COMPANY\.tel\b/);
  });
});
