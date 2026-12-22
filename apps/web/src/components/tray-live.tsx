"use client";

import { useEffect, type ReactNode } from "react";
import { PickButton } from "@/components/pick-button";
import { TrayFold } from "@/components/tray-fold";
import { clearPickDelta, usePickDeltas } from "@/lib/pick-store";

/** 서버가 그린 담은 학교 한 곳(이름·모집군만) */
export type TrayRow = { id: string; name: string; group: string | null; stale: boolean };
const GROUPS = ["가", "나", "다"] as const;
const groupOf = (g: string | null) => GROUPS.find((x) => (g ?? "").trim().startsWith(x)) ?? null;

/**
 * 핵심 지원 학교 띠의 셈·목록(2026-12-22): 서버 값 위에 방금 누른 담기·빼기를 덮어 바로 보인다(lib/pick-store).
 * 막는 것은 여전히 서버다. 한도를 넘겨 실패하면 버튼 옆에 이유가 나오고 띠도 원래대로 돌아간다.
 */
export function TrayLive({ rows, groupLimit, totalLimit, empty, report }: { rows: TrayRow[]; groupLimit: number; totalLimit: number; empty: string; report: ReactNode }) {
  const deltas = usePickDeltas();
  const saved = new Set(rows.map((r) => r.id));
  // 서버 값이 이미 같으면 기록을 지운다(효과 안에서만 — 그리는 중에 바꾸지 않는다)
  useEffect(() => {
    for (const [id, d] of deltas) if (d.on === saved.has(id)) clearPickDelta(id);
  });
  const items: TrayRow[] = rows.filter((r) => deltas.get(r.id)?.on !== false);
  for (const [id, d] of deltas) {
    if (!d.on || saved.has(id)) continue;
    const m = d.meta;
    items.push({ id, name: m ? `${m.university_name} ${m.department}` : "방금 담은 모집단위", group: m?.group ?? null, stale: false });
  }
  const byGroup = GROUPS.map((g) => ({ g, list: items.filter((s) => groupOf(s.group) === g) }));
  const other = items.filter((s) => groupOf(s.group) === null);
  const lines = [...byGroup.map((b) => ({ key: b.g, label: `${b.g}군`, list: b.list })), ...(other.length ? [{ key: "etc", label: "군 확인 중", list: other }] : [])];
  const head = (
    <>
      <span className="t">
        핵심 지원 학교 <b className="num">{items.length}</b>
      </span>
      <span className="quota" aria-label="모집군별 담은 수">
        {byGroup.map((b) => (
          <span key={b.g} className={b.list.length >= groupLimit ? "full" : undefined}>
            {b.g}군 <b className="num">{b.list.length}</b>/{groupLimit}
          </span>
        ))}
        <span className={items.length >= totalLimit ? "full" : undefined}>
          전체 <b className="num">{items.length}</b>/{totalLimit}
        </span>
      </span>
    </>
  );
  return (
    <div className="in">
      {items.length ? (
        <TrayFold head={head}>
          {lines.filter((l) => l.list.length > 0).map((l) => (
            <div key={l.key} className="grow">
              <span className="g">{l.label}</span>
              <span className="names">
                {l.list.map((s) => (
                  <span key={s.id} className={`pill${s.stale ? " stale" : ""}`}>
                    <span className="nm">{s.name}</span>
                    <PickButton id={s.id} on={saved.has(s.id)} variant="x" label={s.name} />
                  </span>
                ))}
              </span>
            </div>
          ))}
        </TrayFold>
      ) : (
        <div className="fold">
          <div className="head">{head}</div>
          <span className="none">{empty}</span>
        </div>
      )}
      {report}
    </div>
  );
}
