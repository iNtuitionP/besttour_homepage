/**
 * 섹션 헤드 — 제목(aria-labelledby 대상) [+ 설명] (목업 variant-08 .sec-head/.sec-head--split).
 * 문구는 props 로만 받는다. 이 파일에 한글 리터럴 없음.
 * 목업의 제목 위 작은 글씨는 2026-12-29 사용자 컨펌(시안 2차 8번 A안)으로 사이트 전체에서 지웠다 — 바로 아래 제목과 같은 말을 되풀이했다.
 */
import type { ReactNode } from "react";
import h from "./home.module.css";

export function SectionHead({
  id,
  title,
  desc,
  split = true,
}: {
  id: string;
  title: ReactNode;
  desc?: ReactNode;
  split?: boolean;
}) {
  return (
    <div className={split ? `${h.head} ${h.headSplit}` : h.head}>
      <div>
        <h2 className={h.title} id={id}>
          {title}
        </h2>
      </div>
      {desc ? <p className={h.desc}>{desc}</p> : null}
    </div>
  );
}
