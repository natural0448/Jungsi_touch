import { AccessDenied, ConnectionError, type Caller, type JungsiSource } from "@/lib/api";
import {
  SCHOOL_RECORD_INTRO, allEntered, correctionsLeft, entryCount, orderSchoolRecords, schoolOfOffering, schoolRecordLocked, schoolRecordsOf,
  type SchoolRecordSchoolDto,
} from "@/lib/school-record";
import { SchoolRecordForm } from "./school-record-form";

/**
 * 2페이지 '대학별 내신 점수'(2026-12-17 하태성 님 결정, 서버 dep_r147).
 * 학교별 카드: 묶음별 입력칸·남은 정정·저장. 연결로 온 학교 → 담은 학교 → 입력이 필요한 학교 순.
 * 목록 응답에는 학과·안내가 없어(64KB 한도) 연결로 온 학교 하나만 상세를 따로 받는다.
 * focus: 학교 번호(3자리) 또는 'o:모집단위 번호'(4페이지 '입력하기')
 */
export async function SchoolRecords({ src, caller, picked, focus, saved }: { src: JungsiSource; caller: Caller; picked: ReadonlySet<string>; focus: string | null; saved: boolean }) {
  if (!src.readSchoolRecords) return null;
  let list;
  try {
    list = schoolRecordsOf(await src.readSchoolRecords(caller));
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
      detail = schoolRecordsOf(await src.readSchoolRecords(caller, want))?.schools.find((s) => s.school_id === want) ?? null;
    } catch (e) {
      if (!(e instanceof ConnectionError)) throw e;
    }
  }
  const rows = orderSchoolRecords(list.schools.map((s) => (detail && s.school_id === detail.school_id ? detail : s)), picked, want);
  const idem = crypto.randomUUID();
  const needed = rows.filter((r) => r.needed).length;
  return (
    <Shell>
      <p className="rp-note">{SCHOOL_RECORD_INTRO}</p>
      <p className="rp-foot">
        학생부 점수를 함께 반영하는 {rows.length}개 학교입니다. 이 학교들은 내신 점수를 넣기 전까지 지원가능성을 판정하지 않습니다(3·4페이지 &lsquo;내신 입력 필요&rsquo;).
        학교마다 첫 입력 1회와 정정 3회까지 저장할 수 있습니다. 내신을 넣은 학교는 판정만 하고 자동 추천·와일드카드에는 넣지 않습니다.
        {needed > 0 && <> 아직 입력하지 않은 학교 <b className="num">{needed}</b>곳.</>}
      </p>
      <div className="sr-list">
        {rows.map(({ s, focus: f, picked: p, needed: n }) => {
          const left = correctionsLeft(s);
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

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="sr-h" className="rp-sec sr" id="school-record">
      <h2 id="sr-h">대학별 내신 점수</h2>
      {children}
    </section>
  );
}
