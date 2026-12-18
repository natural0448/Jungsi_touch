"use server";

import { outside } from "@/lib/personal-access";
import { proBookmarkRemoveEnabled } from "@/lib/exam";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessDenied, ConnectionError, getCaller } from "@/lib/api";
import { emptyProfile, PROFILE_FIELDS, profileProblem, profileToTags, splitItems } from "@/lib/pro-profile";
import { proSource, validId } from "@/lib/api/pro-source";
import type { ScoresInput } from "@/lib/dto";
import { CSAT_EXAM, EXAM, csatOpen, finalOpen, proCsatEnabled } from "@/lib/exam";
import { buildProvisionalScores, type ProvisionalValues } from "@/lib/provisional-report";
import { checkSecondLanguage } from "@/lib/second-language";
import { badScoreText, CONTENT_REJECTED, MISSING_STANDARD, missingStandard, UNATTAINABLE_FIRST, unattainableRaw } from "@/lib/score-validity";
import type { ProvisionalFormState } from "../reports/me/provisional-actions";
import type { ProPrintDto, ProStudentInput } from "@/lib/pro-dto";
import type { ScoreFormState } from "../reports/me/actions";
import type { SchoolRecordState } from "../reports/me/school-record-actions";
import { CALC_KEYS, DED_KEYS, SCHOOL_RECORD_ERROR, calcKey, checkCalc, checkDeduction, checkSchoolRecordValue, deductionKey, fieldOf, schoolRecordsOf } from "@/lib/school-record";
import { proTabHref } from "@/lib/pro-p4";
import type { ScoreDefaults } from "../reports/me/score-form";

export type StudentFormState = { error: string; values: Record<string, string> } | null;

const MESSAGE: Record<string, string> = {
  // 교사별 학생 수(2026-11-29, 본체 마이그레이션 108·pro-api r55): 기관 관리자가 나눠 준 몫을 다 쓰면
  member_seat_quota_reached: "선생님이 받은 학생 수를 모두 사용했거나 아직 받은 수가 없습니다. 기관 관리자에게 학생 수를 더 나눠 달라고 요청해 주세요. 기관 관리자는 에듀터치 마이페이지 > 소속 기관 > 구성원 관리에서 나눠 줍니다.",
  student_seat_limit_reached: "계약한 학생 수를 모두 사용했습니다. 학생을 더 추가하려면 기관 관리자에게 계약 학생 수 조정을 요청해 주세요.",
  expected_version_changed: "다른 화면에서 먼저 바뀌었습니다. 화면을 새로 고친 뒤 다시 저장해 주세요.",
  contract_expired: "기관 계약 기간이 끝나 학생을 추가·수정할 수 없습니다.",
  role_not_allowed: "열람 전용 계정은 학생을 추가하거나 수정할 수 없습니다.",
  not_found: "학생을 찾지 못했습니다.",
  invalid_request: "입력 칸을 다시 확인해 주세요.",
};

/**
 * 폼 → 학생 입력. 이름 필수(실명 허용), 반·번호·상담 참고는 선택. 연락처·주민번호 칸은 두지 않는다.
 * 상담 참고(희망 계열·전공·대학·지역·기타, 항목마다 5개까지)는 서버 태그에 항목 하나씩 담는다(lib/pro-profile).
 * 메모 칸은 2026-11-13 최종관리자 결정으로 뺐다 — 보내지 않으므로 예전에 적은 메모는 서버에 그대로 남는다.
 */
function parse(fd: FormData): { input: ProStudentInput; values: Record<string, string> } | { error: string; values: Record<string, string> } {
  const keys = ["display_name", "class_label", "class_number", ...PROFILE_FIELDS.map((f) => `p_${f.key}`)];
  const values = Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "").trim()]));
  const name = values.display_name;
  if (!name || name.length > 40) return { error: "학생 이름을 1~40자로 넣어 주세요.", values };
  if (values.class_label.length > 20) return { error: "반은 20자 안으로 넣어 주세요.", values };
  if (values.class_number && !/^\d{1,3}$/.test(values.class_number)) return { error: "번호는 숫자로 넣어 주세요.", values };
  const profile = emptyProfile();
  for (const f of PROFILE_FIELDS) profile[f.key] = splitItems(values[`p_${f.key}`]);
  const problem = profileProblem(profile);
  if (problem) return { error: problem, values };
  return { input: { display_name: name, class_label: values.class_label || null, class_number: values.class_number || null, tags: profileToTags(profile) }, values };
}

