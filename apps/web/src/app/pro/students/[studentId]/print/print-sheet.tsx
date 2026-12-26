"use client";

import { USAGE_NOTICE_PRO_PRINT } from "@/lib/usage-notice";
import { offeringsById, renameCandidates } from "@/lib/offering-names";
import { siteName } from "@/lib/teaching-site";
import { outside } from "@/lib/personal-access";
import { useActionState, useState } from "react";
import { CATEGORY } from "@/components/offering-parts";
import { REFERENCE_PERCENTILE_NOTE, REFERENCE_PERCENTILE_TITLE, referencePercentText } from "@/lib/reference-percentile";
import { GRADE_RUMOR_NOTE, tipLine, tipsByOffering, tipTitle } from "@/lib/pro-tips";
import { isCsatFinalOverall, isCsatJudgedOverall, isProvisionalOverall, type CsatMinimum, type OfferingDto, type OverallAnalysisDto, type ReferenceBandDto, type ReferenceUniversityGroupDto } from "@/lib/dto";
import { OverallCard, PositionChart, ProvisionalComboScores, ProvisionalOverallCard, ProvisionalPositionChart, ProvisionalSubjectsSheet, SubjectsSheet } from "../../../../reports/me/report-view";
import { CsatPickedDetails, CsatPickedTable, csatDetailOf } from "../../../../reports/me/csat-picked";
import { withSchoolDisplay } from "@/lib/report-pure";
import type { PickedItem } from "@/lib/shortlist";
import { PrintButton } from "../../../../reports/me/print/print-button";
import { exportStudentReport, type PrintState } from "../../../actions";
import type { Extras } from "@/app/admissions/possibilities/extras-actions";
import { PrintDetail } from "../../../../reports/me/print-detail";
import { loadProCounselData, loadProPrintBands, loadProPrintExtras } from "./print-extras-action";
import type { CounselYear } from "@/lib/pro-counsel";
import { counselSchools, csatRows } from "@/lib/pro-counsel-view";
import { confirmedIneligibleIds } from "@/lib/candidate-eligibility";
import { CsatAdvantage, CsatScore, csatGainView } from "@/components/csat-badge";
import { ChoiceGuideView, CounselCommonView, CounselTips, CounselYearsTable, CsatBadge, guideOf } from "../../../counsel-view";

type Counsel = { years: Record<string, CounselYear[] | null>; quotas: Record<string, number | null> };
type CsatPrint = { bands: Record<string, ReferenceBandDto>; min: Record<string, CsatMinimum>; display: NonNullable<OverallAnalysisDto["provisional_school_display"]>; offerings: OfferingDto[]; groups?: ReferenceUniversityGroupDto[]; limits?: Record<string, "component" | "axis"> };
type SheetState = (Extract<PrintState, { ok: true }> & { extras: Record<string, Extras>; counsel: Counsel | null; csat: CsatPrint | null }) | Exclude<PrintState, { ok: true }>;

/**
 * 인쇄본 만들기 → 고정 판을 받고, 담은 학교마다 펼친 상세에 쓸 자료(모집 정보·발행 기준·학년도별 성적)까지 받은 뒤 한 번에 그린다
 * (대표님 결정 2026-11-22: 화면에서 무엇을 열었든 담은 학교 전부의 상세를 펼친 채로 인쇄). 학생 성적은 상세 자료 받기로 보내지 않는다.
 */
