import Link from "next/link";
import { CsatBadge } from "@/components/csat-badge";
import type { BandCode, ReferenceBandDto } from "@/lib/dto";
import type { CampusRecommendationDto } from "@/lib/p4-campus-recommendation.dto";
import { campusRangeText } from "@/lib/p4-campus-recommendation.dto";
import { referenceUniversities, type ReferenceItem } from "@/lib/reference-view";
import { ReferenceFieldDetails } from "./reference-field";
import { CsatFieldRows } from "./csat-field-rows";
import { page } from "@/lib/routes";
import { PrefetchLater } from "@/components/prefetch-later";

/**
 * 2026-12-02 대표 결정: 유리한 대학 찾기 기본 추천(캠퍼스 평균 입시결과 비교 범위 → 환산 유불리 큰 캠퍼스부터 → 상향·소신·적정 학과가 있는 캠퍼스만).
 * 2026-12-02 하태성 님 지적: 3페이지는 학과를 늘어놓지 않고 대학 → 계열을 보이고, 계열을 누르면 그 계열의 적정·소신·상향 학과와
 * 판정 배지·별표가 펼쳐지는 기존 구성(CsatGroups)을 그대로 쓴다. 바뀐 것은 어떤 캠퍼스를 어떤 순서로 보이느냐뿐이다.
 */
const LABEL: Record<"downward" | "target" | "aspirational" | "upward" | "stable", string> = { downward: "하향", target: "적정", aspirational: "소신", upward: "상향", stable: "안정" };
const pp = (value: string) => value.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

const gain = (value: string) => value.startsWith("-") ? "−" + pp(value.slice(1)) + "%p" : pp(value) === "0" ? "0.0001%p 미만" : "+" + pp(value) + "%p";

type Item = CampusRecommendationDto["items"][number];
/** 2026-12-04: 메디컬 계열 카드는 '의학 평균'처럼 계열 이름으로, 나머지(이전 응답 포함)는 '일반 학과' */
const MEDICAL_LABELS = new Set(["의학", "치의학", "한의학", "약학", "수의학"]);
const meanLabel = (item: Item) =>
  item.scope && item.scope !== "general" && item.scope_label && MEDICAL_LABELS.has(item.scope_label) ? item.scope_label : "일반 학과";

/** 캠퍼스 하나의 지원 검토 학과를 기존 목록과 같은 대학 → 계열 → 학과 묶음으로(캠퍼스는 한 장) */
function campusFields(item: Item) {
  const items: ReferenceItem[] = item.target_offerings.map((t) => {
    const band = { basis: "reference_threshold", code: t.judgment as BandCode, label: LABEL[t.judgment], source: "g" } as unknown as ReferenceBandDto;
    return {
      offering: {
        offering_id: t.offering_id,
        academic_year: 2027,
        university_id: item.campus_key,
        university_name: item.campus_name,
        campus: null,
        department: t.department ?? t.department_name,
        track: t.track ?? null,
        group: t.group ?? "",
        region: null,
        wildcard_group: null,
      },
      reference_percentile: null,
      advantage: null,
      margin: null,
      band,
      pending: false,
    };
  });
  return referenceUniversities({ items, below: 0, noCutoff: 0, ineligible: 0, outsideBand: 0 })[0] ?? null;
}

