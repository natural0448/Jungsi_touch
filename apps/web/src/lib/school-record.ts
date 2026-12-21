/*
  2026-12-17 하태성 님 결정(서버 dep_r147): 학생부 정량 점수(교과·출결·봉사)를 반영하는 학교는 학생이 대학별 내신 환산점수를 넣어야 판정한다.
  2페이지 성적 입력 단계의 '대학별 내신 점수' 영역이 쓰는 모양과 계산. 화면(브라우저)·서버 모두 쓰므로 서버 전용 모듈을 import 하지 않는다.
  - 목록: GET /me/score-input-status?view=school_records (departments·note 는 비어 온다, 64KB 한도)
  - 학교 하나: 같은 주소 + school_id (departments·note 채움)
  - 저장: POST /score-profiles { school_record: { school_id, values } } — 학교마다 첫 입력 1회 + 정정 3회(관리자 미리보기는 한도 없음)
*/

export type SchoolRecordDepartment = string | { department?: string | null; name?: string | null; offering_id?: string | null; track?: string | null };
export type SchoolRecordGroupDto = {
  group_id: string;
  campus: string | null;
  track: string | null;
  round: string | null;
  component: string | null;
  cap: string | number | null;
  assumed: string | number | null;
  min: string | number | null;
  step: string | number | null;
  allowed: (string | number)[] | null;
  note: string | null;
  input_open: boolean;
  offering_ids: string[];
  departments: SchoolRecordDepartment[] | null;
  value: string | number | null;
};
export type SchoolRecordSchoolDto = {
  eulji_rule?: string | null;
  eulji_units?: string | null;
  school_id: string;
  school: string;
  saves_used: number;
  saves_limit: number | null;
  corrections_left: number | null;
  updated_at: string | null;
  groups: SchoolRecordGroupDto[];
  /** 2026-12-17 서버 dep_r151: 학교마다 한 칸 */
  field?: SchoolRecordFieldDto | null;
};
/**
 * 2026-12-17 서버 dep_r151(하태성 님 결정): 학교마다 한 칸 직접 입력.
 * value = 열린 묶음 값이 모두 같을 때 그 값, 아니면 null. 저장 { school_id, value } → 서버가 열린 묶음 모두에 같은 값
 */
export type SchoolRecordFieldDto = {
  /** 2026-12-21 서버 dep_r215: 을지대 일반Ⅰ(학교 126). 응답은 field.eulji {rule, units, recheck} — 여기서 평면 칸으로 바꿔 둔다 */
  eulji_rule?: string | null;
  eulji_units?: string | null;
  /** 저장 값이 저장한 이수단위 구분의 범위 밖 → 다시 확인 안내 */
  eulji_recheck?: boolean;
  component: string | null;
  cap: string | number | null;
  min: string | number | null;
  step: string | number | null;
  allowed: (string | number)[] | null;
  input_open: boolean;
  open_groups: number;
  closed_groups: number;
  value: string | number | null;
  /** 2026-12-17 서버 dep_r165: 0점(상지대 9등급)도 받는다 */
  zero_allowed?: boolean;
  /** 2026-12-17 서버 dep_r165: 상지대 출결 감점 */
  deduction?: DeductionFieldDto | null;
  /** 2026-12-18 서버 dep_r166: 원자료 입력 학교(광주대·호남대). 있으면 점수 칸 대신 원자료 칸 */
  calc?: CalcFieldDto | null;
};
export type SchoolRecordsDto = {
  format: "jungsi.school-record/v1";
  academic_year: number;
  catalog_version: string | null;
  schools: SchoolRecordSchoolDto[];
};

/** 서버가 학생 내신을 넣어 판정한 줄(band.score_scope). 자동 추천은 band.automatic_candidate 를 따른다(서버 r171, 66 PK). 와일드카드는 제외 */
export const SCHOOL_RECORD_APPLIED = "school_record_applied";
export const isSchoolRecordApplied = (b: { score_scope?: string | null } | null | undefined) => b?.score_scope === SCHOOL_RECORD_APPLIED;
export const SCHOOL_RECORD_APPLIED_NOTE = "입력한 대학별 내신 환산점수를 함께 넣어 판정했습니다.";
/** 2026-12-18 서버 r171: 자동 추천 여부는 서버 값(automatic_candidate)대로. 와일드카드는 늘 제외 */
export const schoolRecordAutoNote = (b: { automatic_candidate?: boolean | null } | null | undefined) =>
  b?.automatic_candidate === false ? "자동 추천·와일드카드에는 넣지 않습니다." : "와일드카드에는 넣지 않습니다.";
/** 4페이지 '내신 입력 필요' 줄의 '입력하기' → 2페이지 그 학교 카드(모집단위 번호로 학교를 찾는다) */
export const schoolRecordHref = (offeringId: string, base?: string) =>
  base ? `${base}${base.includes("?") ? "&" : "?"}sr=${encodeURIComponent(`o:${offeringId}`)}#school-record` : `/reports/me?sr=${encodeURIComponent(`o:${offeringId}`)}#school-record`;

const CENTS = /^-?[0-9]{1,5}(?:\.[0-9]{1,2})?$/;
const cents = (v: string) => Math.round(Number(v) * 100);
const short = (c: number) => { const t = (c / 100).toFixed(2); return t.replace(/\.00$/, "").replace(/(\.[0-9])0$/, "$1"); };
/**
 * 2026-12-17 서버 dep_r148(하태성 님 결정): 내신 넣은 줄의 '내 환산점수' = 수능 반영분 + 입력 내신.
 * school_score.central(대학 총점) − school_record_points(입력 내신) = 수능 반영분. 값이 없거나 모양이 다르면 null(점수 칸은 총점만)
 */
export type RecordAssumption = { component: string; cap: string; assumed: string; in_total: boolean };
type SplitBand = { score_scope?: string | null; school_record_points?: string | null; school_score?: { central: string | null } | null; record_assumption?: unknown } | null | undefined;
/**
 * 2026-12-17 서버 dep_r149(하태성 님 결정, 견본 승인안): 정성평가 학교는 학생부를 만점의 98.5%로 가정해 비교한다('정성 가정').
 * 모양이 다르면 null(표시하지 않는다)
 */
