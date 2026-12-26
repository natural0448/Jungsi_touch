import { WkDescription } from "@/components/wk-description";
import { TERM } from "@/lib/terms";
import { asOfDate, ratioText } from "@/lib/format";
import { FILL_UNDISCLOSED, noRecruit, OFFICIAL_NOT_PUBLISHED, RECRUIT_UNDISCLOSED, SPECIAL_VALUE, STATS_CODE_TEXT, STATS_LE3 } from "@/lib/p1-adiga-fill";
import { derived, fillNumber } from "@/lib/p1-derived";
import { altStats, basisMixed, basisName, publishedStats, type AltStat, type PublishedStat } from "@/lib/p1-published-stats";
import { historicalConditionLabel, unitKey, type Cell, type Row } from "@/lib/p1-shape";
import { ScrollHint } from "./scroll-hint";

/*
  정리본 한 모집단위: 학년도별 한 줄, 이전 고정 표 배치(연결계약 v3 §5).
  모집인원 · 경쟁률 · 추정 총 지원자 · 충원 발표 · 추정 탈락자 · 대학 발표 성적 ①·②.
  충원인원 열은 숫자만 보인다(2026-12-10: 충원 인원과 최종 합격 예비번호는 같은 뜻, 단위 없음). 자료가 없으면 '미발표'.
  1페이지에 추정 상위 누백(참고)은 보이지 않는다(2026-11-16 결정).
  값은 원문 표기 그대로, null 은 0 이 아니다. 모집인원 단계·대상 집단 꼬리표·출처 링크는 보이지 않는다(2026-10-24 사용자 결정).
  발표 성적 두 칸은 대학마다 다른 통계(50·70%컷, 평균·75%컷 등) 중 두 개를 골라 통계 이름과 함께 보인다(2026-10-28 사용자 결정,
  고르는 규칙은 lib/p1-published-stats.ts). ① 은 50%컷 자리, ② 는 70%컷 자리로 통계마다 칸이 고정된다(같은 날 정정). 별도 '대학 발표 추가 통계' 열은 만들지 않는다. 정리본 자료는 그대로 보존한다.
  '확인 중' 꼬리표·확인 사유는 보이지 않는다(2026-11-04 사용자 결정, 자료의 status·reason 은 보존). 예비번호는 '번'.
  추정 2열만 계산하고 발표 칸을 덮지 않는다: 추정 총 지원자 = 모집인원×경쟁률(반올림),
  추정 탈락자 = 추정 총 지원자 − (모집인원 + 실제 충원 인원).
  실제 충원 인원이 비어 있으면 추정 탈락자도 빈칸으로 둔다.
  휴대폰처럼 표가 넘치면 학년도 열을 왼쪽에 고정하고 옆으로 넘기라는 안내를 보인다(scroll-hint.tsx, 2026-11-02).
*/

export const PAST_YEARS = [2026, 2025, 2024] as const;

/** 확인 사유 코드 → 화면 문장. 모르는 코드는 코드 그대로 보인다(뜻을 지어내지 않는다) */
const REASON: Record<string, string> = {
  SOURCE_DEFINITION_UNIT_OR_QUALIFICATION_PENDING: "발표 정의·단위·자격 확인 중",
  NO_QUALIFIED_CANDIDATE_IN_CURRENT_SOURCE_SCOPE: "현재 연결된 자료에서 이 표시 기준에 맞는 값을 확인하지 못했습니다.",
  NO_CUT_ALTERNATIVE_IN_SELECTED_SCOPE: "선택한 표시 범위에서 별도의 발표값을 확인하지 못했습니다.",
  OTHER_BASIS_OR_EXPLICIT75_RETAINED_NOT70_BACKFILL: "다른 기준·75%컷은 70%컷 대신 쓰지 않고 따로 보존",
  FINAL_WAITLIST_SOURCE_QUALIFICATION_UNCONFIRMED: "최종 예비번호 발표 자격 확인 중",
  MULTIPLE_SAME_PRIORITY_BASIS_DEFINITIONS_UNRESOLVED: "같은 우선순위의 기준이 여럿이라 확인 중",
  NO_FINAL_REGISTRANT_SAME_BASIS_CUT50: "선택한 점수 기준의 최종등록자 50%컷을 확인하지 못했습니다.",
  NO_FINAL_REGISTRANT_SAME_BASIS_CUT70: "선택한 점수 기준의 최종등록자 70%컷을 확인하지 못했습니다.",
  MULTIPLE_CURRENT_CANDIDATES_DEFINITION_EVENT_OR_VALUE_CONFLICT: "발표가 여러 건이고 정의·시점·값이 달라 확인 중",
  EXPLICIT75_ALTERNATE_NOT70_REPLACEMENT: "대학이 75%컷으로 발표(70%컷 대체 아님)",
  UNCLASSIFIED_BASIS_NEEDS_SOURCE_DEFINITION_NO_TOTAL_CUT_PROMOTION: "점수 기준 분류 전(원문 정의 확인 중)",
  OFFERING_MAPPING_PENDING_ORIGINAL_OBSERVATION_PRESERVED: "학과 연결 확인 중(원문 그대로)",
  NONNUMERIC_LITERAL_REQUIRES_SOURCE_REVIEW: "숫자가 아닌 원문 값(확인 중)",
};
export const reasonText = (code: string | null) => (code ? (REASON[code] ?? code) : null);

