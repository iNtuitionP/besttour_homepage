/**
 * 상담 버튼 (P2-3 · 시안 3 — 2026-12-28 사용자 컨펌) — 서버 컴포넌트.
 *
 * 전화 · 카카오톡 채널 · 네이버 톡톡 3종. **URL 이 없는 채널은 버튼을 만들지 않는다.**
 * 채널 주소를 받으면 env 만 채우면 버튼이 살아난다.
 *   NEXT_PUBLIC_KAKAO_CHANNEL_URL · NEXT_PUBLIC_NAVER_TALK_URL
 *
 * 모양은 폭에 따라 둘이다(FloatingContact.module.css).
 *   - 휴대폰·태블릿(1024px 미만): 화면 맨 아래에 붙는 막대 — 채널마다 같은 너비, 아이콘 + 글자. 동그란 버튼이 견적 칸의
 *     선택지와 신청 버튼을 덮던 문제(375px 실측 최대 22%)를 없앤다. 막대 높이만큼 페이지 끝에 빈 자리(.spacer)를 둔다.
 *   - PC(1024px 이상): 예전과 같은 동그란 버튼. 1365px 까지는 견적 칸이 보이는 동안 숨긴다(ContactFrame).
 *
 * 접근성 — 색 위에 읽어야 하는 글자를 올리지 않는다.
 *   네이버 공식 녹색(#03C75A) 위의 흰 글자는 2.25:1 로 AA(4.5:1)에 한참 못 미친다. 그래서 막대의 글자(channel.text)는
 *   흰 바탕에 진한 색으로 두고, 채널 색은 아이콘 동그라미에만 쓴다(WCAG 1.4.3 은 로고·브랜드 그래픽을 제외한다).
 *   버튼 이름(aria-label)은 보이는 글자를 그대로 담는다(WCAG 2.5.3).
 */

import { getLocale, getTranslations } from "next-intl/server";

import { consultPhone } from "@/lib/contact-phone";
import { ledgerUi } from "@/lib/i18n/ledger-ui";

import ContactFrame from "./ContactFrame";
import styles from "./FloatingContact.module.css";

type Channel = {
  key: string;
  href: string;
  /** 버튼 이름(스크린리더) — 보이는 글자(text)를 포함한다 */
  label: string;
  /** 휴대폰·태블릿 막대에 보이는 글자 */
  text: string;
  className: string;
  icon: React.ReactNode;
  external: boolean;
};

const PhoneIcon = (
  <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 3h3.2l1.6 4.2-2.1 1.5a13 13 0 0 0 6.6 6.6l1.5-2.1L20 14.8V18a2 2 0 0 1-2.2 2C10.2 19.3 4.7 13.8 4 6.2A2 2 0 0 1 5 3Z" />
  </svg>
);

const ChatIcon = (
  <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4c-4.5 0-8.1 2.8-8.1 6.2 0 2.1 1.4 4 3.5 5.1l-.8 3.1c-.1.4.3.7.7.5l3.7-2.3c.3 0 .7.1 1 .1 4.5 0 8.1-2.8 8.1-6.2S16.5 4 12 4Z" />
  </svg>
);

const TalkIcon = (
  <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4c-4.5 0-8.1 2.7-8.1 6.1 0 2.1 1.4 4 3.5 5.1v3.3c0 .4.5.7.9.4l3.2-2.3c.2 0 .4.1.5.1 4.5 0 8.1-2.7 8.1-6.1S16.5 4 12 4Z" />
  </svg>
);

export default async function FloatingContact() {
  const [t, locale] = await Promise.all([getTranslations("layout"), getLocale()]);
  // 예약·상담 전화(P1-7) — 라벨은 ko 원장 LEGAL_LABELS.contact.consultTel 그대로, en 은 en.json legal.labels(P2-6).
  // 번호는 ko 010-…, en +82 …(해외 방문자가 국가번호를 알 수 있게). 링크는 E.164.
  const telLabel = ledgerUi(locale).labels.contact.consultTel;
  const phone = consultPhone(locale);

  const channels: Channel[] = [
    {
      key: "tel",
      href: phone.display.trim() === "" ? "" : phone.href,
      label: `${t("contactBar.tel")} · ${telLabel} ${phone.display}`,
      text: t("contactBar.tel"),
      className: styles.icoTel,
      icon: PhoneIcon,
      external: false,
    },
    {
      key: "kakao",
      href: process.env.NEXT_PUBLIC_KAKAO_CHANNEL_URL ?? "",
      label: t("kakaoChannel"),
      text: t("contactBar.kakao"),
      className: styles.icoKakao,
      icon: ChatIcon,
      external: true,
    },
    {
      key: "naver",
      href: process.env.NEXT_PUBLIC_NAVER_TALK_URL ?? "",
      label: t("naverChannel"),
      text: t("contactBar.naver"),
      className: styles.icoNaver,
      icon: TalkIcon,
      external: true,
    },
  ].filter((channel) => channel.href.trim() !== "");

  if (channels.length === 0) return null;

  return (
    <>
      <div className={styles.spacer} aria-hidden="true" />
      <ContactFrame className={styles.floats} label={t("contactChannels")}>
        {channels.map((channel) => (
          <a
            key={channel.key}
            className={styles.fbtn}
            href={channel.href}
            aria-label={channel.label}
            {...(channel.external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
          >
            <span className={`${styles.ico} ${channel.className}`}>{channel.icon}</span>
            <span className={styles.text}>{channel.text}</span>
          </a>
        ))}
      </ContactFrame>
    </>
  );
}
