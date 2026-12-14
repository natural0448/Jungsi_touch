import { TERM } from "@/lib/terms";
import { StarButton } from "@/components/star-button";
import { ADVANTAGE_WORD, BAND, referenceBandLabel } from "@/components/offering-parts";
import type { ReferenceBandDto } from "@/lib/dto";
import type { ReferenceAdvantage } from "@/lib/reference-advantage";
import type { CutoffMargin, ReferenceUniversity } from "@/lib/reference-view";
import { ReferenceFieldDetails } from "./reference-field";

/** 참고 기준 7단계 배지(2026-11-21 p3_empty). 이름·색 모두 추정값 단계 하나(2026-11-22). 7단계가 없으면 합격선 위치 한 줄 */
function BandOrMargin({ band, m }: { band?: ReferenceBandDto | null; m: CutoffMargin | null }) {
  if (band && BAND[band.code]) {
    const tone = BAND[band.code];
    return <span className={`st ${tone.cls}`} title={tone.desc}>{referenceBandLabel(band)}</span>;
  }
  return <MarginText m={m} />;
}

/** 지난해 합격선과의 위치 한 줄: "2025 70%컷보다 7.2~10.7%p 위 참고" */
export function MarginText({ m }: { m: CutoffMargin | null }) {
  if (!m) return <span className="need">합격선 자료 없음</span>;
  const tone = m.side === "above" ? "up" : m.side === "near" ? "even" : "down";
  return (
    <span className={`v num ${tone}`}>
      {m.text}
    </span>
  );
}

/** 참고 유불리 보조 표시: "유리 +1.2%p" */
function AdvantageNote({ a }: { a: ReferenceAdvantage | null }) {
  if (!a) return null;
  return <small className="rf-adv">환산 {ADVANTAGE_WORD[a.tone]} {a.text}%p</small>;
}

/**
 * 참고 누백이 나온 학과 가운데 지난해 합격선에 내 위치가 닿는 곳을 대학 → 계열 → 학과로 보인다(대표님 결정 2026-11-19).
 * 계열을 누르면 학과와 합격선 대비 위치가 펼쳐지고, 학과마다 즐겨찾기만 할 수 있다. 판정·담기는 없다.
 */
export function ReferenceGroups({ universities, favs, below, noCutoff, ineligible = 0, outsideBand = 0, p3Label, reportId, reportVersion, readOnly = false }: { universities: ReferenceUniversity[]; favs: Set<string> | null; below: number; noCutoff: number; ineligible?: number; outsideBand?: number; p3Label: string; reportId?: string; reportVersion?: number; readOnly?: boolean }) {
  if (universities.length === 0) return null;
  return (
    <section className="fv-ref" aria-labelledby="ref-t">
      <div className="fv-sec-hd">
        <h2 id="ref-t">
          내 성적 분포상 지원에 유리한 대학 <span className="num">{universities.length}</span>
        </h2>
        <span>{TERM.school}가 안정~상향에 드는 학과와, 판정 경계가 없으면 지난해 합격선(70%컷)에 닿는 학과를 보여 줍니다. 적정·소신에 드는 학교가 먼저 나오고, 계열을 누르면 학과가 펼쳐집니다.</span>
      </div>
      <div className="fv-ref-list">
        {universities.map((u) => (
          <article key={u.university_id} className="rf" aria-labelledby={`rf-${u.university_id}`}>
            <header className="rf-hd">
              <h3 id={`rf-${u.university_id}`}>
                {u.university_name}
                {u.region && <small>{u.region}</small>}
              </h3>
              <BandOrMargin band={u.bestBand} m={u.best} />
            </header>
            {u.fields.map((f) => (
              <ReferenceFieldDetails
                key={f.label}
                label={f.label}
                /* 읽기 전용(9월 기준 보기)에서는 펼쳐도 계산(university.analyze)을 보내지 않는다 — 리포트에 쓰지 않는다 */
                pendingIds={readOnly ? [] : f.items.filter((x) => x.pending).map((x) => x.offering.offering_id)}
                reportId={reportId}
                reportVersion={reportVersion}
                summary={
                  <>
                    <b>{f.label}</b>
                    <span className="num">{f.items.length}개 학과</span>
                    {/* 2025 분류 기준 표시는 숨김(2026-11-25 편의성 QA) */}
                    <span className="rf-best"><BandOrMargin band={f.bestBand} m={f.best} /></span>
                  </>
                }
              >
                <ul>
                  {f.items.map(({ offering: o, margin, advantage, band }) => (
                    <li key={o.offering_id}>
                      <span className="u">
                        <b>{o.department}</b>
                        <small>{[o.group ? `${o.group}군` : null, o.track].filter(Boolean).join(" · ")}</small>
                      </span>
                      <span className="rf-m">
                        <BandOrMargin band={band} m={margin} />
                        {band && margin && <MarginText m={margin} />}
                        <AdvantageNote a={advantage} />
                      </span>
                      {favs && <StarButton id={o.offering_id} on={favs.has(o.offering_id)} name={`${o.university_name} ${o.department}`} />}
                    </li>
                  ))}
                </ul>
              </ReferenceFieldDetails>
            ))}
          </article>
        ))}
      </div>
      <p className="fv-ref-note">
        {TERM.pastCut}(최종등록자 70%컷, 없으면 50%컷을 수능 전체 응시자 중 위치로 옮긴 값)와 {TERM.school}를 견준 것입니다. 지원자 중 순위가 아닙니다.
        &lsquo;위&rsquo;일수록 지난해 기준으로 여유가 있다는 뜻이고, 내 위치가 범위면 점수를 낸 응시자 기준 추정값으로 판정과 순서를 정했습니다. 합격 가능성 판정이 아니며, 올해 모집인원과 지원자에 따라 달라질 수 있습니다.
        {(below > 0 || noCutoff > 0 || ineligible > 0 || outsideBand > 0) && <> {outsideBand > 0 && <>판정이 도전·불가인 {outsideBand}곳, </>}합격선보다 아래인 {below}곳과 합격선 자료가 없는 {noCutoff}곳{ineligible > 0 && <>, 지원 필수 과목 조건을 채우지 못한 {ineligible}곳</>}은 넣지 않았습니다. {p3Label}에서 하나씩 확인할 수 있습니다.</>}
      </p>
    </section>
  );
}