/**
 * 값 칸. '확인 중' 꼬리표와 확인 사유는 보이지 않는다(2026-11-04 사용자 결정: 1페이지 '확인 중' 꼬리표 전부 제거).
 * 값은 발표 그대로, null 과 빈 문자열은 빈칸으로 표시한다. 실제 0과 자료의 status·reason 은 그대로 보존된다.
 * 숫자가 아닌 원문 값(pending_value_type)도 값만 보인다. '원문' 꼬리표는 붙이지 않는다(2026-11-08 사용자 결정: 꼬리표는 화면에 보이지 않음).
 */
function Value({ c, unitOverride }: { c: Cell; unitOverride?: string }) {
  if (c.v === null || c.v.trim() === "") return null;
  const unit = unitOverride ?? c.u;
  return (
    <>
      <b className="num">{c.v}</b>
      {unit && <small> {unit}</small>}
    </>
  );
}

/** 발표 성적 한 칸: 통계 이름 + 값. 대상 집단은 쓰지 않고, 기준은 학생부 등급일 때(2026-10-28 사용자 결정)와 학년도마다 기준이 다른 학과(mixed, 2026-12-26)에만 붙인다 */
function Stat({ s, mixed }: { s: PublishedStat | undefined; mixed: boolean }) {
  // 값이 없으면 사유는 자료에 보존하고 화면 셀은 비운다.
  if (!s) return null;
  // 2026-12-15 담당자 회신24·25: 대학은 발표했으나 값이 의심스러운 칸(모집 0·1 표기, 0의 뜻 불명, 척도 불일치)은 숫자를 숨긴다
  if (s.cell.h === "mask") return <><small className="rs-stat">{s.label}</small> <small className="rs-bs">확인 중</small></>;
  const asOf = asOfDate(s.cell.at);
  return (
    <>
      <small className="rs-stat">{s.label}</small> <Value c={s.cell} />
      {s.cell.fs && <small className="rs-bs">{s.cell.fs}점 만점</small>}
      {s.schoolRecord ? <small className="rs-bs">학생부 등급</small> : mixed && basisName(s.cell.b) ? <small className="rs-bs">{basisName(s.cell.b)}</small> : null}
      {asOf && <small className="rs-bs">자료 기준 {asOf}</small>}
    </>
  );
}

/** 컷 없는 줄의 대체 발표값(2026-12-15 하태성 님 결정). 두 칸을 합쳐 '평균 3.20 · 85%컷 680.5', 위에 '50·70%컷 미발표' */
function AltStats({ list }: { list: AltStat[] }) {
  return (
    <>
      <small className="rs-altnote">50·70%컷 미발표</small>
      {list.map((s, i) => (
        <span className="rs-alti" key={i}>
          {i > 0 && <small className="rs-altsep"> · </small>}
          <small className="rs-stat">{s.label}</small>{" "}
          {s.cell.h === "mask" ? <small className="rs-bs">확인 중</small> : <Value c={s.cell} />}
          {s.basis && s.cell.h !== "mask" && <small className="rs-bs"> {s.basis}</small>}
          {s.cell.fs && s.cell.h !== "mask" && <small className="rs-bs"> {s.cell.fs}점 만점</small>}
        </span>
      ))}
    </>
  );
}

export const latestOf = (rows: Row[]) => [...rows].sort((a, b) => b.y - a.y)[0];