function failText(e: unknown): string | null {
  if (e instanceof AccessDenied) return e.status === 401 ? "로그인이 필요합니다. 다시 로그인해 주세요." : MESSAGE[e.code] ?? `권한이 없어 처리하지 못했습니다. (문의 번호 ${e.code})`;
  if (e instanceof ConnectionError) return e.kind === "rate_limited" ? "요청이 겹쳐 잠시 제한되었습니다. 몇 초 뒤 다시 저장해 주세요. 입력한 값은 그대로 남아 있습니다." : `정시터치 서버에 연결할 수 없어 저장하지 못했습니다. (문의 번호 ${e.code})`;
  return null;
}

async function back(path: string): Promise<never> {
  const viaJs = (await headers()).has("next-action");
  redirect(viaJs ? path : `/jeongsi${path}`);
}

/** 학생 추가: 좌석 소모와 생성은 서버가 같은 경계에서 처리한다. 같은 화면에서 두 번 눌러도 같은 요청 키라 한 명만 생긴다 */
export async function createStudent(_prev: StudentFormState, fd: FormData): Promise<StudentFormState> {
  const orgId = String(fd.get("org_id") ?? "");
  const key = String(fd.get("idem") ?? "");
  const cv = Number(fd.get("contract_version"));
  const p = parse(fd);
  if ("error" in p) return p;
  if (!validId(orgId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(cv)) return { error: "화면을 새로 고친 뒤 다시 저장해 주세요.", values: p.values };
  let studentId: string;
  try {
    const r = await proSource().createStudent(await getCaller(), orgId, p.input, cv, key);
    if (!r.ok) return { error: MESSAGE[r.code] ?? `저장하지 못했습니다. (문의 번호 ${r.code})`, values: p.values };
    studentId = r.value.student_id;
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t, values: p.values };
    throw e;
  }
  return back(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`);
}

/** 학생 정보 수정(이름·반·번호·태그·메모). 다른 화면이 먼저 바꿨으면 409 로 막힌다 */
export async function updateStudent(_prev: StudentFormState, fd: FormData): Promise<StudentFormState> {
  const orgId = String(fd.get("org_id") ?? "");
  const studentId = String(fd.get("student_id") ?? "");
  const key = String(fd.get("idem") ?? "");
  const v = Number(fd.get("version"));
  const p = parse(fd);
  if ("error" in p) return p;
  if (!validId(orgId) || !validId(studentId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(v)) return { error: "화면을 새로 고친 뒤 다시 저장해 주세요.", values: p.values };
  try {
    const r = await proSource().updateStudent(await getCaller(), orgId, studentId, p.input, v, key);
    if (!r.ok) return { error: MESSAGE[r.code] ?? `저장하지 못했습니다. (문의 번호 ${r.code})`, values: p.values };
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t, values: p.values };
    throw e;
  }
  return back(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`);
}

const SCORE_MESSAGE: Record<string, string> = {
  invalid_second_language: "제2외국어/한문 과목과 등급(1~9)을 확인해 주세요. 응시하지 않았으면 미응시를 선택해 주세요.",
  input_right_exhausted: "이 학생은 이 시험 단계의 성적 입력 1회와 정정 1회를 모두 사용했습니다. 화면을 새로 고쳐 확인해 주세요.",
  expected_version_changed: "다른 화면에서 이 학생의 성적이 먼저 저장되었습니다. 화면을 새로 고쳐 확인해 주세요.",
  professional_student_archived: "보관된 학생이라 성적을 저장할 수 없습니다.",
  pack_version_mismatch: "시험 자료가 새로 바뀌었습니다. 화면을 새로 고친 뒤 다시 입력해 주세요.",
};
/** 성적표에 없는 점수 등 내용 거절 — 서버 SCORE_CONTENT_REJECTION_CODES. 2026-12-16 dep_pro_r114부터 저장·정정권 발급·횟수 없이 422 */
const CONTENT_REJECTIONS = new Set(["unobserved_standard_score", "invalid_score", "invalid_integer", "invalid_grade", "invalid_reported_grade", "invalid_reported_percentile", "reported_grade_conflict", "reported_percentile_conflict"]);

/**
 * 전문가용 학생 성적 저장 → 전체 위치 → 유리한 대학 찾기(자동 1회). 학생×시험×단계 입력 1회(개인용과 같은 규칙). 같은 화면에서 두 번 눌러도
 * 같은 요청 키라 한 번만 저장된다. 성적은 저장됐는데 분석만 못 했으면 그 사실을 알리고 다시 저장하지 말라고 한다.
 * 유리한 대학 찾기는 같은 성적이면 결과가 같으므로 저장 때 한 번만 계산한다(2026-11-13 최종관리자 결정: '다시 찾기' 없음,
 * 계산 횟수 = 학생·단계당 입력 1 + 정정 1). 이 단계만 실패하면 저장·전체 위치는 그대로 두고 학생 화면의 '찾기' 버튼으로 한 번 더 할 수 있다
 */
