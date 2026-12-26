import type { ReactNode } from "react";
import { finalStandardTable } from "@/lib/final-standard-table";
import Link from "@/components/link";
import { ConnectionNotice } from "@/components/connection-notice";
import { PageHead } from "@/components/page-head";
import { AccessDenied, ConnectionError, getCaller } from "@/lib/api";
import { currentStage } from "@/lib/pro-stage";
import { proSource, validId } from "@/lib/api/pro-source";
import type { ScoreInputStatusDto } from "@/lib/dto";
import { isCsatFinalOverall, isCsatJudgedOverall, isProvisionalOverall } from "@/lib/dto";
import { EXAM, csatOpen, examTitle, examTypeLabel, proCsatEnabled, proSelfCorrectionEnabled, stageOf, type InputStage } from "@/lib/exam";
import { ProCorrection } from "./pro-correction";
import { seoulDateTime } from "@/lib/format";
import type { ProOrganization, ProScoreStatusDto, ProStudentDto, ProStudentReportDto } from "@/lib/pro-dto";
import { proAccess } from "@/lib/pro-access";
import { studentHasMockReports } from "@/lib/past-mock";
import { inaccurateText } from "@/lib/score-validity";
import { MOCK_EXAM } from "@/lib/exam";

const EXAM_MOCK_ID = () => MOCK_EXAM.exam_id;
import { ComboScores, OverallCard, PositionChart, ProvisionalComboScores, ProvisionalOverallCard, ProvisionalPositionChart, ProvisionalSubjectsSheet, SubjectsSheet } from "../../../reports/me/report-view";
import { StudentBar, StudentTabs } from "./student-frame";
import { proP4, proReportVisible, proTabHref } from "@/lib/pro-p4";
import { withSchoolDisplay } from "@/lib/report-pure";
import { ProvisionalForm } from "../../../reports/me/provisional-form";
import { ScoreForm } from "../../../reports/me/score-form";
import { StageSteps } from "../../../reports/me/stage-steps";
import { saveProSchoolRecord, submitStudentProvisional, submitStudentScores } from "../../actions";
import { Suspense } from "react";
import { BookLoading } from "@/components/book-loading";
import { SchoolRecords } from "../../../reports/me/school-records";
import { proFavorites } from "@/lib/pro-favorites";
import { PickedList } from "../../candidates-view";
import { CsatPickedDetails } from "../../../reports/me/csat-picked";
import { outside } from "@/lib/personal-access";
import { limitsOf } from "@/lib/personal-restrictions.server";
import type { CsatMinimum, OfferingDto, ReferenceBandDto } from "@/lib/dto";
import { ProfileView } from "../../profile-view";
import { ChoiceGuideView, CounselPicked, guideOf } from "../../counsel-view";
import { renameCandidates } from "@/lib/offering-names";
import { counselSchools, offeringIndex, pickedIds } from "@/lib/pro-counsel-view";
import { COUNSEL_LATE, counselYears } from "@/lib/pro-counsel-data";
import { StudentForm } from "../../student-form";
import "../../../reports/me/report.css";
import "../../pro.css";


/*
  전문가용 학생 화면(계약 pro.student). 화면 위에 '지금 보는 학생' 띠를 고정하고, 그 아래 학생별 입력 상태 → 성적 입력
  (확인 창에 학생 이름을 크게) → 최근 리포트(개인용과 같은 전체 위치 화면) → 저장한 리포트 목록이 온다.
  다른 기관·담당 아닌 학생은 서비스가 404 로 막고 화면도 '없음'만 보인다. 열람 전용은 입력하지 않는다.
*/
/**
 * 전문가용 학생 탭 ①(성적 입력)과 ④(정시 리포트)가 함께 쓰는 화면(2026-11-23 대표님 결정).
 * ①: 학생 정보 → 입력 상태·성적 입력 → 저장한 성적(예상 성적표) → 저장한 리포트 목록
 * ④: 성적 요약·과목별 성적표·반영 조합별 합산·위치 그래프·인쇄 → 최종 3개 선택 가이드 → 담은 학교(③에서 담은 곳, 상담 팁)
 * 유리한 대학 목록은 ②, 대학·학과 검색과 담기는 ③.
 */
