"use server";

import { redirect } from "next/navigation";
import { checkEulji, EULJI_RULE, type EuljiBand } from "@/lib/eulji-units";
import { AccessDenied, ConnectionError, getCaller, source } from "@/lib/api";
import { CALC_KEYS, DED_KEYS, SCHOOL_RECORD_ERROR, calcKey, checkCalc, checkDeduction, checkSchoolRecordValue, deductionKey, fieldOf, groupTitle, schoolRecordsOf } from "@/lib/school-record";
import type { CalcInput, DeductionInput } from "@/lib/school-record";
import { bumpSchoolRecordToken } from "@/lib/school-record-token";
import { page } from "@/lib/routes";
import { EXAM } from "@/lib/exam";

/** 실패하면 넣었던 값을 돌려준다(양식이 다시 그려져도 다시 치지 않게) */
export type SchoolRecordState = { ok: false; error: string; values: Record<string, string> } | { ok: true; message: string } | null;

async function sha(s: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 2026-12-17(서버 dep_r147): 학교 하나의 내신 점수 저장. POST /score-profiles { school_record }.
 * 요청 키는 화면을 그릴 때 정한 값 + 보낸 내용의 지문 — 같은 내용의 재시도는 다시 세지 않고, 값을 고쳐 다시 보내면 새 요청이 된다
 * (같은 키·다른 내용이면 서버가 409 school_record_conflict).
 */
export async function saveSchoolRecord(_prev: SchoolRecordState, fd: FormData): Promise<SchoolRecordState> {
  const schoolId = String(fd.get("school_id") ?? "");
  const idem = String(fd.get("idem") ?? "");
  const raw: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("g:") && typeof v === "string") raw[k.slice(2)] = v;
  // 2026-12-17 서버 dep_r151: 학교마다 한 칸(mode=one) — 값은 values.value 로 돌려준다
  const one = fd.get("mode") === "one";
  if (one) raw.value = String(fd.get("value") ?? "");
  // 2026-12-17 서버 dep_r165: 상지대 출결 감점 칸
  if (one) for (const k of [...DED_KEYS, ...CALC_KEYS]) { const v = fd.get(k); if (typeof v === "string") raw[k] = v; }
  if (schoolId === "126" && fd.has("eulji_units")) raw.eulji_units = String(fd.get("eulji_units") ?? "");
  const fail = (error: string): SchoolRecordState => ({ ok: false, error, values: raw });
  if (!/^[0-9]{3}$/.test(schoolId) || !/^[A-Za-z0-9-]{8,80}$/.test(idem)) return fail("화면을 새로 고친 뒤 다시 저장해 주세요.");
  const src = source();
  const caller = await getCaller();
  if (!src.readSchoolRecords || !src.saveSchoolRecord) return fail("지금은 내신 점수를 저장할 수 없습니다.");
  // 열린 묶음만 보낸다(닫힌 묶음은 서버가 422). 묶음 목록은 서버 기준으로 다시 읽는다
  let groups, school;
  try {
    const now = schoolRecordsOf(await src.readSchoolRecords(caller, schoolId));
    school = now?.schools.find((s) => s.school_id === schoolId) ?? null;
    groups = school?.groups ?? null;
  } catch (e) {
    if (e instanceof AccessDenied) return fail("로그인이 끝났습니다. 다시 로그인한 뒤 저장해 주세요.");
    if (e instanceof ConnectionError) return fail(`지금은 저장할 수 없습니다. 잠시 뒤 다시 시도해 주세요. (문의 번호 ${e.code ?? e.kind})`);
    throw e;
  }
  if (!groups || !school) return fail("이 학교의 내신 입력 정보를 찾지 못했습니다. 화면을 새로 고쳐 주세요.");
  const scoped = schoolId === "126" && (school.eulji_rule === EULJI_RULE || fieldOf(school)?.eulji_rule === EULJI_RULE);
  if (scoped && (fd.getAll("eulji_units").length !== 1 || (one ? fd.getAll("value").length !== 1 || Object.keys(raw).some(k => k !== "value" && k !== "eulji_units") : !!fieldOf(school) || fd.has("value"))))
    return fail("을지대 서식을 새로 열어 반영 이수단위를 확인해 주세요.");
  if (!scoped && fd.has("eulji_units")) return fail("입력 기준이 변경되었습니다. 화면을 새로 열어 주세요.");
  if (one) {
    const f = fieldOf(school);
    if (!f || !f.input_open) return fail("이 학교는 아직 입력할 수 없습니다. 화면을 새로 고쳐 주세요.");
    // 2026-12-18 서버 dep_r166: 원자료 학교(광주대·호남대)는 calc 만(value·deduction 같이 보내면 422)
    if (scoped) {
      if (f.calc || f.deduction) return fail("교과 적용 기준을 확인 중입니다.");
      const u = checkEulji(raw.value, raw.eulji_units);
      if (!u.ok) return fail(u.error);
      // 범위는 이수단위 구분 기준(checkEulji)만 본다 — 칸 만점·최소값(구분 합친 값)으로 다시 막지 않는다. 서버가 같은 범위로 다시 검사
      const body = { value: u.value, eulji_units: u.band };
      return send(src, caller, schoolId, body, JSON.stringify([schoolId, EULJI_RULE, u.value, u.band]), idem, fail);
    }
    if (f.calc) {
      const c = checkCalc(f.calc.mode, (k) => raw[k] ?? "");
      if (!c.ok) return fail(c.error);
      return send(src, caller, schoolId, { calc: c.value }, JSON.stringify([schoolId, "calc", calcKey(c.value)]), idem, fail);
    }
    const r = checkSchoolRecordValue(f, raw.value);
    if (!r.ok) return fail(r.error);
    if (r.value === null) return fail("점수를 넣어 주세요.");
    // 상지대만 deduction(다른 학교에 보내면 서버 422)
    const d = f.deduction ? checkDeduction((k) => raw[k] ?? "") : { ok: true as const, value: null };
    if (!d.ok) return fail(d.error);
    const payload = d.value ? { value: r.value, deduction: d.value } : { value: r.value };
    return send(src, caller, schoolId, payload, JSON.stringify([schoolId, "one", r.value, deductionKey(d.value)]), idem, fail);
  }
  const values: Record<string, string | null> = {};
  for (const g of groups) {
    if (!g.input_open) continue;
    const r = checkSchoolRecordValue(g, raw[g.group_id] ?? "");
    if (!r.ok) return fail(`${groupTitle(g) || "입력 칸"}: ${r.error}`);
    if (scoped && fd.getAll("g:" + g.group_id).length !== 1)
      return fail("열린 서식을 다시 확인해 주세요.");
    if (scoped && r.value !== null) {
      const v = checkEulji(r.value, raw.eulji_units);
      if (!v.ok) return fail(v.error);
    }
    values[g.group_id] = r.value;
  }
  if (!Object.values(values).some((v) => v !== null)) return fail("저장할 점수를 하나 이상 넣어 주세요.");
  if (scoped) {
    const band = raw.eulji_units;
    if (band !== "lt80" && band !== "ge80" && band !== "unknown") return fail("이수단위 구분을 확인해 주세요.");
    const key = JSON.stringify([schoolId, EULJI_RULE, band, Object.entries(values).sort(([a],[b]) => a.localeCompare(b))]);
    return send(src, caller, schoolId, { values, eulji_units:band }, key, idem, fail);
  }
  const body = JSON.stringify([schoolId, Object.entries(values).sort(([a], [b]) => a.localeCompare(b))]);
  return send(src, caller, schoolId, { values }, body, idem, fail);
}

