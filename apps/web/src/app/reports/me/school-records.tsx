import { AccessDenied, ConnectionError, type Caller, type JungsiSource } from "@/lib/api";
import {
  SCHOOL_RECORD_INTRO, allEntered, correctionsLeft, departmentName, entryCount, fieldOf, openOfferingCount, schoolOfOffering, schoolRecordLocked, schoolRecordsOf,
  splitSchoolRecords, type SchoolRecordSchoolDto,
} from "@/lib/school-record";
import { SchoolRecordForm } from "./school-record-form";
import { SchoolRecordFieldForm } from "./school-record-field-form";
import { SchoolRecordNotice } from "./school-record-notice";
import type { SchoolRecordState } from "./school-record-actions";

/**
 * 2페이지 '대학별 내신 점수'(2026-12-17 하태성 님 결정, 서버 dep_r147·dep_r151).
 * 2026-12-17 하태성 님 의견으로 다시 짬: 학교 한 줄 표(휴대폰은 한 줄 카드).
 * 담은 학교(담기·별표) → 입력할 학교 → 반영 방식 확인 중(맨 아래 접힌 한 줄). 묶음 안은 이름순.
 * 목록 응답에는 학과 이름이 없어(64KB 한도) 연결로 온 학교 하나만 상세를 따로 받는다. 다른 학교의 '반영 학과 N곳'은 그 학교 상세를 여는 연결.
 * focus: 학교 번호(3자리) 또는 'o:모집단위 번호'(4페이지 '입력하기')
 */