export function recordAssumptionOf(b: { record_assumption?: unknown } | null | undefined): RecordAssumption | null {
  const a = b?.record_assumption as Partial<RecordAssumption> | null | undefined;
  if (!a || typeof a !== "object" || typeof a.component !== "string" || typeof a.cap !== "string" || typeof a.assumed !== "string" || typeof a.in_total !== "boolean") return null;
  if (!CENTS.test(a.cap) || !CENTS.test(a.assumed) || cents(a.assumed) > cents(a.cap)) return null;
  return { component: a.component.trim(), cap: a.cap, assumed: a.assumed, in_total: a.in_total };
}
/**
 * 2026-12-17 담당자 회신 r2.1(서버 dep_r156): 같은 record_assumption 모양으로 두 가지가 온다.
 * 정성평가 학교(143행)는 '가정', 공식 기본점이 확인된 정량 학교(157행, 내신 미입력)는 '추정'. 반영 요소 이름으로 가른다(정성은 평가·정성·예상)
 */
export const isRecordEstimate = (a: RecordAssumption) => !/평가|정성|예상/.test(a.component);
export const recordWord = (a: RecordAssumption) => (isRecordEstimate(a) ? "추정" : "가정");
/** 4페이지 줄 아래 한 줄: '학생부 98.5/100점 가정'(정량 추정은 '추정') */
export const assumptionLine = (a: RecordAssumption) => `학생부 ${short(cents(a.assumed))}/${short(cents(a.cap))}점 ${recordWord(a)}`;
/** 서울대 정성 가정(기본 + 평가) 덧붙임 */
function snuParts(a: RecordAssumption): string {
  const c = cents(a.cap), v = cents(a.assumed);
  if (c === 2000 && v === 1993) return "(기본 15점 + 평가 4.93점)";
  if (c === 4000 && v === 3985) return "(기본 30점 + 평가 9.85점)";
  if (c === 2000 && v === 1970) return "(기본 15점 + 평가 4.7점)";
  if (c === 4000 && v === 3940) return "(기본 30점 + 평가 9.4점)";
  return "";
}
/** 상세 문장(견본 승인안). 끝의 '에듀터치 추정'은 화면이 따로 붙인다 */
export function assumptionDetail(a: RecordAssumption): string {
  if (isRecordEstimate(a)) return `${a.component || "학생부"} ${short(cents(a.cap))}점 중 ${short(cents(a.assumed))}점 추정(대학 공식 기본점 기준). 판정은 수능 성분으로 본 결과입니다. 내신을 넣으면 그 점수로 다시 판정합니다.`;
  return `${a.component || "학생부"} ${short(cents(a.cap))}점 중 ${short(cents(a.assumed))}점 가정${snuParts(a)}. 합격선 학생도 같은 점수로 보고 수능 성적만으로 비교한 결과입니다. 실제 평가 점수에 따라 달라질 수 있습니다.`;
}

export function schoolRecordSplit(b: SplitBand): { total: string; csat: string; record: string; assumed: boolean; word: "가정" | "추정"; capped?: boolean } | null {
  // 정성 가정 학교 중 총점에 가정 점수를 더한 줄(in_total)도 같은 모양 — 더한 값은 assumed
  const ra = recordAssumptionOf(b);
  const assumed = !isSchoolRecordApplied(b) && !!ra?.in_total;
  if (!isSchoolRecordApplied(b) && !assumed) return null;
  const total = b?.school_score?.central, pts = assumed ? (b?.school_record_points ?? ra!.assumed) : b?.school_record_points;
  if (typeof total !== "string" || typeof pts !== "string" || !CENTS.test(total) || !CENTS.test(pts)) return null;
  const c = cents(total) - cents(pts);
  if (c < 0) return null;
  // 2026-12-17 서버 dep_r164: 초당대 총점은 min(1000, 수능 + 학생부). 1,000점이면 상한에 걸렸을 수 있어 수능 몫을 빼서 보이지 않는다
  if (!assumed && cents(total) === 100000) return { total, csat: "", record: short(cents(pts)), assumed, word: "가정", capped: true };
  return { total, csat: (c / 100).toFixed(2), record: short(cents(pts)), assumed, word: ra && assumed ? recordWord(ra) : "가정" };
}
/** 참고 총점 설명(담당자 권장 문구) */
export const supplementNote = (s: { component: string; assumed: string }) =>
  `수능 환산점수와 ${s.component} 추정치 ${short(cents(s.assumed))}점을 합산한 추정 총점입니다. 대학의 실제 평가와 다를 수 있습니다.`;
/** 2026-12-17 서버 dep_r164: 두 계산 방식(A·B)의 단계가 달라 입력 내신을 반영하지 않은 줄(광주여) */
export const isTwoLanesDiffer = (b: { school_record_note?: string | null } | null | undefined) => b?.school_record_note === "two_lanes_differ";
export const TWO_LANES_NOTE = "입력 내신 미반영: 두 계산 방식의 단계가 달라 기존 판정 유지";

/**
 * 2026-12-17 서버 dep_r165: 상지대 school_record_points = 교과 − 출결 감점(9등급·감점이면 음수).
 * '수능 X + 내신 Y', 음수면 '수능 X − 내신 감점 25'
 */
export const splitText = (sp: { csat: string; record: string }) =>
  sp.record.startsWith("-") ? `수능 ${sp.csat} − 내신 감점 ${sp.record.slice(1)}` : `수능 ${sp.csat} + 내신 ${sp.record}`;

/** 내신 넣은 줄의 위치·유불리는 수능 반영분 분포 기준(다른 지원자 학생부 자료 없음) */
export const SCHOOL_RECORD_RANK_NOTE = "수능 반영분 기준";

export const SCHOOL_RECORD_INTRO = "내신을 넣기 전에는 수능 성분만 비교합니다. 넣으면 그 점수로 다시 판정합니다. 공식 기본점이 확인된 학교는 추정 학생부 점수를 함께 보입니다.";

/** 응답 모양 확인. 맞지 않으면 null(화면은 '불러오지 못함' 한 줄) */
export function schoolRecordsOf(v: unknown): SchoolRecordsDto | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Partial<SchoolRecordsDto>;
  if (d.format !== "jungsi.school-record/v1" || !Array.isArray(d.schools)) return null;
  const schools = d.schools.filter((s): s is SchoolRecordSchoolDto =>
    !!s && typeof s === "object" && typeof s.school_id === "string" && /^[0-9]{3}$/.test(s.school_id) && typeof s.school === "string"
    && typeof s.saves_used === "number" && Array.isArray(s.groups),
  ).map((s) => ({
    ...s,
    groups: s.groups.filter((g) => !!g && typeof g === "object" && typeof g.group_id === "string" && g.group_id !== "")
      .map((g) => ({ ...g, offering_ids: Array.isArray(g.offering_ids) ? g.offering_ids.filter((x) => typeof x === "string") : [] })),
  }));
  return { format: "jungsi.school-record/v1", academic_year: Number(d.academic_year) || 0, catalog_version: d.catalog_version ?? null, schools };
}

