/**
 * 영문 홈의 견적 칸 — 입력칸 대신 회사 메일 주소를 크게 (시안 2 · 사장님 요청 2026-12-27 · 사용자 컨펌 2026-12-28 "안내 한 줄 있음"). 서버 컴포넌트.
 *
 * 해외 손님은 문자가 국제 문자로 가서 주고받기 어렵다 → 영문 화면에서는 간편 견적(QuoteWidget)을 걷고 메일로만 받는다. 한국어 화면은 그대로 QuoteWidget 이다(Hero.tsx).
 * 이 칸도 `id="quote"` 다 — 헤더 메뉴 · 대표 노선 · 차량 카드 · 옛 /en/quote 리디렉트가 모두 `/en#quote` 로 여기를 가리킨다.
 * 메일로 들어온 문의는 회사 메일함에만 있다: 관리자 접수 목록 · 문자 알림 · 통계 · 예약확인에 나오지 않는다(docs/ops/admin-manual.md).
 * 개인정보: 처리방침 2차 개정(PRIVACY_POLICY_REVISION_EMAIL)이 이 경로의 항목 · 근거 · 보유 기간 · 수탁자를 고지한다.
 */
import s from "./Hero.module.css";

export function EmailQuote({ title, guide, email }: { title: string; guide: string; email: string }) {
  return (
    <aside className={`${s.quote} ${s.quoteMail}`} id="quote" aria-labelledby="quote-title" data-testid="quote-email">
      <h2 className={s.mailTitle} id="quote-title">
        {title}
      </h2>
      <a className={s.mailAddress} href={`mailto:${email}`}>
        {email}
      </a>
      <p className={s.mailGuide}>{guide}</p>
    </aside>
  );
}
