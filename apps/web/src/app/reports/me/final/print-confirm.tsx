"use client";

import { useRef } from "react";
import Link from "@/components/link";

/** 리포트 출력 확인 창(2026-12-16 하태성 님 결정: 시즌 5번). blocked 면 출력 버튼 없이 닫기만 */
export function PrintConfirm({ href, text, blocked }: { href: string; text: string; blocked: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="btn p" type="button" onClick={() => ref.current?.showModal()}>리포트 출력</button>
      <dialog ref={ref} className="sf-dialog" aria-labelledby="pq-h">
        <div className="sf-dialog-in">
          <h3 id="pq-h">{blocked ? "리포트 출력" : "리포트를 출력할까요?"}</h3>
          <p className={blocked ? "sf-dialog-problem" : undefined}>{text}</p>
          <div className="sf-dialog-acts">
            <button className="btn" type="button" onClick={() => ref.current?.close()}>{blocked ? "닫기" : "취소"}</button>
            {!blocked && <Link className="btn p" href={href} prefetch={false}>출력하기</Link>}
          </div>
        </div>
      </dialog>
    </>
  );
}
