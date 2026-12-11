"use client";

import { useActionState, useState } from "react";
import { trimLogoInput } from "@/lib/trim-logo";
import { setLogoAction, type LogoState } from "./logo-actions";

/** 리포트 로고 올리기·빼기. 지금 로고가 있으면 미리 보기를 함께 보인다 */
export function LogoForm({ orgId, url, orgName }: { orgId: number; url: string | null; orgName: string }) {
  const [state, action, pending] = useActionState<LogoState, FormData>(setLogoAction, null);
  const [trimming, setTrimming] = useState(false);
  return (
    <div className="pro-logo">
      <div className="pro-logo-now">
        {url ? <img src={url} alt={`${orgName} 로고`} /> : <span className="pro-note">등록한 로고 없음</span>}
      </div>
      <form action={action} className="pro-assign">
        <input type="hidden" name="org_id" value={orgId} />
        <input type="file" name="logo" accept="image/png,image/jpeg,image/webp" aria-label="로고 파일" required
          onChange={async (e) => { setTrimming(true); await trimLogoInput(e.currentTarget); setTrimming(false); }} />
        <button className="btn" disabled={pending || trimming}>{pending ? "저장 중…" : trimming ? "여백 자르는 중…" : url ? "로고 바꾸기" : "로고 올리기"}</button>
      </form>
      {url && (
        <form action={action} className="pro-assign">
          <input type="hidden" name="org_id" value={orgId} />
          <input type="hidden" name="remove" value="1" />
          <button className="btn" disabled={pending}>로고 빼기</button>
        </form>
      )}
      <p className="pro-note">그림 둘레의 흰 여백은 올릴 때 자동으로 잘라냅니다.</p>
      {state?.ok && <p className="ok" role="status">{state.ok}</p>}
      {state?.error && <p className="err" role="alert">{state.error}</p>}
    </div>
  );
}