export async function submitStudentScores(prev: ScoreFormState, fd: FormData): Promise<ScoreFormState> {
  const int = (k: string) => {
    const v = String(fd.get(k) ?? "").trim();
    return v === "" ? undefined : Number(v);
  };
  const values: ScoreDefaults = {
    korean_choice: String(fd.get("korean_choice") ?? "") || undefined, korean: int("korean"),
    math_choice: String(fd.get("math_choice") ?? "") || undefined, math: int("math"),
    inq1: String(fd.get("inq1") ?? "") || undefined, inq1_score: int("inq1_score"),
    inq2: String(fd.get("inq2") ?? "") || undefined, inq2_score: int("inq2_score"),
    english: int("english"), history: int("history"),
    sl_subject: String(fd.get("sl_subject") ?? "") || undefined, sl_grade: int("sl_grade"),
  };
  const fail = (error: string, field?: string): ScoreFormState => ({ error, field, values, attempt: (prev?.attempt ?? 0) + 1 });
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), key = String(fd.get("idem") ?? "");
  const entry = Number(fd.get("entry_version")), stage = String(fd.get("stage") ?? "");
  if (!validId(orgId) || !validId(studentId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(entry) || !["mock", "provisional", "final"].includes(stage)) return fail("화면을 새로 고친 뒤 다시 저장해 주세요.");
  // 2026-11-23 0시 수능 가채점 전환 뒤에는 9월 모의평가 표준점수를 받지 않는다(서버도 9월 단계를 닫는다). 입력 횟수를 쓰지 않게 보내지 않는다
  if (csatOpen() && stage !== "final") return fail("9월 모의평가 성적 입력은 수능 가채점 전환과 함께 끝났습니다. 화면을 새로 고쳐 주세요. 입력 횟수는 쓰이지 않았습니다.");
  if (stage === "final" && !finalOpen()) return fail("실채점 성적 입력은 아직 열리지 않았습니다. 화면을 새로 고쳐 주세요.");
  const ks = values.korean, ms = values.math, i1 = values.inq1_score, i2 = values.inq2_score;
  // 모든 과목 필수(2026-11-22 대표님 결정). 개인용과 같은 목록
  if ([ks, ms, i1, i2].some((v) => v === undefined || Number.isNaN(v)) || !values.inq1 || !values.inq2 || missingStandard((k) => values[k]).length > 0) return fail(MISSING_STANDARD);
  const sl = stage === "final" ? checkSecondLanguage(values.sl_subject, values.sl_grade, "grade") : null;
  if (sl?.ok === false) return fail(sl.error, sl.field);
  if (fd.get("confirm") !== "on") return fail("저장 전 확인 창에서 학생 이름과 점수를 확인하고 '이대로 저장'을 눌러 주세요.", "confirm");
  const scores: ScoresInput = {
    exam_id: EXAM.exam_id,
    pack_version: EXAM.pack_version,
    korean: { standard_score: ks!, ...(values.korean_choice ? { choice: values.korean_choice } : {}) },
    math: { standard_score: ms!, ...(values.math_choice ? { choice: values.math_choice } : {}) },
    inquiry: [{ subject: values.inq1, standard_score: i1! }, { subject: values.inq2, standard_score: i2! }],
    ...(values.english !== undefined ? { english_grade: values.english } : {}),
    ...(values.history !== undefined ? { korean_history_grade: values.history } : {}),
    ...(sl ? { second_language: sl.taken ? { subject: sl.taken.subject, grade: sl.taken.value } : null } : {}),
  };
  const caller = await getCaller();
  const src = proSource();
  let step = "성적 저장";
  try {
    const saved = await src.createScore(caller, orgId, studentId, { exam_id: EXAM.exam_id, pack_version: EXAM.pack_version, stage, scores, expected_entry_version: entry }, `${key}:profile`);
    if (!saved.ok) {
      if (saved.status === 422 && CONTENT_REJECTIONS.has(saved.code)) return fail(`${CONTENT_REJECTED} (문의 번호 ${saved.code})`);
      return fail(SCORE_MESSAGE[saved.code] ?? MESSAGE[saved.code] ?? `저장하지 못했습니다. (문의 번호 ${saved.code})`);
    }
    step = "전체 분석";
    const p = saved.value.profile;
    const r = await src.analyzeOverall(caller, orgId, studentId, p.profile_id, p.profile_version, `${key}:overall`);
    if (!r.ok) return fail(`성적은 저장됐지만 전체 분석을 완료하지 못했습니다. 같은 성적을 다시 저장하지 말고 잠시 뒤 학생 화면을 다시 열어 주세요. (문의 번호 ${r.code})`);
    step = "대학 찾기";
    // 실패해도 저장·전체 위치는 끝났다. 학생 화면에 '찾기' 버튼이 남아 한 번 더 할 수 있다
    await candidatesWarm(src, caller, orgId, studentId, p.profile_id, p.profile_id, `${key}:candidates`).catch(() => null);
  } catch (e) {
    if (step === "전체 분석" && (e instanceof AccessDenied || e instanceof ConnectionError)) return fail(`성적은 저장됐지만 전체 분석을 완료하지 못했습니다. 같은 성적을 다시 저장하지 마세요. (문의 번호 ${e.code})`);
    const t = failText(e);
    if (t) return fail(t);
    throw e;
  }
  // scored=1: ① 내신 영역이 입력이 남은 학교를 알림 창으로 띄운다(2026-12-17)
  return back(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}&scored=1`);
}

const PROVISIONAL_MESSAGE: Record<string, string> = {
  invalid_choice: "국어·수학 선택과목을 목록에서 골라 주세요.",
  invalid_inquiry: "탐구 과목을 목록에서 골라 주세요.",
  duplicate_inquiry: "탐구 두 과목은 서로 달라야 합니다.",
  invalid_score: "원점수 범위를 확인해 주세요. 국어·수학·영어는 0~100, 한국사·탐구·제2외국어/한문은 0~50입니다.",
  invalid_integer: "원점수는 정수로 넣어 주세요.",
  invalid_second_language: "제2외국어/한문 과목과 원점수(0~50)를 확인해 주세요. 응시하지 않았으면 '미응시'를 골라 주세요.",
  score_stage_closed: "지금은 수능 가채점 성적을 입력할 수 있는 기간이 아닙니다. 입력 횟수는 쓰이지 않았습니다.",
  score_input_version_conflict: "다른 화면에서 이 학생의 성적이 먼저 저장되었습니다. 화면을 새로 고쳐 확인해 주세요.",
};

/**
 * 전문가용 학생 수능 가채점 저장(2026-11-21 대표님 결정: 오픈 때 개인용과 함께). 원점수는 개인용과 같은 형식으로
 * 그 학생의 pro.score.create(stage provisional) → pro.overall.analyze 로 저장한다. 교사 본인 계정(개인용 경로)에는
 * 절대 저장하지 않는다. 학생×가채점 단계 입력 1회 + 정정 1회(서버). 대학 찾기는 학교별 가채점 7단계 판정으로 한 번 부른다(2026-11-22).
 * 서버가 원점수 경로를 알기 전(JUNGSI_PRO_CSAT_ENABLED 꺼짐)에는 서버로 보내지 않는다.
 */
export async function submitStudentProvisional(prev: ProvisionalFormState, fd: FormData): Promise<ProvisionalFormState> {
  const int = (k: string) => {
    const v = String(fd.get(k) ?? "").trim();
    return v === "" ? undefined : Number(v);
  };
  const values: ProvisionalValues = {
    korean_choice: String(fd.get("korean_choice") ?? "") || undefined, korean: int("korean"),
    math_choice: String(fd.get("math_choice") ?? "") || undefined, math: int("math"),
    inq1: String(fd.get("inq1") ?? "") || undefined, inq1_raw: int("inq1_raw"),
    inq2: String(fd.get("inq2") ?? "") || undefined, inq2_raw: int("inq2_raw"),
    english: int("english"), history: int("history"),
    sl_subject: String(fd.get("sl_subject") ?? "") || undefined, sl_raw: int("sl_raw"),
  };
  const fail = (error: string, field?: string): ProvisionalFormState => ({ error, field, values, attempt: (prev?.attempt ?? 0) + 1 });
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), key = String(fd.get("idem") ?? "");
  const entry = Number(fd.get("entry_version"));
  // 2026-11-25: 수능 실채점 전환 뒤에는 가채점 원점수를 받지 않는다(학생 성적 입력은 표준점수 양식으로)
  if (!proCsatEnabled() || !csatOpen() || finalOpen()) return fail("지금은 이 화면에서 수능 가채점을 저장할 수 없습니다. 입력 횟수는 쓰이지 않았습니다. 화면을 새로 고쳐 주세요.");
  if (!validId(orgId) || !validId(studentId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(entry)) return fail("화면을 새로 고친 뒤 다시 저장해 주세요.");
  // 제2외국어/한문 미선택·과목만 고르고 원점수 없음은 서버로 보내기 전에 막는다(학생 입력 횟수를 쓰지 않는다)
  const built = buildProvisionalScores(values, CSAT_EXAM);
  if (!built.ok) return fail(built.error, built.field);
  if (fd.get("confirm") !== "on") return fail("저장 전 확인 창에서 학생 이름과 원점수를 확인하고 '이대로 저장'을 눌러 주세요.");
  // 받을 수 없는 원점수는 확인 창의 두 번 경고(학생 이름)를 거친 요청만 보낸다(2026-11-22 대표님 결정)
  const bad = unattainableRaw(values);
  if (bad.length > 0 && fd.get("ack_unattainable") !== "on") return fail(`${UNATTAINABLE_FIRST} (${badScoreText(bad)})`);
  const caller = await getCaller();
  const src = proSource();
  let step = "성적 저장";
  try {
    const saved = await src.createScore(caller, orgId, studentId, { exam_id: CSAT_EXAM.exam_id, pack_version: CSAT_EXAM.pack_version, stage: "provisional", scores: built.scores, expected_entry_version: entry }, `${key}:profile`);
    if (!saved.ok) {
      // 2026-12-16 하태성 님 결정(서버 dep_pro_r114): 내용 거절은 저장·횟수 없이 422. 입력 화면에 머문다
      if (saved.status === 422 && CONTENT_REJECTIONS.has(saved.code)) return fail(`${CONTENT_REJECTED} (문의 번호 ${saved.code})`);
      return fail(PROVISIONAL_MESSAGE[saved.code] ?? SCORE_MESSAGE[saved.code] ?? MESSAGE[saved.code] ?? `저장하지 못했습니다. (문의 번호 ${saved.code})`);
    }
    step = "예상 위치 계산";
    const p = saved.value.profile;
    const r = await src.analyzeOverall(caller, orgId, studentId, p.profile_id, p.profile_version, `${key}:overall`);
    if (!r.ok) return fail(`가채점 성적은 저장됐지만 예상 위치 계산을 끝내지 못했습니다. 같은 성적을 다시 저장하지 말고 잠시 뒤 학생 화면을 다시 열어 주세요. (문의 번호 ${r.code})`);
    // 학교별 가채점 판정(서버 dep_pro_r27)도 저장 때 자동 1회(11-13 결정과 같은 규칙). 서버가 아직 못 내면(409) 화면에 찾기 버튼이 남는다
    await candidatesWarm(src, caller, orgId, studentId, p.profile_id, p.profile_id, `${key}:candidates`).catch(() => null);
  } catch (e) {
    if (step !== "성적 저장" && (e instanceof AccessDenied || e instanceof ConnectionError)) return fail(`가채점 성적은 저장됐지만 예상 위치 계산을 끝내지 못했습니다. 같은 성적을 다시 저장하지 마세요. (문의 번호 ${e.code})`);
    const t = failText(e);
    if (t) return fail(t);
    throw e;
  }
  return back(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`);
}