async function exportWithDetails(prev: SheetState, fd: FormData): Promise<SheetState> {
  const r = await exportStudentReport(prev && prev.ok ? { ok: true, data: prev.data } : prev, fd);
  if (!r?.ok) return r;
  const teacher = fd.get("view") === "teacher";
  const snap = r.data.snapshot;
  // 2026-12-18 하태성 님 결정: 서비스 제외 명부는 개인용 인쇄본과 같게
  const ids = Object.entries(snap.report.shortlist ?? {}).filter(([id, e]) => e.selected && !outside(id)).map(([id]) => id);
  const known = offeringNames(snap.report.candidates);
  // 상세 자료를 받지 못해도 인쇄본은 그린다(그 칸은 '미공개'·'자료 없음').
  // 2026-11-27 대표님 요청: 수능 판정 리포트도 개인용 학생용 인쇄본처럼 학교별 상세(모집 정보·학년도별 입결·네 칸)를 붙인다
  // 2026-12-10: 선생님용도 담은 학교의 판정을 ③과 같은 전문가용 판정으로 받는다. ③ 전국 대학·학과 보기에서 담은 학교는
  // 저장된 ② 추천 목록에 없어 선생님용 인쇄본에 번호·'판정 없음'만 나오고 상담 팁·선택 가이드에서 빠졌다(학생 화면 ④·학생용 인쇄본은 이미 받는다)
  const csatJudged = isCsatJudgedOverall(snap.report.overall);
  const csat = csatJudged && ids.length
    ? await loadProPrintBands(String(fd.get("org_id") ?? ""), String(fd.get("student_id") ?? ""), String(fd.get("report_id") ?? ""), ids).catch(() => null)
    : null;
  // 2026-12-26: 저장된 목록의 이름보다 검색 응답의 이름·캠퍼스가 맞다(본교·분교)
  for (const o of csat?.offerings ?? []) known.set(o.offering_id, o);
  for (const g of csat?.groups ?? []) for (const it of g.offerings ?? []) if (it.offering && !known.has(it.offering.offering_id)) known.set(it.offering.offering_id, it.offering);
  const items = ids.flatMap((id) => {
    const o = known.get(id);
    return o ? [{ offering_id: id, university_name: o.university_name }] : [];
  });
  // 선생님용 수능(가채점·실채점)은 상세 대신 학년도별 표(CounselYearsTable)를 쓴다
  // 2026-12-14: 선생님용 수능 판정 인쇄본에도 학교별 상세(연도별 근거·과거 입결)를 붙이므로 모집 정보·1페이지 값을 같이 받는다
  const extras = items.length ? await loadProPrintExtras(items).catch(() => ({})) : {};
  // 선생님용: 상담 팁의 학년도 값·2027 모집인원(9월은 위 extras 의 모집 정보를 쓴다)
  let counsel: Counsel | null = null;
  if (teacher && items.length) {
    counsel = await loadProCounselData(items, csatJudged).catch(() => ({ years: {}, quotas: {} }));
    if (!csatJudged) {
      for (const [id, x] of Object.entries(extras as Record<string, Extras>)) {
        const n = x.ok ? x.rec?.recruitment?.final_count : null;
        counsel.quotas[id] = typeof n === "number" ? n : null;
      }
    }
  }
  return { ...r, extras: extras as Record<string, Extras>, counsel, csat };
}

/** 고정 판의 후보 목록에서 모집단위 이름(OfferingDto)을 찾는다 */
function offeringNames(cands: Extract<PrintState, { ok: true }>["data"]["snapshot"]["report"]["candidates"]) {
  return new Map([...(cands?.basic_university_groups.flatMap((g) => g.offerings) ?? []), ...(cands?.wildcards ?? []), ...(cands?.reference_university_groups?.flatMap((g) => g.offerings) ?? [])].map((it) => [it.offering.offering_id, it.offering]));
}

