import { personalPage } from "./personal-page";
import { donggukCampusFix } from "@/lib/dongguk-campus";
import { outsideSearch as outside } from "@/lib/personal-access";
import { limited, limitedP4 } from "@/lib/personal-restrictions.server";
import { isCsatHeld } from "@/lib/csat-held";
import { movedOut, regionBesideCampus, regionList, regionValue, shownRegion } from "@/lib/teaching-region";
import { parseRegionCursor, regionAdjust, type RegionFetch } from "./region-adjust";
import { teachingSite, TEACHING_PROVISIONAL_NOTE } from "@/lib/teaching-site";
import { CSAT_COMBO_HELP } from "@/lib/csat-combo";
import { isProvisionalOverall } from "@/lib/dto";
import { personalCsatPoint } from "@/lib/personal-csat-point";
import { isConfirmedIneligible } from "@/lib/candidate-eligibility";
import { StarButton } from "@/components/star-button";
import { FAVORITE_LIMIT, myFavorites, type Favorites } from "@/lib/favorites";
import { FieldTag } from "@/components/field-tag";
import { ConnectionNotice } from "@/components/connection-notice";
import Form from "next/form";
import Link from "@/components/link";
import { MemberMark } from "@/components/member-mark";
import { PaidGate } from "@/components/paid-gate";
import { AccessDenied, ConnectionError, type Caller, type JungsiSource } from "@/lib/api";
import type { CatalogSearchDto, OfferingDto, OverallAnalysisDto, ReferenceBandDto, ReportDto } from "@/lib/dto";
import { SCAN_EMPTY_HOPS, SCAN_PAGES, STATUS_KEYS, statusKeyOf, statusLabel, toggleStatus, type StatusKey } from "@/lib/status-filter";
import { SCHOOL_RECORD_REQUIRED } from "@/lib/csat-conditions";
/** 서버 훑기에서는 모두 'none'(판정 없음)인 화면 열쇠. 일부만 고르면 화면에서 다시 거른다 */
const NO_BAND_KEYS: readonly string[] = ["none", "ineligible", "record"];
const noBandSplit = (st: readonly string[]) => { const n = NO_BAND_KEYS.filter((k) => st.includes(k)).length; return n > 0 && n < NO_BAND_KEYS.length; };
import { Suspense } from "react";
import { asOfDate } from "@/lib/format";
import { REGIONS } from "@/lib/regions";
import { csatJudged, provisionalBands, provisionalScan, settleAnalyses, startMine, withSchoolDisplay } from "@/lib/report-ops";
import { csatNoJudgmentView } from "@/lib/csat-conditions";
import type { CsatMinimum } from "@/lib/dto";
import { ProvisionalPendingNote } from "@/components/provisional-pending";
import { InaccurateNotice } from "@/components/inaccurate-notice";
import { inaccurateSeen } from "@/lib/report-ref";
import { csatFinalOnly } from "@/lib/report-pure";
import { memberName } from "@/lib/member-name";
import { viewPath } from "@/lib/content-view";
import { page, type PageRoute } from "@/lib/routes";
import { ItemShell } from "./item-shell";
import { PrefetchLater, PrefetchLink } from "@/components/prefetch-later";
import { expandUniversityQuery } from "../../../lib/university-alias";
import { REGIONAL_DOCTOR_NOTICE, REGIONAL_DOCTOR_TAG, isRegionalDoctor } from "@/lib/regional-doctor";
import { MineBasis, MineCells, MineConds, MineDetail, MineLegend, MineTray, cellOf } from "./mine-parts";
import { cursorAt, cursorIndex, GROUPS, groupList, groupValue, hrefWith, LIMIT, parseQuery, skipEmptyPages, toSearch, type CatalogDestination, type Query, YEAR } from "./query";
import "./possibilities.css";

/**
 * 전문가용 학생 탭 ③(2026-11-23 대표님 결정: 개인용 4페이지와 완벽하게 같게). 같은 화면 코드를 쓰고 자료만 그 학생 것으로 바꾼다.
 * - 리포트·별표: 그 학생의 리포트(담은 학교 포함)·학생별 즐겨찾기
 * - 검색·판정: 선생님 계정은 개인용 검색(이용권 회원 전용)을 쓸 수 없어 전문가용 서버가 검색과 학교별 판정을 함께 한다(dep_pro_r28)
 * - 별표·담기·펼친 상세 버튼은 페이지가 감싼 ProScopeProvider 로 학생 쪽에 저장된다
 */
/** 2026-12-16: 서버(dep_r141·dep_pro_r111)가 쪽을 나눌 때와 같은 기준 — 이름 앞 '국립'을 빼고 견줌(국립부경대는 백석대 다음·부산대 앞) */
export function uniSortName(n: string): string {
  return n.replace(/^국립/, "");
}

export interface ProBrowse {
  path: string;
  params: Record<string, string>;
  report: ReportDto | null;
  favorites: Favorites | null;
  search: (q: { university_q?: string; department_q?: string; region?: string; group?: string; cursor?: string; offset?: string }) => Promise<{ search: CatalogSearchDto<OfferingDto> | null; bands: Record<string, ReferenceBandDto>; failed: string | null; min: Record<string, CsatMinimum>; display?: NonNullable<OverallAnalysisDto["provisional_school_display"]> }>;
  byIds: (ids: string[]) => Promise<{ bands: Record<string, ReferenceBandDto>; min: Record<string, CsatMinimum>; display?: NonNullable<OverallAnalysisDto["provisional_school_display"]> }>;
  /** 지원가능성 필터(서버 dep_pro_r38) */
  scan: (q: { codes: string[]; after?: string; limit: number; region?: string; group?: string }) => Promise<{ search: CatalogSearchDto<OfferingDto> | null; bands: Record<string, ReferenceBandDto>; failed: string | null; min: Record<string, CsatMinimum>; display?: NonNullable<OverallAnalysisDto["provisional_school_display"]> }>;
  /** 띠의 이름·군(담은 곳이 지금 목록에 없을 때) */
  /** 담은 곳(이 화면 밖 모집단위). 2026-11-28: 목록 판정과 함께 받으려고 약속(Promise)으로도 받는다 */
  picked: OfferingDto[] | Promise<OfferingDto[]>;
  tray: { other: string; report: string; reportLabel?: string };
  /** 학생 ① 주소('내신 입력하기' 연결, 2026-12-17) */
  srBase?: string;
}