export type ProActionState = { error: string; done?: undefined } | { done: string; error?: undefined } | null;

/**
 * 담기·빼기 성공 뒤(2026-11-23 대표님 지적: '담는 중…'에서 멈춘 채 리포트에 바로 보이지 않았다).
 * 전에는 학생 화면 전체로 다시 이동해 그 화면(유리한 대학 찾기 수백 줄·상담 자료)을 다 그릴 때까지 버튼이 '담는 중'이었다.
 * 이제 버튼은 바로 '담음'으로 바뀌고, 화면 새로 그리기는 버튼 쪽에서 뒤에서 한다. 스크립트 없는 양식 제출은 예전처럼 이동한다
 */
/**
 * 2026-11-24 운영: 전문가용 서버가 한동안 요청이 없다 깨어나는 첫 요청에서 대학 찾기가 CPU 시간 한도(2초, 546)에 걸린다
 * (판정 묶음·시험팩·카탈로그를 처음 읽는 비용). 실패하면 가벼운 ③ 판정 요청(한 대학 검색, 저장하지 않음)으로 서버가
 * 자료를 먼저 읽게 한 뒤 다른 요청 키로 한 번만 다시 찾는다. 계산과 결과는 그대로다
 */
async function candidatesWarm(
  src: ReturnType<typeof proSource>,
  caller: Awaited<ReturnType<typeof getCaller>>,
  orgId: string,
  studentId: string,
  profileId: string,
  pv: string | number,
  key: string,
) {
  const r = await src.candidates(caller, orgId, studentId, profileId, pv, key);
  if (r.ok || r.code !== "request_failed") return r;
  await src.analyzeP4(caller, orgId, studentId, { profile_id: profileId, expected_profile_version: pv, search: { university_q: "서울대학교" } }, `${key}:warm`).catch(() => null);
  return src.candidates(caller, orgId, studentId, profileId, pv, `${key}:retry`);
}

