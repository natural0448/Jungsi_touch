import { BAND } from "@/lib/decision-labels";
import type { BandCode } from "@/lib/dto";
import type { BoundaryPosition } from "@/lib/boundary-note";

/*
  2026-12-16 하태성 님 제안: '왜 ○○인가요?' 아래 7단계 띠와 내 위치.
  - 왼쪽 불가 → 오른쪽 안정, 같은 폭 7칸. 내 단계만 진하게.
  - 내 단계 칸 안 위치는 서버 position.share_pct(0=아래 경계, 100=위 경계). null 이면 칸 가운데 + 방향 글.
  - 경계 점수는 지금 문장에 나오는 바로 위·아래 경계만(서버가 여섯 경계를 다 보내지 않음).
  - 범위 판정·position 없는 행은 그리지 않는다(부르는 쪽에서 거름).
*/
export const STRIP_ORDER: readonly BandCode[] = ["outside", "challenge", "upward", "aspirational", "target", "downward", "stable"];
const DEC = /^-?\d+(?:\.\d+)?$/;
const r2 = (v: number) => (Math.round(v * 100) / 100).toFixed(2);

export function stripMarker(code: BandCode, pos: BoundaryPosition): { idx: number; at: number; center: boolean } | null {
  const idx = STRIP_ORDER.indexOf(code);
  if (idx < 0) return null;
  const s = typeof pos.share_pct === "number" && Number.isFinite(pos.share_pct) ? Math.min(100, Math.max(0, pos.share_pct)) : null;
  return { idx, at: ((idx + (s === null ? 50 : s) / 100) / STRIP_ORDER.length) * 100, center: s === null };
}

export function BandStrip({ code, pos, missing }: { missing?:string; code: BandCode; pos: BoundaryPosition }) {
  const m = stripMarker(code, pos);
  if (!m) return null;
  const n = STRIP_ORDER.length;
  const better = m.idx < n - 1 ? BAND[STRIP_ORDER[m.idx + 1]].label : null;
  const worse = m.idx > 0 ? BAND[STRIP_ORDER[m.idx - 1]].label : null;
  const hasScore = DEC.test(pos.score);
  const upEdge = hasScore && better && pos.better_gap && DEC.test(pos.better_gap) ? r2(Number(pos.score) + Number(pos.better_gap)) : null;
  const lowEdge = hasScore && worse && pos.worse_gap && DEC.test(pos.worse_gap) ? r2(Number(pos.score) - Number(pos.worse_gap)) : null;
  // 한쪽 경계가 없는 칸(불가·안정)은 칸 가운데에 두고 남은 경계까지의 거리를 말로 붙인다
  const dir = !m.center ? null
    : !worse && better && pos.better_gap && DEC.test(pos.better_gap) ? `${better} 경계까지 ${pos.better_gap}점 →`
    : !better && worse && pos.worse_gap && DEC.test(pos.worse_gap) ? `← ${worse} 경계보다 ${pos.worse_gap}점 위`
    : null;
  const me = hasScore ? `내 점수 ${pos.score}` : "내 위치";
  const clamp = (p: number) => ({ left: `${p}%`, transform: `translateX(-${p}%)` });
  return (
    <div className="bstrip" role="img" aria-label={`7단계 중 ${BAND[code].label}. ${me}${dir ? `, ${dir.replace(/[←→]/g, "").trim()}` : ""}`}>
      <div className="bs-me" aria-hidden="true">
        <span className="bs-lab num" style={clamp(m.at)}>{me}{dir && <small><span className="bs-dot"> · </span>{dir}</small>}</span>
        <span className="bs-tri" style={{ left: `${m.at}%` }}>▼</span>
      </div>
      <ol className="bs-row" aria-hidden="true">
        {STRIP_ORDER.map((c, i) => (
          <li key={c} className={`bs-c ${BAND[c].cls}${i === m.idx ? " on" : ""}`}><span className="bs-bar" /><span className="bs-nm">{missing?.split(" · ").includes(BAND[c].label)?"—":BAND[c].label}</span></li>
        ))}
      </ol>
      {(lowEdge || upEdge) && (
        <div className="bs-edge num" aria-hidden="true">
          {lowEdge && <small style={clamp((m.idx / n) * 100)}>{lowEdge}</small>}
          {upEdge && <small style={clamp(((m.idx + 1) / n) * 100)}>{upEdge}</small>}
        </div>
      )}
      <p className="bs-note">칸 폭은 단계 구분용이며 점수 간격과 같지 않습니다.</p>
    </div>
  );
}
