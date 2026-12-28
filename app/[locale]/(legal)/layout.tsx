/**
 * 법정 문서 셸 — /privacy /terms (P1-6). /guide 는 시안 8(2026-12-28)로 공개 셸 (site) 로 옮겼다 — 여기서는 링크만 한다.
 * 공개 (site) 셸(헤더·푸터)을 상속하지 않는다(P0-0). 본문 폭 + 하단에 원장 LEGAL_LINKS 3개와 홈 링크만 둔다.
 * 제목 영역은 페이지가 <LegalPageHeader/> 로 직접 놓는다(레이아웃은 페이지 제목을 모른다).
 * 링크 라벨은 ledgerUi(locale) — ko 는 원장 LEGAL_PAGES.*.title · LEGAL_LABELS.home 그대로, en 은 en.json legal(P2-6).
 * 이 파일에 한글 리터럴 없음.
 */
import LocaleSwitch from "@/components/layout/LocaleSwitch";
import { Link } from "@/i18n/navigation";
import { ledgerUi } from "@/lib/i18n/ledger-ui";
import { LEGAL_LINKS } from "@/lib/legal/disclosures";
import styles from "@/components/legal/legal.module.css";

export default async function LegalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ui = ledgerUi(locale);
  const nav = [
    { href: LEGAL_LINKS.privacy, label: ui.pages.privacy },
    { href: LEGAL_LINKS.terms, label: ui.pages.terms },
    { href: LEGAL_LINKS.guide, label: ui.pages.guide },
  ] as const;

  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        {children}
        <footer className={styles.footer}>
          <nav aria-label={ui.labels.legalNav}>
            <ul className={styles.nav}>
              {nav.map((n) => (
                <li key={n.href}>
                  <Link className={styles.navLink} href={n.href}>
                    {n.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link className={styles.navLink} href="/">
                  {ui.labels.home}
                </Link>
              </li>
              {/* 법정 페이지에는 사이트 헤더가 없다(위 주석) — 헤더에 있는 언어 전환을 여기서 준다.
                  없으면 영문 손님이 /en/privacy 에서 한국어로 돌아갈 방법이 없다(P2-6b 가 헤더에서 고친 것과 같은 문제). */}
              <li>
                <LocaleSwitch className={styles.navLink} />
              </li>
            </ul>
          </nav>
        </footer>
      </main>
    </div>
  );
}