async function doneOrBack(path: string, done: string): Promise<ProActionState> {
  if ((await headers()).has("next-action")) return { done };
  redirect(`/jeongsi${path}`);
}

/** 유리한 대학 찾기: 지금 학생의 최근 성적(profile)으로 pro.candidates. 결과는 새 리포트 판에 남는다 */
export async function findCandidates(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), profileId = String(fd.get("profile_id") ?? "");
  const pv = String(fd.get("profile_version") ?? ""), key = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !validId(profileId) || !pv || !/^[0-9a-f-]{36}$/i.test(key)) return { error: "화면을 새로 고친 뒤 다시 눌러 주세요." };
  try {
    const r = await candidatesWarm(proSource(), await getCaller(), orgId, studentId, profileId, /^\d+$/.test(pv) ? Number(pv) : pv, key);
    if (!r.ok) return { error: r.code === "initial_overall_report_required" ? "먼저 전체 성적 위치 리포트를 만든 뒤 찾을 수 있습니다." : `대학을 찾지 못했습니다. (문의 번호 ${r.code})` };
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t };
    throw e;
  }
  return back(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`);
}

/**
 * 2026-11-24 대표님 결정: ② 탭을 열었는데 저장 때 자동 찾기가 실패해 결과가 아예 없으면 화면이 한 번 알아서 다시 찾는다.
 * 계산은 버튼(findCandidates)과 같고, 끝나면 학생 화면으로 옮기지 않고 그 자리에서 새로 그린다
 */
export async function autoFindCandidates(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), profileId = String(fd.get("profile_id") ?? "");
  const pv = String(fd.get("profile_version") ?? ""), key = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !validId(profileId) || !pv || !/^[0-9a-f-]{36}$/i.test(key)) return { error: "화면을 새로 고친 뒤 아래 버튼을 눌러 주세요." };
  try {
    const r = await candidatesWarm(proSource(), await getCaller(), orgId, studentId, profileId, /^\d+$/.test(pv) ? Number(pv) : pv, key);
    if (!r.ok) return { error: r.code === "initial_overall_report_required" ? "먼저 전체 성적 위치 리포트를 만든 뒤 찾을 수 있습니다." : `자동으로 찾지 못했습니다. 아래 버튼으로 다시 찾아 주세요. (문의 번호 ${r.code})` };
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t };
    return { error: "자동으로 찾지 못했습니다. 아래 버튼으로 다시 찾아 주세요." };
  }
  return { done: "찾음" };
}

/** 학생별 담기(찜). 고정된 리포트 판에 결속된다 */
export async function addStudentBookmark(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), reportId = String(fd.get("report_id") ?? "");
  const offeringId = String(fd.get("offering_id") ?? ""), key = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !validId(reportId) || !validId(offeringId) || !/^[0-9a-f-]{36}$/i.test(key)) return { error: "화면을 새로 고친 뒤 다시 눌러 주세요." };
  if (outside(offeringId)) return { error: "서비스 대상에서 제외된 모집단위입니다." }; // 2026-12-18: 개인용 담기와 같은 명부
  try {
    const r = await proSource().addBookmark(await getCaller(), orgId, studentId, reportId, offeringId, key);
    if (!r.ok) return { error: `담지 못했습니다. (문의 번호 ${r.code})` };
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t };
    throw e;
  }
  return doneOrBack(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`, "담음");
}

