/**
 * 화면을 덮는 창(간편 견적 신청창 · 휴대폰 달력)에서 '뒤로' 를 누르면 **창만** 닫는다 (시안 2차 1번 · 2026-12-29 사용자 컨펌).
 *
 * 창이 열릴 때 같은 주소로 기록을 한 칸 더하고, '뒤로'(popstate)가 오면 창을 닫는다. 화면의 닫기 단추로 닫을 때는 더한 칸을 되돌린 뒤 닫는다 —
 * 남겨 두면 다음 '뒤로' 가 아무 일도 하지 않는 것처럼 보인다.
 *
 * - 기록에는 지금 상태를 그대로 싣는다. Next 는 자기 표지(__NA)가 없는 기록으로 돌아가면 페이지를 새로 받는다. 이름·연락처 같은 값은 싣지 않는다.
 * - 열렸는지는 기록의 표지로 판단하지 않는다 — 서버액션이 끝날 때마다 Next 가 현재 기록의 상태를 갈아 끼워 표지가 지워진다.
 * - 닫는 동작은 popstate 뒤에 돈다. 되돌아갈 때 브라우저가 스크롤 위치를 되살리므로, 그 전에 포커스를 옮기면 옮긴 칸이 화면 밖으로 밀린다.
 *   알림이 오지 않는 브라우저에서도 닫기가 먹통이 되지 않게 잠시 뒤에는 그냥 닫는다.
 *
 * 'use client' 를 두지 않는다 — 클라이언트 부품만 import 한다. 한글 리터럴 없음.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** 이 파일이 쓰는 window 의 일부 — 테스트는 가짜 기록으로 돈다. */
export interface BackCloseWindow {
  history: { readonly state: unknown; pushState: (data: unknown, unused: string) => void; back: () => void };
  addEventListener: (type: "popstate", fn: () => void) => void;
  removeEventListener: (type: "popstate", fn: () => void) => void;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: never) => void;
}

export interface BackCloser {
  /** 창이 열렸다 — 기록을 한 칸 더하고 '뒤로' 를 듣는다. 돌려주는 함수는 듣기만 멈춘다. */
  open: (onBack: () => void) => () => void;
  /** 화면의 단추로 닫는다 — 더한 기록을 되돌린 뒤 `run` 을 부른다. 더한 것이 없으면 바로 부른다. */
  close: (run: () => void) => void;
}

const POP_TIMEOUT_MS = 500;

export function backCloser(getWindow: () => BackCloseWindow): BackCloser {
  let pushed = false;
  let after: (() => void) | null = null;
  let timer: unknown;

  const settle = (fallback: (() => void) | null) => {
    pushed = false;
    const run = after ?? fallback;
    after = null;
    getWindow().clearTimeout(timer as never);
    run?.();
  };

  return {
    open(onBack) {
      const win = getWindow();
      if (!pushed) {
        win.history.pushState(win.history.state, "");
        pushed = true;
      }
      const onPop = () => {
        if (pushed) settle(onBack);
      };
      win.addEventListener("popstate", onPop);
      return () => win.removeEventListener("popstate", onPop);
    },
    close(run) {
      if (!pushed) {
        run();
        return;
      }
      if (after) return;
      after = run;
      const win = getWindow();
      win.history.back();
      timer = win.setTimeout(() => {
        if (after === run) settle(null);
      }, POP_TIMEOUT_MS);
    },
  };
}

/** `active` 인 동안 '뒤로' 가 `onBack` 을 부른다. 돌려주는 함수로 화면의 닫기 단추를 처리한다. */
export function useBackClose(active: boolean, onBack: () => void): (run: () => void) => void {
  const [closer] = useState(() => backCloser(() => window as unknown as BackCloseWindow));
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  }, [onBack]);
  useEffect(() => (active ? closer.open(() => latest.current()) : undefined), [active, closer]);
  return useCallback((run) => closer.close(run), [closer]);
}