export async function CatalogBrowse({ src, caller, sp, route, features, catalogView = false, pro }: {
  src: JungsiSource;
  caller: Caller;
  sp: Parameters<typeof parseQuery>[0];
  route: PageRoute;
  features: string[];
  catalogView?: boolean;
  pro?: ProBrowse;
}) {
  const cur = parseQuery(sp);
  const destination: CatalogDestination = pro ? { path: pro.path, catalogView: false, params: pro.params } : { path: route.path, catalogView };
  const link = (patch: Partial<Query>) => hrefWith(cur, patch, destination);
  // 검색과 내 리포트를 함께 보내고, 보이는 모집단위의 분석까지 끝낸 뒤 목록을 한 번에 그린다
  // (2026-11-21 대표님 지적: '아직 내 성적으로 분석하지 않았습니다' 띠·'분석 대기'·'불러오는 중' 칸이 고객에게 보이면 안 된다).
  // 그동안은 page.tsx 의 Suspense 가 책 넘김 대기 화면을 보인다. 화면을 열 때·다음 30개·검색 때 모두 같다.
  // 분석이 없는 곳만 계산하고(이미 분석한 곳은 다시 계산하지 않음), 옛 자료판 분석은 다시 확인한 뒤 보인다(report-ops settleAnalyses).
  // 펼친 모집행의 2027 모집 정보·발행 기준은 화면에서 펼친 뒤 따로 받는다(item-shell.tsx · extras-actions.ts)
  // 리포트 번호 힌트가 있으면 리포트 읽기를 검색과 함께 먼저 보내고, 입력 상태는 검색 뒤에 보낸다(동시 2건 유지, 2026-11-18)
  // 즐겨찾기(별표)는 본체 DB 에서 따로 읽는다(서비스 API 와 별개). '즐겨찾기만 보기'에서는 검색 대신 별표한 모집단위를 보인다
  const favoring = pro ? Promise.resolve(pro.favorites) : myFavorites();
  // 전문가용: 검색과 판정을 한 번에 받는다(즐겨찾기만 보기는 별표 사본 + 번호로 판정)
  let proBands: Record<string, ReferenceBandDto> | null = null;
  let proMin: Record<string, CsatMinimum> = {};
  let proDisplay: NonNullable<OverallAnalysisDto["provisional_school_display"]> = {};
  // 필터로 다음 쪽을 이어 받을 때 쪽마다 받은 판정(전문가용 검색은 검색과 판정을 함께 준다)
  const proPageDetails = new WeakMap<object, Pick<Awaited<ReturnType<ProBrowse["search"]>>, "bands" | "min" | "display">>();
  let proFailed: string | null = null;
  // 서버는 한 번에 훑는 범위가 정해져 있어, 조건에 맞는 행이 뒤쪽에 있으면 빈 쪽과 다음 커서만 준다(예: 지역=제주).
  // 빈 쪽을 '결과 없음'으로 보이지 않도록 다음 커서를 몇 번까지 대신 따라간다(2026-11-19 운영 확인)
  // 검색 목록(필터·즐겨찾기 없음, 검색어·지역·군은 있어도 됨): 서버가 맞는 수를 주고 offset 으로 아무 쪽이나 연다
  // (전체 목록 dep_r63, 검색 dep_r64 — 대표님 요청 11-27 '검색할 때도 숫자 쪽')
  const plainList = !pro && !cur.fav && !cur.st;
  // 2026-12-16 서버 dep_pro_r101: 전문가용 ③ 검색도 개인용과 같은 지금 공개 카탈로그·offset(첫 쪽은 맞는 수가 없어 offset=0 을 보낸다)
  const proPlain = !!pro && !cur.fav && !cur.st;
  // 쪽 번호(pg:N)를 서버 offset 으로 여는 목록(개인용·전문가용)
  const listPaged = plainList || proPlain;
  // 2026-11-28 대표님 승인(4페이지 처음 열기 속도): 지원가능성 필터로 전국 판정 훑기를 하는 화면은 검색 결과를 목록에 쓰지 않는다.
  // 계정당 동시 2건이라 예전 순서(리포트+검색 → 성적 상태 → 훑기)는 줄이 길었다(운영 3.7초).
  // 이 화면만 (리포트+성적 상태) → (훑기+검색) 순서로 보낸다. 훑기 요청은 아래 쪽 번호 방식 분기와 같은 값으로 미리 만든다
  const scanFirst = !pro && !!cur.st && !cur.fav && !cur.university_q && !cur.department_q;
  const SCAN_STAGES = ["stable", "downward", "target", "aspirational", "upward", "challenge", "outside"];
  const scanCodes = cur.st ? [...new Set(cur.st.flatMap((k) => (SCAN_STAGES.includes(k) ? [k] : NO_BAND_KEYS.includes(k) ? ["none"] : [])))] : [];
  const scanPageMode = scanFirst && !cur.region && !!cur.st && !noBandSplit(cur.st) && scanCodes.length > 0;
  const scanPageNo = cur.cursor?.startsWith("sp:") ? Math.max(1, Math.min(10000, Number.parseInt(cur.cursor.slice(3), 10) || 1)) : 1;
  const scanReq = { codes: scanCodes, offset: (scanPageNo - 1) * LIMIT, limit: LIMIT, ...(cur.region ? { region: cur.region } : {}), ...(cur.group ? { group: cur.group } : {}) };
  const mineFirst = scanFirst ? startMine(src, caller, Promise.resolve()) : null;
  const earlyScan = scanPageMode && mineFirst
    ? mineFirst.then((m) => (m.ok && m.report && csatJudged(m.report) ? provisionalScan(src, caller, m.report, scanReq).then((got) => ({ report: m.report!, got })) : null)).catch(() => null)
    : null;
  const plainPage = cur.cursor?.startsWith("pg:") ? Math.max(1, Math.min(10000, Number.parseInt(cur.cursor.slice(3), 10) || 1)) : 1;
  // 서버가 준 커서(맞는 수가 오지 않아 '다음 30개'로 내려간 경우)는 그대로 보낸다. 화면 커서(st:·sp:·pg:·rg:)는 서버에 보내지 않는다
  const serverCursor = cur.cursor && !/^(st|sp|pg|rg):/.test(cur.cursor) ? cur.cursor : undefined;
  const searching = cur.fav
    ? favoring.then((f) => favoriteResult(f, cur))
    : pro
    ? pro.search({ university_q: expandUniversityQuery(cur.university_q), department_q: cur.department_q, region: cur.region, group: cur.group, ...(serverCursor ? { cursor: serverCursor } : proPlain ? { offset: String((plainPage - 1) * LIMIT) } : {}) }).then((r) => {
      proBands = r.bands;
      proMin = r.min;
      proDisplay = r.display ?? {};
      proFailed = r.failed;
      return r.search ?? { status: "ready" as const, reason_code: null, items: [], matching_offering_count: null, matching_school_count: null, catalog_version: null, as_of: null, next_cursor: null };
    })
    // 서버 지원가능성 필터의 다음 쪽(st:…)은 검색 커서가 아니다 — 검색은 첫 쪽(건수·기준일)만 받는다
    // 2026-11-27: 필터 쪽 번호(sp:N)도 검색 커서가 아니다 — 그대로 보내면 서버가 400 으로 거절했다
    // 조건 없는 전체 목록의 쪽 번호(pg:N)는 서버 offset 으로 바로 그 쪽을 받는다(서버 dep_r63, 대표님 요청 11-27)
    : plainList && cur.cursor?.startsWith("pg:")
    ? skipEmptyPages(src, caller, { ...toSearch({ ...cur, cursor: undefined }), offset: (plainPage - 1) * LIMIT })
    : scanFirst && mineFirst
    // 필터 화면: 리포트·성적 상태를 받은 뒤 훑기와 함께 보낸다(위 scanFirst)
    ? mineFirst.then(() => skipEmptyPages(src, caller, toSearch({ ...cur, cursor: undefined })))
    : skipEmptyPages(src, caller, toSearch(cur.cursor?.startsWith("st:") || cur.cursor?.startsWith("sp:") || cur.cursor?.startsWith("pg:") || cur.cursor?.startsWith("rg:") ? { ...cur, cursor: undefined } : cur));
  searching.catch(() => {}); // 아래 try 가 같은 약속을 기다려 처리한다
  const mine = pro ? searching.then(() => ({ ok: true as const, report: pro.report })) : mineFirst ?? startMine(src, caller, searching);
  let res: CatalogSearchDto<OfferingDto>;
  try {
    res = await searching;
  } catch (e) {
    if (e instanceof ConnectionError) return <ConnectionNotice e={e} />;
    if (e instanceof AccessDenied) return <PaidGate kind={e.status === 401 ? "login" : "paid"} route={route} features={features} />;
    // 커서가 만료되거나 자료판이 바뀌면 같은 검색 조건으로 처음부터 이어간다.
    if (e instanceof Error && e.message.includes("invalid_cursor")) {
      return (
        <>

          <div className="wrap pg-body ps">
            <section className="gate flat">
              <h2>다음 목록을 여는 시간이 지났습니다</h2>
              <p>검색 결과의 다음 쪽은 잠시 동안만 열 수 있습니다. 같은 조건으로 처음부터 다시 보입니다.</p>
              <div className="acts"><Link className="btn p" href={link({ cursor: undefined, open: undefined })}>처음부터 다시 보기</Link></div>
            </section>
          </div>
        </>
      );
    }
    throw e;
  }

  // 2026-12-15 하태성 님 결정: 지역 필터를 실제 캠퍼스 시도로(서버 검색 지역은 그대로, region-adjust.ts)
  let regionPages: number | null = null;
  // 덧붙인 쪽의 줄(서버 검색 결과가 아니라 판정을 따로 받아야 한다 — 전문가용)
  let regionRows = false;
  // 덧붙인 쪽인데 학교 줄을 받지 못했다(쪽 수는 표로 셌다) — '조건에 맞는 모집단위가 없습니다' 대신 다시 열기 안내
  let regionMissing = false;
  if (plainList && !serverCursor && typeof res.matching_offering_count === "number") {
    try {
      res = await personalPage(res, plainPage, LIMIT,
        {region:cur.region, university_q:expandUniversityQuery(cur.university_q),department_q:cur.department_q,group:cur.group},
        (q) => src.searchOfferings(caller, {academic_year:YEAR,...q,limit:LIMIT}));
    } catch {
      return <section className="gate flat" role="status"><h2>지역과 모집단위를 대조하지 못했습니다</h2>
        <p>같은 자료판으로 다시 조회해 주세요.</p><Link href={link({cursor:undefined,open:undefined})}>처음부터 다시 보기</Link></section>;
    }
  } else if (!pro && plainList && cur.region && typeof res.matching_offering_count !== "number" && res.status==="ready") {
    return <section className="gate flat" role="status"><p>지역별 전체 모집단위 수를 확인할 수 없습니다. 조건을 좁혀 다시 조회해 주세요.</p></section>;
  } else if (cur.region && (pro || !cur.st)) {
    const kept = (res.items ?? []).filter((o) => !movedOut(o, cur.region));
    // 전문가용은 전문가용 검색으로 학교 줄을 받고, 빠지는 묶음도 줄을 받아 센다(아래 전문가용 필터 쪽과 같음)
    const fetchRows: RegionFetch = pro
      ? async (q) => { const r = await pro.search(q); return r.failed ? null : r.search; }
      : (q) => src.searchOfferings(caller, { academic_year: YEAR, ...q, limit: LIMIT });
    const adj = listPaged && typeof res.matching_offering_count === "number"
      ? await regionAdjust(fetchRows, pro ? "pro" : "me", { region: cur.region, university_q: expandUniversityQuery(cur.university_q), department_q: cur.department_q, group: cur.group }, { outRows: true })
      : null;
    if (adj && typeof res.matching_offering_count === "number") {
      // 서버 줄이 모두 빠지는 조합('경기'+한국외대)은 덧붙인 줄을 1쪽부터 보인다(빈 쪽 건너뛰기)
      const allOut = (pro || (!kept.length && !adj.estimate)) && Math.max(0, res.matching_offering_count - adj.outCount) === 0;
      const serverPages = allOut ? 0 : Math.ceil(res.matching_offering_count / LIMIT);
      const idx = plainPage - serverPages;
      const outSchools = allOut && adj.outRows ? new Set(adj.outRows.map((o) => `${o.university_name}|${o.campus ?? ""}`)).size : 0;
      regionRows = idx >= 1 && !adj.estimate;
      regionMissing = idx >= 1 && !!adj.estimate;
      res = {
        ...res,
        items: idx >= 1 ? adj.inRows.slice((idx - 1) * LIMIT, idx * LIMIT) : kept,
        matching_offering_count: Math.max(0, res.matching_offering_count - adj.outCount) + adj.inCount,
        matching_school_count: res.matching_school_count == null ? null : Math.max(0, res.matching_school_count - outSchools) + adj.inSchools,
        next_cursor: idx >= 1 ? null : res.next_cursor,
      };
      regionPages = Math.max(1, serverPages + Math.ceil(adj.inCount / LIMIT));
    } else res = { ...res, items: kept };
  }
  // 2026-12-18 하태성 님 결정: 서비스 제외 명부는 전문가용에도 같게
  if (res.items?.some(o => outside(o.offering_id))) {
    const kept = res.items.filter(o => !outside(o.offering_id));
    res = { ...res, items:kept, matching_offering_count: cur.fav ? kept.length : null,
      matching_school_count:cur.fav ? new Set(kept.map(o=>o.university_id)).size : null };
  }
  const items = res.items ?? [];
  const favs = await favoring; // 읽지 못하면 null — 별표를 숨긴다
  // 내 리포트를 기다린다. 받지 못하면 '확인 못 함' 칸을 30줄 그리지 않고 화면 안내 하나로 바꾼다
  const m = await mine;
  if (!m.ok) {
    if ("fatal" in m) throw m.fatal;
    if (m.error instanceof ConnectionError) return <ConnectionNotice e={m.error} reopenUnavailable />;
    return <PaidGate kind={m.error.status === 401 ? "login" : "paid"} route={route} features={features} />;
  }
  // 부정확 입력 상태(2026-11-22 대표님 결정): 분석·지원가능성 없이 안내와 정정 길만 보인다(직접 주소로 들어와도 같다)
  if (!pro && !m.report && inaccurateSeen(caller)) return <div className="wrap pg-body ps"><InaccurateNotice name={await memberName()} correctHref={`${page("PAGE-02").path}?correct=1`} back /></div>;
  // 보이는 모집단위의 분석을 채우고 옛 자료판 분석은 다시 확인한다. 끝난 뒤에 한 번에 그린다
  let report = pro ? m.report : m.report ? await settleAnalyses(src, caller, m.report, items.map((o) => o.offering_id)) : null;
  // 전문가용 검색이 답하지 못하면(연결·한도) 빈 결과 대신 차분한 안내 한 줄
  // 전문가용은 학생 성적으로 검색·판정을 함께 한다 — 성적이 없으면 먼저 입력하도록 안내한다
  if (pro && proFailed === "no_report" && !cur.fav) {
    return (
      <div className="wrap pg-body ps">
        <section className="gate flat">
          <h2>이 학생의 성적을 먼저 저장해 주세요</h2>
          <p>① 성적 입력에서 성적을 저장하면 대학·학과를 검색하고 모집단위마다 학생의 환산점수·지원가능성을 볼 수 있습니다.</p>
        </section>
      </div>
    );
  }
  if (pro && proFailed && proFailed !== "no_report" && !cur.fav) {
    return (
      <div className="wrap pg-body ps">
        <section className="gate flat">
          <h2>지금은 목록을 불러오지 못했습니다</h2>
          <p>잠시 뒤 다시 열어 주세요. 담은 학교와 즐겨찾기는 그대로 남아 있습니다. <small>(문의 번호 {proFailed})</small></p>
          <div className="acts"><Link className="btn" href={link({})}>다시 열기</Link></div>
        </section>
      </div>
    );
  }
  // 지원가능성 필터(2026-11-22): 고른 단계만 모은다. 성적이 없으면(리포트 없음) 필터를 쓰지 않는다
  let shown = items;
  let nextCursor = res.next_cursor;
  // 실제 시도로 들어오는 묶음의 덧붙인 쪽(전문가용 ③·지원가능성 필터, 2026-12-15)
  const rgCur = cur.region && !listPaged && (pro || !cur.st) ? parseRegionCursor(cur.cursor) : null;
  let scanned: number | null = null;
  // 2026-11-27 대표님 요청: '이어서 찾기' 대신 쪽 번호(1·2·3…). pages 가 있으면 아래 쪽 번호를 그린다
  let pages: { current: number; total: number; href: (n: number) => string } | null = null;
  // 수능 가채점 리포트(2026-11-23 전환): 9모 분석 요청·지원가능성 필터는 쓰지 않는다(검색·모집 정보는 그대로)
  // 학교별 수능 판정 화면(가채점·실채점)
  const provisional = csatJudged(report);
  // 수능 가채점 학교별 판정(서버 dep_r29, 2026-11-23): 보이는 모집단위만 판정을 받아 붙인다. 받지 못하면 '가채점 판정 준비 중'
  // 2026-11-27 속도: 지원가능성 필터를 서버 전국 판정(scan)으로 찾는 경우에는 필터 없는 검색 결과 30곳을 판정하지 않는다(화면에 쓰지 않는다)
  const scanWillRun = !pro && !!cur.st && !cur.fav && !cur.university_q && !cur.department_q;
  if (provisional && report && !scanWillRun) {
    if (pro) {
      const got = cur.fav || regionRows ? await pro.byIds(items.map((o) => o.offering_id)) : { bands: proBands ?? {}, min: proMin, display: proDisplay };
      report = { ...report, provisional_bands: got.bands, provisional_min: got.min, overall: withSchoolDisplay(report.overall, got.display) };
    } else {
      const got = await provisionalBands(src, caller, report, items.map((o) => o.offering_id));
      report = { ...report, report_version: got.version, provisional_bands: got.bands, provisional_min: got.min, overall: withSchoolDisplay(report.overall, got.display) };
    }
  }

  // 수능 가채점 지원가능성 필터(2026-11-23 대표님 요청: 9월과 같은 화면). 판정 단계로, 판정 없는 곳은 '판정 근거 부족'
  // 판정 없는 곳은 화면 규칙으로 '지원 조건 미충족'과 '판정 근거 부족'을 나눈다(2026-11-24: 미충족이 필터에 잡히지 않았다)
  const overallA = report?.overall ?? null;
  const pointBased = !pro && isProvisionalOverall(overallA);
  // 2026-11-24: 보류(학생부 반영·비교 기준 확인 필요)·수능 최저 사유도 서버가 판단을 마친 것이라 '준비 중' 안내를 띄우지 않는다
  // (강원대처럼 보이는 행이 모두 보류인 학교에서 '표준점수 확정 전이라 판정 안 함'으로 잘못 보였다)
  const provisionalJudged = provisional && (
    Object.keys(report?.provisional_bands ?? {}).length > 0 ||
    Object.keys(report?.overall?.provisional_school_display ?? {}).length > 0 ||
    Object.keys(report?.provisional_min ?? {}).length > 0 ||
    // 전문가용 ③은 검색과 판정을 함께 받는다(리포트에는 판정이 없다)
    (pro !== null && pro !== undefined && (Object.keys((proBands as Record<string, unknown> | null) ?? {}).length > 0 || Object.keys(proDisplay).length > 0 || Object.keys(proMin).length > 0))
  );
  // 판정 없는 곳의 수능 최저 사유(서버 2026-11-24) — 최저 미충족·갈림도 '지원 조건 미충족' 필터에 넣는다
  const minAll: Record<string, CsatMinimum> = { ...(report?.provisional_min ?? {}) };
  // 서버 v334~: 7단계를 내지 않은 모집단위의 가운데 환산점수·사유(담당자 v3, 2026-11-24)
  const dispAll: NonNullable<OverallAnalysisDto["provisional_school_display"]> = { ...(report?.overall?.provisional_school_display ?? {}) };
  // 2026-12-21 서버 dep_r208: 4페이지(개인용) 직접 조회에서만 단계가 나오는 15행. 전문가용·5페이지는 그대로
  const lim = (id: string) => catalogView && !pro ? limitedP4(id) : limited(id);
  const keyOf = (bands: Record<string, ReferenceBandDto> | undefined, id: string): StatusKey => {
    if (report && isConfirmedIneligible(report, id)) return "ineligible";
    const raw = bands?.[id];
    const band = pointBased ? personalCsatPoint(raw) : raw;
    if (band && band.score_scope!=="school_record_applied" && (lim(id)==="axis" || (lim(id)==="component" && band?.score_scope!=="csat_component"))) return "none";
    if (band && !band.held && !isCsatHeld(id)) return band.code as StatusKey;
    const display = dispAll[id];
    const rowOverall = overallA && display ? { ...overallA, provisional_school_display: { [id]: display } } : overallA;
    const v = csatNoJudgmentView(id, rowOverall, minAll[id]);
    // 2026-12-17: 내신 미입력(서버 school_record_input_required)은 '판정 준비 중'과 섞지 않는다 — 펼친 줄·필터 칩 '내신 입력 필요'
    return v && v.cls === "inel" ? "ineligible" : v?.label === SCHOOL_RECORD_REQUIRED.label ? "record" : "none";
  };
  // 서버 dep_r38 전국 필터(2026-11-24 대표님 지적: 120개만 보고 멈췄다). 대학·학과 검색어가 없고 즐겨찾기 보기가 아닐 때만
  let scanDone = false;
  let privateRegionDone = false;
  // 서버가 시간 한도 안에 전국 판정을 다 못 했으면(complete=false) '없습니다'로 단정하지 않는다(개발팀 검토 11-24)
  let scanPartial = false;
  if(!pro && cur.st && cur.region && report && provisional && !cur.fav) {
    const want = new Set<StatusKey>(cur.st);
    const base:ReportDto=report, region=cur.region;
    const byId=new Map<string,OfferingDto>();
    const allBands:Record<string,ReferenceBandDto>={...base.provisional_bands};
    const add=(o:OfferingDto)=>{
      const area=shownRegion(o);
      if(!outside(o.offering_id) && area && regionList(region).includes(area) && want.has(keyOf(allBands,o.offering_id))) byId.set(o.offering_id,o);
    };
    const fetchRows:RegionFetch = async q=>{
      const v=await src.searchOfferings(caller,{academic_year:YEAR,...q,limit:LIMIT});
      return v.status==="ready" && v.catalog_version===res.catalog_version ? v : null;
    };
    const append=async (rows:OfferingDto[])=>{
      const selected=rows.filter(o=>!outside(o.offering_id) && !movedOut(o,region));
      for(let i=0;i<selected.length;i+=100){
        const block=selected.slice(i,i+100);
        const more=await provisionalBands(src,caller,base,block.map(o=>o.offering_id));
        if(more.version!==base.report_version || Object.values(more.min).includes("unloaded"))throw new Error("changed");
        Object.assign(allBands,more.bands);Object.assign(minAll,more.min);Object.assign(dispAll,more.display);
        block.forEach(add);
      }
    };
    try {
      if(!cur.department_q && !cur.university_q){
        let after:string|undefined;
        for(let h=0;h<12;h++){
          const batch=await provisionalScan(src,caller,base,{codes:scanCodes,limit:600,region,...(cur.group?{group:cur.group}:{}),...(after?{after}:{})});
          if(!batch?.complete || (batch.next && batch.next===after)) throw new Error("partial");
          Object.assign(allBands,batch.bands); Object.assign(minAll,batch.min); Object.assign(dispAll,batch.display);
          batch.offerings.forEach(add);
          if(!batch.next)break;
          after=batch.next;
          if(h===11)throw new Error("partial");
        }
      } else {
        let step=res;
        for(let i=0;i<20;i++){
          if(step.status!=="ready" || step.catalog_version!==res.catalog_version)throw new Error("changed");
          await append(step.items ?? []);
          if(!step.next_cursor)break;
          if(i===19)throw new Error("partial");
          step=await src.searchOfferings(caller,{...toSearch(cur),cursor:step.next_cursor});
        }
      }
      const moved=await regionAdjust(fetchRows,"me-v4-"+res.catalog_version,{region,university_q:expandUniversityQuery(cur.university_q),department_q:cur.department_q,group:cur.group},{outRows:true});
      if(moved?.estimate)throw new Error("partial");
      await append(moved?.inRows??[]);
      const ordered=[...byId.values()].sort((a,b)=>uniSortName(a.university_name).localeCompare(uniSortName(b.university_name),"ko") || a.offering_id.localeCompare(b.offering_id));
      const total=Math.max(1,Math.ceil(ordered.length/LIMIT)),current=Math.min(total,scanPageNo);
      shown=ordered.slice((current-1)*LIMIT,current*LIMIT);
      const need=shown.filter(o=>!allBands[o.offering_id]?.school_score && !freeBand(allBands[o.offering_id]) && !dispAll[o.offering_id]?.central_score);
      if(need.length)await append(need);
      if(shown.some(o=>!want.has(keyOf(allBands,o.offering_id))))throw new Error("changed");
      report={...base,provisional_bands:allBands,provisional_min:minAll,overall:withSchoolDisplay(base.overall,dispAll)};
      scanned=ordered.length;nextCursor=null;scanDone=true;privateRegionDone=true;
      pages=total>1?{total,current,href:n=>link({cursor:n>1?"sp:"+n:undefined,open:undefined})}:null;
    } catch {
      return <section className="gate flat" role="status"><h2>지역별 판정을 모두 받지 못했습니다</h2>
        <Link href={link({cursor:undefined,open:undefined})}>같은 조건으로 다시 보기</Link></section>;
    }
  }
  if (!privateRegionDone && cur.st && report && provisional && !cur.fav && !cur.university_q && !cur.department_q) {
    const want = new Set<StatusKey>(cur.st);
    const STAGES = ["stable", "downward", "target", "aspirational", "upward", "challenge", "outside"];
    const codes = [...new Set(cur.st.flatMap((k) => (STAGES.includes(k) ? [k] : NO_BAND_KEYS.includes(k) ? ["none"] : [])))];
    // 판정 없음(서버 'none')을 화면 규칙으로 '판정 근거 부족'과 '지원 조건 미충족' 중 하나만 고르면 화면에서 다시 거른다
    const client = noBandSplit(cur.st);
    // 쪽 번호 방식: 서버가 고른 단계만 정확히 돌려주는 경우(판정 없음을 둘로 나눠 고르지 않을 때). 전문가용은 예전 방식
    const pageMode = !pro && !client;
    if (codes.length && pageMode) {
      const pageNo = cur.cursor?.startsWith("sp:") ? Math.max(1, Math.min(10000, Number.parseInt(cur.cursor.slice(3), 10) || 1)) : 1;
      const base = report;
      const bandsAll: Record<string, ReferenceBandDto> = { ...(base.provisional_bands ?? {}) };
      // 미리 보낸 훑기(같은 리포트·같은 요청)가 있으면 그 결과를 쓴다
      const early = earlyScan ? await earlyScan : null;
      const got = early && early.report.report_id === base.report_id && early.report.report_version === base.report_version && pageNo === scanPageNo && codes.join() === scanCodes.join()
        ? early.got
        : await provisionalScan(src, caller, base, { codes, offset: (pageNo - 1) * LIMIT, limit: LIMIT, ...(cur.region ? { region: cur.region } : {}), ...(cur.group ? { group: cur.group } : {}) });
      if (got) {
        if (!got.complete) scanPartial = true;
        Object.assign(bandsAll, got.bands);
        Object.assign(minAll, got.min);
        Object.assign(dispAll, got.display);
        const missing = got.offerings.map((o) => o.offering_id).filter((id) =>
          // 2026-11-27 속도: 무료 공개 판정이 이미 온 학과는 다시 받지 않는다(그 응답은 점수 칸이 원래 없어 30곳을 매번 다시 받았다).
          // 보류 행(R22)·점수 없는 판정은 예전처럼 채운다
          !bandsAll[id]?.school_score && !freeBand(bandsAll[id]) && !dispAll[id]?.central_score && keyOf(bandsAll, id) !== "ineligible");
        let revision = base.report_version;
        if (missing.length) {
          const m = await provisionalBands(src, caller, base, missing);
          revision = m.version;
          Object.assign(bandsAll, m.bands);
          Object.assign(minAll, m.min);
          Object.assign(dispAll, m.display);
        }
        report = { ...base, report_version: revision, provisional_bands: bandsAll, provisional_min: minAll, overall: withSchoolDisplay(base.overall, dispAll) };
        shown = got.offerings.filter((o) => want.has(keyOf(bandsAll, o.offering_id)));
        nextCursor = null;
        scanned = got.matched;
        const total = Math.max(1, Math.ceil(got.matched / LIMIT));
        if (total > 1) pages = { current: Math.min(pageNo, total), total, href: (n) => link({ cursor: n > 1 ? `sp:${n}` : undefined, open: undefined }) };
        scanDone = true;
      }
    } else if (codes.length && !rgCur) {
      const base = report;
      const picked: OfferingDto[] = [];
      const bandsAll: Record<string, ReferenceBandDto> = { ...(base.provisional_bands ?? {}) };
      let after = cur.cursor?.startsWith("st:") ? cur.cursor.slice(3) : undefined;
      let next: string | null = null, matched = 0, ok = true;
      for (let hop = 0; hop < 10; hop++) {
        const q = { codes, ...(after ? { after } : {}), limit: client ? 600 : LIMIT, ...(cur.region ? { region: cur.region } : {}), ...(cur.group ? { group: cur.group } : {}) };
        let got: Awaited<ReturnType<typeof provisionalScan>>;
        if (pro) {
          // 전문가용: 같은 일을 전문가용 서버 검색(st)으로
          const r = await pro.scan(q);
          const nextAfter = r.search?.next_cursor?.startsWith("st:") ? r.search.next_cursor.slice(3) : null;
          got = r.failed || !r.search ? null : { offerings: r.search.items ?? [], bands: r.bands, matched: r.search.matching_offering_count ?? 0, next: nextAfter, complete: true, min: r.min, display: r.display ?? {} };
        } else {
          got = await provisionalScan(src, caller, base, q);
        }
        if (!got) { ok = false; break; }
        matched = got.matched;
        if (!got.complete) scanPartial = true;
        Object.assign(bandsAll, got.bands);
        Object.assign(minAll, got.min);
        Object.assign(dispAll, got.display);
        let last: string | null = null;
        for (const o of got.offerings) {
          if (picked.length >= LIMIT) break;
          last = o.offering_id;
          if (want.has(keyOf(bandsAll, o.offering_id))) picked.push(o);
        }
        if (picked.length >= LIMIT) { next = last; break; }
        if (!got.next) { next = null; break; }
        after = got.next;
        next = got.next;
      }
      if (ok) {
        // Also hydrate withheld rows with the existing by-ID detail path for this visible page only.
        const missing = picked.map((o) => o.offering_id).filter((id) =>
          // 2026-11-27 속도: 무료 공개 판정이 이미 온 학과는 다시 받지 않는다(그 응답은 점수 칸이 원래 없어 30곳을 매번 다시 받았다).
          // 보류 행(R22)·점수 없는 판정은 예전처럼 채운다
          !bandsAll[id]?.school_score && !freeBand(bandsAll[id]) && !dispAll[id]?.central_score && keyOf(bandsAll, id) !== "ineligible");
        let revision = base.report_version;
        if (missing.length) {
          const m = pro ? await pro.byIds(missing) : await provisionalBands(src, caller, base, missing);
          if ("version" in m && typeof m.version === "number") revision = m.version;
          Object.assign(bandsAll, m.bands);
          Object.assign(minAll, m.min);
          if (m.display) Object.assign(dispAll, m.display);
        }
        report = { ...base, report_version: revision, provisional_bands: bandsAll, provisional_min: minAll, overall: withSchoolDisplay(base.overall, dispAll) };
        shown = picked.filter((o) => want.has(keyOf(bandsAll, o.offering_id)));
        nextCursor = next ? `st:${next}` : null;
        scanned = matched;
        scanDone = true;
      }
    } else {
      shown = [];
      nextCursor = null;
      scanned = 0;
      scanDone = true;
    }
  }
  if (cur.st && report && provisional && !scanDone && !rgCur) {
    const want = new Set<StatusKey>(cur.st);
    if (cur.fav) {
      const r = report;
      shown = items.filter((o) => want.has(keyOf(r.provisional_bands, o.offering_id)));
      scanned = items.length;
    } else {
      const base = report;
      const picked: OfferingDto[] = [];
      const bandsAll: Record<string, ReferenceBandDto> = { ...(base.provisional_bands ?? {}) };
      let page = res, scannedN = 0, pages = 0, empty = 0;
      for (;;) {
        const its = page.items ?? [];
        if (its.length) {
          // 첫 쪽 판정은 위에서 받았다. 다만 전국 판정(scan)이 실패해 여기로 왔으면 위에서 건너뛰었으므로 받는다
          const detail = pages === 0 && !scanWillRun ? null : pro ? proPageDetails.get(page) : await provisionalBands(src, caller, base, its.map((o) => o.offering_id));
          if (detail) {
            Object.assign(bandsAll, detail.bands);
            Object.assign(minAll, detail.min);
            if (detail.display) Object.assign(dispAll, detail.display);
          }
          scannedN += its.length;
          pages++;
          for (const o of its) if (want.has(keyOf(bandsAll, o.offering_id))) picked.push(o);
        } else empty++;
        if (picked.length >= LIMIT || !page.next_cursor || pages >= SCAN_PAGES || empty >= SCAN_EMPTY_HOPS) break;
        try {
          if (pro) {
            const r = await pro.search({ university_q: expandUniversityQuery(cur.university_q), department_q: cur.department_q, region: cur.region, group: cur.group, cursor: page.next_cursor });
            if (!r.search) break;
            proPageDetails.set(r.search, r);
            page = r.search;
          } else {
            page = await src.searchOfferings(caller, { ...toSearch(cur), cursor: page.next_cursor });
          }
        } catch (e) {
          if (e instanceof ConnectionError || e instanceof AccessDenied) break;
          throw e;
        }
      }
      report = { ...base, provisional_bands: bandsAll, provisional_min: minAll, overall: withSchoolDisplay(base.overall, dispAll) };
      shown = picked;
      nextCursor = page.next_cursor;
      scanned = scannedN;
    }
  }
  // 검색 목록: 서버가 준 맞는 수로 쪽 번호(pg:N). 수가 없으면(옛 서버·조각 상한 초과) 아래 방식·'다음 30개'로 돌아간다
  if (!pages && listPaged && typeof res.matching_offering_count === "number") {
    const total = regionPages ?? Math.max(1, Math.ceil(res.matching_offering_count / LIMIT));
    if (total > 1) pages = { current: Math.min(total, plainPage), total, href: (n) => link({ cursor: n > 1 ? `pg:${n}` : undefined, open: undefined }) };
  }
  // 검색만 한 목록(필터·즐겨찾기 없음): 서버 커서의 '몇 번째부터'로 쪽 번호를 만든다.
  // 2026-11-27 대표님 요청: 전문가용 ③도(전문가용 검색은 맞는 수와 '몇 번째부터' 커서를 준다)
  if (!pages && !cur.st && !cur.fav) {
    const tpl = res.next_cursor ?? cur.cursor ?? null;
    const at = rgCur ? 0 : cursorIndex(cur.cursor);
    const count = res.matching_offering_count;
    if (tpl && at !== null && typeof count === "number" && cursorAt(tpl, 0)) {
      const total = Math.max(1, Math.ceil(count / LIMIT));
      if (total > 1) pages = { current: Math.min(total, Math.floor(at / LIMIT) + 1), total, href: (n) => link({ cursor: n > 1 ? cursorAt(tpl, (n - 1) * LIMIT) ?? undefined : undefined, open: undefined }) };
    }
  }
  if (cur.st && report && !provisional) {
    const want = new Set<StatusKey>(cur.st);
    const hit = (r: ReportDto, o: OfferingDto) => want.has(statusKeyOf(r.analyses?.[o.offering_id] ?? null, r.overall?.overall));
    if (cur.fav) {
      const r = report;
      shown = items.filter((o) => hit(r, o));
      scanned = items.length;
    } else {
      const c = await collectByStatus(src, caller, cur, res, report, hit);
      report = c.report;
      shown = c.items;
      nextCursor = c.next;
      scanned = c.scanned;
    }
  }

  // 같은 캠퍼스끼리 묶는다. 2026-12-14: 대학 코드 하나에 본교·분교가 같이 있고(동국대 055 = 서울·WISE),
  // 지원가능성 필터 결과는 학교 순서가 섞여 온다 → 연달아 올 때만 묶으면 같은 학교 카드가 여러 개, 첫 행 이름이 다른 캠퍼스 행에 붙었다.
  // 키는 대학 코드 + 모집행의 학교 이름 + 캠퍼스, 카드는 학교 이름 가나다(본교가 '(분교)'보다 앞), 카드 안 학과 순서는 받은 그대로.
  // 지원가능성 필터·전문가용 검색 결과에서도 실제 시도가 다른 묶음은 뺀다
  // 2026-12-20 담당자 회신: 판정 단계 검색(st:) 응답의 동국대 행은 055·'동국대학교(WISE)'로 와서 서울·고양 학과가 WISE 카드에 묶였다(4P 판정 준비 중 14행)
  shown = shown.map(donggukCampusFix);
  if (cur.region && !rgCur) shown = shown.filter((o) => !movedOut(o, cur.region));
  // 2026-12-15 후속: 전문가용 ③ 검색·지원가능성 필터에도 실제 시도로 들어오는 묶음을 서버 결과 뒤 쪽(rg:k:S)으로 잇는다
  // 전문가용은 빠지는 묶음도 줄을 받아 센다(campus 가 없던 옛 응답에서 수만 빠지고 줄은 남던 것, ship305).
  // 서버 줄이 0인 조합('경기'+한국외대)도 조정해야 하므로 보이는 줄의 campus 로 판단하지 않는다(ship306에서 '경기'가 0개였던 것)
  if (!privateRegionDone && cur.region && !listPaged && !cur.fav && provisional && report) {
    const serverCount = res.matching_offering_count;
    const serverMatched = scanned;
    const fetchPage: RegionFetch = pro
      ? async (q) => { const r = await pro.search(q); return r.failed ? null : r.search; }
      : (q) => src.searchOfferings(caller, { academic_year: YEAR, ...q, limit: LIMIT });
    const adj = await regionAdjust(fetchPage, pro ? "pro" : "me", { region: cur.region, university_q: expandUniversityQuery(cur.university_q), department_q: cur.department_q, group: cur.group }, { outRows: !!cur.st || !!pro });
    // 표로만 센 값(학교 줄을 못 받음)은 이 방식(줄을 세어 덧붙임)에 쓰지 않는다 — 예전처럼 보정 없이 보인다
    if (adj && !adj.estimate) {
      let rows = adj.inRows;
      let outN = adj.outCount;
      // 판정을 받아 둔다(필터는 단계로 거르고, 덧붙인 쪽은 보이는 줄의 판정이 필요하다)
      // 서버 쪽 줄이 모두 빠지는 조합(예: '경기'+한국외대)은 덧붙인 줄을 1쪽부터 보인다(2026-12-15 화면팀: 빈 쪽 건너뛰기)
      const serverLeft = !cur.st && typeof serverCount === "number" ? Math.max(0, serverCount - adj.outCount) : null;
      const k = rgCur ? rgCur.k : serverLeft === 0 && adj.inRows.length > 0 ? 1 : 0;
      const need = cur.st ? [...adj.inRows, ...(adj.outRows ?? [])] : k ? adj.inRows.slice((k - 1) * LIMIT, k * LIMIT) : [];
      const ids = need.map((o) => o.offering_id).filter((id) => !report?.provisional_bands?.[id]);
      // 판정 요청은 한 번에 100곳까지라 나눠서 차례로 받는다(계정당 동시 요청 한도)
      const baseR: ReportDto = report;
      for (let i = 0; i < ids.length; i += 100) {
        const part = ids.slice(i, i + 100);
        const m: { bands: Record<string, ReferenceBandDto>; min: Record<string, CsatMinimum>; display?: NonNullable<OverallAnalysisDto["provisional_school_display"]>; version?: number } = pro ? await pro.byIds(part) : await provisionalBands(src, caller, baseR, part);
        Object.assign(minAll, m.min);
        if (m.display) Object.assign(dispAll, m.display);
        report = { ...report, ...(typeof m.version === "number" ? { report_version: m.version } : {}), provisional_bands: { ...(report.provisional_bands ?? {}), ...m.bands }, provisional_min: minAll, overall: withSchoolDisplay(report.overall, dispAll) };
      }
      if (cur.st) {
        const want = new Set<StatusKey>(cur.st);
        const bandsNow = report.provisional_bands;
        rows = rows.filter((o) => want.has(keyOf(bandsNow, o.offering_id)));
        outN = (adj.outRows ?? []).filter((o) => want.has(keyOf(bandsNow, o.offering_id))).length;
      }
      const extraPages = Math.ceil(rows.length / LIMIT);
      // 쪽 번호 방식: 지원가능성 쪽(sp:N, 개인용)·전문가용 검색(맞는 수+커서). 그 밖(이어서 찾기)은 서버 끝에 rg:1:0 을 잇는다
      const stPaged = !!cur.st && !pro && cur.st.includes("none") === cur.st.includes("ineligible");
      const numbered = cur.st ? stPaged && scanDone : typeof res.matching_offering_count === "number";
      const serverTotal = cur.st ? serverMatched : serverCount;
      const S = rgCur ? rgCur.s : k ? 0 : numbered && typeof serverTotal === "number" ? Math.ceil(serverTotal / LIMIT) : 0;
      if (k) {
        shown = rows.slice((k - 1) * LIMIT, k * LIMIT);
        nextCursor = !numbered && rows.length > k * LIMIT ? `rg:${k + 1}:0` : null;
        if (rgCur) scanned = null;
      }
      if (!rgCur && scanned !== null && scanDone && stPaged) scanned = Math.max(0, scanned - outN) + rows.length;
      // 개수는 모든 쪽에서 같게: 서버 수 − 뺀 수 + 더한 수(덧붙인 쪽도 첫 검색과 같은 서버 수를 받는다)
      if (!cur.st && typeof serverCount === "number") {
        const outSchools = adj.outRows ? new Set(adj.outRows.map((o) => `${o.university_name}|${o.campus ?? ""}`)).size : 0;
        res = { ...res, matching_offering_count: Math.max(0, serverCount - outN) + rows.length, matching_school_count: res.matching_school_count == null ? null : Math.max(0, res.matching_school_count - (serverLeft === 0 ? outSchools : 0)) + adj.inSchools };
      }
      if (extraPages > 0 && numbered) {
        const serverHref = pages?.href;
        pages = S + extraPages > 1 ? { current: k ? S + k : (pages?.current ?? 1), total: S + extraPages, href: (n) => (n <= S ? (serverHref ? serverHref(n) : link({ cursor: undefined, open: undefined })) : S === 0 && n === 1 ? link({ cursor: undefined, open: undefined }) : link({ cursor: `rg:${n - S}:${S}`, open: undefined })) } : null;
      } else if (extraPages > 0 && !rgCur && !nextCursor && !k) {
        nextCursor = "rg:1:0";
      }
    }
  }
  shown = Array.from(new Map(shown.filter(o=>!outside(o.offering_id)).map(o=>[o.offering_id,o])).values());
  const groups: { id: string; name: string; rows: OfferingDto[] }[] = [];
  const byKey = new Map<string, { id: string; name: string; rows: OfferingDto[] }>();
  // 2026-12-15: 캠퍼스 칸이 비어 오는 학교가 많아(단국 경기/충남 등) 지역이 다르면 다른 카드로 나눈다.
  // 지역이 빈 학과(국민대 연극전공 등)는 따로 카드를 만들지 않고 같은 학교의 첫 지역 카드에 넣는다.
  const baseOf = (o: OfferingDto) => `${o.university_id}|${o.university_name}|${o.campus ?? ""}`;
  const firstRegion = new Map<string, string>();
  for (const o of shown) if (o.region && !firstRegion.has(baseOf(o))) firstRegion.set(baseOf(o), o.region);
  for (const o of shown) {
    const key = `${baseOf(o)}|${o.region ?? firstRegion.get(baseOf(o)) ?? ""}`;
    const g = byKey.get(key);
    if (g) g.rows.push(o);
    else { const n = { id: key, name: campusTitle(o.university_name, o.campus), rows: [o] }; byKey.set(key, n); groups.push(n); }
  }
  // 카드 머리의 지역은 그 카드에서 지역이 있는 첫 학과 값
  const regionOf = (g: { rows: OfferingDto[] }) => { const o = g.rows.find((x) => x.region); return o ? shownRegion(o) : null; };
  // 학교 이름 가나다, 같은 학교 이름이면 본교(캠퍼스 없음·서울·본교) 먼저, 그다음 캠퍼스 이름 가나다
  const main = (g: { rows: OfferingDto[] }) => { const c = g.rows[0].campus ?? ""; return !c || /서울|본교/.test(c) ? 0 : 1; };
  groups.sort((x, y) => uniSortName(x.rows[0].university_name).localeCompare(uniSortName(y.rows[0].university_name), "ko") || main(x) - main(y) || x.name.localeCompare(y.name, "ko") || (regionOf(x) ?? "").localeCompare(regionOf(y) ?? "", "ko"));
  // 2026-11-28 A안(판정 나온 학교를 쪽 앞에)은 2026-12-16 하태성 님 결정으로 끔 — 서버 쪽 나눔과 같은 가나다순(국립 빼고)만
  // 2026-11-27: 필터(scan)로 찾으면 위 provisionalJudged 계산 때는 판정을 아직 받지 않았다(ship146 scanWillRun) → 판정을 받은 뒤 값으로 다시 본다.
  // 이것이 없으면 소신 필터 결과 215개 위에 '판정 가능한 모집단위가 없습니다'가 함께 떴다
  const provisionalShown = provisionalJudged || (provisional && (
    Object.keys(report?.provisional_bands ?? {}).length > 0 || Object.keys(minAll).length > 0 || Object.keys(dispAll).length > 0
  ));
  // 즐겨찾기만 보기도 조건이다 — 0건을 '올해 모집 정보 미연결'로 안내하지 않는다
  const filtered = Boolean(cur.university_q || cur.department_q || cur.region || cur.group || cur.fav || cur.st);
  const star = (o: OfferingDto) => <span className="c-star">{favs && <StarButton id={o.offering_id} on={favs.ids.has(o.offering_id)} name={`${o.university_name} ${o.department}`} />}</span>;
  // 유료 데이터를 그린 화면: 회원 식별 표시 + 조회 기록. 모집단위를 펼쳤으면 대학 분석, 아니면 가능성 목록
  const view = viewPath(route.path, sp);

  return (
    <>

      {!pro && <MemberMark kind={cur.open ? "analysis" : "possibility"} path={view} />}
      <div className="wrap pg-body ps">
        <MineBasis report={report} single={pointBased} />
        {/* 가채점 판정을 하나도 받지 못했을 때만 안내 한 줄(판정이 있으면 9월과 같은 화면, 2026-11-23) */}
        {provisional && !provisionalShown && <ProvisionalPendingNote scoped={groups.length > 0} />}
        {provisional && Object.values(minAll).includes("unloaded") && (
          <p className="ps-prov" role="alert"><b>판정을 잠시 불러오지 못했습니다.</b> 서버 응답이 늦었습니다. 화면을 새로 고치면 다시 받아 옵니다.</p>
        )}

        <section className="filter" aria-label="검색 조건">
          <Form action={destination.path} prefetch={false} className="search" role="search">
            {Object.entries(destination.params ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <label className="field">
              <span>대학명</span>
              <input type="search" name="university" defaultValue={cur.university_q} placeholder="예: 강원대, 홍익대" maxLength={40} />
            </label>
            <label className="field">
              <span>학과명</span>
              <input type="search" name="unit" defaultValue={cur.department_q} placeholder="예: 경영, 간호" maxLength={40} />
            </label>
            {catalogView && <input type="hidden" name="view" value="catalog" />}
            {cur.fav && <input type="hidden" name="fav" value="1" />}
            {cur.region && <input type="hidden" name="region" value={cur.region} />}
            {cur.group && <input type="hidden" name="group" value={cur.group} />}
            {cur.st && <input type="hidden" name="st" value={cur.st.join(",")} />}
            <button className="btn p" type="submit">검색</button>
          </Form>
          <ChipRow label="지역" cur={cur} destination={destination} k="region" multi items={REGIONS.map((r) => ({ v: r, label: r }))} />
          <ChipRow label="모집군" cur={cur} destination={destination} k="group" multi items={GROUPS.map((g) => ({ v: g, label: `${g}군` }))} />
          {report && <StatusChips cur={cur} destination={destination} final={csatFinalOnly(report)} />}
          {favs && (
            <div className="cfilter">
              <span className="lab">즐겨찾기</span>
              <div className="chips">
                <Link href={link({ fav: cur.fav ? undefined : true, open: undefined })} className={cur.fav ? "on" : undefined} aria-pressed={Boolean(cur.fav)} scroll={false}>
                  ★ 즐겨찾기만 보기 <b className="num">{favs.ids.size}</b>
                </Link>
              </div>
            </div>
          )}
          <p className="hint">대학명만 넣으면 그 대학의 학과를, 학과명만 넣으면 그 학과가 있는 대학을 찾습니다. 추천 여부나 지원가능성 때문에 검색에서 빠지는 모집단위는 없습니다.</p>
        </section>

        {res.status === "pending" ? (
          <section className="gate flat">
            <h2>2027 모집단위 목록을 준비하고 있습니다</h2>
            <p>검증된 카탈로그가 발행되면 여기서 검색할 수 있습니다. 지난 입시결과는 {page("PAGE-01").label}에서 먼저 볼 수 있습니다.</p>
          </section>
        ) : (
          <>
            <div className="count">
              <span>
                {/* 서버가 전체 개수를 주지 않으면(null) 0으로 보이지 않는다(10-24 QA: 목록이 있는데 '0개 대학') */}
                {!pro && res.matching_school_count == null && res.matching_offering_count != null ? <>{res.matching_offering_count}개 모집단위</> : res.matching_school_count == null || res.matching_offering_count == null ? (
                  <>검색 결과</>
                ) : (
                  <>
                    <b className="num">{res.matching_school_count}</b>개 대학 · <b className="num">{res.matching_offering_count}</b>개 모집단위
                  </>
                )}
                {/* 날짜만(YYYY-MM-DD)이든 시각까지(ISO)든 'YYYY.MM.DD'로 보인다(10-24 QA: 'T14:51:47Z'가 그대로 보였다) */}
                {asOfDate(res.as_of) && <small> · {asOfDate(res.as_of)} 기준</small>}
                {cur.st && scanned !== null && (scanDone ? (
                  <small className="st-scan"> · 지원가능성 {cur.st.map((k) => statusLabel(k, csatFinalOnly(report))).join("·")}: 전국{cur.region ? `(${regionList(cur.region).join("·")})` : ""} 모집단위에서 찾았습니다{cur.st.every((k) => !["none", "ineligible"].includes(k)) && <>(모두 <b className="num">{scanned}</b>개)</>}</small>
                ) : (
                  <small className="st-scan"> · 지원가능성 {cur.st.map((k) => statusLabel(k, csatFinalOnly(report))).join("·")}: 모집단위 <b className="num">{scanned}</b>개를 확인해 <b className="num">{shown.length}</b>개</small>
                ))}
              </span>
              <MineLegend report={report} />
            </div>

            {groups.length === 0 && !filtered && !nextCursor ? (
              /* 조건 없이 0건이면 검색이 좁아서가 아니라 올해(YEAR) 모집행 카탈로그가 아직
                 결속되지 않은 자료 보류다 — '지원 가능한 대학 없음'류 결론으로 말하지 않는다
                 (담당자 지시 2026-10-11: 카탈로그 부재와 결과 0 판정을 구분) */
              <section className="gate flat">
                <h2>올해 모집 정보가 아직 연결되지 않았습니다</h2>
                <p>{YEAR}학년도 모집 정보를 맞춰 보는 중이라 검색 결과를 아직 보여 드릴 수 없습니다. 지원할 수 없다는 뜻이 아니며, 자료가 연결되면 이 화면에서 검색할 수 있습니다.</p>
              </section>
            ) : groups.length === 0 && cur.fav ? (
              <section className="gate flat">
                <h2>{favs && favs.ids.size > 0 ? "조건에 맞는 즐겨찾기가 없습니다" : "즐겨찾기한 모집단위가 없습니다"}</h2>
                <p>유리한 대학 찾기나 이 화면에서 학과 옆 별표(☆)를 누르면 여기에 모입니다. 담기 전에 비교해 볼 곳을 {FAVORITE_LIMIT}개까지 넣을 수 있습니다.</p>
                <div className="acts"><Link className="btn" href={link({ fav: undefined, open: undefined })}>전체 목록 보기</Link></div>
              </section>
            ) : groups.length === 0 && nextCursor ? (
              <section className="gate flat">
                <h2>{cur.st ? "확인한 범위에는 고른 지원가능성이 없습니다" : "아직 찾는 중입니다"}</h2>
                <p>{cur.st ? `모집단위 ${scanned ?? 0}개를 내 성적으로 확인했지만 고른 단계에 드는 곳이 없었습니다. 목록 뒤쪽에서 이어서 찾을 수 있습니다.` : "조건에 맞는 모집단위를 목록 뒤쪽에서 더 찾아야 합니다. 결과가 없다는 뜻이 아닙니다."}</p>
                <div className="acts"><Link className="btn p" href={link({ cursor: nextCursor, open: undefined })}>{cur.st ? "이어서 찾기" : "계속 찾기"}</Link></div>
              </section>
            ) : groups.length === 0 && regionMissing ? (
              <section className="gate flat">
                <h2>이 쪽 목록을 불러오지 못했습니다</h2>
                <p>{regionList(cur.region).join("·")} 지역으로 옮겨 보이는 캠퍼스의 학과를 받는 중 시간이 부족했습니다. 잠시 뒤 다시 열어 주세요.</p>
                <div className="acts"><Link className="btn p" href={link({ open: undefined })}>다시 열기</Link></div>
              </section>
            ) : groups.length === 0 && scanPartial ? (
              <section className="gate flat">
                <h2>아직 전국을 다 확인하지 못했습니다</h2>
                <p>내 성적으로 전국 모집단위를 판정하는 중 시간이 부족해 일부만 확인했습니다. 결과가 없다는 뜻이 아닙니다. 잠시 뒤 다시 찾아 주세요.</p>
                <div className="acts"><Link className="btn p" href={link({ open: undefined })}>다시 찾기</Link></div>
              </section>
            ) : groups.length === 0 ? (
              <section className="gate flat">
                <h2>조건에 맞는 모집단위가 없습니다</h2>
                <p>검색어를 줄이거나 지역·모집군{cur.st ? "·지원가능성" : ""}을 전체로 바꿔 보세요. 결과가 없다는 것은 지원할 수 없다는 뜻이 아닙니다.</p>
                <div className="acts"><Link className="btn" href={hrefWith({}, {}, destination)}>조건 지우기</Link></div>
              </section>
            ) : (
              <>
              <div className="list">
                {groups.map((g) => (
                  <section key={`${g.id}-${g.rows[0].offering_id}`} className="univ" aria-label={g.name}>
                    <header>
                      <h2>{g.name}</h2>
                      <span className="meta">{regionBesideCampus(g.rows[0].campus, regionOf(g)) ?? ""}</span>
                    </header>
                    <div className="thead" aria-hidden="true">
                      <span>학과 · 전형</span>
                      <span>군</span>
                      <span className="r">내 환산점수</span>
                      <span>지원가능성</span>
                      <span className="r" title={CSAT_COMBO_HELP}>환산 유불리 <small aria-hidden="true">ⓘ</small></span>
                      <span />
                      <span />
                      <span />
                    </div>
                    {(() => {
                      // 2026-11-28 대표님 결정(A안): 가채점 판정이 나온 학과를 먼저, 판정 준비 중(none)인 학과는 학교 아래에 접어 둔다
                      const row = (o: OfferingDto) => {
                        const open = cur.open === o.offering_id;
                        return (
                          <ItemShell
                            key={o.offering_id}
                            o={o}
                            a={cellOf(report, o.offering_id)}
                            initialOpen={open}
                            unit={
                              <>
                                <b>{o.department}</b>
                                <small>{o.track ?? "일반전형"}</small>
                                {teachingSite(o)?.note && <small className="site" title={teachingSite(o)!.note!}>수업지 {teachingSite(o)!.label}{teachingSite(o)!.note === TEACHING_PROVISIONAL_NOTE ? "(임시)" : ""}</small>}
                                <FieldTag id={o.offering_id} />
                                {isRegionalDoctor(o.track) && <small className="rd-tag" title={REGIONAL_DOCTOR_NOTICE}>{REGIONAL_DOCTOR_TAG}</small>}
                              </>
                            }
                            cells={
                              <>
                                <span className="c-grp"><span className="grp">{o.group}</span></span>
                                <MineCells policy={!report || !csatFinalOnly(report) ? undefined : (lim(o.offering_id) ?? "open")} report={report} id={o.offering_id} single={pointBased} srBase={pro?.srBase} />
                                {star(o)}
                              </>
                            }
                            mmeta={
                              <span className="mmeta">
                                <span className="grp">{o.group}</span>
                                <span>{o.group}군</span>
                              </span>
                            }
                            detail={<MineDetail policy={!report || !csatFinalOnly(report) ? undefined : (lim(o.offering_id) ?? "open")} report={report} o={o} single={pointBased} srBase={pro?.srBase} regional={!pro} />}
                            conds={<MineConds report={report} o={o} />}
                          />
                        );
                      };
                      const split = provisionalShown && report && !cur.st;
                      const ready = split ? g.rows.filter((o) => keyOf(report?.provisional_bands, o.offering_id) !== "none") : g.rows;
                      const waiting = split ? g.rows.filter((o) => keyOf(report?.provisional_bands, o.offering_id) === "none") : [];
                      return (
                        <>
                          {ready.length > 0 && <ul>{ready.map(row)}</ul>}
                          {waiting.length > 0 && (
                            <details className="pending-rows" open={waiting.some((o) => o.offering_id === cur.open) ? true : undefined}>
                              <summary>{csatFinalOnly(report) ? "실채점" : "가채점"} 판정 준비 중인 학과 <b className="num">{waiting.length}</b>개 <span className="upd">판정 근거 계속 업데이트 중</span></summary>
                              {/* 2026-11-28 대표님 요청: 준비 중 학과는 계속 업데이트 중이라는 표시 */}
                              <p className="pending-note">대학 발표 자료와 환산 기준을 확인하며 판정 근거를 계속 추가하고 있습니다. 근거가 들어오면 이 화면에 바로 판정이 나옵니다.</p>
                              <ul>{waiting.map(row)}</ul>
                            </details>
                          )}
                        </>
                      );
                    })()}
                  </section>
                ))}
              </div>
              </>
            )}

            {pages ? (
              <PageNumbers {...pages} />
            ) : (cur.cursor || nextCursor) && !(groups.length === 0 && nextCursor) && (
              <nav className="pager" aria-label="쪽 넘기기">
                {cur.cursor ? <Link className="btn" href={link({ cursor: undefined, open: undefined })}>처음부터</Link> : <span />}
                {nextCursor && <Link className="btn" href={link({ cursor: nextCursor, open: undefined })}>{cur.st ? "이어서 찾기" : `다음 ${LIMIT}개`}</Link>}
                {/* 지원가능성 필터의 '이어서 찾기'는 여러 쪽을 훑는 무거운 계산이라 미리 받지 않는다 */}
                {nextCursor && !cur.st && <PrefetchLater hrefs={[link({ cursor: nextCursor, open: undefined })]} />}
              </nav>
            )}
          </>
        )}
      </div>

      {/* 띠는 담은 곳의 이름·모집군을 모두 받은 뒤 한 번에 그린다. 목록은 띠를 기다리지 않는다 */}
      <Suspense fallback={null}>
        <PickedTray report={report} items={items} picked={pro ? pro.picked : []} src={src} caller={caller} links={pro?.tray} />
      </Suspense>
    </>
  );
}

/**
 * 지원가능성 필터를 켰을 때(2026-11-22): 검색 결과를 30개씩 차례로 받아 분석을 채우고(분석 요청은 한 번에 하나, 30개 이하)
 * 고른 단계만 모은다. 30개가 모이거나 한 화면에서 SCAN_PAGES 쪽을 확인했거나 검색이 끝나면 멈추고,
 * 다음 쪽은 멈춘 곳의 검색 커서에서 이어 간다(lib/status-filter.ts). 그동안 화면은 책 넘김 대기 화면이다.
 */
async function collectByStatus(src: JungsiSource, caller: Caller, cur: Query, first: CatalogSearchDto<OfferingDto>, report: ReportDto, hit: (r: ReportDto, o: OfferingDto) => boolean) {
  let page = first;
  let current = report;
  const picked: OfferingDto[] = [];
  let scanned = 0;
  let analyzed = 0;
  let empty = 0;
  for (;;) {
    const items = page.items ?? [];
    if (items.length > 0) {
      current = await settleAnalyses(src, caller, current, items.map((o) => o.offering_id));
      analyzed++;
      scanned += items.length;
      for (const o of items) if (hit(current, o)) picked.push(o);
    } else empty++;
    if (picked.length >= LIMIT || !page.next_cursor || analyzed >= SCAN_PAGES || empty >= SCAN_EMPTY_HOPS) break;
    try {
      page = await src.searchOfferings(caller, { ...toSearch(cur), cursor: page.next_cursor });
    } catch (e) {
      // 다음 쪽을 받지 못하면 모은 만큼 보이고, 같은 곳에서 이어 찾을 수 있게 둔다
      if (e instanceof ConnectionError || e instanceof AccessDenied) break;
      throw e;
    }
  }
  return { items: picked, report: current, scanned, next: page.next_cursor };
}

/** 지원가능성 필터 칩. 여러 개 고를 수 있다. 성적이 있을 때만 보인다 */
function StatusChips({ cur, destination, final = false }: { cur: Query; destination: CatalogDestination; final?: boolean }) {
  const on = new Set(cur.st ?? []);
  const link = (patch: Partial<Query>) => hrefWith(cur, patch, destination);
  return (
    <div className="cfilter st-filter">
      <span className="lab">지원가능성</span>
      <div className="chips">
        <Link href={link({ st: undefined, open: undefined })} className={on.size ? undefined : "on"} aria-current={on.size ? undefined : "true"} scroll={false}>
          전체
        </Link>
        {/* '합격선 대비 위치'·'그 밖'은 필터로 쓰지 않는다(2026-11-24 대표님) */}
        {/* 2026-12-17 담당자 회신 r2.1(서버 dep_r156): 내신 미입력 판정을 다시 열어 '내신 입력 필요' 칩을 걷었다 */}
        {STATUS_KEYS.filter((k) => k !== "line" && k !== "other" && k !== "record").map((k) => (
          <Link key={k} href={link({ st: toggleStatus(cur.st, k), open: undefined })} className={on.has(k) ? "on" : undefined} aria-pressed={on.has(k)} scroll={false}>
            {statusLabel(k, final)}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** '즐겨찾기만 보기': 별표한 모집단위를 지금 조건(대학명·학과명·지역·모집군)으로 걸러 검색 결과와 같은 모양으로 만든다 */
function favoriteResult(f: Favorites | null, cur: Query): CatalogSearchDto<OfferingDto> {
  const has = (v: string | null | undefined, q?: string) => !q || (v ?? "").includes(q);
  const items = (f?.items ?? [])
    .filter((o) => o.academic_year === YEAR && has(o.university_name, expandUniversityQuery(cur.university_q)) && has(o.department, cur.department_q) && (!cur.region || regionList(cur.region).includes(o.region ?? "")) && (!cur.group || groupList(cur.group).some((g) => o.group.startsWith(g))))
    .sort((a, b) => uniSortName(a.university_name).localeCompare(uniSortName(b.university_name), "ko") || a.department.localeCompare(b.department, "ko"));
  return { status: "ready", reason_code: null, items, matching_offering_count: items.length, matching_school_count: new Set(items.map((o) => o.university_id)).size, catalog_version: null, as_of: null, next_cursor: null };
}

function ChipRow({ label, cur, destination, k, items, multi = false }: {
  label: string;
  cur: Query;
  destination: CatalogDestination;
  k: "region" | "group";
  items: { v: string; label: string }[];
  /** 2026-12-16 지역·모집군: 여러 개 켜고 끄기('전체'는 모두 해제) */
  multi?: boolean;
}) {
  const on = cur[k];
  const link = (patch: Partial<Query>) => hrefWith(cur, patch, destination);
  if (multi) {
    const [list, value] = k === "group" ? [groupList, groupValue] : [regionList, regionValue];
    const sel = list(on);
    return (
      <div className="cfilter">
        <span className="lab">{label}</span>
        <div className="chips">
          <Link href={link({ [k]: undefined, open: undefined })} className={sel.length ? undefined : "on"} aria-current={sel.length ? undefined : "true"} scroll={false}>
            전체
          </Link>
          {items.map((i) => {
            const isOn = sel.includes(i.v);
            const next = value(isOn ? sel.filter((x) => x !== i.v) : [...sel, i.v]);
            return (
              <Link key={i.v} href={link({ [k]: next, open: undefined })} className={isOn ? "on" : undefined} aria-pressed={isOn} scroll={false}>
                {i.label}
              </Link>
            );
          })}
          <small className="chip-hint">여러 {label} 함께 선택 가능</small>
        </div>
      </div>
    );
  }
  return (
    <div className="cfilter">
      <span className="lab">{label}</span>
      <div className="chips">
        <Link href={link({ [k]: undefined, open: undefined })} className={on ? undefined : "on"} aria-current={on ? undefined : "true"} scroll={false}>
          전체
        </Link>
        {items.map((i) => (
          <Link key={i.v} href={link({ [k]: i.v, open: undefined })} className={on === i.v ? "on" : undefined} aria-current={on === i.v ? "true" : undefined} scroll={false}>
            {i.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * 미리 받을 쪽 순서(2026-12-13 하태성 님 요청): 쪽 번호 줄에서 바로 누를 수 있는 쪽만, 다음 쪽 → 가까운 번호 → 마지막 → 이전·첫 쪽.
 * 많아야 6쪽. 예) 1/203쪽: 2·3·203, 5/5쪽: 4·3·1
 */
export function warmOrder(current: number, total: number, nums: (number | "gap")[]): number[] {
  const shown = nums.filter((n): n is number => n !== "gap" && n !== current);
  const near = shown.filter((n) => n !== 1 && n !== total).sort((x, y) => Math.abs(x - current) - Math.abs(y - current) || y - x);
  const order = [current + 1, ...near, total, current - 1, 1].filter((n) => n >= 1 && n <= total && n !== current);
  return [...new Set(order)].filter((n) => shown.includes(n) || n === current + 1 || n === current - 1).slice(0, 6);
}

/** 쪽 번호(2026-11-27 대표님 요청): 이전 · 1 … 앞뒤 두 쪽 … 마지막 · 다음 */
function PageNumbers({ current, total, href }: { current: number; total: number; href: (n: number) => string }) {
  const nums: (number | "gap")[] = [];
  const lo = Math.max(1, current - 2), hi = Math.min(total, current + 2);
  if (lo > 1) nums.push(1);
  if (lo > 2) nums.push("gap");
  for (let n = lo; n <= hi; n++) nums.push(n);
  if (hi < total - 1) nums.push("gap");
  if (hi < total) nums.push(total);
  return (
    <nav className="pager pnum" aria-label="쪽 번호">
      {current > 1 ? <PrefetchLink className="btn" href={href(current - 1)}>이전</PrefetchLink> : <span className="btn off" aria-hidden>이전</span>}
      <span className="nums">
        {nums.map((n, i) => n === "gap"
          ? <span key={`g${i}`} className="gap">…</span>
          : n === current
          ? <span key={n} className="num on" aria-current="page">{n}</span>
          : <PrefetchLink key={n} className="num" href={href(n)}>{n}</PrefetchLink>)}
      </span>
      {current < total ? <PrefetchLink className="btn" href={href(current + 1)}>다음</PrefetchLink> : <span className="btn off" aria-hidden>다음</span>}
      <PrefetchLater hrefs={warmOrder(current, total, nums).map(href)} />
    </nav>
  );
}

/** 무료 공개 응답의 판정(정확한 점수·위치 대신 같은 단계 안 위치·구간만 온다, 2026-11-26). 다시 받아도 같은 값이라 채우지 않는다 */
function freeBand(b: ReferenceBandDto | undefined): boolean {
  return !!b && !b.held && !b.school_score && (typeof b.position_share === "number" || typeof b.rank_bucket === "number" || !!b.gain_tone);
}

/** 2026-11-28 전문가용 ③ 속도: 담은 곳 판정을 목록 판정과 동시에 받고, 띠만 그것을 기다린다(목록은 기다리지 않는다) */
async function PickedTray({ items, picked, ...rest }: Omit<Parameters<typeof MineTray>[0], "items"> & { items: OfferingDto[]; picked: OfferingDto[] | Promise<OfferingDto[]> }) {
  const extra = await Promise.resolve(picked).catch(() => [] as OfferingDto[]);
  return <MineTray {...rest} items={extra.length ? [...items, ...extra] : items} />;
}

/** 카드 제목: 학교 이름에 캠퍼스가 이미 들어 있으면 그대로, 아니면 '학교 이름 캠퍼스'(2026-12-14 한양 ERICA·건국 GLOCAL 등) */
function campusTitle(name: string, campus: string | null | undefined): string {
  const c = (campus ?? "").trim();
  if (!c) return name;
  const core = c.replace(/캠퍼스$/, "").trim();
  return core && (name.includes(core) || name.includes(c)) ? name : `${name} ${c}`;
}