/** 담은 학교 빼기(2026-11-13, pro.bookmark.remove). 서버는 지우지 않고 뺀 기록을 쌓는다. 이미 빠졌으면 그대로 돌아간다 */
export async function removeStudentBookmark(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), reportId = String(fd.get("report_id") ?? "");
  const offeringId = String(fd.get("offering_id") ?? ""), key = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !validId(reportId) || !validId(offeringId) || !/^[0-9a-f-]{36}$/i.test(key)) return { error: "화면을 새로 고친 뒤 다시 눌러 주세요." };
  if (!proBookmarkRemoveEnabled()) return { error: "전문가용 빼기는 준비 중입니다." };
  try {
    const r = await proSource().removeBookmark(await getCaller(), orgId, studentId, reportId, offeringId, key);
    if (!r.ok && r.code !== "professional_bookmark_not_found") return { error: `빼지 못했습니다. (문의 번호 ${r.code})` };
  } catch (e) {
    const t = failText(e);
    if (t) return { error: t };
    throw e;
  }
  return doneOrBack(`/pro/students/${encodeURIComponent(studentId)}?org=${encodeURIComponent(orgId)}`, "뺌");
}

export type PrintState = { ok: true; data: ProPrintDto } | { ok: false; error: string } | null;

/**
 * 상담 리포트 인쇄본(pro.report.export). 쓰기 경로(멱등키)라 서버 동작으로만 부른다(Next 같은 출처 확인).
 * 워터마크의 기관·교사 코드·인쇄 시각·학생 이름은 서버가 준 값을 그대로 찍는다
 */
