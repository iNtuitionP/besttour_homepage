/**
 * 2026-12-29 사용자 컨펌 — UIUX 시안 2차 10개(1~7 시안대로 · 8 A안 · 9 A안 · 10 메뉴 '견적 신청')의 계약.
 * 화면의 실제 모양(가림·간격·밀림)은 브라우저로 잰다 — 여기서는 되돌아가면 안 되는 것만 잠근다.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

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

import { FleetSection } from "@/components/home/FleetSection";
import { LocationSelect } from "@/components/home/LocationSelect";
import { backCloser, type BackCloseWindow } from "@/components/ui/back-close";
import { CalendarPanel } from "@/components/ui/DatePicker";
import { publicDateLabels } from "@/lib/public-date";
import type { Vehicle } from "@/lib/types";

import { stripComments } from "./helpers/strip-comments";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const codeOf = (rel: string) => stripComments(read(rel), rel);
type Catalog = Record<string, unknown>;
const CATALOGS = { ko: JSON.parse(read("messages/ko.json")) as Catalog, en: JSON.parse(read("messages/en.json")) as Catalog };
const at = (cat: Catalog, dotted: string): unknown =>
  dotted.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Catalog)[k] : undefined), cat);

beforeEach(() => {
  state.locale = "ko";
});

describe("1. '뒤로' 는 열린 창만 닫는다", () => {
  /** 브라우저 기록 흉내 — back() 은 실제처럼 나중에 popstate 를 낸다(flush 가 그 순간). */
  function fakeWindow(opts: { silent?: boolean } = {}) {
    const listeners = new Set<() => void>();
    const timers = new Map<number, () => void>();
    const entries: unknown[] = [{ __NA: true, page: "home" }];
    let index = 0;
    let going = 0;
    let id = 0;
    const win: BackCloseWindow = {
      history: {
        get state() {
          return entries[index];
        },
        pushState: (data: unknown) => {
          entries.splice(index + 1);
          entries.push(data);
          index += 1;
        },
        back: () => {
          going += 1;
        },
      },
      addEventListener: (_type, fn) => void listeners.add(fn),
      removeEventListener: (_type, fn) => void listeners.delete(fn),
      setTimeout: (fn) => {
        timers.set(++id, fn);
        return id;
      },
      clearTimeout: (n) => void timers.delete(n as number),
    };
    const pop = () => {
      index -= 1;
      for (const fn of [...listeners]) fn();
    };
    return {
      win,
      entries,
      at: () => index,
      pressBack: pop,
      flush: () => {
        while (going > 0) {
          going -= 1;
          if (!opts.silent) pop();
        }
      },
      timeout: () => {
        for (const [k, fn] of [...timers]) {
          timers.delete(k);
          fn();
        }
      },
      timers,
    };
  }

  test("열면 기록이 한 칸 늘고(Next 의 상태를 그대로 싣는다) '뒤로' 는 창만 닫는다", () => {
    const f = fakeWindow();
    const onBack = vi.fn();
    const closer = backCloser(() => f.win);
    closer.open(onBack);
    expect(f.entries).toHaveLength(2);
    expect(f.entries[1]).toEqual(f.entries[0]); // __NA 가 빠지면 Next 가 '뒤로' 에서 페이지를 새로 받는다
    f.pressBack();
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(f.at()).toBe(0);
  });

  test("닫기 단추 — 늘린 기록을 되돌린 뒤에 닫는다. '뒤로' 용 동작은 부르지 않는다", () => {
    const f = fakeWindow();
    const onBack = vi.fn();
    const onEdit = vi.fn();
    const closer = backCloser(() => f.win);
    closer.open(onBack);
    closer.close(onEdit);
    closer.close(onEdit); // 두 번 눌러도 한 번만 되돌린다
    expect(onEdit).not.toHaveBeenCalled();
    f.flush();
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
    expect(f.at()).toBe(0);
    expect(f.timers.size).toBe(0);
  });

  test("효과가 두 번 돌아도(StrictMode) 기록은 한 칸 · 닫고 다시 열면 또 한 칸", () => {
    const f = fakeWindow();
    const onBack = vi.fn();
    const closer = backCloser(() => f.win);
    closer.open(onBack)();
    const stop = closer.open(onBack);
    expect(f.entries).toHaveLength(2);
    f.pressBack();
    stop();
    expect(onBack).toHaveBeenCalledTimes(1);
    closer.open(onBack);
    expect(f.at()).toBe(1);
  });

  test("브라우저가 되돌림을 알리지 않아도 창은 닫힌다 (닫기가 먹통이 되지 않게)", () => {
    const f = fakeWindow({ silent: true });
    const run = vi.fn();
    const closer = backCloser(() => f.win);
    closer.open(vi.fn());
    closer.close(run);
    f.flush();
    expect(run).not.toHaveBeenCalled();
    f.timeout();
    expect(run).toHaveBeenCalledTimes(1);
  });

  test("기록을 늘리지 않았으면(PC 달력) 바로 닫는다", () => {
    const f = fakeWindow();
    const run = vi.fn();
    backCloser(() => f.win).close(run);
    expect(run).toHaveBeenCalledTimes(1);
    expect(f.entries).toHaveLength(1);
  });

  test("신청창 — ×·Esc·[수정]·완료 화면 닫기가 모두 이 길로 간다 · 예약 확인 링크는 창의 기록을 갈아 끼운다", () => {
    const src = codeOf("components/quote/QuickQuoteModal.tsx");
    expect(src).toMatch(/useBackClose\(true, onClose\)/);
    expect(src).not.toMatch(/onClick=\{onClose\} aria-label/);
    expect(src).toMatch(/<Link href="\/reservation\/check" replace\b/);
  });
});

