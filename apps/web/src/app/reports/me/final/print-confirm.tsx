"use client";

import { useRef, useState } from "react";
import Link from "@/components/link";

/** 리포트 출력 확인 창(2026-12-16 하태성 님 결정: 시즌 5번). blocked 면 출력 버튼 없이 닫기만 */
export function PrintConfirm({ href, text, blocked }: { href: string; text: string; blocked: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const once = useRef(false);
  const [sent,setSent] = useState(false);
  return (
    <>
      <button className="btn p" type="button" onClick={() => ref.current?.showModal()}>리포트 출력</button>
      <dialog ref={ref} className="sf-dialog" aria-labelledby="pq-h">
        <div className="sf-dialog-in">
          <h3 id="pq-h">{blocked ? "리포트 출력" : "리포트를 출력할까요?"}</h3>
          <p className={blocked ? "sf-dialog-problem" : undefined}>{text}</p>
          <div className="sf-dialog-acts">
            <button className="btn" type="button" onClick={() => ref.current?.close()}>{blocked ? "닫기" : "취소"}</button>
            {!blocked && (sent ? <span role="status">출력 요청을 보냈습니다. 응답이 없으면 리포트에서 남은 횟수를 먼저 확인하세요.</span> :
              <Link className="btn p" href={href} prefetch={false} onClick={(e)=>{
                if (once.current || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { e.preventDefault(); return; }
                once.current=true; setSent(true);
              }}>출력하기</Link>)}
          </div>
        </div>
      </dialog>
    </>
  );
}