/** 인쇄본 만들기 → 고정 판을 그대로 그린다. 워터마크(기관·교사 코드·인쇄 시각)는 화면 전체에 옅게, 인쇄·PDF 에도 찍힌다 */
export function PrintSheet({ fields, teacher = false, logoUrl = null }: { fields: Record<string, string>; teacher?: boolean; logoUrl?: string | null }) {
  const [state, action, pending] = useActionState<SheetState, FormData>(exportWithDetails, null);
  // 인쇄에서 뺄 학교(2026-11-13: 담은 학교를 서버에서 빼는 기능이 생기기 전까지, 잘못 담은 학교가 학생에게 가지 않게).
  // 화면에서만 고르고 서버 기록은 바꾸지 않는다
  const [skip, setSkip] = useState<Set<string>>(() => new Set());
  if (!state?.ok) {
    return (
      <form action={action} className="pr-tools">
        {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {teacher && <input type="hidden" name="view" value="teacher" />}
        <button className="btn p" type="submit" disabled={pending}>{pending ? "만드는 중…" : teacher ? "선생님용 인쇄본 만들기" : "학생용 인쇄본 만들기"}</button>
        {state && !state.ok && <span className="err" role="alert">{state.error}</span>}
        <p className="pro-note">인쇄본에는 학생 이름과 기관·교사 표시가 들어가고, 만든 시점의 내용으로 고정됩니다. 학생에게는 PDF나 종이로 전해 주세요. 계약 기간이 끝나면 이 화면을 열 수 없으니, 충원 기간(2월 중순까지)에 다시 볼 리포트는 PDF로 저장해 두세요.</p>
      </form>
    );
  }
  const { snapshot, watermark: w } = state.data;
  const a = snapshot.report.overall;
  const text = `${w.organization_name} · ${w.teacher_code} · ${w.printed_at_seoul}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='200'><text x='10' y='115' transform='rotate(-24 180 100)' font-family='sans-serif' font-size='13' fill='rgba(15,23,42,0.05)'>${text.replace(/[<>&'"]/g, "")}</text></svg>`;
  const picked = Object.entries(snapshot.report.shortlist ?? {}).filter(([, e]) => e.selected).map(([id]) => id);
  const shortlist = picked.filter((id) => !skip.has(id) && !outside(id));
  // 2026-12-10: ③에서 담아 저장된 추천 목록에 없는 학교의 판정 묶음(서버가 따로 준 것)을 합쳐 이름·판정·상담 팁을 채운다(학생 화면 ④와 같다)
  const extraGroups = state.csat?.groups ?? [];
  const cands0 = renameCandidates(snapshot.report.candidates, offeringsById(state.csat?.offerings));
  const cands = extraGroups.length
    ? { ...(cands0 ?? { status: "pending" as const, reason_code: null, basic_university_groups: [], wildcards: [], pending_offerings: [], outside_offerings: [], ineligible_offerings: [], catalog_version: null }), reference_university_groups: [...(cands0?.reference_university_groups ?? []), ...extraGroups] }
    : cands0;
  const report = cands === snapshot.report.candidates ? snapshot.report : { ...snapshot.report, candidates: cands };
  const tips = tipsByOffering(state.data.counseling_reasons ?? []);
  const names = offeringNames(cands);
  // 담은 학교 중 참고 누백(추정)이 하나라도 있을 때만 칸을 더한다(저장 뒤 승인이 바뀌면 서버가 칸을 뺀다)
  const refOf = (id: string) => referencePercentText(snapshot.report.analyses?.[id]?.reference_percentile);
  const showRef = shortlist.some((id) => refOf(id));
  const provisional = isProvisionalOverall(a);
  // 수능 판정 성적(가채점·실채점). 실채점도 같은 학교별 판정(source g)을 쓴다(2026-12-10)
  const csatJudgedA = isCsatJudgedOverall(a);
  // 가채점 학교별 판정(서버 dep_pro_r27, source g). 학생용·선생님용 모두 담은 학교 표의 판정 칸에 쓴다
  const ineligible = confirmedIneligibleIds(snapshot.report);
  const csat = new Map(csatRows(cands, report).map((r) => [r.offering.offering_id, r.band]));
  // 학생용 수능 판정 리포트: 개인용 인쇄본과 같은 부품으로 그린다(판정은 전문가용 ③과 같은 서버 판정)
  const csatStudent = !teacher && isCsatJudgedOverall(a);
  const csatA = withSchoolDisplay(a, state.csat?.display ?? null);
  const more = new Map((state.csat?.offerings ?? []).map((o) => [o.offering_id, o]));
  const pickedList: PickedItem[] = shortlist.map((id) => ({ offering: names.get(id) ?? more.get(id) ?? null, offering_id: id, entry: snapshot.report.shortlist![id], assessment: snapshot.report.analyses?.[id] ?? null }));
  const counsel = teacher ? counselSchools(report, provisional, shortlist, state.counsel?.years ?? {}, state.counsel?.quotas ?? {}, csatJudgedA, state.csat?.bands ?? {}) : [];
  const guide = teacher ? guideOf(counsel) : null;
  return (
    <>
      <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 2147483000, pointerEvents: "none", backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }} />
      <div className="pr-tools">
        <PrintButton />
        {picked.length > 0 && (
          <fieldset className="pr-pick">
            <legend>인쇄에 넣을 학교 <small>체크를 풀면 이 인쇄본에서만 빠집니다(담은 기록은 그대로)</small></legend>
            {picked.map((id) => {
              const o = names.get(id);
              return (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={!skip.has(id)}
                    onChange={(e) => {
                      const next = new Set(skip);
                      if (e.currentTarget.checked) next.delete(id);
                      else next.add(id);
                      setSkip(next);
                    }}
                  />
                  {o ? `${siteName(o)} ${o.department}` : id}
                </label>
              );
            })}
          </fieldset>
        )}
      </div>
      <article className="pr-sheet">
        {/* 머리 한 줄: 왼쪽 에듀터치 로고, 오른쪽 기관 로고(2026-12-11 하태성 님 요청, 기관 로고는 기관 관리 화면에서 올림) */}
        <div className="pr-cobrand">
          <p className="pr-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://edutouch.co.kr/brand/logo-horizontal.png" alt="EduTouch 에듀터치" width={550} height={108} />
            <span>정시터치 전문가용 · {teacher ? "선생님용 상담 리포트" : "상담 리포트"}</span>
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logoUrl && <img className="pr-orglogo" src={logoUrl} alt={`${w.organization_name} 로고`} />}
        </div>
        <header className="pr-hd">
          <div>
            <h1>{w.student_name} 학생</h1>
          </div>
          <dl>
            <div><dt>기관</dt><dd>{w.organization_name}</dd></div>
          </dl>
        </header>
        {teacher && <p className="pc-teacher-band">선생님용 상담 자료입니다. 학생에게는 학생용 리포트를 주세요.</p>}
        {isProvisionalOverall(a) ? (
          // 수능 가채점: 개인용 인쇄본과 같은 추정 범위 표시(표준점수 확정 전이라 환산·판정 없음)
          <>
            {/* 인쇄본은 접을 수 없으므로 계산 설명까지 펼친다 */}
            <ProvisionalOverallCard a={a} fold={false} />
            <h2>과목별 예상 성적</h2>
            <ProvisionalSubjectsSheet a={a} />
            {/* 2026-11-27 대표님 요청: 학생용은 개인용 학생용 인쇄본과 같은 내용(조합별 점수·전국 위치 그래프). 전문가용은 범위 표시 그대로(11-24) */}
            {!teacher && <ProvisionalComboScores a={a} />}
            {!teacher && <ProvisionalPositionChart a={a} />}
          </>
        ) : (
          <>
            <OverallCard a={a} fold={false} />
            <h2>과목별 결과</h2>
            <SubjectsSheet a={a} second={isCsatFinalOverall(a)} />
            <PositionChart a={a} />
          </>
        )}
        <h2>{csatStudent ? "핵심 지원 학교" : "담은 학교"} <span className="num">{shortlist.length}</span></h2>
        {shortlist.length === 0 ? (
          <p className="rp-foot">담은 학교가 없습니다.</p>
        ) : csatStudent ? (
          // 2026-11-27 대표님 요청: 학생용은 개인용 학생용 인쇄본과 같은 표·학교별 상세(reports/me/print 와 같은 부품)
          <>
            <CsatPickedTable items={pickedList} bands={state.csat?.bands ?? {}} a={csatA} print min={state.csat?.min ?? {}} limits={state.csat?.limits ?? {}} restrict />
            <CsatPickedDetails items={pickedList} bands={state.csat?.bands ?? {}} a={csatA} print min={state.csat?.min ?? {}} limits={state.csat?.limits ?? {}} restrict wrap={(s, detail) => <PrintDetail o={s.offering!} a={s.assessment} extras={state.extras[s.offering_id]} csat={detail} />} />
          </>
        ) : (
          <table className="tb">
            <thead><tr><th scope="col">분류</th><th scope="col">대학·모집단위</th><th scope="col" className="r">환산점수</th><th scope="col" className="r">환산 유불리</th>{showRef && <th scope="col" className="r">{REFERENCE_PERCENTILE_TITLE}</th>}</tr></thead>
            {/* 학교 하나(한 줄 + 펼친 상세)를 tbody 하나로 묶어 쪽 사이에서 잘리지 않게 한다(report.css .pr-unit). 가채점은 상세 없이 한 줄만 */}
            {shortlist.map((id) => {
              const o = names.get(id), x = snapshot.report.analyses?.[id];
              return (
                <tbody key={id} className="pr-unit">
                  <tr>
                    <td>{ineligible.has(id) ? "지원 조건 미충족" : csatJudgedA ? (csat.get(id) ? <CsatBadge code={csat.get(id)!.code} upper={csat.get(id)!.upper_code} scope={csat.get(id)!.score_scope} /> : "판정 없음") : x ? CATEGORY[x.category].label : "판단 보류"}</td>
                    <th scope="row">{o ? `${siteName(o)} ${o.department}` : id}</th>
                    {/* 2026-12-14 하태성 님 지적: 수능 판정 성적은 옛 분석 칸(analyses)이 비어 있어 '─'만 보였다. 학교 판정 행의 환산점수·유불리를 쓴다 */}
                    {csatJudgedA ? (
                      <>
                        <td className="r num">{csat.get(id)?.school_score && !ineligible.has(id) ? <CsatScore band={csat.get(id)} final={isCsatFinalOverall(a)} /> : "─"}</td>
                        <td className="r num">{csatGainView(csat.get(id)) && !ineligible.has(id) ? <CsatAdvantage band={csat.get(id)} final={isCsatFinalOverall(a)} /> : "─"}</td>
                      </>
                    ) : (
                      <>
                        <td className="r num">{x?.converted_score ?? "─"}</td>
                        <td className="r num">{x?.advantage ? `${x.advantage.delta_pp}%p` : "─"}</td>
                      </>
                    )}
                    {showRef && <td className="r num">{refOf(id) ? `상위 ${refOf(id)}%` : "─"}</td>}
                  </tr>
                  {o && !isProvisionalOverall(a) && !teacher && (
                    <tr className="rp-drow pr-open">
                      <td colSpan={showRef ? 5 : 4}>
                        <PrintDetail o={o} a={x ?? null} extras={state.extras[id]} subjects={a.subjects} overall={a.overall} examType={a.exam?.exam_type ?? null} />
                      </td>
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        )}

        {showRef && <p className="rp-foot">{REFERENCE_PERCENTILE_TITLE}: {REFERENCE_PERCENTILE_NOTE}</p>}
        {shortlist.some((id) => tips.has(id)) && (
          <>
            <h2>학교별 상담 메모</h2>
            {shortlist.map((id) => {
              const o = names.get(id), x = snapshot.report.analyses?.[id];
              const lines = (tips.get(id) ?? []).flatMap((r) => {
                const l = tipLine(r);
                return l && r.status === "ready" ? [l] : [];
              });
              if (!x || lines.length === 0) return null;
              return (
                <section key={id} className="pr-tip">
                  <h3>{o ? `${siteName(o)} ${o.department}` : id} — {tipTitle(x.category)}</h3>
                  <ol>
                    {lines.map((l, i) => (
                      <li key={i}>
                        {l.text}
                        {l.caution && <b> {l.caution}</b>}
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
            <p className="rp-foot">{GRADE_RUMOR_NOTE}</p>
          </>
        )}
        {teacher && guide && (
          <section className="pc-print-guide">
            <h2>최종 3개 선택 가이드</h2>
            <ChoiceGuideView g={guide} />
          </section>
        )}
        {teacher && counsel.length > 0 && (
          <section className="pc-print-guide">
            <h2>상담 팁 공통 안내</h2>
            <CounselCommonView schools={counsel} phase2 />
          </section>
        )}
        {teacher && counsel.map((s) => {
          const o = names.get(s.offering_id), x = snapshot.report.analyses?.[s.offering_id];
          return (
            // 학교 하나 = 새 쪽(인쇄). 머리·상담 팁·학년도별 표(9월은 4페이지 펼친 상세)
            <section key={s.offering_id} className="pc-school">
              <h2>
                <span className="pc-g">{s.group}군</span> {siteName(s)} {s.department}{" "}
                {s.band ? <CsatBadge code={s.band.code} upper={s.band.upper} /> : <span className="cat">{s.ref ? "판정 보류" : "판정 없음"}</span>}
              </h2>
              <CounselTips s={s} open />
              {/* 2026-12-14 하태성 님 지적: 수능 판정은 옛 1페이지식 학년도 표 대신 3·5페이지 상세와 같은 연도별 근거·과거 입결 표(합격선 누백 → 내 위치) */}
              {csatJudgedA && o ? (
                <PrintDetail o={o} a={x ?? null} extras={state.extras[s.offering_id]} csat={csatDetailOf(pickedList.find((p) => p.offering_id === s.offering_id) ?? { offering: o, offering_id: s.offering_id, entry: snapshot.report.shortlist![s.offering_id], assessment: x ?? null }, state.csat?.bands ?? {}, csatA, state.csat?.min ?? {}, false, true, state.csat?.limits ?? {}, undefined, true)} />
              ) : csatJudgedA || !o ? (
                <CounselYearsTable s={s} />
              ) : (
                <PrintDetail o={o} a={x ?? null} extras={state.extras[s.offering_id]} subjects={a.subjects} overall={a.overall} examType={a.exam?.exam_type ?? null} />
              )}
            </section>
          );
        })}
        <footer className="pr-foot">
          지원가능성은 합격 확률이 아닙니다. 대학마다 만점과 반영 방식이 달라 다른 대학의 환산점수와 크기를 비교할 수 없습니다. 모의지원 서비스에서 모집군·지원 조건·모집인원 변경을 다시 확인하세요. 교사 코드 {w.teacher_code}
          <br />{USAGE_NOTICE_PRO_PRINT}
        </footer>
      </article>
    </>
  );
}