/** 한 모집단위(같은 원래 PK 또는 미연결 관측 하나)의 학년도별 고정 표 */
export function YearTable({ rows: all, schoolName }: { rows: Row[]; schoolName: string }) {
  // 2027 모집행은 접힌 줄 요약에만 보이고, 이 표는 2024~2026 대학 발표 결과만 보인다(담당자 v9 §3)
  const rows = all.filter((r) => r.y < 2027);
  if (rows.length === 0)
    return <p className="rs-idnote">이 모집단위는 2027학년도 모집 정보만 있습니다. 2024~2026학년도 대학 발표 결과와 같은 모집단위인지 아직 확인되지 않아 함께 보이지 않습니다.</p>;
  const latest = latestOf(rows);
  const byYear = new Map<number, Row[]>();
  for (const r of rows) byYear.set(r.y, [...(byYear.get(r.y) ?? []), r]);
  const years = [...byYear.keys()].sort((a, b) => b - a);
  // 모집인원 단계·대상 집단 꼬리표는 보이지 않는다(2026-10-24 사용자 결정). 정리본 자료는 그대로 보존한다
  const pending = latest.pk === null;
  // 2026-12-15 하태성 님 지적: 한쪽(모집·경쟁률 / 입시결과)만 있는 줄. 대학 미발표가 원문 대조로 확인된 학년도만 표 아래에 한 줄로 적는다
  const statsCode = (r: Row) => ((r.c50.r ?? "").startsWith(`${STATS_LE3}:`) ? (r.c50.r ?? "").slice(STATS_LE3.length + 1) : null);
  const has = (c: Row["rc"]) => c.v !== null && c.v.trim() !== "";
  const mixed = basisMixed(rows);
  const noResultYears = [...new Set(rows.filter((r) => !r.wk && !noRecruit(r) && !altStats(r)?.length && (statsCode(r) === "undisclosed" || statsCode(r) === "le3") && !publishedStats(r)[0] && !publishedStats(r)[1] && (has(r.rc) || has(r.cr))).map((r) => r.y))].sort((a, b) => b - a);
  const noRecruitYears = [...new Set(rows.filter((r) => (r.rc.r === RECRUIT_UNDISCLOSED || r.cr.r === RECRUIT_UNDISCLOSED) && (publishedStats(r)[0] || publishedStats(r)[1])).map((r) => r.y))].sort((a, b) => b - a);
  // 과거 입결 참고 관측: 서버가 이 모집단위에 실제로 붙인 행이 있을 때만 열을 보인다. 대학 발표값·합격 판정이 아니다
  // 추정 상위 누백(참고)은 1페이지에 보이지 않는다(2026-11-16 대표님 결정). 정리본 자료(hr)는 보존한다
  // 표기 변형('같은 모집단위인지 확인 중') 안내는 보이지 않는다(2026-11-05 사용자 결정). 다른 이름의 행에는 발표명을 계속 적는다
  // 출처 링크는 보이지 않는다(2026-10-24 사용자 결정): 상당수가 어디가 내부 요청 주소라 직접 열면 오류 화면이 나온다
  return (
    <div className="rs-yt">
      {pending && <p className="rs-idnote">학과 연결을 확인하고 있는 발표입니다. 다른 학년도와 합치지 않고 원문 그대로 보입니다. 대학이 여러 학과를 묶어 한꺼번에 발표했을 수 있으니, 이 숫자를 이 학과만의 결과로 보지 마세요.</p>}
      <ScrollHint>
        <table className="tb rs-years">
          <thead>
            <tr>
              <th scope="col">학년도</th>
              <th scope="col" className="r">모집인원</th>
              <th scope="col" className="r">경쟁률</th>
              <th scope="col" className="r derived">추정 총 지원자</th>
              <th scope="col" className="r">충원인원</th>
              <th scope="col" className="r derived">추정 탈락자</th>
              <th scope="col" className="r">{TERM.published} ①</th>
              <th scope="col" className="r">{TERM.published} ②</th>
            </tr>
          </thead>
          <tbody>
            {years.flatMap((y) =>
              byYear.get(y)!.map((r, i) => {
                if (r.wk) {
                  const {quota,extra} = r.wk;
                  return <tr key={"wk"+y}><th scope="row">{y}</th><td>{quota}명</td><td>{extra ? extra.ratio+"대 1" : "—"}</td>
                    <td>{extra ? extra.applicants+"명 (발표)" : "—"}</td><td>—</td><td>—</td>
                    <td colSpan={2}><WkDescription value={r.wk} /></td></tr>;
                }
                const none = noRecruit(r);
                const dv = none ? { applicants: null, dropped: null, fill: null, rank: null } : derived(r);
                const ps = publishedStats(r);
                const alts = altStats(r);
                const shownFill = none ? null : fillNumber(r);
                const renamedDept = r.d !== latest.d ? r.d : null;
                const otherName = r.n !== schoolName ? r.n : null;
                const historicalConditions = historicalConditionLabel(r, all);
                return (
                  <tr key={`${y}-${i}`}>
                    <th scope="row">
                      <span className="num">{y}</span>
                      {byYear.get(y)!.length > 1 && <small>같은 해 발표 {i + 1}</small>}
                      {otherName && <small>발표명 {otherName}</small>}
                      {renamedDept && <small>당시 {renamedDept}</small>}
                      {historicalConditions && <small>{historicalConditions}</small>}
                    </th>
                    <td className="r">{none ? <small className="rs-bs">모집 없음</small> : !has(r.rc) ? <small className="rs-bs">{r.rc.r === SPECIAL_VALUE ? "—" : "미발표"}</small> : <Value c={r.rc} />}{!none && has(r.rc) && r.rn && <small className="rs-bs">{r.rn}</small>}</td>
                    <td className="r">{none ? null : !has(r.cr) ? <small className="rs-bs">{r.cr.r === SPECIAL_VALUE ? "—" : "미발표"}</small> : <Value c={{ ...r.cr, v: ratioText(r.cr.v!) }} />}{!none && has(r.cr) && r.rn && <small className="rs-bs">{r.rn}</small>}</td>
                    <td className="r derived">
                      {dv.applicants === null ? null : <><b className="num">{dv.applicants}</b><small> 명</small></>}
                    </td>
                    <td className="r">
                      {shownFill !== null && <b className="num">{shownFill}</b>}
                      {!none && shownFill === null && (r.ad.r === FILL_UNDISCLOSED || r.ad.s === OFFICIAL_NOT_PUBLISHED || r.rk.s === OFFICIAL_NOT_PUBLISHED) && <small className="rs-bs">미발표</small>}
                    </td>
                    <td className="r derived">
                      {dv.dropped === null ? null : <><b className="num">{dv.dropped}</b><small> 명</small></>}
                    </td>
                    {alts && alts.length > 0 ? (
                      <td className="r rs-alt" colSpan={2}><AltStats list={mixed ? alts.map((x) => ({ ...x, basis: x.basis ?? basisName(x.cell.b) })) : alts} /></td>
                    ) : (
                      <>
                        <td className="r">{(r.c50.r ?? "").startsWith(`${STATS_LE3}:`) && !ps[0] && !ps[1] ? <small className="rs-bs">{STATS_CODE_TEXT[(r.c50.r ?? "").slice(STATS_LE3.length + 1)] ?? "미발표"}</small> : !ps[0] && r.c50.r === SPECIAL_VALUE ? "—" : <Stat s={ps[0]} mixed={mixed} />}</td>
                        <td className="r">{!ps[1] && r.c70.r === SPECIAL_VALUE ? "—" : <Stat s={ps[1]} mixed={mixed} />}</td>
                      </>
                    )}
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </ScrollHint>
      {noResultYears.length > 0 && <p className="rs-idnote">{noResultYears.join("·")}학년도 입시결과는 대학이 발표하지 않았습니다.</p>}
      {noRecruitYears.length > 0 && <p className="rs-idnote">{noRecruitYears.join("·")}학년도 모집인원·경쟁률은 대학이 발표하지 않았습니다.</p>}
    </div>
  );
}

/** 학교 묶음의 행을 모집단위(같은 원래 PK / 미연결 관측 하나)로 나눈다. 연결된 단위를 먼저, 미연결 관측을 뒤에 */
export function groupUnits(rows: Row[]): Row[][] {
  const by = new Map<string, Row[]>();
  for (const r of rows) by.set(unitKey(r), [...(by.get(unitKey(r)) ?? []), r]);
  const all = [...by.values()];
  const label = (rs: Row[]) => [...rs].sort((a, b) => b.y - a.y)[0];
  const mapped = all.filter((rs) => rs[0].pk !== null).sort((a, b) => (label(a).g ?? "").localeCompare(label(b).g ?? "") || label(a).d.localeCompare(label(b).d, "ko"));
  const pending = all.filter((rs) => rs[0].pk === null);
  return [...mapped, ...pending];
}