describe("2. 휴대폰 달력 — 아래에서 올라오는 창", () => {
  const cal = (locale: "ko" | "en") => at(CATALOGS[locale], "home.hero.widget.calendar") as Record<string, string>;
  const render = (locale: "ko" | "en", onClose?: () => void) =>
    renderToStaticMarkup(
      createElement(CalendarPanel, {
        view: { year: 2027, month: 1 },
        focus: "2027-01-04",
        value: "",
        min: "2026-12-29",
        today: "2026-12-29",
        fieldLabel: at(CATALOGS[locale], "home.hero.widget.date") as string,
        labels: { prev: cal(locale).prevMonth, next: cal(locale).nextMonth, monthYear: cal(locale).monthYear, dialog: cal(locale).dialog, close: cal(locale).close },
        dateLabels: publicDateLabels(at(CATALOGS[locale], "common.dates")),
        onPick: () => {},
        onPrev: () => {},
        onNext: () => {},
        onKeyDown: () => {},
        onClose,
      }),
    );

  test.for([
    ["ko", "출발일 선택", "달력 닫기"],
    ["en", "Choose departure date", "Close calendar"],
  ] as const)("%s — 무엇을 고르는지와 닫기가 맨 위 한 줄", ([locale, title, close]) => {
    const html = render(locale, () => {});
    expect(html).toContain('aria-modal="true"');
    expect(html).toMatch(new RegExp(`<p class="[^"]*">${title}</p><button[^>]*aria-label="${close}"`));
  });
  test("PC — 제목 줄도 닫기도 없다(지금 모양 그대로)", () => {
    const html = render("ko");
    expect(html).not.toContain("aria-modal");
    expect(html).not.toContain("달력 닫기");
    expect(html).not.toContain(">출발일 선택<");
  });
  test("칸 48px · 상담 버튼(z-index 70)보다 위", () => {
    const css = codeOf("components/ui/DatePicker.module.css");
    expect(css).toMatch(/\.sheetBack \.day\s*\{[^}]*height:\s*48px/);
    const z = (sel: string) => Number(new RegExp(`\\${sel}\\s*\\{[^}]*z-index:\\s*(\\d+)`).exec(css)?.[1]);
    expect(z(".sheetBack")).toBeGreaterThan(80);
    expect(z(".panel")).toBeGreaterThan(70);
  });
});

describe("3. 신청창 — 제목과 닫기가 한 줄을 따로 쓴다", () => {
  const css = codeOf("components/quote/QuickQuote.module.css");
  test("그 줄이 붙어 있고, 닫기 버튼은 글 위에 떠 있지 않다", () => {
    expect(css).toMatch(/\.bar\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;[^}]*background:\s*var\(--bg-surface\)/);
    expect(css).not.toMatch(/\.close\s*\{[^}]*position:\s*sticky/);
    expect(css).toMatch(/\.dialog\s*\{[^}]*scroll-padding-top:/); // 칸으로 옮겨 갈 때 그 줄 밑에 숨지 않게
  });
});

describe("4. 견적칸 이름", () => {
  test("칸 이름 15px", () => {
    expect(codeOf("components/home/Hero.module.css")).toMatch(/\.fieldLabel\s*\{[^}]*font-size:\s*15px/);
  });
  test("영문 귀환 시각 — 이름은 한 줄('Return time'), 선택 사항이라는 말은 빈 칸에('Optional'). 15px 로는 '(optional)' 까지 한 줄에 안 들어가 옆 칸과 어긋났다", () => {
    const widget = at(CATALOGS.en, "home.hero.widget") as Record<string, string>;
    expect(widget.returnTime).toBe("Return time");
    expect(widget.timeNone).toBe("Optional");
  });
  test.for([
    ["SEL", "서울 전체"],
    ["BSN", "부산 전체"],
    ["41110", "경기 전체"],
  ] as const)("%s — 두 번째 칸의 첫 선택지가 '%s'", ([value, text]) => {
    const widget = at(CATALOGS.ko, "home.hero.widget") as Record<string, string>;
    const groups = [{ label: "전국 시도", options: [{ value: "SEL", label: "서울" }, { value: "BSN", label: "부산" }, { value: "GG", label: "경기" }] }];
    const html = renderToStaticMarkup(
      createElement(LocationSelect, {
        id: "o",
        fieldLabel: "출발지",
        value,
        onChange: () => {},
        groups,
        locale: "ko",
        labels: { sigungu: widget.sigungu, all: widget.sigunguAll },
        testId: "quote-origin",
      }),
    );
    expect(html).toMatch(new RegExp(`<option value=""[^>]*>${text}</option>`));
  });
});

