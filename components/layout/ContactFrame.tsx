"use client";

/**
 * 상담 버튼 묶음의 틀 (시안 3 · 2026-12-28 사용자 컨펌).
 *
 * 하는 일은 하나 — 홈의 견적 칸(`#quote`)이 화면에 보이는 동안 `data-over-quote="true"` 를 단다.
 * 숨길지 말지는 CSS 가 정한다: 작은 PC(1024~1365px)에서만 숨긴다. 그 폭에서는 동그란 버튼이 견적 신청 버튼을 덮는다
 * (1280px 실측 9%). 1366px 부터는 겹치지 않아 그대로 두고, 1024px 미만은 화면 아래 막대라 겹치지 않는다.
 * 견적 칸이 없는 페이지에서는 아무것도 달지 않는다. 문구·링크는 서버(FloatingContact)가 children 으로 넣는다.
 */
import { useEffect, useState, type ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";

const QUOTE_ID = "quote";

export default function ContactFrame({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const pathname = usePathname();
  const [overQuote, setOverQuote] = useState(false);

  useEffect(() => {
    const target = document.getElementById(QUOTE_ID);
    if (!target) return;
    const observer = new IntersectionObserver((entries) => setOverQuote(entries[entries.length - 1].isIntersecting));
    observer.observe(target);
    return () => {
      observer.disconnect();
      setOverQuote(false);
    };
  }, [pathname]);

  return (
    <div className={className} role="group" aria-label={label} data-over-quote={overQuote ? "true" : undefined}>
      {children}
    </div>
  );
}
