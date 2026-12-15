"use client";

import { useRef, useState, type ReactNode } from "react";

/** 정정 확인 문구(2026-12-15 하태성 님 결정) */
export const PRO_CORRECTION_WARNING = "이번에 성적을 정정하면 다시 정정할 수 없습니다";

/**
 * 전문가용 성적 정정 1회(2026-12-15 결정: 고객센터 요청 없이 담당 교사가 바로 쓴다).
 * '성적 정정하기' → 확인 창 → 확인하면 정정 양식(children, 실채점 ScoreForm)을 연다. 저장·차감은 서버가 정한다
 */
export function ProCorrection({ subject, children }: { subject: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  if (open) return <>{children}</>;
  return (
    <>
      <div className="pro-sechd">
        <button type="button" className="btn p" onClick={() => dialogRef.current?.showModal()}>성적 정정하기</button>
      </div>
      <dialog ref={dialogRef} className="sf-dialog" aria-labelledby="pro-corr-h">
        <div className="sf-dialog-in">
          <h3 id="pro-corr-h">성적을 정정할까요?</h3>
          <p className="sf-dialog-subject">{subject}</p>
          <p className="sf-dialog-problem">{PRO_CORRECTION_WARNING}.</p>
          <div className="sf-dialog-acts">
            <button type="button" className="btn t" onClick={() => dialogRef.current?.close()} autoFocus>취소</button>
            <button
              type="button"
              className="btn p"
              onClick={() => {
                dialogRef.current?.close();
                setOpen(true);
              }}
            >
              확인하고 정정 양식 열기
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