export async function exportStudentReport(_prev: PrintState, fd: FormData): Promise<PrintState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), reportId = String(fd.get("report_id") ?? "");
  const rev = Number(fd.get("revision_id")), key = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !validId(reportId) || !Number.isSafeInteger(rev) || rev < 1 || !/^[0-9a-f-]{36}$/i.test(key)) return { ok: false, error: "화면을 새로 고친 뒤 다시 눌러 주세요." };
  try {
    const r = await proSource().exportReport(await getCaller(), orgId, studentId, reportId, rev, key);
    if (!r.ok) return { ok: false, error: `인쇄본을 만들지 못했습니다. (문의 번호 ${r.code})` };
    return { ok: true, data: r.value };
  } catch (e) {
    const t = failText(e);
    if (t) return { ok: false, error: t };
    throw e;
  }
}

const ADMIN_MESSAGE: Record<string, string> = {
  management_mfa_required: "기관 관리자 확인이 필요합니다. 에듀터치에서 본인인증을 마친 뒤 다시 시도해 주세요.",
  professional_access_denied: "본인인증을 마친 기관 관리자만 할 수 있습니다. 본인인증을 하지 않았다면 에듀터치에서 먼저 해 주세요.",
  expected_version_changed: "다른 화면에서 이 학생 정보가 먼저 바뀌었습니다. 화면을 새로 고쳐 주세요.",
  invalid_request: "고른 담당자가 이 기관의 교사·열람 전용 구성원이 아닙니다.",
};
const adminText = (code: string) => ADMIN_MESSAGE[code] ?? `처리하지 못했습니다. (문의 번호 ${code})`;

/** 기관 관리자: 학생 담당 교사(·열람 전용) 목록을 새로 정한다(체크한 구성원 전체로 바꿈) */
export async function assignStudentAction(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), key = String(fd.get("idem") ?? "");
  const v = Number(fd.get("version"));
  const ids = fd.getAll("teacher").map(String);
  if (!validId(orgId) || !validId(studentId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(v) || ids.some((x) => !validId(x)) || new Set(ids).size !== ids.length) return { error: "화면을 새로 고친 뒤 다시 저장해 주세요." };
  try {
    const r = await proSource().assignStudent(await getCaller(), orgId, studentId, ids, v, key);
    if (!r.ok) return { error: adminText(r.code) };
  } catch (e) {
    if (e instanceof AccessDenied && e.status === 403) return { error: adminText(e.code) };
    const t = failText(e);
    if (t) return { error: t };
    throw e;
  }
  return back(`/pro/management?org=${encodeURIComponent(orgId)}`);
}

/** 기관 관리자: 학생 보관(목록에서 숨김, 기록은 남음, 계약 학생 수는 돌아오지 않음) */
export async function archiveStudentAction(_prev: ProActionState, fd: FormData): Promise<ProActionState> {
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), key = String(fd.get("idem") ?? "");
  const v = Number(fd.get("version"));
  if (fd.get("confirm") !== "on") return { error: "보관하려면 확인란을 체크해 주세요." };
  if (!validId(orgId) || !validId(studentId) || !/^[0-9a-f-]{36}$/i.test(key) || !Number.isSafeInteger(v)) return { error: "화면을 새로 고친 뒤 다시 눌러 주세요." };
  try {
    const r = await proSource().archiveStudent(await getCaller(), orgId, studentId, v, key);
    if (!r.ok) return { error: adminText(r.code) };
  } catch (e) {
    if (e instanceof AccessDenied && e.status === 403) return { error: adminText(e.code) };
    const t = failText(e);
    if (t) return { error: t };
    throw e;
  }
  return back(`/pro/management?org=${encodeURIComponent(orgId)}`);
}

/**
 * 2026-12-17 서버 dep_pro_r117: 학생 대학별 내신 한 칸 저장(담당 교사). 개인용과 같은 검사·횟수(학교마다 입력 1 + 정정 3).
 * 학교 정보는 서버 기준으로 다시 읽어 확인한다. 요청 키는 화면 값 + 학교 + 값(같은 내용 재시도는 다시 세지 않는다)
 */