export function CampusRecommendationPanel({ notes = {}, value, catalogHref, favs, final = false, prefetch = true }: { notes?:Record<string,string>; value?: CampusRecommendationDto | null; catalogHref: string; favs: Set<string> | null; final?: boolean; prefetch?: boolean }) {
  if (!value) return null;
  const cards = value.state === "ready" ? value.items.flatMap(item => {
    const u = campusFields(item);
    // 2026-12-19 충북26 덧붙임 행(p3_member)은 계열 목록에만. 카드 배지(대표 단계)는 원래 학과로
    const main = item.target_offerings.some((t) => t.p3_member)
      ? campusFields({ ...item, target_offerings: item.target_offerings.filter((t) => !t.p3_member) }) : u;
    return u && main ? [{ item, u, main }] : [];
  }) : [];
  const complete = value.state !== "ready" || (cards.length > 0 && cards.length === value.items.length);
  // 2026-12-22 서버 dep_r219·dep_pro_r165: 전국 유불리 +0.10%p 이상 학과만 추천(덜 불리한 순서 없음)
  const whole = value.gain_policy === "whole-ge-positive-v1";
  return (
    <section className="fv-ref" aria-labelledby="fv-campus-recommendation-heading">
      <div className="fv-sec-hd">
        <h2 id="fv-campus-recommendation-heading">
          내 성적 조합에 유리한 대학 {value.state === "ready" && complete && <span className="num">{cards.length}</span>}
        </h2>
        <span>
          {value.lower_percent !== null && value.upper_percent !== null
            ? <>{"일반 학과 평균 입시결과(의학·치의학·한의학·약학·수의학은 계열별 평균)가"} {campusRangeText(value.lower_percent, value.upper_percent)}인 대학 가운데, 내 과목 조합이 대학 환산에서 더 유리한 순서입니다. 계열을 누르면 {value.widened ? "안정·적정·소신·상향" : "적정·소신·상향"} 학과가 펼쳐집니다.</>
            : "내 성적과 비슷한 수준의 대학 가운데, 내 과목 조합이 대학 환산에서 더 유리한 순서입니다."}
          {whole && <> 환산 유불리는 전국 응시자 기준이며 +0.10%p 이상인 학과만 넣습니다. 모집인원이 확정되지 않은 학과는 빠집니다.</>}
          {final && cards.some(({ item }) => item.target_offerings.some((t) => t.p3_member)) &&
            <> 충북대 개신은 지원 조건을 충족한 일부 학과의 안정·하향 판정도 함께 보입니다.</>}
          {value.widened && <> 성적이 최상위권이라 처음 범위에 적정·소신·상향 학과가 있는 대학이 없어, 범위를 넓히고 안정 학과까지 보입니다.</>}
          {!whole && value.order_basis === "least_unfavorable" && <> 이 범위에는 환산이 유리한 대학이 없어 덜 불리한 순서로 보입니다.</>}
        </span>
      </div>
      {!complete ? <p className="fv-ref-note">추천 학과 목록을 모두 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p> : value.state === "unavailable" ? (
        <p className="fv-ref-note">{value.reason === "comparison_unavailable"
          ? "환산 유불리 비교를 이번에 끝내지 못했습니다. 잠시 뒤 다시 열어 주세요."
          : "지금 성적과 같은 기준의 대학 평균 입시결과 자료를 준비하고 있습니다."}</p>
      ) : value.state === "no_match" ? (
        <p className="fv-ref-note">{whole
          ? "비교를 마쳤지만, 이 범위에서 모집인원·지원 조건을 갖추고 환산 유불리가 +0.10%p 이상인 적정·소신·상향 학과가 없습니다."
          : "비교를 마쳤지만, 이 범위에서 환산이 유리하면서 적정·소신·상향 학과가 있는 대학이 없습니다."}</p>
      ) : (
        <div className="fv-ref-list">
          {cards.map(({ item, u, main }, idx) => {
            const hid = `rf-campus-${idx}`; // 한글 캠퍼스 이름이 모두 _로 바뀌어 같은 학교 두 캠퍼스 id가 겹치던 것
            return (
              <article key={JSON.stringify([item.campus_key, item.scope, idx])} className="rf" aria-labelledby={hid} data-campus-key={item.campus_key}>
                <header className="rf-hd">
                  <h3 id={hid}>
                    {item.campus_name}
                    <small>{meanLabel(item)} 평균 입시결과 상위 {pp(item.mean_top_percent)}%</small>
                  </h3>
                  <CsatBadge band={main.bestBand} final={final} />
                </header>
                {/* 순위 근거(환산 이득이 가장 큰 일반 학과)는 지원 대상 학과와 따로 한 줄로 */}
                <p className="rf-why" data-offering-id={item.offering_id}>
                  <span>{item.target_offerings.some((t) => t.offering_id === item.offering_id) ? "순위 근거" : "환산 비교 기준 · 추천 학과와 별도"}</span>
                  {item.advantage_delta_pp.startsWith("-") ? "환산 유불리" : "환산 이득"} <b>{gain(item.advantage_delta_pp)}</b> · {item.department_name}
                </p>
                {u.fields.map((f) => (
                  <ReferenceFieldDetails
                    key={f.label}
                    label={f.label}
                    pendingIds={[]}
                    summary={
                      <>
                        <b>{f.label}</b>
                        <span className="num">{f.items.length}개 학과</span>
                        <span className="rf-best"><CsatBadge band={f.bestBand} final={final} /></span>
                      </>
                    }
                  >
                    <CsatFieldRows
                      stars={!!favs} final={final}
                      rows={f.items.map(({ offering: o, band }) => ({
                        id: o.offering_id,
                        department: o.department,
                        sub: [o.group ? `${o.group}군` : null, o.track, notes[o.offering_id]].filter(Boolean).join(" · "),
                        name: `${item.campus_name} ${o.department}`,
                        band: band ?? null,
                        fav: !!favs?.has(o.offering_id),
                      }))}
                    />
                  </ReferenceFieldDetails>
                ))}
              </article>
            );
          })}
        </div>
      )}
      <p className="fv-ref-note">
        {final ? "합격 가능성 판정이 아니며, 올해 모집인원과 지원자에 따라 달라질 수 있습니다." : "합격 가능성 판정이 아니며, 실채점 성적과 올해 모집인원, 지원자에 따라 달라질 수 있습니다."}{" "}
        <Link prefetch={false} href={catalogHref}>학과별 전체 판정은 전국 대학·학과 보기 →</Link>
      </p>
      {/* 4페이지를 다 그린 뒤 5페이지 첫 쪽을 미리 받아 둔다(위 탭·아래 링크 어느 쪽으로 가도 바로 열린다) */}
      {prefetch && <PrefetchLater hrefs={[page("PAGE-03").path]} delayMs={1500} />}
    </section>
  );
}

