import { proBookmarkRemoveEnabled } from "@/lib/exam";
import { p34Updating } from "@/lib/p34-maintenance";
import { P34MaintenanceNotice } from "@/components/p34-maintenance-notice";
import type { Metadata } from "next";
import { RESULT_ROBOTS } from "@/lib/crawl-policy";
import { Suspense } from "react";
import Link from "@/components/link";
import { ConnectionNotice } from "@/components/connection-notice";
import { PageHead } from "@/components/page-head";
import { ProScopeProvider } from "@/components/pro-scope";
import { ProvisionalPendingGate } from "@/components/provisional-pending";
import { ScoreBasis } from "@/components/score-basis";
import { StreamTray } from "@/components/shortlist-tray-stream";
import { getCaller, source } from "@/lib/api";
import { proCsatEnabled } from "@/lib/exam";
import { csatView } from "@/lib/provisional-view";
import { csatFinalOnly, csatJudged } from "@/lib/report-pure";
import { proFavorites } from "@/lib/pro-favorites";
import { loadProStudent, proP4, proTabHref } from "@/lib/pro-p4";
import { page } from "@/lib/routes";
import { CsatGroups } from "../../../../admissions/favorable/csat-groups";
import { CsatCandidates } from "../../../../admissions/favorable/csat-candidates";
import { CampusRecommendationPanel } from "../../../../admissions/favorable/campus-recommendation-panel";
import { FinalWildcardDeck } from "../../../../admissions/favorable/final-wildcards";
import { CAMPUS_RULES, currentCampusRecommendation, proCampusRefind } from "@/lib/p4-campus-recommendation.dto";
import { autoFindCandidates, findCandidates } from "../../../actions";
import { ActionButton } from "../../../action-button";
import { agreeFinalCampus } from "@/lib/final-campus-agreement";
import { personalFinalCampus501 } from "@/lib/personal-w1-501.server";
import { AutoFind } from "../../../auto-find";
import { StudentBar, StudentTabs } from "../student-frame";
import "../../../../admissions/favorable/favorable.css";
import "../../../pro.css";

export const metadata: Metadata = { robots: RESULT_ROBOTS, title: "유리한 대학 찾기 · 정시터치 전문가용" };
export const dynamic = "force-dynamic";

