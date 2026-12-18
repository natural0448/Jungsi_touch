"use client";

import { useEffect, useRef } from "react";

/**
 * 2026-12-17 하태성 님 요청: 수능 성적 저장 직후 알림에 내신 입력 안내.
 * 저장 뒤 돌아온 주소의 scored=1 일 때만 연다. 연 뒤 주소에서 scored 를 지워 새로 고침에 다시 뜨지 않게 한다.
 * 닫아도 '대학별 내신 점수' 영역 안내는 그대로 남는다
 */
export function SchoolRecordNotice({ schools, where, href }: { schools: string[]; where: string; href: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("scored")) {
        u.searchParams.delete("scored");
        window.history.replaceState(window.history.state, "", u);
      }
    } catch {
      /* 주소를 못 고쳐도 알림은 그대로 */
    }
  }, []);
  const shown = schools.slice(0, 8);
  const rest = schools.length - shown.length;
  return (
    <dialog ref={ref} className="sf-dialog sr-notice" aria-labelledby="sr-notice-h">
      <div className="sf-dialog-in">
        <h3 id="sr-notice-h">성적 저장 완료</h3>
        <p>아래 대학은 학생부 점수를 함께 반영합니다. 대학 어디가(adiga.kr) &lsquo;대학성적분석&rsquo;의 학생부 산출점수(2027 내점수)를 그대로 넣으면 그 점수로 다시 판정합니다.</p>
        <p className="sr-notice-list">
          {shown.join(", ")}
          {rest > 0 && ` 외 ${rest}곳`}
        </p>
        <p className="sf-dialog-note">내신을 넣기 전에는 {where}에서 수능 성분만 비교합니다.</p>
        <div className="sf-dialog-acts">
          <button type="button" className="btn t" onClick={() => ref.current?.close()}>닫기</button>
          <a
            className="btn p"
            href={href}
            onClick={() => ref.current?.close()}
          >
            내신 점수 입력하기
          </a>
        </div>
      </div>
    </dialog>
  );
}