export async function saveProSchoolRecord(_prev: SchoolRecordState, fd: FormData): Promise<SchoolRecordState> {
  const raw: Record<string, string> = { value: String(fd.get("value") ?? "") };
  // 2026-12-17 서버 dep_pro_r131: 상지대 출결 감점 칸
  for (const k of [...DED_KEYS, ...CALC_KEYS]) { const v = fd.get(k); if (typeof v === "string") raw[k] = v; }
  const fail = (error: string): SchoolRecordState => ({ ok: false, error, values: raw });
  const orgId = String(fd.get("org_id") ?? ""), studentId = String(fd.get("student_id") ?? ""), schoolId = String(fd.get("school_id") ?? ""), idem = String(fd.get("idem") ?? "");
  if (!validId(orgId) || !validId(studentId) || !/^[0-9]{3}$/.test(schoolId) || !/^[A-Za-z0-9-]{8,80}$/.test(idem)) return fail("화면을 새로 고친 뒤 다시 저장해 주세요.");
  if (!finalOpen()) return fail("실채점 성적 입력 기간에만 저장할 수 있습니다.");
  const src = proSource();
  const caller = await getCaller();
  if (!src.schoolRecords || !src.saveSchoolRecord) return fail("지금은 내신 점수를 저장할 수 없습니다.");
  let school;
  try {
    school = schoolRecordsOf(await src.schoolRecords(caller, orgId, studentId, EXAM.exam_id, EXAM.pack_version, "final", schoolId))?.schools.find((s) => s.school_id === schoolId) ?? null;
  } catch (e) {
    if (e instanceof AccessDenied) return fail("로그인이 끝났거나 이 학생을 담당하지 않습니다. 다시 로그인한 뒤 저장해 주세요.");
    if (e instanceof ConnectionError) return fail(`지금은 저장할 수 없습니다. 잠시 뒤 다시 시도해 주세요. (문의 번호 ${e.code})`);
    throw e;
  }
  const f = school ? fieldOf(school) : null;
  if (!f || !f.input_open) return fail("이 학교는 아직 입력할 수 없습니다. 화면을 새로 고쳐 주세요.");
  // 2026-12-18 서버 dep_pro_r132: 원자료 학교(광주대·호남대)는 calc 만
  if (f.calc) {
    const c = checkCalc(f.calc.mode, (k) => raw[k] ?? "");
    if (!c.ok) return fail(c.error);
    let res;
    try {
      res = await src.saveSchoolRecord(caller, orgId, studentId, { exam_id: EXAM.exam_id, pack_version: EXAM.pack_version, stage: "final", school_record: { school_id: schoolId, calc: c.value } }, `sr-${idem}-${schoolId}-${calcKey(c.value)}`);
    } catch (e) {
      if (e instanceof AccessDenied) return fail("로그인이 끝났거나 이 학생을 담당하지 않습니다. 다시 로그인한 뒤 저장해 주세요.");
      if (e instanceof ConnectionError) return fail(`저장 결과를 확인하지 못했습니다. 화면을 새로 고쳐 저장됐는지 먼저 확인해 주세요. (문의 번호 ${e.code})`);
      throw e;
    }
    if (!res.ok) return fail(`${SCHOOL_RECORD_ERROR[res.code] ?? "저장하지 못했습니다. 입력 값을 확인해 주세요."} (문의 번호 ${res.code})`);
    redirect(`${proTabHref(orgId, studentId, "", `sr=${schoolId}&saved=1`)}#sr-${schoolId}`);
  }
  const r = checkSchoolRecordValue(f, raw.value);
  if (!r.ok) return fail(r.error);
  if (r.value === null) return fail("점수를 넣어 주세요.");
  const d = f.deduction ? checkDeduction((k) => raw[k] ?? "") : { ok: true as const, value: null };
  if (!d.ok) return fail(d.error);
  let res;
  try {
    res = await src.saveSchoolRecord(caller, orgId, studentId, { exam_id: EXAM.exam_id, pack_version: EXAM.pack_version, stage: "final", school_record: { school_id: schoolId, value: r.value, ...(d.value ? { deduction: d.value } : {}) } }, `sr-${idem}-${schoolId}-${r.value}${d.value ? `-${deductionKey(d.value)}` : ""}`);
  } catch (e) {
    if (e instanceof AccessDenied) return fail("로그인이 끝났거나 이 학생을 담당하지 않습니다. 다시 로그인한 뒤 저장해 주세요.");
    if (e instanceof ConnectionError) return fail(`저장 결과를 확인하지 못했습니다. 화면을 새로 고쳐 저장됐는지 먼저 확인해 주세요. (문의 번호 ${e.code})`);
    throw e;
  }
  if (!res.ok) return fail(`${SCHOOL_RECORD_ERROR[res.code] ?? "저장하지 못했습니다. 입력 값을 확인해 주세요."} (문의 번호 ${res.code})`);
  redirect(`${proTabHref(orgId, studentId, "", `sr=${schoolId}&saved=1`)}#sr-${schoolId}`);
}