/** 남은 저장 횟수(첫 입력 포함). 관리자 미리보기(한도 없음)는 null */
export function savesLeft(s: Pick<SchoolRecordSchoolDto, "saves_used" | "saves_limit">): number | null {
  return s.saves_limit === null || s.saves_limit === undefined ? null : Math.max(0, s.saves_limit - s.saves_used);
}
/** 이번에 저장하면 남는 정정 횟수. 한도 없음이면 null */
export function correctionsAfterSave(s: Pick<SchoolRecordSchoolDto, "saves_used" | "saves_limit">): number | null {
  const left = savesLeft(s);
  return left === null ? null : Math.max(0, left - 1);
}
/** 저장 4번을 다 썼으면 잠근다 */
export function schoolRecordLocked(s: Pick<SchoolRecordSchoolDto, "saves_used" | "saves_limit">): boolean {
  const left = savesLeft(s);
  return left !== null && left <= 0;
}
/** 남은 정정 횟수 표시용: 서버 corrections_left 를 그대로, 없으면 계산 */
export function correctionsLeft(s: SchoolRecordSchoolDto): number | null {
  if (s.saves_limit === null) return null;
  if (typeof s.corrections_left === "number") return Math.max(0, s.corrections_left);
  const left = savesLeft(s) ?? 0;
  return s.saves_used === 0 ? Math.max(0, left - 1) : left;
}