/*
  전문가용 ② — 개인용 3페이지(유리한 대학 찾기)의 수능 가채점 화면과 같은 목록(대학 → 계열 → 학과, 안정~상향, 별표).
  자료는 학생 리포트의 유리한 대학 찾기 결과(pro.candidates, 성적 저장 때 자동 1회). 담기는 ③에서 한다(개인용과 같다).
*/
export default async function Page({ params, searchParams }: { params: Promise<{ studentId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { studentId } = await params;
  const sp = await searchParams;
  const orgParam = typeof sp.org === "string" ? sp.org : "";
  const route = page("PAGE-04"), p3 = page("PAGE-03");
  const head = (
    <PageHead
      kicker="전문가용"
      title={route.label}
      desc="전체 성적에서 출발해 환산에 유리한 학교를 찾고, 학교 안에서 학과마다 지원 범위를 따로 확인하세요."
      side={<Link prefetch={false} className="btn" href={proTabHref(orgParam, studentId, "possibilities")}>전국 대학·학과 보기</Link>}
    />
  );
  if (await p34Updating(sp)) return <>{head}<P34MaintenanceNotice /></>;
  const caller = await getCaller();
  const got = await loadProStudent(caller, orgParam, studentId);
  if (got.kind === "connection") return <>{head}<ConnectionNotice e={got.error} /></>;
  if (got.kind !== "ok") return <>{head}<div className="wrap pg-body"><section className="gate flat"><h2>학생을 찾을 수 없습니다</h2><p>학생 목록에서 다시 골라 주세요.</p><div className="acts"><Link className="btn" href={`/pro?org=${encodeURIComponent(orgParam)}`}>학생 목록</Link></div></section></div></>;
  const v = got.view;
  const frame = (
    <>
      <StudentBar student={v.student} orgName={v.org.org_name} />
      <StudentTabs orgId={v.svc.org_id} studentId={v.student.student_id} active="favorable" />
      {head}
    </>
  );
  const report = v.report;
  if (!report || !v.shown) {
    return (
      <>
        {frame}
        <div className="wrap pg-body fv">
          <ScoreBasis overall={null} emptyText="유리한 대학 찾기는 저장한 성적으로 계산합니다." />
          <section className="gate flat">
            <h2>성적 입력 뒤 유리한 학교 찾기</h2>
            <p>① 성적 입력에서 이 학생의 성적을 먼저 저장해 주세요. 성적 없이 대학·학과를 둘러보려면 {p3.label}에서 검색하세요.</p>
            <div className="acts">
              <Link className="btn p" href={proTabHref(v.svc.org_id, v.student.student_id, "")}>성적 입력하기</Link>
            </div>
          </section>
        </div>
      </>
    );
  }
  // 2026-12-10: 실채점(12-14부터)도 개인용 3페이지와 같이 학교별 수능 판정(source g) 목록을 그린다. 가채점일 때만 그려 실채점이면 빈 안내만 나오던 것
  const final = csatFinalOnly(report);
  const csat = csatJudged(report) ? csatView(report.candidates, !final) : { universities: [], outsideBand: 0, judged: 0 };
  const favs = (await proFavorites(v.svc.org_id, v.student.student_id))?.ids ?? null;
  // 실채점 캠퍼스 추천(서버 dep_pro_r79). 없으면(옛 리포트·가채점) 기존 도전·핵심·여유 목록
  // 2026-12-17 규칙 6(dep_pro_r125): 옛 판 저장본은 카드 보류(다시 찾기), 응답 안 어긋난 학과는 뺀다
  // 2026-12-19 서버 dep_pro_r148·판정판 eq15(전문가용=개인용): 실채점이면 개신 카드 덧붙임 행(p3_members)도 개인용과 같은 규칙으로 합친다
  const rawCampus = final ? currentCampusRecommendation(report.candidates?.campus_recommendation, true) : null;
  // 2026-12-18 하태성 님 결정: 개인용과 같은 명부로 자동 추천 제외·최종 미모집 빼기·모집 인원 문구(personalCampus)
  const agreed = final ? agreeFinalCampus(report, rawCampus) : null;
  // 2026-12-19: W1 501행 이중 차단·수업지 안내도 개인용과 같게(personalFinalCampus501 안에서 personalCampus 를 거친다)
  const { campus, notes } = agreed ? await personalFinalCampus501(report, agreed) : { campus: agreed, notes: {} as Record<string, string> };
  const refind = final && !campus && v.canEdit && proCsatEnabled() && !!report.candidates?.reference_threshold_summary;
  // 2026-12-14 서버 dep_pro_r84·r85: 고르는 규칙이 바뀌기 전에 저장된 결과(rules 판이 옛것)는 담당 교사가 열 때 한 번 다시 찾는다
  // (최상위권 범위 넓히기, 위쪽 경계가 빈 판정 제외). 다시 찾기는 판마다 한 번(같은 판에서 되풀이하지 않는다)
  // 2026-12-16 담당자 회신28 후속 09-1~4: no_match·unavailable 옛 판도 다시 찾고(unavailable 은 옛 추천·카드 감춤), 읽기 전용이면 옛 판 추천·카드를 보이지 않는다
  const stale = proCampusRefind(rawCampus, { final, canEdit: v.canEdit, enabled: proCsatEnabled() });
  const refindWide = stale.refind;
  const finalWild = stale.hideOld ? null : campus?.wildcards ?? null;
  const staleNotice = (
    <section className="gate flat">
      <h2>추천 규칙이 바뀌어 다시 찾아야 합니다</h2>
      <p>{v.canEdit ? "다시 찾지 못했습니다. 화면을 새로 고치거나 잠시 뒤 다시 열어 주세요." : "담당 교사가 이 학생 화면을 열면 새 규칙으로 다시 찾습니다."}</p>
      {v.canEdit && proCsatEnabled() && (
        <ActionButton act={findCandidates} primary label="다시 찾기" busy="찾는 중…" fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }} />
      )}
    </section>
  );
  const lists = (
    <section className="fv-main fv-refmode" aria-label="유리한 대학">
      <CsatCandidates pointBased={!final} final={final} c={report.candidates} favs={favs} p3Label={p3.label} allHref={(st) => proTabHref(orgParam, studentId, "possibilities", `st=${st}`)} />
      <CsatGroups pointBased={!final} universities={csat.universities} favs={favs} outsideBand={csat.outsideBand} p3Label={p3.label} />
    </section>
  );
  const known = csat.universities.flatMap((u) => u.fields.flatMap((f) => f.items.map((x) => x.offering)));
  const scope = { org_id: v.svc.org_id, student_id: v.student.student_id, report_id: v.shown.report_id, can_remove: proBookmarkRemoveEnabled() };
  const tray = { other: proTabHref(v.svc.org_id, v.student.student_id, "possibilities"), report: proTabHref(v.svc.org_id, v.student.student_id, "report"), reportLabel: "정시 리포트에서 정리" };
  return (
    <>
      {frame}
      <ProScopeProvider scope={scope}>
        <div className="wrap pg-body fv">
          <ScoreBasis overall={report.overall} emptyText="" />
          {campus && stale.hideOld && !refindWide ? (
            staleNotice
          ) : campus && refindWide ? (
            <AutoFind key={`${v.student.student_id}:${v.shown.profile_id}:rules`} act={autoFindCandidates} keySuffix={`:rules${CAMPUS_RULES}`} fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }}>
              {stale.hideOld ? staleNotice : (
                <section className="fv-main fv-refmode" aria-label="유리한 대학">
                  <CampusRecommendationPanel notes={notes} value={campus} catalogHref={proTabHref(orgParam, studentId, "possibilities")} favs={favs} final prefetch={false} />
                </section>
              )}
            </AutoFind>
          ) : campus ? (
            // 2026-12-14 서버 dep_pro_r79: 개인용과 같은 실채점 캠퍼스 추천·와일드카드(비장의 한 수)
            <div className={finalWild ? "fv-grid" : undefined}>
              <section className="fv-main fv-refmode" aria-label="유리한 대학">
                <CampusRecommendationPanel notes={notes} value={campus} catalogHref={proTabHref(orgParam, studentId, "possibilities")} favs={favs} final prefetch={false} />
              </section>
              {finalWild && (
                <aside className="fv-side" aria-label="와일드카드">
                  <FinalWildcardDeck notes={notes} value={finalWild} favs={favs} />
                </aside>
              )}
            </div>
          ) : csat.universities.length > 0 ? (
            refind ? (
              // 실채점 결과가 캠퍼스 추천 이전(dep_pro_r79 전)에 만들어졌으면 담당 교사가 열 때 한 번 다시 찾는다
              <AutoFind key={`${v.student.student_id}:${v.shown.profile_id}:campus`} act={autoFindCandidates} keySuffix=":campus" fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }}>
                {lists}
              </AutoFind>
            ) : lists
          ) : (
            <>
              {/* 성적 저장 때 자동으로 한 번 찾는다. 결과가 없을 때만 찾기 버튼(담당 교사) */}
              {/* 2026-11-24: 대학 찾기 결과(판정 요약)가 아예 없으면(저장 때 찾기 실패 — 전체 위치 판은 빈 후보 칸만 가진다) 열 때 한 번 자동으로 찾는다 */}
              {v.canEdit && csatJudged(report) && proCsatEnabled() && !report.candidates?.reference_threshold_summary ? (
                <AutoFind key={`${v.student.student_id}:${v.shown.profile_id}`} act={autoFindCandidates} fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }}>
                  <div className="pro-sechd">
                    <ActionButton act={findCandidates} primary label="이 학생에게 유리한 대학 찾기" busy="찾는 중…" fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }} />
                  </div>
                  <ProvisionalPendingGate final={final} catalogHref={proTabHref(v.svc.org_id, v.student.student_id, "possibilities")} />
                </AutoFind>
              ) : (
                <>
                  {v.canEdit && csatJudged(report) && proCsatEnabled() && (
                    <div className="pro-sechd">
                      <ActionButton act={findCandidates} primary label="이 학생에게 유리한 대학 찾기" busy="찾는 중…" fields={{ org_id: v.svc.org_id, student_id: v.student.student_id, profile_id: v.shown.profile_id, profile_version: v.shown.profile_id, idem: crypto.randomUUID() }} />
                    </div>
                  )}
                  <ProvisionalPendingGate final={final} catalogHref={proTabHref(v.svc.org_id, v.student.student_id, "possibilities")} />
                </>
              )}
            </>
          )}
        </div>
        <Suspense fallback={null}>
          <StreamTray judged report={report} known={known} src={source()} caller={caller} other="PAGE-03" links={tray} fetchMissing={(ids) => proP4(caller, v, { offering_ids: ids.slice(0, 30) }).then((r) => r.search?.items ?? [])} />
        </Suspense>
      </ProScopeProvider>
    </>
  );
}
