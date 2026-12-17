import { AccessDenied, ConnectionError, type Caller, type JungsiSource } from "@/lib/api";
import {
  SCHOOL_RECORD_INTRO, allEntered, correctionsLeft, departmentName, entryCount, fieldOf, groupTitle, orderSchoolRecords, schoolOfOffering, schoolRecordLocked, schoolRecordsOf,
  type SchoolRecordSchoolDto,
} from "@/lib/school-record";
import { SchoolRecordForm } from "./school-record-form";
import { SchoolRecordFieldForm } from "./school-record-field-form";
import { SchoolRecordNotice } from "./school-record-notice";
import type { SchoolRecordState } from "./school-record-actions";

/**
 * 2페이지 '대학별 내신 점수'(2026-12-17 하태성 님 결정, 서버 dep_r147).
 * 학교별 카드: 묶음별 입력칸·남은 정정·저장. 연결로 온 학교 → 담은 학교 → 입력이 필요한 학교 순.
 * 목록 응답에는 학과·안내가 없어(64KB 한도) 연결로 온 학교 하나만 상세를 따로 받는다.
 * focus: 학교 번호(3자리) 또는 'o:모집단위 번호'(4페이지 '입력하기')
 */
export async function SchoolRecords({ src, caller, picked, focus, saved, scored = false, read: readOverride, action, hidden, where = "3·4페이지", savedWhere = "3·4·5페이지" }: {
  src?: JungsiSource; caller?: Caller; picked: ReadonlySet<string>; focus: string | null; saved: boolean;
  /** 2026-12-17: 수능 성적 저장 직후(scored=1) — 내신 입력이 남은 학교를 알림 창으로 */
  scored?: boolean;
  /** 2026-12-17 전문가용(dep_pro_r117): 학생별 조회·저장. hidden 은 org_id·student_id */
  read?: (schoolId?: string) => Promise<unknown>; action?: (prev: SchoolRecordState, fd: FormData) => Promise<SchoolRecordState>; hidden?: Record<string, string>;
  where?: string; savedWhere?: string;
}) {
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
  // 연결로 온 학교는 학과·안내까지(상세). 못 받으면 목록 값으로 그린다
  let detail: SchoolRecordSchoolDto | null = null;
  if (want) {
    try {
      detail = schoolRecordsOf(await read(want))?.schools.find((s) => s.school_id === want) ?? null;
    } catch (e) {
      if (!(e instanceof ConnectionError)) throw e;
    }
  }
  const rows = orderSchoolRecords(list.schools.map((s) => (detail && s.school_id === detail.school_id ? detail : s)), picked, want);
  const idem = crypto.randomUUID();
  const needed = rows.filter((r) => r.needed).length;
  // 알림 창 학교: 입력 칸이 열려 있고 값이 없는 학교(서버 field 그대로)
  const pending = scored ? scoredPending(rows.map((r) => r.s)) : [];
  return (
    <Shell>
      {pending.length > 0 && <SchoolRecordNotice schools={pending} where={where} href="#school-record" />}
      <p className="rp-note">{SCHOOL_RECORD_INTRO}</p>
      <p className="rp-foot">
        학생부 점수를 함께 반영하는 {rows.length}개 학교입니다. 이 학교들은 내신 점수를 넣기 전까지 지원가능성을 판정하지 않습니다({where} &lsquo;내신 입력 필요&rsquo;).
        학교마다 첫 입력 1회와 정정 3회까지 저장할 수 있습니다. 내신을 넣은 학교는 판정만 하고 자동 추천·와일드카드에는 넣지 않습니다.
        {needed > 0 && <> 아직 입력하지 않은 학교 <b className="num">{needed}</b>곳.</>}
      </p>
      <div className={`sr-list${rows.every((r) => fieldOf(r.s)) ? " grid" : ""}`}>
        {rows.map(({ s, focus: f, picked: p, needed: n }) => {
          const left = correctionsLeft(s);
          const one = fieldOf(s);
          // 2026-12-17 서버 dep_r151(하태성 님 결정): 학교마다 한 칸 — 학교 카드 격자(학교명·반영 요소·입력칸·/ 만점)
          if (one) {
            const depts = s.groups.map((g) => ({ g, d: (g.departments ?? []).map(departmentName).filter((x): x is string => !!x) })).filter((x) => x.d.length);
            return (
              <article key={s.school_id} id={`sr-${s.school_id}`} className={`sr-card one${f ? " focus" : ""}`}>
                <div className="sr-ch">
                  <b>{s.school}</b>
                  {p && <span className="tag pick">담은 학교</span>}
                  {n ? <span className="tag need">입력 필요</span> : allEntered(s) ? <span className="tag done">입력함</span> : null}
                </div>
                <small className="sr-left">{left === null ? "한도 없음(관리자 미리보기)" : schoolRecordLocked(s) ? "정정 횟수 소진" : s.saves_used === 0 ? `첫 입력 전 · 정정 ${left}회` : `남은 정정 ${left}회`}</small>
                {f && saved && <p className="sr-done" role="status">저장했습니다. {savedWhere} 결과는 새 내신 점수로 다시 계산됩니다.</p>}
                <SchoolRecordFieldForm s={s} f={one} idem={idem} action={action} hidden={hidden} />
                {depts.length > 0 && (
                  <details className="sr-more">
                    <summary>반영 학과 보기</summary>
                    <ul>{depts.map(({ g, d }) => <li key={g.group_id}>{groupTitle(g) && <b>{groupTitle(g)}</b>} {d.join(", ")}{!g.input_open && " (확인 중)"}</li>)}</ul>
                  </details>
                )}
              </article>
            );
          }
          // 전문가용은 학교 한 칸만(묶음별 양식은 개인용 옛 서버 대비)
          if (hidden) return null;
          return (
            <details key={s.school_id} id={`sr-${s.school_id}`} className="sr-card" open={f || undefined}>
              <summary>
                <b>{s.school}</b>
                {p && <span className="tag pick">담은 학교</span>}
                {n ? <span className="tag need">입력 필요</span> : allEntered(s) ? <span className="tag done">입력함</span> : entryCount(s).filled > 0 ? <span className="tag part">일부 입력 {entryCount(s).filled}/{entryCount(s).open}</span> : null}
                <small className="sr-left">{left === null ? "한도 없음(관리자 미리보기)" : schoolRecordLocked(s) ? "정정 횟수 소진" : s.saves_used === 0 ? `첫 입력 전 · 정정 ${left}회` : `남은 정정 ${left}회`}</small>
              </summary>
              {f && saved && <p className="sr-done" role="status">저장했습니다. 3·4·5페이지 결과는 새 내신 점수로 다시 계산됩니다.</p>}
              <SchoolRecordForm s={s} idem={idem} />
            </details>
          );
        })}
      </div>
    </Shell>
  );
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