describe("5·6·7. 어긋난 자리", () => {
  test("5 아이콘 줄은 가운데 맞춤", () => {
    expect(codeOf("components/home/Sections.module.css")).toMatch(/\.trustItem\s*\{[^}]*align-items:\s*center/);
  });
  test("7 첫 화면 글의 폭은 글꼴과 무관하다 (ch 는 글꼴이 바뀌면 폭이 바뀐다)", () => {
    const css = codeOf("components/home/Hero.module.css");
    expect(css).toMatch(/\.body\s*\{[^}]*max-width:\s*27em/);
    expect(css).toMatch(/\.chips\s*\{[^}]*max-width:\s*40em/);
    expect(css).not.toMatch(/max-width:\s*\d+ch/);
  });
  test("7 임시 글꼴 — 폭을 맞춘 Arial 두 벌이 Pretendard 바로 뒤", () => {
    const css = codeOf("app/globals.css");
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
    expect(faces).toHaveLength(2);
    for (const f of faces) {
      expect(f).toMatch(/font-family:\s*"Pretendard Fallback"/);
      expect(f).toMatch(/src:\s*local\("Arial/);
      expect(f).toMatch(/size-adjust:\s*\d+%/);
    }
    expect(css).toMatch(/font-family:\s*"Pretendard Variable", Pretendard, "Pretendard Fallback",/);
  });
});

describe("8. 제목 위 작은 글씨 없음 (A안)", () => {
  test.for(["ko", "en"] as const)("%s 카탈로그에 eyebrow 문구가 없다", (locale) => {
    expect(JSON.stringify(CATALOGS[locale])).not.toContain('"eyebrow"');
  });
  test("공개 화면 코드·스타일에 그 자리가 없다", () => {
    for (const f of [
      "components/home/SectionHead.tsx",
      "components/home/CompanyIntro.tsx",
      "components/home/home.module.css",
      "components/pages/PageHeader.tsx",
      "components/quote/quote.module.css",
      "app/[locale]/(site)/about/page.tsx",
      "app/[locale]/(site)/fleet/page.tsx",
      "app/[locale]/(site)/gallery/page.tsx",
      "app/[locale]/(site)/gallery/[album]/page.tsx",
      "app/[locale]/(site)/notices/page.tsx",
      "app/[locale]/(site)/notices/[id]/page.tsx",
      "app/[locale]/(site)/reservation/check/page.tsx",
    ])
      expect(codeOf(f), f).not.toMatch(/eyebrow/i);
  });
});

describe("9. 차량 카드 (A안)", () => {
  const vehicle = (over: Partial<Vehicle>): Vehicle =>
    ({ id: 1, slug: "a", nameKo: "45인승 관광버스", nameEn: "45-seat Coach", capacity: 45, descriptionKo: "설명 글", imagePath: null, ...over }) as Vehicle;
  const render = async (vehicles: Vehicle[]) => renderToStaticMarkup((await FleetSection({ vehicles })) as ReactElement);

  test("정원은 이름에 한 번만 · 설명은 남는다 · 견적 버튼은 구역에 하나", async () => {
    const html = await render([vehicle({}), vehicle({ id: 2, slug: "b", nameKo: "16인승", nameEn: "16-seat Minibus", capacity: 16 })]);
    expect(html.match(/45/g)).toHaveLength(1);
    expect(html).toContain("설명 글");
    expect(html.match(/href="\/#quote"/g)).toHaveLength(1);
    expect(html).toContain(">견적 신청하기</a>");
  });
  test("관리자가 이름에서 인승을 빼면 정원을 따로 적는다 (정원이 화면에서 사라지지 않게)", async () => {
    expect(await render([vehicle({ nameKo: "관광버스" })])).toContain("45인승");
  });
  test("휴대폰은 사진이 왼쪽 · 560px 부터 사진이 위", () => {
    const css = codeOf("components/home/Sections.module.css");
    expect(css).toMatch(/\.bus\s*\{[^}]*display:\s*flex;(?![^}]*flex-direction)[^}]*\}/);
    expect(css).toMatch(/@media \(min-width: 560px\)\s*\{\s*\.bus\s*\{[^}]*flex-direction:\s*column/);
  });
});

describe("10. 메뉴 이름은 버튼과 같은 말", () => {
  test("ko '견적 신청' — '견적요청' 은 어디에도 없다", () => {
    expect(at(CATALOGS.ko, "layout.menu.quote")).toBe("견적 신청");
    expect(JSON.stringify(CATALOGS.ko)).not.toContain("견적요청");
  });
});
