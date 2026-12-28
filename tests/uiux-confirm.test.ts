/**
 * 2026-12-28 사용자 컨펌 — UIUX 시안 1·3·4·6·8 과 메모("작은 회색 설명 다 없애 달라")의 계약.
 * (시안 5 연결 끊김 = tests/quick-quote.test.ts · 시안 7 푸터 메뉴 = tests/site-menu.test.ts · 시안 2 영문 메일 접수 = tests/quick-quote.test.ts §8)
 *
 * 화면의 실제 모양(겹침·한 줄·CLS)은 브라우저로 잰다 — 여기서는 되돌아가면 안 되는 것만 잠근다.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, test, vi } from "vitest";

const state = vi.hoisted(() => ({ locale: "ko" as "ko" | "en" }));

vi.mock("server-only", () => ({}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { readFileSync: rf } = await import("node:fs");
  const p = await import("node:path");
  const load = (l: string) => JSON.parse(rf(p.resolve(import.meta.dirname, "..", "messages", `${l}.json`), "utf8"));
  const messages: Record<string, unknown> = { ko: load("ko"), en: load("en") };
  return {
    getLocale: vi.fn(async () => state.locale),
    setRequestLocale: vi.fn(),
    getTranslations: vi.fn(async (namespace?: string) =>
      createTranslator({ locale: state.locale, messages: messages[state.locale] as never, namespace: namespace as never }),
    ),
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string | { pathname: string; hash: string }; children: ReactNode }) =>
    createElement("a", { href: typeof href === "string" ? href : `${href.pathname}#${href.hash}`, ...rest }, children),
  usePathname: () => "/",
}));

import { TrustBar } from "@/components/home/TrustBar";
import FloatingContact from "@/components/layout/FloatingContact";
import { GuideQuoteCta } from "@/components/legal/GuideQuoteCta";
import { DatePicker } from "@/components/ui/DatePicker";
import { parseImageSize, remoteImageSize } from "@/lib/image-size";
import { publicDateLabels } from "@/lib/public-date";

import { stripComments } from "./helpers/strip-comments";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const codeOf = (rel: string) => stripComments(read(rel), rel);
type Catalog = Record<string, unknown>;
const CATALOGS = { ko: JSON.parse(read("messages/ko.json")) as Catalog, en: JSON.parse(read("messages/en.json")) as Catalog };
const at = (cat: Catalog, dotted: string): unknown =>
  dotted.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Catalog)[k] : undefined), cat);
function withIntl(node: ReactNode): string {
  const props = { locale: state.locale, messages: CATALOGS[state.locale], timeZone: "Asia/Seoul" } as unknown as Parameters<typeof NextIntlClientProvider>[0];
  return renderToStaticMarkup(createElement(NextIntlClientProvider, props, node));
}

describe("시안 1 — 최근 견적 칸은 같은 너비의 격자", () => {
  const css = codeOf("components/home/RecentFeed.module.css");
  test("좁은 화면 2칸 · 1024px 부터 5칸", () => {
    expect(css).toMatch(/\.feed\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/@media \(min-width: 1024px\)\s*\{\s*\.feed\s*\{\s*grid-template-columns:\s*repeat\(5, minmax\(0, 1fr\)\)/);
  });
  test("날짜 설명 줄은 두지 않는다 (사용자 답: '정렬만')", () => {
    expect(codeOf("components/home/RecentFeed.tsx")).not.toMatch(/<p\b/);
  });
});

describe("시안 3 — 상담 버튼", () => {
  test.for(["ko", "en"] as const)("%s — 보이는 글자가 버튼 이름 안에 그대로 있다(WCAG 2.5.3)", async (locale) => {
    state.locale = locale;
    vi.stubEnv("NEXT_PUBLIC_KAKAO_CHANNEL_URL", "https://pf.kakao.com/_x");
    vi.stubEnv("NEXT_PUBLIC_NAVER_TALK_URL", "https://talk.naver.com/x");
    const html = withIntl((await FloatingContact()) as ReactElement);
    vi.unstubAllEnvs();
    const buttons = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
      name: /aria-label="([^"]*)"/.exec(m[1])?.[1] ?? "",
      text: m[2].replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, ""),
    }));
    expect(buttons.map((b) => b.text)).toEqual(locale === "ko" ? ["전화 상담", "카카오톡", "네이버 톡톡"] : ["Call", "KakaoTalk", "Naver Talk"]);
    for (const b of buttons) expect(b.name, b.text).toContain(b.text);
  });
  test("작은 PC(1024~1365px)에서만 견적 칸이 보이는 동안 숨긴다 · 막대 높이만큼 페이지 끝을 비운다", () => {
    const css = codeOf("components/layout/FloatingContact.module.css");
    expect(css).toMatch(/@media \(min-width: 1024px\) and \(max-width: 1365px\)\s*\{\s*\.floats\[data-over-quote="true"\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).toMatch(/\.spacer\s*\{[^}]*height:\s*calc\(58px \+ env\(safe-area-inset-bottom\)\)/);
    expect(css).toMatch(/\.fbtn\s*\{[^}]*min-height:\s*58px/);
  });
});

describe("시안 4 — 견적 칸 글자", () => {
  test("선택·숫자·날짜 칸은 16px (그보다 작으면 아이폰이 화면을 확대한다)", () => {
    expect(codeOf("components/home/Hero.module.css")).toMatch(/\.ctrl select,\s*\.ctrl input\s*\{[^}]*font-size:\s*16px/);
    expect(codeOf("components/ui/DatePicker.module.css")).toMatch(/\.trigger\s*\{[^}]*font-size:\s*16px/);
  });
  test.for([
    ["ko", "2099-01-09", "1월 9일 (금)"],
    ["en", "2099-01-09", "Fri, Jan 9"],
  ] as const)("%s — 다음 해 날짜도 칸에는 연도 없이", ([locale, value, shown]) => {
    const html = renderToStaticMarkup(
      createElement(DatePicker, {
        id: "d",
        value,
        onChange: () => {},
        today: "2026-12-28",
        placeholder: "P",
        fieldLabel: "F",
        labels: { prev: "", next: "", monthYear: "", dialog: "" },
        dateLabels: publicDateLabels(at(CATALOGS[locale], "common.dates")),
      }),
    );
    expect(html).toContain(`>${shown}</span>`);
  });
});

describe("시안 6 — 팝업 사진 자리", () => {
  const webp = (kind: string, tail: number[]) => {
    const b = new Uint8Array(40);
    b.set([...`RIFF____WEBP${kind}`].map((c) => c.charCodeAt(0)));
    b.set(tail, 20);
    return b;
  };
  test("WebP 세 형식(손실 · 무손실 · 확장)의 크기를 읽는다", () => {
    // 손실: 3바이트 프레임 표지 + 시작 코드 + 1130×1600
    expect(parseImageSize(webp("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x6a, 0x04, 0x40, 0x06]))).toEqual({ width: 1130, height: 1600 });
    // 무손실: 서명 + (가로-1 | (세로-1) << 14) = 1130×1600
    const bits = (1129 | (1599 << 14)) >>> 0;
    expect(parseImageSize(webp("VP8L", [0x2f, bits & 255, (bits >>> 8) & 255, (bits >>> 16) & 255, bits >>> 24]))).toEqual({ width: 1130, height: 1600 });
    // 확장: 표지 4바이트 + (가로-1)·(세로-1) 24비트
    expect(parseImageSize(webp("VP8X", [0, 0, 0, 0, 0x69, 0x04, 0, 0x3f, 0x06, 0]))).toEqual({ width: 1130, height: 1600 });
  });
  test("실제 파일 — PNG 로고 · JPEG 버스 사진", () => {
    const png = parseImageSize(readFileSync(path.join(ROOT, "public/brand/logo-bestmobility.png")));
    expect(png!.width / png!.height).toBeCloseTo(7.96, 1);
    const jpg = parseImageSize(readFileSync(path.join(ROOT, "public/hero/bus-01.jpg")));
    expect(jpg!.width).toBeGreaterThan(jpg!.height);
  });
  test("모르는 형식 · 짧은 파일은 null", () => {
    expect(parseImageSize(new Uint8Array(4))).toBeNull();
    expect(parseImageSize(new TextEncoder().encode("<html>not an image at all</html>"))).toBeNull();
  });
  test("원격 — 앞부분만 받고, 실패·로컬 경로는 null (화면을 막지 않는다)", async () => {
    const body = webp("VP8X", [0, 0, 0, 0, 0x69, 0x04, 0, 0x3f, 0x06, 0]);
    const ok = vi.fn(async () => new Response(body, { status: 206 }));
    expect(await remoteImageSize("https://x.test/a.webp", ok as unknown as typeof fetch)).toEqual({ width: 1130, height: 1600 });
    expect((ok.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toEqual({ Range: "bytes=0-65535" });
    expect(await remoteImageSize("https://x.test/a.webp", (async () => new Response("", { status: 404 })) as unknown as typeof fetch)).toBeNull();
    expect(await remoteImageSize("https://x.test/a.webp", (async () => Promise.reject(new Error("net"))) as unknown as typeof fetch)).toBeNull();
    expect(await remoteImageSize("/local.png", ok as unknown as typeof fetch)).toBeNull();
    expect(ok).toHaveBeenCalledTimes(1);
  });
  test("배선 — 서버가 크기를 읽어 창에 넘기고, 창은 그 크기를 사진 속성에 싣는다", () => {
    expect(codeOf("components/home/HomePopup.tsx")).toMatch(/imageSize:\s*imageSrc \? await remoteImageSize\(imageSrc\) : null/);
    const popup = codeOf("components/home/Popup.tsx");
    expect(popup).toMatch(/width=\{popup\.imageSize\?\.width \?\? 0\}/);
    expect(popup).toMatch(/height=\{popup\.imageSize\?\.height \?\? 0\}/);
  });
  test("저절로 뜬 팝업이 닫히면 다음 Tab 은 문서 맨 위에서 시작한다", () => {
    const popup = codeOf("components/home/Popup.tsx");
    expect(popup).toMatch(/before !== document\.body && before\.isConnected\) before\.focus\(\);\s*else startTabFromTop\(\);/);
  });
});

describe("시안 8 — 이용안내", () => {
  test("공개 셸 (site) 안에 있다 — 머리글·푸터·상담 버튼을 상속한다", () => {
    expect(existsSync(path.join(ROOT, "app/[locale]/(site)/guide/page.tsx"))).toBe(true);
    expect(existsSync(path.join(ROOT, "app/[locale]/(legal)/guide/page.tsx"))).toBe(false);
  });
  test("견적 버튼은 이용 절차(flow) 절에만, 목록 바로 뒤", () => {
    expect(codeOf("app/[locale]/(site)/guide/page.tsx")).toMatch(/<SectionBody [^>]*\/>\s*\{s\.key === "flow" \? <GuideQuoteCta \/> : null\}/);
  });
  test.for(["ko", "en"] as const)("%s — 홈 견적 칸으로 가는 버튼 · 화면 언어의 글자", async (locale) => {
    state.locale = locale;
    const html = withIntl((await GuideQuoteCta()) as ReactElement);
    expect(html).toContain('href="/#quote"');
    expect(html).toContain(`lang="${locale}"`);
    expect(html).toContain(locale === "ko" ? "견적 신청하기" : "Request a quote");
  });
});

describe("메모 — 작은 회색 설명", () => {
  const REMOVED = [
    "home.hero.widget.sub",
    "home.krmap.moreHint",
    "home.trust.airportSub",
    "home.trust.intakeSub",
    "home.how.descLead",
    "home.how.descBody",
    "home.gallery.desc",
    "quote.modal.summaryHint",
    "quote.modal.phoneHint",
    "reservationCheck.sub",
    "reservationCheck.form.phoneHint",
    "reservationCheck.form.nameHint",
    "pages.about.location.desc",
  ];
  test.for(["ko", "en"] as const)("%s — 지운 문구가 카탈로그에 없다", (locale) => {
    for (const key of REMOVED) expect(at(CATALOGS[locale], key), key).toBeUndefined();
  });
  test("신뢰 바 — 칸마다 굵은 한 줄뿐", async () => {
    state.locale = "ko";
    const html = withIntl((await TrustBar()) as ReactElement);
    const items = [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]*>/g, ""));
    expect(items).toEqual(["정식 등록 알선업체", "공항 픽업·샌딩 (송영 전문)", "2013년부터", "24시간 접수"]);
  });
  test("남긴 글은 진한 색 — 공개 화면 스타일에 흐린 글자색은 정해 둔 자리에만", () => {
    const FILES = [
      "app/errors.module.css",
      "components/KrMap/KrMap.module.css",
      "components/home/Hero.module.css",
      "components/home/Popup.module.css",
      "components/home/RecentFeed.module.css",
      "components/home/Sections.module.css",
      "components/home/home.module.css",
      "components/layout/Footer.module.css",
      "components/layout/Header.module.css",
      "components/legal/legal.module.css",
      "components/pages/pages.module.css",
      "components/quote/QuickQuote.module.css",
      "components/quote/quote.module.css",
      "components/reservation-check/check.module.css",
      "components/ui/DatePicker.module.css",
    ];
    // 설명 글이 아닌 것만: 아직 없는 메뉴(비활성) · 빈 칸의 예시 글자 · 달력 요일/고를 수 없는 날 · 오류 참조 번호 · 사진 넘김·빈 앨범(어두운 바탕)
    const ALLOWED = [
      "app/errors.module.css .ref",
      "components/home/Hero.module.css .cnt",
      "components/layout/Header.module.css .navDisabled",
      "components/layout/Header.module.css .panelDisabled",
      "components/pages/pages.module.css .albumPending",
      "components/ui/DatePicker.module.css .dayOutside",
      "components/ui/DatePicker.module.css .placeholder",
      "components/ui/DatePicker.module.css .weekday",
    ];
    const hits = FILES.flatMap((f) =>
      [...codeOf(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter((m) => /(?:^|[\s;])color:\s*var\(--text-(?:secondary|muted)/.test(m[2]))
        .map((m) => `${f} ${m[1].trim().split("\n").pop()!.trim()}`),
    );
    expect(hits.sort()).toEqual(ALLOWED);
  });
});
