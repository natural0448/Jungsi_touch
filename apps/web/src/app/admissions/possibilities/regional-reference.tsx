"use client";

import { useEffect, useRef, useState } from "react";
import { regionalAnswers, type RegionalView } from "@/lib/regional-reference";
import { regionalReference } from "./regional-actions";

/**
 * 2026-12-21 서버 dep_r218: 지역22 권역 확인 칸(담당자 09_self_check 흐름).
 * 상세를 펼칠 때(이 칸이 처음 그려질 때) 한 번 묻는다. 칸이 없거나 실패하면 아무것도 그리지 않는다(원래 안내 그대로).
 * 학교명·주소·개인 서류는 받지 않는다. 결과는 저장하지 않고 판정·추천과 무관하다.
 */
export function RegionalReference({ offeringId }: { offeringId: string }) {
  const [view, setView] = useState<RegionalView | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const seq = useRef(0);

  const draw = async (zone: string | null) => {
    const my = ++seq.current;
    setResult(null);
    setChecked(new Set());
    setBusy(true);
    try {
      const v = await regionalReference(offeringId, zone, null);
      if (my !== seq.current) return;
      // 권역 고른 뒤 확인 칸이 아니면(인원 없음 등) 고르기로 되돌리지 않고 칸을 닫는다
      setView(v && v.state !== "result" ? v : null);
    } catch {
      if (my === seq.current) setView(null);
    } finally {
      if (my === seq.current) setBusy(false);
    }
  };

  useEffect(() => {
    void draw(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offeringId]);

  if (!view) return null;
  if (view.state === "choose") {
    return (
      <div className="rgn">
        <label>모집 권역
          <select defaultValue="" disabled={busy} aria-label="모집 권역" onChange={(e) => { if (e.currentTarget.value) void draw(e.currentTarget.value); }}>
            <option value="">모집 권역 선택</option>
            {view.options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </label>
      </div>
    );
  }
  if (view.state !== "confirm") return null;
  const answers = regionalAnswers(view.questions, checked);
  const check = async () => {
    if (!answers) return;
    const my = ++seq.current;
    setBusy(true);
    setResult(null);
    try {
      const v = await regionalReference(offeringId, view.key, answers);
      if (my !== seq.current) return;
      setResult(v && v.state === "result" && v.zone === view.zone
        ? `${v.caption} · ${v.label}. ${v.notice}`
        : "지금 확인한 조건으로는 수능 단계를 보일 수 없습니다.");
    } catch {
      if (my === seq.current) setResult("지금은 확인할 수 없습니다. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      if (my === seq.current) setBusy(false);
    }
  };
  return (
    <fieldset className="rgn">
      <legend>{view.zone} 지원 조건 확인</legend>
      <button type="button" className="btn" disabled={busy} onClick={() => void draw(null)}>권역 다시 선택</button>
      {view.extra && <p>{view.extra}</p>}
      <p className="sub">학교명과 주소는 입력하지 않습니다. 지원 자격은 대학 심사를 따릅니다.</p>
      {view.questions.map((q) => (
        <label key={q.code} style={{ display: "block" }}>
          <input type="checkbox" autoComplete="off" disabled={busy} checked={checked.has(q.code)} onChange={(e) => {
            ++seq.current;
            setResult(null);
            setBusy(false);
            const next = new Set(checked);
            if (e.currentTarget.checked) next.add(q.code); else next.delete(q.code);
            setChecked(next);
          }} /> {q.text}
        </label>
      ))}
      <button type="button" className="btn p" disabled={busy || !answers} onClick={() => void check()}>수능 단계 확인</button>
      <p aria-live="polite">{result}</p>
    </fieldset>
  );
}
