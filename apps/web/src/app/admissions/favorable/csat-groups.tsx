import { CsatBadge } from "@/components/csat-badge";
import type { ReferenceUniversity } from "@/lib/reference-view";
import type { ReferenceBandDto } from "@/lib/dto";
import { ReferenceFieldDetails } from "./reference-field";
import { CsatFieldRows } from "./csat-field-rows";

// 가채점 7단계 배지는 components/csat-badge.tsx(4페이지와 함께 쓴다)

/**
 * 수능 가채점 리포트의 3번째 화면 목록(dep_r22). 9모 참고 목록과 같은 대학 → 계열 → 학과 묶음·배지·즐겨찾기로 그리되,
 * 가채점에는 누백·지난해 합격선 위치·환산 유불리가 없어 그 줄은 두지 않는다. 계열을 펼칠 때 계산(university.analyze)도 하지 않는다
 * (가채점 4페이지 상세는 아직 보류).
 */
export function CsatGroups({ universities, favs, outsideBand, p3Label, heading, lead, note = true, hid = "csat-t", pointBased = false, compact = false }: { universities: ReferenceUniversity[]; favs: Set<string> | null; outsideBand: number; p3Label: string; heading?: string; lead?: string; note?: boolean; hid?: string; pointBased?: boolean; compact?: boolean }) {
  if (universities.length === 0) return null;
  return (
    <section className="fv-ref" aria-labelledby={hid}>
      <div className="fv-sec-hd">
        {/* compact: 위 묶음 줄이 이미 '핵심 103개 학과·32개 대학'을 보이므로 제목을 화면에서 빼고 읽기 프로그램용으로만 둔다(2026-11-25 편의성 QA) */}
        <h2 id={hid} className={compact ? "sr-only" : undefined}>
          {heading ?? `${pointBased ? "가채점" : "실채점"}으로 본 지원에 유리한 대학`} <span className="num">{universities.length}</span>
        </h2>
        <span>{lead ?? `${pointBased ? "가채점" : "실채점"} 성적을 대학마다 그 대학 방식으로 계산해 안정~상향에 드는 학과를 보여 줍니다. 적정·소신에 드는 학교가 먼저 나오고, 계열을 누르면 학과가 펼쳐집니다.`}</span>
      </div>
      <div className="fv-ref-list">
        {universities.map((u) => (
          <article key={u.university_id} className="rf" aria-labelledby={`rf-${u.university_id}`}>
            <header className="rf-hd">
              <h3 id={`rf-${u.university_id}`}>
                {u.university_name}
                {u.region && <small>{u.region}</small>}
              </h3>
              <CsatBadge band={u.bestBand} final={!pointBased} />
            </header>
            {u.fields.map((f) => (
              <ReferenceFieldDetails
                key={f.label}
                label={f.label}
                pendingIds={[]}
                summary={
                  <>
                    <b>{f.label}</b>
                    <span className="num">{f.items.length}개 학과</span>
                    {/* 2025 분류 기준 표시는 숨김(2026-11-25 편의성 QA) */}
                    <span className="rf-best"><CsatBadge band={f.bestBand} final={!pointBased} /></span>
                  </>
                }
              >
                <CsatFieldRows
                  stars={!!favs}
                  rows={f.items.map(({ offering: o, band }) => ({
                    id: o.offering_id,
                    department: o.department,
                    sub: [o.group ? `${o.group}군` : null, o.track].filter(Boolean).join(" · "),
                    name: `${o.university_name} ${o.department}`,
                    band: slimBand(band),
                    fav: !!favs?.has(o.offering_id),
                  }))}
                />
              </ReferenceFieldDetails>
            ))}
          </article>
        ))}
      </div>
      {note && <p className="fv-ref-note">
        {pointBased ? "내 성적의 대표 표준점수·백분위를 이 대학 환산식에 적용해 예상 합격권과 비교한 판정입니다." : "성적표 표준점수·백분위를 학교마다 그 대학 방식으로 계산해 예상 합격권과 견준 판정입니다."}
        {pointBased ? " 합격 가능성 판정이 아니며, 실채점 성적과 올해 모집인원, 지원자에 따라 달라질 수 있습니다." : " 합격 가능성 판정이 아니며, 올해 모집인원과 지원자에 따라 달라질 수 있습니다."}
        {outsideBand > 0 && <> 판정이 도전·불가인 {outsideBand}곳은 넣지 않았습니다.</>} 목록에 없는 학과는 {p3Label}에서 검색할 수 있습니다.
      </p>}
    </section>
  );
}

/** 학과 줄 배지가 쓰는 칸만 보낸다(2026-11-28: 줄마다 판정 정보 전체 약 500바이트 × 930줄 = 488KB였다).
 *  배지·안내 문구(CsatBadge)가 읽는 것: 단계·범위 끝·보류·수능 반영분 표시·유불리 방향. 위치·환산점수 칸은 이 목록에 보이지 않는다 */
function slimBand(b: ReferenceBandDto | null | undefined): ReferenceBandDto | null {
  if (!b) return null;
  const out: Record<string, unknown> = { basis: b.basis, code: b.code, label: b.label, source: b.source };
  for (const k of ["held", "upper_code", "score_scope", "school_gain", "gain_tone"] as const) if (b[k] !== undefined && b[k] !== null) out[k] = b[k];
  return out as unknown as ReferenceBandDto;
}