export async function SchoolRecords({ src, caller, picked: pickedBase, pickedExtra, focus, saved, scored = false, read: readOverride, action, hidden, where = "3·4페이지", savedWhere = "3·4·5페이지", selfHref, resultHref }: {
  src?: JungsiSource; caller?: Caller;
  /** 담기·별표 모집단위 번호 */
  picked: ReadonlySet<string>; focus: string | null; saved: boolean;
  /** 별표(즐겨찾기) 모집단위 번호 — 화면 영역 안에서 기다린다 */
  pickedExtra?: Promise<Iterable<string> | null>;
  /** 2026-12-17: 수능 성적 저장 직후(scored=1) — 내신 입력이 남은 학교를 알림 창으로 */
  scored?: boolean;
  /** 2026-12-17 전문가용(dep_pro_r117): 학생별 조회·저장. hidden 은 org_id·student_id */
  read?: (schoolId?: string) => Promise<unknown>; action?: (prev: SchoolRecordState, fd: FormData) => Promise<SchoolRecordState>; hidden?: Record<string, string>;
  where?: string; savedWhere?: string;
  /** 이 화면 주소(쿼리 sr= 를 붙여 학교 상세를 연다). 기본 개인용 2페이지 */
  selfHref?: (extra: string) => string;
  /** 4페이지(전문가 ③) 그 학교 검색 */
  resultHref?: (school: string) => string;
}) {
  const extra = pickedExtra ? await pickedExtra.catch(() => null) : null;
  const picked: ReadonlySet<string> = new Set([...pickedBase, ...(extra ?? [])]);
  const read = readOverride ?? (src?.readSchoolRecords && caller ? (id?: string) => src.readSchoolRecords!(caller, id) : null);
  if (!read) return null;
  let list;
  try {
    list = schoolRecordsOf(await read());
  } catch (e) {
    if (e instanceof AccessDenied) return null;
    if (e instanceof ConnectionError) return <Shell><p className="rp-note">지금은 대학별 내신 입력 정보를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요. <small>(문의 번호 {e.code})</small></p></Shell>;
    throw e;
  }
  if (!list) return <Shell><p className="rp-note">대학별 내신 입력 정보를 읽지 못했습니다. 잠시 뒤 다시 열어 주세요.</p></Shell>;
  if (!list.schools.length) return null;
  const want = focus?.startsWith("o:") ? schoolOfOffering(list.schools, focus.slice(2)) : focus && /^[0-9]{3}$/.test(focus) ? focus : null;
  // 연결로 온 학교는 학과까지(상세). 못 받으면 목록 값으로 그린다
  let detail: SchoolRecordSchoolDto | null = null;
  if (want) {
    try {
      detail = schoolRecordsOf(await read(want))?.schools.find((s) => s.school_id === want) ?? null;
    } catch (e) {
      if (!(e instanceof ConnectionError)) throw e;
    }
  }
  const schools = list.schools.map((s) => (detail && s.school_id === detail.school_id ? detail : s));
  const { mine, rest, closed, legacy } = splitSchoolRecords(schools, picked);
  const idem = crypto.randomUUID();
  const self = selfHref ?? ((extra: string) => `/reports/me?${extra}`);
  const result = resultHref ?? ((school: string) => `/admissions/possibilities?university=${encodeURIComponent(school)}`);
  const open = [...mine, ...rest];
  const needed = open.filter((s) => { const f = fieldOf(s); return !!f && (f.value === null || String(f.value).trim() === ""); }).length;
  const pending = scored ? scoredPending(open) : [];

  const row = (s: SchoolRecordSchoolDto, isMine: boolean) => {
    const f = fieldOf(s)!;
    const isFocus = s.school_id === want;
    const n = openOfferingCount(s);
    const depts = s.groups.filter((g) => g.input_open).flatMap((g) => (g.departments ?? []).map(departmentName)).filter((x): x is string => !!x);
    return (
      <SchoolRecordFieldForm
        key={s.school_id}
        s={s}
        f={f}
        idem={idem}
        action={action}
        hidden={hidden}
        mine={isMine}
        focus={isFocus}
        depts={depts.length ? [...new Set(depts)] : null}
        deptCount={n}
        deptHref={`${self(`sr=${s.school_id}`)}#sr-${s.school_id}`}
        done={isFocus && saved ? { text: `${where}에서 이 학교 학과 ${n}곳이 다시 판정됩니다.`, href: result(s.school) } : null}
      />
    );
  };

  return (
    <Shell>
      {pending.length > 0 && <SchoolRecordNotice schools={pending} where={where} href="#school-record" />}
      <p className="sr-lead">
        학생부 점수를 함께 반영하는 학교입니다. 내신을 넣기 전에는 수능 성분만 비교합니다. 넣으면 그 점수로 다시 판정합니다.
        {needed > 0 && <> 아직 넣지 않은 학교 <b className="num">{needed}</b>곳.</>}
      </p>
      <details className="sr-how">
        <summary>어디서 계산하나요?</summary>
        {/* 2026-12-18 하태성 님 확인: 어디가 대학성적분석 표 '학생부' 줄의 '2027학년도 내점수' 산출점수가 학생부 최종 점수(예: 가야대 간호 296.624 (300)) */}
        <p>대학 어디가(adiga.kr)에서 무료로 계산합니다.</p>
        <ol>
          <li>어디가 로그인 → &lsquo;학생부입력&rsquo;에서 학생부 성적 입력(나이스 연계 간편 입력 가능)</li>
          <li>&lsquo;성적관리 &gt; 수능/모의고사&rsquo;에 2027 수능 성적 등록(등록해야 대학별 점수가 나옴)</li>
          <li>&lsquo;대학성적분석&rsquo; → &lsquo;정시&rsquo; 탭 → 대학 검색 → 지원할 모집단위 줄</li>
          <li>표의 &lsquo;학생부&rsquo; 줄, &lsquo;2027학년도 내점수&rsquo;의 <b>산출점수</b>를 그대로 입력<br />예) <span className="num">296.624 (300)</span> → <span className="num">296.624</span> 입력. 괄호 안은 만점</li>
        </ol>
        <ul>
          <li>등급·원점수 아님. 괄호 안 만점이 &lsquo;넣을 점수&rsquo;의 만점과 다르면 넣지 말고 문의.</li>
          <li>학교마다 첫 입력 1회, 정정 3회까지 저장할 수 있습니다. 넣은 학교는 {savedWhere}에서 다시 판정하고, 자동 추천·와일드카드에는 넣지 않습니다.</li>
          <li>{SCHOOL_RECORD_INTRO}</li>
        </ul>
      </details>

      {open.length > 0 && (
        <div className="sr-table">
          <div className="sr-head" aria-hidden="true">
            <span>학교</span>
            <span>넣을 점수</span>
            <span>점수 입력</span>
            <span>가능한 점수</span>
            <span>상태</span>
          </div>
          {mine.length > 0 && <h3 className="sr-group">내가 담은 학교 {groupCount(mine)}</h3>}
          {mine.map((s) => row(s, true))}
          {rest.length > 0 && <h3 className="sr-group">{mine.length ? "그 밖에 입력할 학교" : "입력할 학교"} {groupCount(rest)}</h3>}
          {rest.map((s) => row(s, false))}
        </div>
      )}

      {closed.length > 0 && (
        <details className="sr-closed">
          <summary>반영 방식 확인 중인 학교 {closed.length}곳 — 확인되면 입력칸이 열립니다</summary>
          <p>{closed.map((s) => s.school).join(", ")}</p>
        </details>
      )}

      {/* 서버가 한 칸(field)을 주지 않는 옛 응답(개인용만): 묶음별 양식 */}
      {!hidden && legacy.length > 0 && (
        <div className="sr-list">
          {legacy.map((s) => {
            const left = correctionsLeft(s);
            const f = s.school_id === want;
            const n = s.groups.some((g) => g.input_open) && entryCount(s).filled === 0;
            return (
              <details key={s.school_id} id={`sr-${s.school_id}`} className="sr-card" open={f || undefined}>
                <summary>
                  <b>{s.school}</b>
                  {s.groups.some((g) => g.offering_ids.some((id) => picked.has(id))) && <span className="tag pick">담은 학교</span>}
                  {n ? <span className="tag need">입력 필요</span> : allEntered(s) ? <span className="tag done">입력함</span> : entryCount(s).filled > 0 ? <span className="tag part">일부 입력 {entryCount(s).filled}/{entryCount(s).open}</span> : null}
                  <small className="sr-left">{left === null ? "한도 없음(관리자 미리보기)" : schoolRecordLocked(s) ? "정정 횟수 소진" : s.saves_used === 0 ? `첫 입력 전 · 정정 ${left}회` : `남은 정정 ${left}회`}</small>
                </summary>
                {f && saved && <p className="sr-done" role="status">저장했습니다. {savedWhere} 결과는 새 내신 점수로 다시 계산됩니다.</p>}
                <SchoolRecordForm s={s} idem={idem} />
              </details>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

/** 묶음 머리 숫자: '22곳 · 입력함 1'(위 '아직 넣지 않은 학교 N곳'과 헷갈리지 않게, 2026-12-17 화면팀) */
function groupCount(list: SchoolRecordSchoolDto[]) {
  const done = list.filter((s) => { const f = fieldOf(s); return !!f && f.value !== null && String(f.value).trim() !== ""; }).length;
  return <span className="num">{list.length}곳{done > 0 && ` · 입력함 ${done}`}</span>;
}

/** 수능 저장 직후 알림에 넣을 학교 이름: field.input_open 참이고 field.value 가 빈 학교 */
export function scoredPending(schools: SchoolRecordSchoolDto[]): string[] {
  return schools.filter((s) => {
    const f = fieldOf(s);
    return !!f && f.input_open && (f.value === null || String(f.value).trim() === "");
  }).map((s) => s.school);
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="sr-h" className="rp-sec rp-srec" id="school-record">
      <h2 id="sr-h">대학별 내신 점수</h2>
      {children}
    </section>
  );
}
