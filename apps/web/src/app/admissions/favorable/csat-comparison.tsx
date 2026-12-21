import type { BandCode, ReportDto } from "@/lib/dto";
import { blockedCandidateIds, isConfirmedIneligible } from "@/lib/candidate-eligibility";
import { csatFinalOnly, provisionalOnly } from "@/lib/report-pure";
import { REGIONAL_DOCTOR_NOTICE, isRegionalDoctor } from "@/lib/regional-doctor";

const names: Record<BandCode, string> = {
  stable: "안정", downward: "하향", target: "적정", aspirational: "소신",
  upward: "상향", challenge: "도전", outside: "불가",
};
const clean = (v: unknown): v is string => typeof v === "string" && !!v.trim() && v.length <= 140;

// Personal final only. Never derive this set from recommendation candidates.
export function CsatComparison({ report }: { report: ReportDto }) {
  const block = report.personal_csat_comparison;
  if (!csatFinalOnly(report) || provisionalOnly(report) || !block || block.kind !== "p3_component_v1"
      || block.revision !== report.report_version || !clean(block.catalog) || block.catalog !== report.candidates?.catalog_version
      || !Array.isArray(block.items) || block.items.length !== 16
      || block.items.some(x => !x || typeof x.offering_id !== "string" || !/^2027:\d{10}$/.test(x.offering_id)
        || ![x.school, x.department, x.group, x.track].every(clean)
        || (x.kind !== "best_three" && x.kind !== "csat_component"))
      || block.items.filter(x => x.kind === "best_three").length !== 1
      || new Set(block.items.map(x => x.offering_id)).size !== block.items.length) return null;
  const blocked = blockedCandidateIds(report.candidates);
  const sorted = [...block.items].sort((a,b) => a.school.localeCompare(b.school, "ko")
      || a.department.localeCompare(b.department, "ko") || a.track.localeCompare(b.track, "ko")
      || a.offering_id.localeCompare(b.offering_id));
  return (
    <section aria-labelledby="csat-component-title" style={{ marginTop: 32, marginBottom: 20 }}>
      <h2 id="csat-component-title" style={{ fontSize: "1.2rem" }}>수능 성분 비교</h2>
      <p style={{ margin: "8px 0 16px", lineHeight: 1.6 }}>
        자동 추천에서 제외한 모집단위입니다. 대학별 수능 반영분만 비교하며 학생부·면접을 포함한 최종 합격 여부는 판단하지 않습니다.
      </p>
      <ul style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 19rem),1fr))", padding: 0, listStyle: "none" }}>
        {sorted.map(x => {
          const id = x.offering_id;
          const denied = x.state === "conditions";
          // Use only exclusions shipped with this build. Never infer a score or reason from another student or revision.
          const c = report.candidates;
          const listed = (ids: string[] | null | undefined) => Array.isArray(ids) && ids.includes(id);
          const reason = isConfirmedIneligible(report, id) ? "지원 조건 미충족"
            : listed(c?.csat_condition_unmet) ? (denied ? "지원 조건 미충족" : "반영 과목 확인 필요")
            : listed(c?.csat_minimum_unmet) ? "수능 최저 미충족"
            : denied ? "지원 조건 미충족"
            : x.state === "quota" ? "최종 모집인원 확인 필요"
            : listed(c?.csat_no_comparison) ? "비교 자료 없음"
            : listed(c?.csat_inquiry_cap) ? "탐구 점수 환산 범위 확인"
            : listed(c?.csat_minimum_partial) ? "수능 최저 충족 여부 확인 필요"
            : blocked.has(id) || x.state !== "shown" ? "성적·지원 조건 확인 필요" : null;
          const label = x.code && Object.prototype.hasOwnProperty.call(names, x.code) ? names[x.code] : null;
          const score = typeof x.score === "string" && /^(0|[1-9]\d{0,5})(?:\.\d{1,8})?$/.test(x.score) ? x.score : null;
          return (
            <li key={id} style={{ padding: "14px 16px", border: "1px solid #d5ddeb", borderRadius: 10, overflowWrap: "anywhere", lineHeight: 1.6 }}>
              <strong>{x.school} · {x.department}</strong>
              <div style={{ fontSize: ".9rem" }}>{x.group} · {x.track}</div>
              <div style={{ marginTop: 8 }}>
                {reason ?? (score && label
                  ? <>{x.kind === "best_three" ? "우수 3영역 점수" : "수능 반영분"} <b className="num">{score}점</b> · <b>{label}</b></>
                  : "판정 자료 확인 필요")}
              </div>
              {isRegionalDoctor(x.track) && <div style={{ marginTop: 6, fontSize: ".85rem", color: "#B45309" }}>{REGIONAL_DOCTOR_NOTICE}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