const num = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
/** 허용 값 목록(문자열로). 비어 있으면 null(=min~cap 자유 입력) */
export function allowedOf(g: Pick<SchoolRecordGroupDto, "allowed">): string[] | null {
  return Array.isArray(g.allowed) && g.allowed.length ? g.allowed.map((x) => String(x)) : null;
}
/** 저장한 값(문자열) 또는 "" */
export const valueText = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** 입력 한 칸 확인. 빈 칸은 null(입력 안 함). 허용 목록 밖·범위 밖·소수 여덟째 자리 이상은 거절 */
/** 점수 글자 → 둘째 자리 사사오입 글자(부동소수 오차 없이 정수로). 2026-12-20부터 입력 검사에는 쓰지 않고 표시용으로만 남김 */
export function round2(t: string): string {
  // 2026-12-18 서버 dep_r179: 음수(경기대 하한 -0.5)는 절댓값 기준 사사오입(-0.255 → -0.26)
  const neg = t.startsWith("-");
  const [i, f = ""] = (neg ? t.slice(1) : t).split(".");
  if (f.length <= 2) return t;
  // 정수(센트)로만 계산한다 — 296.625 같은 값에서 부동소수 오차로 내림되지 않게
  const c = Number(i) * 100 + Number(f.slice(0, 2)) + (Number(f[2]) >= 5 ? 1 : 0);
  return `${neg && c > 0 ? "-" : ""}${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
}
export function checkSchoolRecordValue(g: Pick<SchoolRecordGroupDto, "allowed" | "min" | "cap"> & { step?: string | number | null; zero_allowed?: boolean }, raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const t = raw.trim();
  if (t === "") return { ok: true, value: null };
  const allowed = allowedOf(g);
  // 2026-12-20 담당자 회신 04_record(서버 dep_r198·dep_pro_r159): 반올림 없이 소수 일곱째 자리까지 그대로 검사·저장·판정.
  // 화면도 반올림하지 않고 넣은 글자 그대로 보내며, 하한·만점·허용 값·단위 검사를 정확한 값으로 한다(예전 dep_r178 둘째 자리 사사오입은 없앰)
  if (!/^-?[0-9]{1,4}(\.[0-9]{1,7})?$/.test(t)) return { ok: false, error: allowed ? `${fieldHint(g)} 가운데 하나를 넣어 주세요.` : "숫자로, 소수 일곱째 자리까지 넣어 주세요." };
  const n = Number(t);
  // 허용 값은 숫자로 맞춘다(99.5 = 99.50). 보낼 때는 서버가 준 글자 그대로
  if (allowed) {
    const hit = allowed.find((a) => Number.isFinite(Number(a)) && Number(a) === n);
    return hit !== undefined ? { ok: true, value: hit } : { ok: false, error: `${allowedFull(g) ?? fieldHint(g)} 가운데 하나를 넣어 주세요.` };
  }
  const lo = num(g.min) ?? 0, hi = num(g.cap), st = num(g.step ?? null);
  // 2026-12-17 서버 dep_r165: 상지대 9등급은 0점
  if (g.zero_allowed && n === 0) return { ok: true, value: "0" };
  if (n < lo || (hi !== null && n > hi)) return { ok: false, error: hi !== null ? `${fmt(lo)}~${fmt(hi)} 사이로 넣어 주세요.` : `${fmt(lo)} 이상으로 넣어 주세요.` };
  const E7 = 1e7;
  if (st && st > 0 && (Math.round(n * E7) - Math.round(lo * E7)) % Math.round(st * E7) !== 0) return { ok: false, error: `${fmt(st)}점 단위로 넣어 주세요.` };
  return { ok: true, value: t };
}

/**
 * 숫자 칸 아래 안내: 허용 값 9개 이하면 '가능한 점수: 99, 99.5, 100', 넘으면 '270~300, 1점 단위'처럼 줄인다.
 * 허용 값이 없으면 하한~만점(단위가 있으면 함께)
 */
export function fieldHint(f: Pick<SchoolRecordGroupDto, "allowed" | "min" | "cap"> & { step?: string | number | null; zero_allowed?: boolean }): string {
  const a = allowedOf(f);
  if (a) {
    const ns = a.map(Number);
    if (a.length <= 9 || !ns.every(Number.isFinite)) return `가능한 점수: ${a.map((x) => (CENTS.test(x) ? short(cents(x)) : x)).join(", ")}`;
    const s = [...ns].sort((x, y) => x - y);
    const d = Math.round((s[1] - s[0]) * 100);
    const even = d > 0 && s.every((v, i) => i === 0 || Math.round((v - s[i - 1]) * 100) === d);
    return even ? `가능한 점수: ${fmt(s[0])}~${fmt(s[s.length - 1])}, ${fmt(d / 100)}점 단위` : `가능한 점수: ${fmt(s[0])}~${fmt(s[s.length - 1])} 중 정해진 값`;
  }
  const lo = num(f.min) ?? 0, hi = num(f.cap), st = num(f.step ?? null);
  if (hi === null) return "";
  return `가능한 점수: ${fmt(lo)}~${fmt(hi)}${st ? `, ${fmt(st)}점 단위` : ""}${f.zero_allowed ? " 또는 0" : ""}`;
}
/** 허용 값이 10~60개이고 간격이 고르지 않으면 전부(예: 광주여 교과+출결 합계). 아니면 null */
export function allowedFull(f: Pick<SchoolRecordGroupDto, "allowed">): string | null {
  const a = allowedOf(f);
  if (!a || a.length <= 9 || a.length > 60 || !a.every((x) => CENTS.test(x))) return null;
  if (fieldHint({ allowed: a, min: null, cap: null }).includes("단위")) return null;
  return `가능한 점수: ${[...a].sort((x, y) => cents(x) - cents(y)).map((x) => short(cents(x))).join(", ")}`;
}
/** '/ 만점' 칸 글자(소수 끝 0 빼고) */
export function fieldCapText(f: Pick<SchoolRecordFieldDto, "cap">): string {
  const c = num(f.cap);
  return c === null ? "" : fmt(c);
}
/** 응답의 field 확인. 모양이 다르면 null(묶음별 양식으로 그린다) */
export function fieldOf(s: SchoolRecordSchoolDto): SchoolRecordFieldDto | null {
  const f = s.field as Partial<SchoolRecordFieldDto> | null | undefined;
  if (!f || typeof f !== "object" || typeof f.input_open !== "boolean") return null;
  const sn = (v: unknown) => (typeof v === "string" || typeof v === "number" ? v : null);
  return {
    component: typeof f.component === "string" ? f.component.trim() || null : null,
    cap: sn(f.cap), min: sn(f.min), step: sn(f.step),
    allowed: Array.isArray(f.allowed) ? f.allowed.filter((x): x is string | number => typeof x === "string" || typeof x === "number") : null,
    input_open: f.input_open,
    ...euljiOf(f),
    open_groups: Number(f.open_groups) || 0,
    closed_groups: Number(f.closed_groups) || 0,
    value: sn(f.value),
    zero_allowed: f.zero_allowed === true,
    deduction: deductionFieldOf(f.deduction),
    calc: calcFieldOf(f.calc),
  };
}
/** 서버 field.eulji 객체(dep_r215). 예전 평면 칸(eulji_rule·eulji_units)도 받는다 */
function euljiOf(f: Partial<SchoolRecordFieldDto> & { eulji?: unknown }): Pick<SchoolRecordFieldDto, "eulji_rule" | "eulji_units" | "eulji_recheck"> {
  const e = f.eulji && typeof f.eulji === "object" ? f.eulji as { rule?: unknown; units?: unknown; recheck?: unknown } : null;
  const rule = e ? e.rule : f.eulji_rule;
  const units = e ? e.units : f.eulji_units;
  return {
    eulji_rule: typeof rule === "string" ? rule : null,
    eulji_units: typeof units === "string" ? units : null,
    eulji_recheck: e?.recheck === true,
  };
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

/** 묶음 이름: '가군 · 일반전형 · 교과·출결' 처럼 있는 것만 */
export function groupTitle(g: SchoolRecordGroupDto): string {
  return [g.round ? `${g.round}군` : null, g.campus, g.track, g.component].filter((x) => x && String(x).trim()).join(" · ");
}
export function departmentName(d: SchoolRecordDepartment): string | null {
  if (typeof d === "string") return d.trim() || null;
  if (!d || typeof d !== "object") return null;
  return (d.department ?? d.name ?? null)?.trim() || null;
}

const hasValue = (g: SchoolRecordGroupDto) => !(g.value === null || g.value === undefined || g.value === "");
/** 열린 묶음 수와 값을 넣은 묶음 수 */
export function entryCount(s: SchoolRecordSchoolDto): { open: number; filled: number } {
  const open = s.groups.filter((g) => g.input_open);
  return { open: open.length, filled: open.filter(hasValue).length };
}
/** 열린 묶음이 있는데 하나도 넣지 않았으면 '입력 필요'(하나라도 넣었으면 아니다 — 2026-12-17 운영 확인) */
export const needsInput = (s: SchoolRecordSchoolDto) => {
  // 2026-12-17 서버 dep_r151: 한 칸(field)이 있으면 그 값으로만 판단
  const f = fieldOf(s);
  if (f) return f.input_open && !hasField(f.value);
  const c = entryCount(s); return c.open > 0 && c.filled === 0;
};
/** 모든 열린 묶음에 값이 있으면 '입력함'(한 칸이면 그 칸에 값이 있으면) */
export const allEntered = (s: SchoolRecordSchoolDto) => {
  const f = fieldOf(s);
  if (f) return hasField(f.value);
  const c = entryCount(s); return c.open > 0 && c.filled === c.open;
};
const hasField = (v: string | number | null) => !(v === null || v === "");

/** 모집단위 번호 → 그 학교 번호(4페이지 '입력하기' 연결) */
export function schoolOfOffering(schools: SchoolRecordSchoolDto[], offeringId: string): string | null {
  for (const s of schools) if (s.groups.some((g) => g.offering_ids.includes(offeringId))) return s.school_id;
  return null;
}

/**
 * 보이는 순서: 연결로 온 학교 → 담은 학교 → 입력이 필요한 학교 → 나머지. 같은 무리 안은 학교 이름 가나다.
 * picked: 담은 모집단위 번호(리포트 shortlist)
 */
export function orderSchoolRecords(schools: SchoolRecordSchoolDto[], picked: ReadonlySet<string>, focus: string | null) {
  const rows = schools.map((s) => ({
    s,
    focus: s.school_id === focus,
    picked: s.groups.some((g) => g.offering_ids.some((id) => picked.has(id))),
    needed: needsInput(s),
  }));
  const rank = (r: (typeof rows)[number]) => (r.focus ? 0 : r.picked ? 1 : r.needed ? 2 : 3);
  return rows.sort((a, b) => rank(a) - rank(b) || a.s.school.replace(/^국립/, "").localeCompare(b.s.school.replace(/^국립/, ""), "ko"));
}

/** 저장 오류 코드 → 문장 */
export const SCHOOL_RECORD_ERROR: Record<string, string> = {
  school_record_invalid: "입력 값을 다시 확인해 주세요. 허용 범위·목록 밖이거나 확인 중인 묶음이 들어 있습니다. 저장되지 않았고 횟수도 그대로입니다.",
  school_record_corrections_exhausted: "이 학교의 내신 점수는 저장 4번(첫 입력 1회·정정 3회)을 모두 썼습니다. 더 고칠 수 없습니다.",
  school_record_conflict: "같은 저장 요청이 다른 내용으로 먼저 처리됐습니다. 화면을 새로 고친 뒤 다시 저장해 주세요.",
  paid_required: "내신 점수 입력은 실채점 이용권 회원만 할 수 있습니다.",
  professional_storage_unavailable: "전문가용 내신 저장을 아직 열지 않았습니다. 잠시 뒤 다시 시도해 주세요. 저장되지 않았고 횟수도 그대로입니다.",
};

/* ── 2026-12-17 하태성 님 의견: 학생·학부모가 쉽게 넣는 표(학교 한 줄) ── */

/** 반영 요소를 학생 말로: '출결 단독' → '출결 점수', '교과·출결' → '교과+출결 합산', '정량 교과' → '교과 점수' */
export function componentPlain(c: string | null | undefined): string {
  if (!c || !c.trim()) return "학생부 점수";
  const parts = c
    .split(/[·+]/)
    .map((p) => p.replace(/정량|단독|합계|순점수|별도\s*감점/g, "").trim())
    .map((p) => (p === "출석" ? "출결" : p))
    .filter(Boolean);
  const uniq = [...new Set(parts)];
  if (!uniq.length) return "학생부 점수";
  return uniq.length > 1 ? `${uniq.join("+")} 합산` : `${uniq[0]} 점수`;
}
/** '넣을 점수' 칸: '교과+출결 합산 300점 만점' */
export function fieldWhat(f: Pick<SchoolRecordFieldDto, "component" | "cap"> & { deduction?: DeductionFieldDto | null; calc?: CalcFieldDto | null }): string {
  const cap = fieldCapText(f);
  // 2026-12-18 서버 dep_r166: 원자료 학교는 대학 계산 점수
  if (f.calc) return cap ? `대학 계산 점수 ${cap}점 만점` : "대학 계산 점수";
  // 2026-12-17 서버 dep_r165: 상지대는 숫자 칸이 교과점수만(출결은 아래 감점 칸)
  if (f.deduction) return cap ? `교과 점수 ${cap}점 만점` : "교과 점수";
  return cap ? `${componentPlain(f.component)} ${cap}점 만점` : componentPlain(f.component);
}
/** '가능한 점수' 칸(앞 글자 없이) */
export const fieldRange = (f: Pick<SchoolRecordGroupDto, "allowed" | "min" | "cap"> & { step?: string | number | null; zero_allowed?: boolean }) => fieldHint(f).replace(/^가능한 점수: /, "");
/** 입력칸이 열린 묶음의 학과(모집단위) 수 */
export function openOfferingCount(s: SchoolRecordSchoolDto): number {
  return new Set(s.groups.filter((g) => g.input_open).flatMap((g) => g.offering_ids)).size;
}
/** 저장한 값 글자(소수 끝 0 빼고) */
export function fieldValueText(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === "") return "";
  const t = String(v);
  return CENTS.test(t) ? short(cents(t)) : t;
}
const schoolKey = (s: SchoolRecordSchoolDto) => s.school.replace(/^국립/, "");
/**
 * 표 묶음: 담은 학교(담기·별표 모집단위가 이 학교에 있음) → 입력할 학교 → 반영 방식 확인 중(입력칸 닫힘).
 * 묶음 안은 학교 이름 가나다. field 가 없는 옛 응답 학교는 legacy 로 따로(개인용 묶음별 양식)
 */
export function splitSchoolRecords(schools: SchoolRecordSchoolDto[], picked: ReadonlySet<string>) {
  const by = (a: SchoolRecordSchoolDto, b: SchoolRecordSchoolDto) => schoolKey(a).localeCompare(schoolKey(b), "ko");
  const mine: SchoolRecordSchoolDto[] = [], rest: SchoolRecordSchoolDto[] = [], closed: SchoolRecordSchoolDto[] = [], legacy: SchoolRecordSchoolDto[] = [];
  for (const s of schools) {
    const f = fieldOf(s);
    if (!f) legacy.push(s);
    else if (!f.input_open) closed.push(s);
    else if (s.groups.some((g) => g.offering_ids.some((id) => picked.has(id)))) mine.push(s);
    else rest.push(s);
  }
  return { mine: mine.sort(by), rest: rest.sort(by), closed: closed.sort(by), legacy: legacy.sort(by) };
}

/* ── 2026-12-17 서버 dep_r165·dep_pro_r131: 상지대 28행 교과 + 출결 감점(담당자 v3 team_a/05 1절) ── */

/** 조회 응답 field.deduction */
export type SangjiDeductionSource =
  | { kind: "school"; absent: number; late: number; early: number; missed: number }
  | { kind: "ged"; average: string }
  | { kind: "direct"; points: string };
export type DeductionFieldDto = { mode: "sangji_attendance"; points: string | null; source: SangjiDeductionSource | null };
/** 저장 본문 school_record.deduction */
export type DeductionInput = SangjiDeductionSource;

const DIRECT_POINTS = ["0", "5", "10", "15", "25"] as const;
const intOk = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 999;

/** 응답 field.deduction 모양 확인. 상지대 방식이 아니면 null */
export function deductionFieldOf(v: unknown): DeductionFieldDto | null {
  const d = v as { mode?: unknown; points?: unknown; source?: unknown } | null | undefined;
  if (!d || typeof d !== "object" || d.mode !== "sangji_attendance") return null;
  const points = typeof d.points === "string" && (DIRECT_POINTS as readonly string[]).includes(String(Number(d.points))) ? String(Number(d.points)) : null;
  return { mode: "sangji_attendance", points, source: deductionSourceOf(d.source) };
}
function deductionSourceOf(v: unknown): SangjiDeductionSource | null {
  const s = v as Record<string, unknown> | null | undefined;
  if (!s || typeof s !== "object") return null;
  if (s.kind === "school" && intOk(s.absent) && intOk(s.late) && intOk(s.early) && intOk(s.missed)) return { kind: "school", absent: s.absent, late: s.late, early: s.early, missed: s.missed };
  if (s.kind === "ged" && typeof s.average === "string" && /^[0-9]{1,3}(?:\.[0-9]{1,2})?$/.test(s.average)) return { kind: "ged", average: s.average };
  if (s.kind === "direct" && typeof s.points === "string" && (DIRECT_POINTS as readonly string[]).includes(String(Number(s.points)))) return { kind: "direct", points: String(Number(s.points)) };
  return null;
}

/** 환산 결석 = 결석 + ⌊(지각 + 조퇴 + 결과) ÷ 3⌋ */
export const sangjiAbsence = (s: { absent: number; late: number; early: number; missed: number }) => s.absent + Math.floor((s.late + s.early + s.missed) / 3);
/** 감점(점). 검정고시 60 미만은 null(서버가 거절) */
export function sangjiDeduction(s: SangjiDeductionSource): number | null {
  if (s.kind === "direct") return Number(s.points);
  if (s.kind === "ged") {
    const a = Number(s.average);
    if (!Number.isFinite(a) || a < 60 || a > 100) return null;
    return a >= 95 ? 0 : a >= 85 ? 5 : a >= 70 ? 10 : 15;
  }
  const n = sangjiAbsence(s);
  return n <= 3 ? 0 : n <= 6 ? 5 : n <= 10 ? 10 : n <= 19 ? 15 : 25;
}

/**
 * 교과 반영 평균석차등급 → 교과점수. (105 − 5 × 등급) × 2, 등급 1.00~8.99 → 200~120.1, 9.00 → 0.
 * 등급은 소수 둘째 자리까지. 아니면 null
 */
export function sangjiGradeScore(raw: string): string | null {
  const t = raw.trim();
  if (!/^[1-9](?:\.[0-9]{1,2})?$/.test(t)) return null;
  const g = Math.round(Number(t) * 100);
  if (g < 100 || g > 900) return null;
  if (g === 900) return "0";
  const c = (10500 - 5 * g) * 2; // 1/100 점
  return (c / 100).toFixed(2).replace(/\.?0+$/, "");
}

/** 양식 칸 이름(개인·전문가 같은 양식) */
export const DED_KEYS = ["ded_kind", "ded_absent", "ded_late", "ded_early", "ded_missed", "ded_average", "ded_points"] as const;
/**
 * 양식 값 → 저장 본문 deduction. 고르지 않았으면 null(감점 없이 저장 — 판정은 그대로).
 * 학생부: 네 칸 모두 0 이상 정수 필수(빈칸을 0으로 바꾸지 않는다). 검정고시: 60~100 소수 둘째 자리까지. 직접: 0·5·10·15·25
 */
export function checkDeduction(get: (k: string) => string): { ok: true; value: DeductionInput | null } | { ok: false; error: string } {
  const kind = get("ded_kind").trim();
  if (!kind) return { ok: true, value: null };
  if (kind === "school") {
    const names: [string, string][] = [["ded_absent", "미인정 결석"], ["ded_late", "미인정 지각"], ["ded_early", "미인정 조퇴"], ["ded_missed", "미인정 결과"]];
    const n: number[] = [];
    for (const [k, label] of names) {
      const t = get(k).trim();
      if (t === "") return { ok: false, error: `${label} 횟수를 넣어 주세요. 없으면 0을 넣습니다.` };
      if (!/^[0-9]{1,3}$/.test(t)) return { ok: false, error: `${label} 횟수는 0 이상의 정수로 넣어 주세요.` };
      n.push(Number(t));
    }
    return { ok: true, value: { kind: "school", absent: n[0], late: n[1], early: n[2], missed: n[3] } };
  }
  if (kind === "ged") {
    const t = get("ded_average").trim();
    if (!/^[0-9]{1,3}(?:\.[0-9]{1,2})?$/.test(t)) return { ok: false, error: "검정고시 평균을 소수 둘째 자리까지 넣어 주세요." };
    const a = Number(t);
    if (a > 100) return { ok: false, error: "검정고시 평균은 100 이하로 넣어 주세요." };
    if (a < 60) return { ok: false, error: "검정고시 평균 60 미만은 상지대 반영 기준에 없습니다." };
    return { ok: true, value: { kind: "ged", average: t } };
  }
  if (kind === "direct") {
    const t = get("ded_points").trim();
    if (!(DIRECT_POINTS as readonly string[]).includes(t)) return { ok: false, error: "감점은 0, 5, 10, 15, 25 가운데 하나를 골라 주세요." };
    return { ok: true, value: { kind: "direct", points: t } };
  }
  return { ok: false, error: "출결 감점 입력 방법을 다시 골라 주세요." };
}
/** 요청 지문용 짧은 글자(같은 내용 재시도는 같은 키) */
export const deductionKey = (d: DeductionInput | null) =>
  !d ? "n" : d.kind === "school" ? `s${d.absent}x${d.late}x${d.early}x${d.missed}` : d.kind === "ged" ? `g${d.average.replace(".", "p")}` : `d${d.points}`;
/** 확인 창·상태 한 줄 */
export function deductionText(d: SangjiDeductionSource): string {
  const p = sangjiDeduction(d);
  if (d.kind === "school") return `학생부 출결: 결석 ${d.absent}·지각 ${d.late}·조퇴 ${d.early}·결과 ${d.missed} → 환산 결석 ${sangjiAbsence(d)}일, 감점 ${p}점`;
  if (d.kind === "ged") return `검정고시 평균 ${d.average} → 감점 ${p ?? "-"}점`;
  return `대학 확인 감점 ${p}점`;
}
export const SANGJI_NEED_DEDUCTION = "출결 감점을 넣어야 내신이 반영됩니다";

/* ── 2026-12-18 서버 dep_r166·dep_pro_r132: 원자료 입력(광주대 032·호남대 182). 점수는 서버가 계산, 직접 점수는 422 ── */
export type CalcMode = "gw_domestic" | "hn_domestic2015" | "ds_csat2" | "scu_csat2";
export type CalcFieldDto = { mode: CalcMode; source: Record<string, unknown> | null; hold: "over_cap" | null };
export type CalcInput =
  | { kind: "domestic"; average: string; absent: number; school_violence: false }
  | { kind: "domestic2015"; average: string; career: ("A" | "B" | "C")[]; units70: boolean }
  | { kind: "ds2027"; course: { g12: number; g34: number; g567: number; g8: number; g9: number }; career: { A: number; B: number; C: number } }
  | { kind: "scu2027"; y1: ScuYear; y2: ScuYear; y3: ScuYear; absent: number; late: number };
export type ScuYear = { g1: number; g2: number; g3: number; g4: number; g5: number; g6: number; g7: number; g8: number; g9: number };

export function calcFieldOf(v: unknown): CalcFieldDto | null {
  const c = v as { mode?: unknown; source?: unknown; hold?: unknown } | null | undefined;
  if (!c || typeof c !== "object" || (c.mode !== "gw_domestic" && c.mode !== "hn_domestic2015" && c.mode !== "ds_csat2" && c.mode !== "scu_csat2")) return null;
  const source = c.source && typeof c.source === "object" && !Array.isArray(c.source) ? (c.source as Record<string, unknown>) : null;
  return { mode: c.mode, source, hold: c.hold === "over_cap" ? "over_cap" : null };
}
/** 평균등급: 1~9, 소수 둘째 자리까지 */
const GRADE = /^[1-9](?:\.[0-9]{1,2})?$/;
const gradeOk = (t: string) => GRADE.test(t) && Number(t) >= 1 && Number(t) <= 9;

export const CALC_KEYS = ["calc_kind", "calc_average", "calc_absent", "calc_violence", "calc_career1", "calc_career2", "calc_career3", "calc_units70",
  "calc_g12", "calc_g34", "calc_g567", "calc_g8", "calc_g9", "calc_uA", "calc_uB", "calc_uC", "calc_nocareer", "calc_late",
  ...([1, 2, 3] as const).flatMap((y) => ([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((g) => `calc_y${y}g${g}` as const))] as const;
export const GW_EXCLUDED = "검정고시·외국고·학폭 감점 해당자는 대학 환산 결과 확인이 필요해 수능 성분으로만 비교합니다";
export const HN_EXCLUDED = "2015 개정 교육과정 이전 학력·검정고시는 대학 환산 결과 확인이 필요해 수능 성분으로만 비교합니다";
/* 2026-12-18 덕성여대 7001(수능우수Ⅱ 자유전공) mode ds_csat2 — 서버 배포 전 준비. 요강 p.25~27 */
export const DS_EXCLUDED = "검정고시·국외고 출신은 대학 환산 결과 확인이 필요해 수능 성분으로만 비교합니다";
export const DS_NO_CAREER_PICK = "진로선택 이수단위가 모두 0이면 '진로선택 과목 없음'을 골라 주세요.";
export const DS_COURSE = [["calc_g12", "g12", "1·2등급"], ["calc_g34", "g34", "3·4등급"], ["calc_g567", "g567", "5~7등급"], ["calc_g8", "g8", "8등급"], ["calc_g9", "g9", "9등급"]] as const;
export const DS_CAREER = [["calc_uA", "A", "A"], ["calc_uB", "B", "B"], ["calc_uC", "C", "C"]] as const;
/* 2026-12-18 서울기독대 083(2959·2963) mode scu_csat2 — 서버 dep_r170. 과목 점수 164−4×등급, 학년 평균 0.3/0.3/0.4 + 출결 */
export const SCU_EXCLUDED = "검정고시·비교내신·국외고 출신은 대학 환산 결과 확인이 필요해 수능 성분으로만 비교합니다";
export const SCU_YEARS = [[1, "1학년", "석차등급이 나오는 전 교과"], [2, "2학년", "국어·영어 교과"], [3, "3학년", "국어·영어 교과"]] as const;
export const SCU_GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const HN_OVER_CAP = "가산 합이 30점을 넘어 대학 환산 결과 확인 필요, 수능 성분으로만 비교";

/** 양식 값 → 저장 본문 calc. 대상 밖(검정고시·외국고·학폭 감점·2015 이전)은 저장하지 않는다 */
export function checkCalc(mode: CalcMode, get: (k: string) => string): { ok: true; value: CalcInput } | { ok: false; error: string } {
  if (mode === "scu_csat2") {
    const year = {} as Record<1 | 2 | 3, ScuYear>;
    for (const [y, label] of SCU_YEARS) {
      const o = {} as ScuYear; let sum = 0;
      for (const g of SCU_GRADES) {
        const t = get(`calc_y${y}g${g}`).trim();
        if (t === "") return { ok: false, error: `${label} ${g}등급 과목 수를 넣어 주세요. 없으면 0을 넣습니다.` };
        if (!/^[0-9]{1,3}$/.test(t)) return { ok: false, error: `${label} ${g}등급 과목 수는 0~999 정수로 넣어 주세요.` };
        o[`g${g}`] = Number(t); sum += Number(t);
      }
      if (sum === 0) return { ok: false, error: `${label}에 석차등급 과목이 없으면 이 대학 방식으로 계산할 수 없습니다. ${SCU_EXCLUDED}` };
      year[y] = o;
    }
    const a = get("calc_absent").trim(), l = get("calc_late").trim();
    if (a === "" || l === "") return { ok: false, error: "미인정 결석 일수와 미인정 지각·조퇴·결과 횟수를 넣어 주세요. 없으면 0을 넣습니다." };
    if (!/^[0-9]{1,3}$/.test(a) || !/^[0-9]{1,3}$/.test(l)) return { ok: false, error: "결석 일수와 지각·조퇴·결과 횟수는 0~999 정수로 넣어 주세요." };
    return { ok: true, value: { kind: "scu2027", y1: year[1], y2: year[2], y3: year[3], absent: Number(a), late: Number(l) } };
  }
  if (mode === "ds_csat2") {
    const units = (k: string, label: string): number | string => {
      const t = get(k).trim();
      if (t === "") return `${label} 이수단위 합을 넣어 주세요. 없으면 0을 넣습니다.`;
      if (!/^[0-9]{1,3}$/.test(t)) return `${label} 이수단위 합은 0~999 정수로 넣어 주세요.`;
      return Number(t);
    };
    const course = {} as { g12: number; g34: number; g567: number; g8: number; g9: number };
    for (const [k, key, label] of DS_COURSE) { const v = units(k, label); if (typeof v === "string") return { ok: false, error: v }; course[key] = v; }
    // 담당자 회신(12-18): 단순 빈칸은 CASE1(진로 과목 없음)이 아니다. '진로선택 과목 없음'을 직접 고른 경우에만 0,0,0
    const career = { A: 0, B: 0, C: 0 };
    if (get("calc_nocareer") !== "on") {
      for (const [k, key, label] of DS_CAREER) {
        const t = get(k).trim();
        if (t === "") return { ok: false, error: `진로선택 ${label} 이수단위 합을 넣어 주세요. 진로선택 과목이 없으면 '진로선택 과목 없음'을 고릅니다.` };
        if (!/^[0-9]{1,3}$/.test(t)) return { ok: false, error: `진로선택 ${label} 이수단위 합은 0~999 정수로 넣어 주세요.` };
        career[key] = Number(t);
      }
      if (career.A + career.B + career.C === 0) return { ok: false, error: DS_NO_CAREER_PICK };
    }
    if (course.g12 + course.g34 + course.g567 + course.g8 + course.g9 === 0) return { ok: false, error: DS_EXCLUDED };
    return { ok: true, value: { kind: "ds2027", course, career } };
  }
  const kind = get("calc_kind").trim();
  const avg = get("calc_average").trim();
  if (mode === "gw_domestic") {
    if (kind !== "domestic") return { ok: false, error: kind ? GW_EXCLUDED : "학력 구분을 골라 주세요." };
    if (get("calc_violence") === "on") return { ok: false, error: GW_EXCLUDED };
    if (!gradeOk(avg)) return { ok: false, error: "평균등급을 1~9 사이, 소수 둘째 자리까지 넣어 주세요." };
    const a = get("calc_absent").trim();
    if (a === "") return { ok: false, error: "결석일수를 넣어 주세요. 없으면 0을 넣습니다." };
    if (!/^[0-9]{1,3}$/.test(a)) return { ok: false, error: "결석일수는 0 이상의 정수로 넣어 주세요." };
    return { ok: true, value: { kind: "domestic", average: avg, absent: Number(a), school_violence: false } };
  }
  if (kind !== "domestic2015") return { ok: false, error: kind ? HN_EXCLUDED : "학력 구분을 골라 주세요." };
  if (!gradeOk(avg)) return { ok: false, error: "평균등급을 1~9 사이, 소수 둘째 자리까지 넣어 주세요." };
  const career: ("A" | "B" | "C")[] = [];
  for (const k of ["calc_career1", "calc_career2", "calc_career3"]) {
    const t = get(k).trim();
    if (t === "") continue;
    if (t !== "A" && t !== "B" && t !== "C") return { ok: false, error: "진로선택 성취도는 A·B·C 가운데 골라 주세요." };
    career.push(t);
  }
  const u = get("calc_units70").trim();
  if (u !== "yes" && u !== "no") return { ok: false, error: "이수단위 합이 70 이상인지 골라 주세요." };
  return { ok: true, value: { kind: "domestic2015", average: avg, career, units70: u === "yes" } };
}
/** 요청 지문용 */
export const calcKey = (c: CalcInput) =>
  c.kind === "scu2027" ? `scu${[c.y1, c.y2, c.y3].map((y) => SCU_GRADES.map((g) => y[`g${g}`]).join("-")).join("_")}a${c.absent}l${c.late}` :
  c.kind === "ds2027" ? `ds${[c.course.g12, c.course.g34, c.course.g567, c.course.g8, c.course.g9].join("-")}c${[c.career.A, c.career.B, c.career.C].join("-")}` :
  c.kind === "domestic" ? `gw${c.average.replace(".", "p")}a${c.absent}` : `hn${c.average.replace(".", "p")}c${c.career.join("") || "0"}u${c.units70 ? 1 : 0}`;
/** 확인 창 한 줄 */
export function calcText(c: CalcInput): string {
  if (c.kind === "scu2027") {
    const yt = (y: ScuYear) => SCU_GRADES.filter((g) => y[`g${g}`] > 0).map((g) => `${g}등급 ${y[`g${g}`]}`).join("·");
    return `1학년 ${yt(c.y1)} / 2학년 ${yt(c.y2)} / 3학년 ${yt(c.y3)} (과목 수) · 미인정 결석 ${c.absent}일 · 지각·조퇴·결과 ${c.late}회`;
  }
  if (c.kind === "ds2027") {
    const cr = c.career.A + c.career.B + c.career.C;
    return `등급 과목 이수단위 1·2등급 ${c.course.g12} · 3·4등급 ${c.course.g34} · 5~7등급 ${c.course.g567} · 8등급 ${c.course.g8} · 9등급 ${c.course.g9} / 진로선택 ${cr ? `A ${c.career.A} · B ${c.career.B} · C ${c.career.C}` : "없음"}`;
  }
  if (c.kind === "domestic") return `국내고 · 평균등급 ${c.average} · 결석 ${c.absent}일`;
  return `2015 개정 국내고 · 평균등급 ${c.average} · 진로선택 ${c.career.length ? c.career.join("·") : "없음"} · 이수단위 70 ${c.units70 ? "이상" : "미만"}`;
}
/** 저장된 원자료(source)를 양식 초깃값으로 */
export function calcDefaults(c: CalcFieldDto): Record<string, string> {
  const s = c.source ?? {};
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const out: Record<string, string> = {};
  if (s.kind === "domestic" || s.kind === "domestic2015") out.calc_kind = String(s.kind);
  if (s.average !== undefined) out.calc_average = str(s.average);
  if (s.absent !== undefined) out.calc_absent = str(s.absent);
  if (Array.isArray(s.career)) s.career.slice(0, 3).forEach((x, i) => { out[`calc_career${i + 1}`] = str(x); });
  if (typeof s.units70 === "boolean") out.calc_units70 = s.units70 ? "yes" : "no";
  // 서울기독 scu_csat2: year_grades [{g1..g9} ×3]·late
  const yg = s.year_grades;
  if (Array.isArray(yg)) yg.slice(0, 3).forEach((y, i) => { if (y && typeof y === "object") for (const g of SCU_GRADES) { const v = (y as Record<string, unknown>)[`g${g}`]; if (v !== undefined) out[`calc_y${i + 1}g${g}`] = str(v); } });
  if (s.late !== undefined) out.calc_late = str(s.late);
  // 덕성 ds_csat2: course_units·career_units
  const cu = s.course_units as Record<string, unknown> | undefined, ku = s.career_units as Record<string, unknown> | undefined;
  if (cu && typeof cu === "object") for (const [k, key] of DS_COURSE) if (cu[key] !== undefined) out[k] = str(cu[key]);
  if (ku && typeof ku === "object") {
    const z = DS_CAREER.every(([, key]) => Number(ku[key]) === 0);
    if (z) out.calc_nocareer = "on";
    else for (const [k, key] of DS_CAREER) if (ku[key] !== undefined) out[k] = str(ku[key]);
  }
  return out;
}
/** 서버 계산 내역 한 줄(있는 항목만): 교과·출결·진로·단위 가산 */
export function calcBreakdown(c: CalcFieldDto): string | null {
  const s = c.source;
  if (!s) return null;
  const n = (v: unknown) => (typeof v === "string" && /^-?[0-9]{1,4}(?:\.[0-9]{1,8})?$/.test(v)) || (typeof v === "number" && Number.isFinite(v)) ? String(v) : null;
  if (c.mode === "scu_csat2") {
    const ya = Array.isArray(s.year_avg) ? s.year_avg.map(n) : [], cp = n(s.course_points), at = n(s.attendance);
    if (cp === null || at === null) return null;
    return `${ya.length === 3 && ya.every((x) => x !== null) ? `학년 평균 ${ya.join("·")} → ` : ""}교과 ${cp} + 출결 ${at}`;
  }
  if (c.mode === "ds_csat2") {
    const ca = n(s.course_avg), ka = n(s.career_avg), t = n(s.total1000);
    if (ca === null || t === null) return null;
    const career = s.career_case1 === true ? "진로 과목 없음(요강 표 적용)" : ka === null ? null : `진로 평균 ${ka}`;
    return `교과 평균 ${ca}${career ? ` · ${career}` : ""} → ${t}/1000`;
  }
  const parts = ([["course", "교과"], ["attendance", "출결"], ["career_points", "진로"], ["unit_points", "단위"]] as const)
    .map(([k, l]) => { const v = n(s[k]); return v === null ? null : `${l} ${v}`; }).filter(Boolean);
  return parts.length ? parts.join(" + ") : null;
}
