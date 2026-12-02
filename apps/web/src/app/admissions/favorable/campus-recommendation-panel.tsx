import Link from "next/link";
import type { CampusRecommendationDto } from "@/lib/p4-campus-recommendation.dto";

/**
 * 2026-12-02 대표 결정: 유리한 대학 찾기 기본 추천.
 * 캠퍼스 일반 학과 평균 입결로 비교 범위 → 환산 유불리가 큰 캠퍼스부터 → 상향·소신·적정 학과가 있는 캠퍼스만.
 * 카드 안에서 순위 근거(환산 이득 학과)와 실제 지원 대상 학과(모집행 PK별)를 나눠 보인다.
 */
const label = "내 성적 조합에 유리한 대학";
const targetLabel = { target: "적정", aspirational: "소신", upward: "상향" } as const;
const pp = (value: string) => value.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
const gain = (value: string) => pp(value) === "0" ? "0.0001%p 미만" : "+" + pp(value) + "%p";

export function CampusRecommendationPanel({ value, catalogHref }: { value?: CampusRecommendationDto | null; catalogHref: string }) {
  if (!value) return null;
  const all = <Link prefetch={false} href={catalogHref}>학과별 전체 판정은 전국 대학·학과 보기 →</Link>;
  return (
    <section className="fv-ref fv-campus" aria-labelledby="fv-campus-recommendation-heading">
      <div className="fv-sec-hd">
        <h2 id="fv-campus-recommendation-heading">{label}{value.state === "ready" && <span className="num">{value.items.length}</span>}</h2>
        {value.lower_percent !== null && value.upper_percent !== null && (
          <span>비교 범위: 일반 학과 평균 입결 상위 {pp(value.lower_percent)}%~{pp(value.upper_percent)}%</span>
        )}
      </div>
      {value.state === "unavailable" ? (
        <p className="fv-ref-note">{value.reason === "comparison_unavailable"
          ? "환산 유불리 비교를 이번에 끝내지 못했습니다. 잠시 뒤 다시 열어 주세요."
          : "지금 성적과 같은 기준의 캠퍼스 평균 입결 자료를 준비하고 있습니다."}</p>
      ) : value.state === "no_match" ? (
        <p className="fv-ref-note">비교를 마쳤지만, 이 범위에서 환산이 유리하면서 상향·소신·적정 학과가 있는 대학이 없습니다.</p>
      ) : (
        <>
          <p className="fv-ref-note">내 성적과 비슷한 수준의 캠퍼스 가운데, 내 과목 조합이 대학 환산에서 더 유리한 순서입니다.</p>
          <ol className="fv-campus-list">
            {value.items.map((item, i) => (
              <li key={item.campus_key} className="fv-campus-card" data-campus-key={item.campus_key}>
                <div className="fv-campus-hd">
                  <span className="fv-campus-rank">{i + 1}</span>
                  <div className="ttl">
                    <h3>{item.campus_name}</h3>
                    <p>일반 학과 평균 입결 상위 {pp(item.mean_top_percent)}%</p>
                  </div>
                </div>
                <p className="fv-campus-why" data-offering-id={item.offering_id}>
                  <span>순위 근거</span>
                  환산 이득 <b>{gain(item.advantage_delta_pp)}</b> · {item.department_name}
                </p>
                <div className="fv-campus-targets">
                  <span>지원 검토 학과</span>
                  <ul aria-label={`${item.campus_name} 상향·소신·적정 학과`}>
                    {item.target_offerings.map((o) => (
                      <li key={o.offering_id} data-offering-id={o.offering_id}>
                        <em className={`fv-campus-j ${o.judgment}`}>{targetLabel[o.judgment]}</em>
                        {o.department_name}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="fv-ref-note">{all}</p>
    </section>
  );
}
