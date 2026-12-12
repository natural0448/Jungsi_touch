"use client";
import { useState } from "react";

/* 2026-12-12 휴대폰 폭(960px 이하, 한 칸 배치)에서는 실채점 와일드카드 2~4번째 카드를 접어 둔다. 넓은 화면은 그대로 모두 보인다 */
export function FinalWildcardRest({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`fwd-more${open ? " open" : ""}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? "접기" : <>나머지 <b className="num">{count}장</b> 더 펼치기</>}
      </button>
      <ol className={`wd-deck fwd-rest${open ? " open" : ""}`}>{children}</ol>
    </>
  );
}