/** 검색어는 학교 이름만(괄호·캠퍼스 표기를 떼면 같은 학교 캠퍼스가 함께 나온다) */
const schoolOnly = (name: string) => name.replace(/\s*\(.*\)$/, "").replace(/\s+\S*캠퍼스$/, "");

/**
 * 2026-12-13 대표 승인(담당자 eq3 추천 분리): 공통 모집단으로 평균·추천 범위를 맞춰 볼 수 없는 일반 캠퍼스는
 * 추천·순위·성적 범위 거르기에 넣지 않고 이름만 가나다순으로 보인다. 누르면 전국 대학·학과 보기 학교 검색.
 */
export function IndependentCampusSearch({ value }: { value?: { campus_key: string; campus_name: string; search_department?: string }[] }) {
  const p3 = page("PAGE-03").path;
  const hrefOf = (r: { campus_name: string; search_department?: string }) =>
    `${p3}?university=${encodeURIComponent(schoolOnly(r.campus_name))}${r.search_department ? `&unit=${encodeURIComponent(r.search_department)}` : ""}`;
  // 2026-12-13 eq5 24그룹 검색 전환: 같은 이름·같은 검색으로 이어지는 묶음(전남대학교 2묶음 등)은 한 번만
  const seen = new Set<string>();
  const rows = (Array.isArray(value) ? value : []).filter((r) => {
    if (!r || typeof r.campus_key !== "string" || typeof r.campus_name !== "string" || !r.campus_name) return false;
    const k = r.campus_name + "\u0000" + hrefOf(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (rows.length === 0) return null;
  return (
    <section className="fv-refcamp" aria-labelledby="fv-refcamp-heading">
      <div className="fv-sec-hd">
        <h2 id="fv-refcamp-heading">
          성적과 무관한 대학 검색 <span className="num">{rows.length}</span>
        </h2>
        <span>학교 이름을 누르면 학과별 지원가능성을 확인할 수 있습니다. 목록은 가나다순입니다.</span>
      </div>
      <ul className="fv-refcamp-list">
        {rows.map((r) => (
          <li key={r.campus_key}>
            <Link prefetch={false} href={hrefOf(r)}>{r.campus_name}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