async function send(
  src: ReturnType<typeof source>, caller: Awaited<ReturnType<typeof getCaller>>, schoolId: string,
  payload: { values: Record<string, string | null>; eulji_units?: EuljiBand } | { value: string | null; deduction?: DeductionInput; eulji_units?: EuljiBand } | { calc: CalcInput }, body: string, idem: string, fail: (e: string) => SchoolRecordState,
): Promise<SchoolRecordState> {
  let res;
  try {
    res = await src.saveSchoolRecord!(caller, schoolId, payload, `sr-${idem}-${await sha(body)}`);
  } catch (e) {
    if (e instanceof AccessDenied) return fail("로그인이 끝났습니다. 다시 로그인한 뒤 저장해 주세요.");
    if (e instanceof ConnectionError) return fail(`저장 결과를 확인하지 못했습니다. 화면을 새로 고쳐 저장됐는지 먼저 확인해 주세요. (문의 번호 ${e.code ?? e.kind})`);
    throw e;
  }
  if (!res.ok) return fail(`${SCHOOL_RECORD_ERROR[res.code] ?? "저장하지 못했습니다. 입력 값을 확인해 주세요."} (문의 번호 ${res.code})`);
  // 저장 뒤 3·4·5페이지는 새로 받는다(10분 재사용 열쇠를 바꾼다)
  const st = await src.readScoreInputStatus(caller, EXAM.exam_id).catch(() => null);
  await bumpSchoolRecordToken(st?.current_report_id ?? null);
  redirect(`${page("PAGE-02").path}?sr=${schoolId}&saved=1#sr-${schoolId}`);
}
