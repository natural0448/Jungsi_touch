"use client";

import { useState, type ReactNode } from "react";

/**
 * 핵심 지원 학교 띠의 담은 학교 줄 접기·펼치기(2026-12-16 하태성 님 요청: 15개를 담아도 띠가 화면을 덜 가리게).
 * 처음에는 넓은 화면에서 펼치고 휴대폰에서 접는다(CSS). 누르면 그 뒤로는 누른 대로
 */
export function TrayFold({ head, children }: { head: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const toggle = () => setOpen((o) => !(o ?? !window.matchMedia("(max-width:860px)").matches));
  const cls = open === null ? "" : open ? " show" : " hide";
  return (
    <div className={`fold${cls}`}>
      <div className="head">
        {head}
        <button type="button" className="fold-btn" onClick={toggle} aria-label="담은 학교 목록 접기·펼치기">
          <span className="when-open">목록 접기</span>
          <span className="when-shut">목록 펼치기</span>
        </button>
      </div>
      <div className="rows">{children}</div>
    </div>
  );
}
