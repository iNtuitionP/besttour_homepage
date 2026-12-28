/**
 * 섹션 3 — 신뢰 지표 (.trust, 목업 variant-08). 서버 컴포넌트. **지어낸 숫자 0.**
 *
 * 목업의 "13년 운행 · 4,800건 견적"·"2013년부터 이어온 단체 운송 실적" 은 실증 불가라 뺐다(CLAUDE.md §3).
 * 남긴 4칸은 전부 근거가 있는 것만:
 *   1. 정식 등록 알선업체 — 근거는 통신판매업신고 번호(푸터 사업자 정보에 있다)
 *   2. 공항 픽업·샌딩 (송영 전문) — 확정 표기(soul §10.2)
 *   3. {establishedYear}년부터 — 원장 COMPANY.establishedYear(등록증 개업일 2013). 연차("N년")는 표시하지 않는다.
 *   4. 24시간 접수 — 온라인 접수는 늘 열려 있다(24시간 "상담" 이라고 쓰지 않는다 — 플랜 §7 C4)
 * 칸마다 있던 작은 회색 설명 줄은 2026-12-28 사용자 메모("작은 회색 설명 다 없애 달라")로 지웠다 — 신고번호·상호·대표자는 푸터에 그대로 있다.
 */
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { COMPANY } from "@/lib/legal/disclosures";

import h from "./home.module.css";
import s from "./Sections.module.css";

const ICONS = {
  shield: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 4.8 6.2v5.5c0 4.4 3 7.7 7.2 8.8 4.2-1.1 7.2-4.4 7.2-8.8V6.2z" />
      <path d="m9 12 2.2 2.2L15.4 10" />
    </svg>
  ),
  plane: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12.5 21 5l-4.4 8.2L21 19l-8.6-3.1-3.3 3.6-.4-4.6z" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5.2l3.4 2" />
    </svg>
  ),
} as const;

export async function TrustBar() {
  const t = await getTranslations("home.trust");

  const items: { icon: ReactNode; title: string }[] = [
    { icon: ICONS.shield, title: t("registered") },
    { icon: ICONS.plane, title: t("airport") },
    // 숫자를 문자열로 넘긴다 — ICU 숫자 포맷이 "2,013" 으로 묶는 것을 막는다.
    { icon: ICONS.calendar, title: t("since", { year: String(COMPANY.establishedYear) }) },
    { icon: ICONS.clock, title: t("intake") },
  ].filter((item) => item.title.trim() !== "");

  return (
    <section className={s.trust} aria-label={t("label")} data-section="trust">
      <div className={h.wrap}>
        <ul className={s.trustGrid} data-testid="trust-items">
          {items.map((item) => (
            <li key={item.title} className={s.trustItem}>
              <span className={s.trustIco}>{item.icon}</span>
              <b className={s.trustB}>{item.title}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