export async function StudentView({ params, searchParams }: { params: Promise<{ studentId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }, tab: "" | "report") {
  const { studentId } = await params;
  const sp = await searchParams;
  const orgParam = typeof sp.org === "string" ? sp.org : "";
  const editing = sp.edit === "1";
  const reportParam = typeof sp.report === "string" ? sp.report : "";
  const head = <PageHead kicker="전문가용" title="학생 분석" />;
  const back = <Link className="btn" href={`/pro?org=${encodeURIComponent(orgParam)}`}>학생 목록</Link>;

  const orgs = await proAccess();
  const org = orgs?.find((o) => String(o.org_id) === orgParam);
  if (!org || !validId(studentId)) return <>{head}<NotFound back={back} /></>;

  const caller = await getCaller();
  const src = proSource();
  let svc: ProOrganization | undefined;
  let student: ProStudentDto | null = null;
  let status: ProScoreStatusDto | null = null;
  let reports: ProStudentReportDto[] = [];
  let shown: ProStudentReportDto | null = null;
  const stageP = currentStage(caller);
  let stageSt: ScoreInputStatusDto | null = null;
  let stage: InputStage | null = null;
  try {
    // 2026-11-27 속도: 서로 기다릴 필요 없는 전문가용 서버 호출은 두 개씩 함께(lib/pro-p4.ts loadProStudent 와 같다)
    const [session, readStudent] = await Promise.all([src.session(caller), src.readStudent(caller, String(org.org_id), studentId)]);
    svc = session.organizations.find((o) => o.org_id === String(org.org_id));
    if (svc) {
      student = readStudent;
      if (student) {
        stageSt = await stageP;
        stage = stageSt ? stageOf(stageSt.stage) : null;
        const sv = svc;
        const [st, list] = await Promise.all([
          stage ? src.scoreStatus(caller, sv.org_id, studentId, EXAM.exam_id, EXAM.pack_version, stage) : Promise.resolve(null),
          src.listReports(caller, sv.org_id, studentId),
        ]);
        status = st;
        // 2026-12-13 하태성 님 결정: 실채점이 열리면 학생의 가채점 리포트는 목록·열기 모두 막는다
        reports = list.items.filter(proReportVisible);
        // 고른 리포트가 없으면 지금 단계의 현재 성적 리포트, 없으면 가장 최근 리포트(전환 뒤 9월 리포트는 지난 기록으로 남는다)
        const want = reportParam && validId(reportParam) ? reportParam : (status?.current_report_id ?? reports[0]?.report_id);
        // 담은 학교(shortlist)는 리포트 읽기(pro.report.read)에만 지금 값이 붙는다. 목록 항목은 저장 당시 값이라 담기가 보이지 않았다(2026-11-23)
        shown = want ? ((await src.readReport(caller, svc.org_id, studentId, want)) ?? reports.find((r) => r.report_id === want) ?? null) : null;
        if (shown && !proReportVisible(shown)) shown = null;
      }
    }
  } catch (e) {
    if (e instanceof ConnectionError) return <>{head}<ConnectionNotice e={e} /></>;
    if (!(e instanceof AccessDenied)) throw e;
  }
  if (!svc || !student) return <>{head}<NotFound back={back} /></>;
  const self = `/pro/students/${encodeURIComponent(student.student_id)}?org=${encodeURIComponent(svc.org_id)}`;
  const stageOpen = stageSt?.stage_state === "open";
  // 2026-11-30: 기관 관리자도 담당 학생은 교사처럼 입력(서버가 담당 여부를 다시 확인)
  const canInput = (svc.role === "teacher" || svc.role === "org_admin") && !student.archived && status !== null && status.initial_remaining > 0 && stageOpen;
  // 2026-12-15 결정: 전문가용 정정 1회는 담당 교사가 바로 쓴다(서버 판 배포 뒤 JUNGSI_PRO_SELF_CORRECTION=1 로 켠다). 실채점 표준점수 양식만
  const selfCorr = proSelfCorrectionEnabled();
  const canCorrect = selfCorr && (svc.role === "teacher" || svc.role === "org_admin") && !student.archived && status !== null && stageOpen && stage === "final" &&
    status.initial_remaining === 0 && status.correction_used === 0 && ((status.correction_request_remaining ?? 0) > 0 || status.correction_granted === 0);
  // 정정까지 쓴 학생(서버 dep_pro_r99: 교사 정정은 정정권 1회를 남기고 바로 씀)
  const corrUsed = status !== null && status.correction_used > 0;
  const title = stage ? examTitle(stage, stageSt?.academic_year ?? 2027) : EXAM.label;
  const a = shown?.published_result.overall ?? null;
  const provisional = isProvisionalOverall(a);
  // 수능 판정 성적(가채점·실채점): 담은 학교·상담 팁·선택 가이드가 학교별 수능 판정(source g)을 읽는다(2026-12-10)
  const csatJudged = isCsatJudgedOverall(a);
  // 전문가용 학생 가채점 입력: 서버가 원점수 pro.score.create 를 아는 배포 뒤(JUNGSI_PRO_CSAT_ENABLED=1)·전환 시각 뒤에만 연다
  const proCsat = proCsatEnabled() && csatOpen();
  // 수능 가채점 전환 뒤 9월 모의평가 리포트는 지난 기록(읽기 전용)
  // 9월 리포트가 있는 학생에게만 '지난 기록' 표시가 보인다(2026-11-22 대표님 요청)
  const pastMock = csatOpen() && studentHasMockReports(reports, EXAM_MOCK_ID());
  const pastOf = (r: ProStudentReportDto) => pastMock && stageOf(r.stage) === "mock";
  // 판 번호 대신 꼬리표(2026-10-28, 2026-11-04 사용자 결정): 서버 입력 상태의 current_report_id 리포트 중 가장 최근 판이 현재 성적이다.
  // 정정을 모두 썼으면 개인용 2페이지와 같은 '정정 입력 횟수 소진', 아니면 '현재 성적'(교사는 학생의 예전 판도 고르므로 남긴다). 판 번호는 열기·인쇄 주소에만 쓴다
  const curRev = Math.max(0, ...reports.filter((r) => r.report_id === status?.current_report_id).map((r) => r.revision_id));
  const tagOf = (r: { report_id: string; revision_id: number }) =>
    status && r.report_id === status.current_report_id && r.revision_id === curRev ? (status.correction_used > 0 && status.correction_used >= status.correction_granted ? "정정 입력 횟수 소진" : "현재 성적") : null;
  // 담은 학교의 이름은 같은 판의 후보 목록에서 찾는다(별도 조회 없음)
  // 가채점 학교별 판정(서버 dep_pro_r27, source g). 없으면 빈 목록 → '가채점 판정 준비 중'
  // 2026-12-18 하태성 님 결정: 서비스 제외 명부·비교 제한은 개인용 리포트와 같게
  const pickedList = shown ? pickedIds(shown.published_result.shortlist).filter((id) => !outside(id)) : [];
  const srOrg = svc.org_id, srStudent = student.student_id;
  // ④: ③에서 담은 곳이 ②의 추천 목록(저장된 후보)에 없으면 이름·판정·위치를 전문가용 서버에서 받아 채운다(2026-11-23)
  let pub = shown?.published_result;
  // 2026-12-14: 학교별 상세(연도별 근거)는 담은 학교 전부의 판정(연도별 합격선 누백 포함)을 ③과 같은 서버 판정으로 받는다
  let detailBands: Record<string, ReferenceBandDto> = {};
  let detailMin: Record<string, CsatMinimum> = {};
  const moreOfferings = new Map<string, OfferingDto>();
  if (tab === "report" && shown && pub && csatJudged && pickedList.length) {
    const listed = offeringIndex(pub.candidates);
    const missing = pickedList.filter((id) => !listed.has(id)).slice(0, 30);
    const extra = await proP4(caller, { org, svc, student, stage, status, reports, shown, report: null, canEdit: false }, { offering_ids: pickedList.slice(0, 30) }).catch(() => null);
    if (extra) {
      detailBands = extra.bands;
      detailMin = extra.min;
      for (const o of extra.search?.items ?? []) moreOfferings.set(o.offering_id, o);
      // 저장된 추천 목록에 있던 학교도 같은 이름·캠퍼스로(2026-12-26)
      pub = { ...pub, candidates: renameCandidates(pub.candidates, moreOfferings) };
      for (const g of extra.groups) for (const it of g.offerings ?? []) if (it.offering) moreOfferings.set(it.offering.offering_id, it.offering);
    }
    if (extra && missing.length) {
      const miss = new Set(missing);
      extra.groups = extra.groups.map((g) => ({ ...g, offerings: (g.offerings ?? []).filter((it) => it.offering && miss.has(it.offering.offering_id)) })).filter((g) => g.offerings.length);
      if (extra.groups.length) {
        const base = pub.candidates ?? { status: "pending", reason_code: null, basic_university_groups: [], wildcards: [], pending_offerings: [], outside_offerings: [], ineligible_offerings: [], catalog_version: null };
        pub = { ...pub, candidates: { ...base, reference_university_groups: [...(base.reference_university_groups ?? []), ...extra.groups] } };
      }
    }
    // 서버가 7단계를 내지 않은 모집단위의 환산점수·사유(담당자 v3, 서버 dep_pro_r39). 학교별 상세도 같은 값을 쓴다
    if (extra && pub && Object.keys(extra.display).length) pub = { ...pub, overall: withSchoolDisplay(pub.overall, extra.display) };
  }
  const known = offeringIndex(pub?.candidates);
  // 상담 팁의 지난 학년도 문장(1페이지 정리본, 서비스 API 를 부르지 않는다). 읽지 못하면 그 문장만 빠진다
  const years = shown && pickedList.length
    ? await counselYears(pickedList.flatMap((id) => (known.get(id) ? [{ offering_id: id, university_name: known.get(id)!.university_name }] : []))).catch(() => ({}))
    : {};
  const counsel = shown && pub ? counselSchools(pub, provisional, pickedList, years, {}, csatJudged, detailBands) : [];
  const guide = guideOf(counsel);
  const printHref = shown ? `/pro/students/${encodeURIComponent(student.student_id)}/print?org=${encodeURIComponent(svc.org_id)}&report=${encodeURIComponent(shown.report_id)}&rev=${shown.revision_id}` : "";
  const names = new Map(
    [...(shown?.published_result.candidates?.basic_university_groups.flatMap((g) => g.offerings) ?? []), ...(shown?.published_result.candidates?.wildcards ?? [])].map((it) => [it.offering.offering_id, it.offering]),
  );

  return (
    <>
      {head}
      {/* 지금 보는 학생 띠 — 학생을 잘못 고른 채 입력하지 않도록 화면 위에 고정한다. 그 아래 학생 탭 ①~④ */}
      <StudentBar student={student} orgName={org.org_name} />
      <StudentTabs orgId={svc.org_id} studentId={student.student_id} active={tab} />
      <div className="wrap pg-body pro rp">
        {tab === "" && <>
        <div className="pro-sechd">{back}{svc.role !== "viewer" && !editing && <Link className="btn" href={`${self}&edit=1`}>학생 정보 수정</Link>}</div>
        {editing && svc.role !== "viewer" && <StudentForm orgId={svc.org_id} idem={crypto.randomUUID()} student={student} onDone={self} />}
        <ProfileView tags={student.tags} />

        <section className="pro-sec" aria-labelledby="score-h">
          <div className="pro-sechd">
            <h2 id="score-h">{title} 성적</h2>
          </div>
          {stage && <StageSteps stage={stage} finalOpen={stageOpen} />}
          {status ? (
            <div className="rp-rights">
              <b>이 학생의 입력</b>
              <span>
                최초 입력 남음 <b className="num">{status.initial_remaining}</b>회 · {selfCorr ? <>정정 남음 <b className="num">{status.correction_used > 0 ? 0 : 1}</b>회</> : <>고객센터 정정 승인 남음 <b className="num">{Math.max(0, status.correction_granted - status.correction_used)}</b>회</>}
              </span>
              {status.last_rejection_code && (
                stage && stage !== "mock" ? (
                  // 부정확 입력(2026-11-22 대표님 결정): 학생 이름으로 같은 문구. 정정은 고객센터 승인(전문가용)
                  <span className="warn">{inaccurateText(student.display_name)}. {canCorrect ? "아래 '성적 정정하기'로 1회 정정할 수 있습니다." : selfCorr && corrUsed ? "정정 1회를 이미 사용했습니다." : "정정은 고객센터에 요청해 주세요."} (문의 번호 {status.last_rejection_code})</span>
                ) : (
                  <span className="warn">지난 입력이 정상 계산되지 않았습니다(문의 번호 {status.last_rejection_code}). 정정은 고객센터에 요청해 주세요.</span>
                )
              )}
            </div>
          ) : (
            <p className="pro-note">{stage ? "지금은 이 학생의 입력 상태를 확인할 수 없어 입력 칸을 열지 않았습니다." : "지금이 어느 입력 단계인지 확인할 수 없어 입력 칸을 열지 않았습니다. 잠시 뒤 다시 열어 주세요."}</p>
          )}
          {canInput && status && stage === "provisional" && !proCsat && (
            // 서버가 원점수 pro.score.create 를 알기 전에는 열지 않는다. 개인용 가채점 저장 동작(본인 계정)은 여기서 절대 쓰지 않는다
            // — 학생 성적이 교사 개인 계정에 저장되는 일을 막는다(2026-11-21)
            <p className="pro-note">학생 가채점 원점수 입력은 학생별 입력권과 함께 따로 엽니다. 저장한 리포트와 담은 학교는 아래에서 볼 수 있습니다.</p>
          )}
          {canInput && status && stage === "provisional" && proCsat && (
            // 개인용과 같은 원점수 양식. 저장은 이 학생의 pro.score.create(stage provisional)로만 간다(submitStudentProvisional)
            <ProvisionalForm
              examLabel={title}
              idem={crypto.randomUUID()}
              submit={submitStudentProvisional}
              subject={student.display_name}
              hidden={{ org_id: svc.org_id, student_id: student.student_id, entry_version: String(status.entry_version) }}
            />
          )}
          {canInput && status && stage !== "provisional" && stage && (
            <ScoreForm
              examLabel={title}
              kicker={stage === "final" ? "성적 입력 · 수능 실채점" : "성적 입력"}
              banner={stage === "final" ? "실채점 성적을 저장하면 리포트가 실채점 기준으로 만들어집니다. 가채점 리포트는 실채점이 열리면 볼 수 없습니다." : undefined}
              idem={crypto.randomUUID()}
              defaults={{}}
              submit={submitStudentScores}
              showSecondLanguage={stage === "final"}
              standardTable={stage === "final" ? finalStandardTable(EXAM.exam_id, EXAM.pack_version) : null}
              selfCorrection={selfCorr}
              subject={student.display_name}
              hidden={{ org_id: svc.org_id, student_id: student.student_id, entry_version: String(status.entry_version), stage }}
            />
          )}
          {canCorrect && status && stage && (
            <ProCorrection subject={student.display_name}>
              <ScoreForm
                examLabel={title}
                kicker="성적 정정 · 수능 실채점"
                banner="정정한 성적으로 리포트가 새로 만들어집니다. 이번 정정 뒤에는 다시 정정할 수 없습니다."
                idem={crypto.randomUUID()}
                defaults={{}}
                submit={submitStudentScores}
                showSecondLanguage
                standardTable={finalStandardTable(EXAM.exam_id, EXAM.pack_version)}
                selfCorrection="correcting"
                subject={student.display_name}
                hidden={{ org_id: svc.org_id, student_id: student.student_id, entry_version: String(status.entry_version), stage }}
              />
            </ProCorrection>
          )}
          {status && !stageOpen && stageSt && (
            <p className="pro-note">
              {stageSt.stage === "final" && stageSt.stage_state === "not_open"
                ? <><b>수능 성적표 입력은 {stageSt.opens_at ? seoulDateTime(stageSt.opens_at) : "성적표 배부 3일 뒤"}부터 열립니다.</b> 그 전까지는 가채점으로 예상 위치를 확인해 주세요.</>
                : stageSt.stage === "provisional" && stageSt.stage_state === "not_open"
                  ? <><b>수능 가채점 입력은 {stageSt.opens_at ? seoulDateTime(stageSt.opens_at) : "11월 23일"}부터 열립니다.</b></>
                  : "이 시험 단계는 지금 성적을 입력할 수 있는 기간이 아닙니다."}
            </p>
          )}
          {!canInput && status && status.initial_remaining === 0 && !shown && (
            <p className="pro-note">이 학생은 입력 1회를 사용했습니다. 리포트가 아직 없다면 잠시 뒤 다시 열어 주세요.</p>
          )}
          {svc.role === "org_admin" && status && status.initial_remaining > 0 && <p className="pro-note">성적 입력은 담당 교사가 합니다.</p>}
        </section>
        {/* 2026-12-17 서버 dep_pro_r117(하태성 님 결정): 학생 대학별 내신 — 개인용 2페이지와 같은 학교 카드 격자, 학교당 한 칸 */}
        {stage === "final" && stageOpen && status && (svc.role === "teacher" || svc.role === "org_admin") && !student.archived && src.schoolRecords && (
          <div className="rp">
            <Suspense fallback={<BookLoading compact text="대학별 내신 입력 정보를 불러오고 있습니다." />}>
              <SchoolRecords
                read={(id) => src.schoolRecords!(caller, srOrg, srStudent, EXAM.exam_id, EXAM.pack_version, "final", id)}
                action={saveProSchoolRecord}
                hidden={{ org_id: srOrg, student_id: srStudent }}
                picked={new Set(pickedList)}
                focus={typeof sp.sr === "string" ? sp.sr.slice(0, 40) : null}
                saved={sp.saved === "1"}
                scored={sp.scored === "1"}
                pickedExtra={proFavorites(srOrg, srStudent).then((f) => f?.ids ?? null)}
                selfHref={(extra) => proTabHref(srOrg, srStudent, "", extra)}
                resultHref={(school) => proTabHref(srOrg, srStudent, "possibilities", `university=${encodeURIComponent(school)}`)}
                where="②③"
                savedWhere="②③④"
              />
            </Suspense>
          </div>
        )}
        </>}
        {tab === "report" && !shown && (
          <section className="gate flat">
            <h2>아직 이 학생의 리포트가 없습니다</h2>
            <p>① 성적 입력에서 성적을 저장하면 리포트가 만들어지고, ③에서 담은 학교가 여기에 모입니다.</p>
            <div className="acts"><Link className="btn p" href={proTabHref(svc.org_id, student.student_id, "")}>성적 입력하기</Link></div>
          </section>
        )}

        {shown && a && (
          <section className="pro-sec" aria-labelledby="report-h">
            <div className="pro-sechd">
              <h2 id="report-h">
                리포트 <small className="pro-note">{a.exam.academic_year}학년도 {examTypeLabel(a.exam.exam_type)} 기준 {seoulDateTime(shown.created_at_utc)} 저장</small>
                {tagOf(shown) && <span className="rp-tag">{tagOf(shown)}</span>}
                {pastOf(shown) && <span className="rp-tag">지난 기록 · 읽기 전용</span>}
              </h2>
            </div>
            {pastOf(shown) && <p className="pro-note">9월 모의평가 성적 입력은 수능 가채점 전환과 함께 끝났습니다. 저장한 9월 리포트는 그대로 볼 수 있고, 고치거나 새로 입력할 수는 없습니다.</p>}
            {provisional ? (
              <>
                <ProvisionalOverallCard a={a} />
                <ProvisionalSubjectsSheet a={a} />
                {tab === "report" && <ProvisionalComboScores a={a} />}
                {tab === "report" && <ProvisionalPositionChart a={a} />}
              </>
            ) : (
              <>
                <OverallCard a={a} />
                <SubjectsSheet a={a} second={isCsatFinalOverall(a)} />
                {tab === "report" && <PositionChart a={a} />}
                {tab === "report" && <ComboScores a={a} />}
              </>
            )}
            {tab === "report" ? (
              /* 학생용(지금 인쇄 그대로)·선생님용(학교마다 상담 팁·최종 3개 선택 가이드, 2026-11-22 대표님 결정) */
              <div className="pro-sechd">
                <Link className="btn" href={printHref}>학생용 리포트 인쇄·PDF</Link>
                <Link className="btn" href={`${printHref}&view=teacher`}>선생님용 리포트 인쇄·PDF</Link>
              </div>
            ) : (
              <div className="pro-sechd">
                <Link className="btn p" href={proTabHref(svc.org_id, student.student_id, "favorable")}>② 유리한 대학 찾기로</Link>
                <Link className="btn" href={proTabHref(svc.org_id, student.student_id, "report")}>④ 정시 리포트 보기</Link>
              </div>
            )}
          </section>
        )}

        {/* 유리한 대학 찾기 목록은 ② 탭으로 옮겼다(2026-11-23) */}
        {tab === "report" && shown && guide && (
          <section className="pro-sec" aria-labelledby="guide-h">
            <h2 id="guide-h">최종 3개 선택 가이드 <small className="pro-note">가·나·다군 하나씩 고를 때</small></h2>
            <ChoiceGuideView g={guide} />
          </section>
        )}

        {tab === "report" && shown && csatJudged && (
          <section className="pro-sec" aria-labelledby="picked-h">
            <h2 id="picked-h">담은 학교 <small className="pro-note">줄 아래 &lsquo;상담 팁&rsquo;을 펼치면 학교별 안내가 보입니다</small></h2>
            {COUNSEL_LATE in years && <p className="pro-note">상담 팁의 지난 학년도 자료를 불러오는 중입니다. 잠시 뒤 다시 열면 보입니다.</p>}
            <CounselPicked schools={counsel} missing={pickedList.filter((id) => !known.has(id))} fields={(svc.role === "teacher" || svc.role === "org_admin") && !student.archived ? { org_id: svc.org_id, student_id: student.student_id, report_id: shown.report_id } : null} />
            {/* 2026-12-14 하태성 님 지적: 3·5페이지 상세의 연도별 근거·과거 입결 표가 리포트에 없었다. 개인용 리포트와 같은 학교별 상세 */}
            {pub?.overall && (
              <CsatPickedDetails
                items={pickedList.map((id) => ({ offering: known.get(id) ?? moreOfferings.get(id) ?? null, offering_id: id, entry: shown.published_result.shortlist![id], assessment: shown.published_result.analyses?.[id] ?? null }))}
                bands={detailBands}
                a={pub.overall}
                min={detailMin}
                srBase={proTabHref(svc.org_id, student.student_id, "")}
                limits={limitsOf(pickedList)}
                restrict
              />
            )}
          </section>
        )}

        {tab === "report" && shown && !csatJudged && (
          <section className="pro-sec" aria-labelledby="picked-h">
            <h2 id="picked-h">담은 학교</h2>
            <PickedList shortlist={shown.published_result.shortlist ?? {}} analyses={shown.published_result.analyses ?? {}} names={names} reasons={shown.counseling_reasons ?? []} fields={(svc.role === "teacher" || svc.role === "org_admin") && !student.archived ? { org_id: svc.org_id, student_id: student.student_id, report_id: shown.report_id } : null} />
          </section>
        )}

        {tab === "" && reports.length > 0 && (
          <section className="pro-sec" aria-labelledby="hist-h">
            <h2 id="hist-h">저장한 리포트</h2>
            <ul className="pro-hist">
              {/* 같은 리포트의 판(저장·판정 계산마다 오른다)은 한 줄로(2026-11-23: 가채점 저장 직후 같은 시각 줄이 두 번 보였다).
                  '열기'는 리포트 번호로만 열고, 목록은 최신 판이 먼저 온다 */}
              {reports.filter((r, i) => reports.findIndex((x) => x.report_id === r.report_id) === i).map((r) => (
                <li key={r.report_id}>
                  <span>
                    <span className="num">{seoulDateTime(r.created_at_utc)}</span> 저장 · {r.stage === "provisional" ? "수능 가채점" : r.stage === "final" ? "수능 실채점" : "9월 모의평가"}
                    {tagOf(r) && <span className="rp-tag">{tagOf(r)}</span>}
                    {pastOf(r) && <span className="rp-tag">지난 기록</span>}
                  </span>
                  {shown?.report_id === r.report_id ? (
                    <span className="cur">보는 중</span>
                  ) : (
                    <Link className="btn" href={`${self}&report=${encodeURIComponent(r.report_id)}`}>열기</Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {/* '추가한 날'은 뺀다(2026-11-13 최종관리자 결정). 학생 번호는 고객센터 문의용으로만 작게 남긴다 */}
        <p className="pro-note pro-sid">학생 번호 {student.student_id} (고객센터에 문의할 때 알려 주세요)</p>
      </div>
    </>
  );
}

function NotFound({ back }: { back: ReactNode }) {
  return (
    <div className="wrap pg-body">
      <section className="gate flat">
        <h2>학생을 찾을 수 없습니다</h2>
        <p>담당이 아니거나 다른 기관의 학생이면 열리지 않습니다.</p>
        <div className="acts">{back}</div>
      </section>
    </div>
  );
}
