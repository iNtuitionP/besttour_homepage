/**
 * /guide 이용 절차 목록 바로 아래의 [견적 신청하기] (시안 8 · 2026-12-28 사용자 컨펌). 서버 컴포넌트.
 * 절차를 읽고 바로 신청할 수 있게 홈 견적 칸(QUOTE_ANCHOR)으로 보낸다. 라벨은 홈 견적 버튼과 같은 키다.
 * 본문 묶음은 영문 화면에서 lang="ko"(원장 한국어)라, 화면 언어로 쓰는 이 버튼에는 화면 언어를 따로 적는다.
 */
import { getLocale, getTranslations } from "next-intl/server";

import h from "@/components/home/home.module.css";
import { QUOTE_ANCHOR } from "@/components/home/quote-anchor";
import { Link } from "@/i18n/navigation";

import styles from "./legal.module.css";

export async function GuideQuoteCta() {
  const [t, locale] = await Promise.all([getTranslations("home.hero.widget"), getLocale()]);
  return (
    <p className={styles.guideCta}>
      <Link href={QUOTE_ANCHOR} className={`${h.btnGold} ${h.btnLg}`} lang={locale} data-testid="guide-quote-cta">
        {t("cta")}
      </Link>
    </p>
  );
}
