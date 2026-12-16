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
  school_id: string;
  school: string;
  saves_used: number;
  saves_limit: number | null;
  corrections_left: number | null;
  updated_at: string | null;
  groups: SchoolRecordGroupDto[];
};
export type SchoolRecordsDto = {
  format: "jungsi.school-record/v1";
  academic_year: number;
  catalog_version: string | null;
  schools: SchoolRecordSchoolDto[];
};

/** 서버가 학생 내신을 넣어 판정한 줄(band.score_scope). 자동 추천·와일드카드에는 오지 않는다 */
export const SCHOOL_RECORD_APPLIED = "school_record_applied";
export const isSchoolRecordApplied = (b: { score_scope?: string | null } | null | undefined) => b?.score_scope === SCHOOL_RECORD_APPLIED;
export const SCHOOL_RECORD_APPLIED_NOTE = "입력한 대학별 내신 환산점수를 함께 넣어 판정했습니다. 이 줄은 자동 추천·와일드카드에 넣지 않습니다.";
/** 4페이지 '내신 입력 필요' 줄의 '입력하기' → 2페이지 그 학교 카드(모집단위 번호로 학교를 찾는다) */
export const schoolRecordHref = (offeringId: string) => `/reports/me?sr=${encodeURIComponent(`o:${offeringId}`)}#school-record`;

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
/** 4페이지 줄 아래 한 줄: '학생부 98.5/100점 가정' */
export const assumptionLine = (a: RecordAssumption) => `학생부 ${short(cents(a.assumed))}/${short(cents(a.cap))}점 가정`;
/** 서울대 정성 가정(기본 + 평가) 덧붙임 */
function snuParts(a: RecordAssumption): string {
  const c = cents(a.cap), v = cents(a.assumed);
  if (c === 2000 && v === 1970) return "(기본 15점 + 평가 4.7점)";
  if (c === 4000 && v === 3940) return "(기본 30점 + 평가 9.4점)";
  return "";
}
/** 상세 문장(견본 승인안). 끝의 '에듀터치 추정'은 화면이 따로 붙인다 */
export function assumptionDetail(a: RecordAssumption): string {
  return `${a.component || "학생부"} ${short(cents(a.cap))}점 중 ${short(cents(a.assumed))}점 가정${snuParts(a)}. 합격선 학생도 같은 점수로 보고 수능 성적만으로 비교한 결과입니다. 실제 평가 점수에 따라 달라질 수 있습니다.`;
}

export function schoolRecordSplit(b: SplitBand): { total: string; csat: string; record: string; assumed: boolean } | null {
  // 정성 가정 학교 중 총점에 가정 점수를 더한 줄(in_total)도 같은 모양 — 더한 값은 assumed
  const ra = recordAssumptionOf(b);
  const assumed = !isSchoolRecordApplied(b) && !!ra?.in_total;
  if (!isSchoolRecordApplied(b) && !assumed) return null;
  const total = b?.school_score?.central, pts = assumed ? (b?.school_record_points ?? ra!.assumed) : b?.school_record_points;
  if (typeof total !== "string" || typeof pts !== "string" || !CENTS.test(total) || !CENTS.test(pts)) return null;
  const c = cents(total) - cents(pts);
  if (c < 0) return null;
  return { total, csat: (c / 100).toFixed(2), record: short(cents(pts)), assumed };
}
/** 내신 넣은 줄의 위치·유불리는 수능 반영분 분포 기준(다른 지원자 학생부 자료 없음) */
export const SCHOOL_RECORD_RANK_NOTE = "수능 반영분 기준";

export const SCHOOL_RECORD_INTRO = "대학별 환산 방식으로 계산한 학생부 점수를 입력합니다. 합격선은 학생부 만점의 98.5%로 가정했습니다.";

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
export function allowedOf(g: SchoolRecordGroupDto): string[] | null {
  return Array.isArray(g.allowed) && g.allowed.length ? g.allowed.map((x) => String(x)) : null;
}
/** 저장한 값(문자열) 또는 "" */
export const valueText = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

/** 입력 한 칸 확인. 빈 칸은 null(입력 안 함). 허용 목록 밖·범위 밖·소수 셋째 자리는 거절 */
export function checkSchoolRecordValue(g: SchoolRecordGroupDto, raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const t = raw.trim();
  if (t === "") return { ok: true, value: null };
  const allowed = allowedOf(g);
  if (allowed) return allowed.includes(t) ? { ok: true, value: t } : { ok: false, error: "목록에 있는 값만 고를 수 있습니다." };
  if (!/^[0-9]{1,4}(\.[0-9]{1,2})?$/.test(t)) return { ok: false, error: "숫자로, 소수 둘째 자리까지 넣어 주세요." };
  const n = Number(t), lo = num(g.min) ?? 0, hi = num(g.cap);
  if (n < lo || (hi !== null && n > hi)) return { ok: false, error: hi !== null ? `${fmt(lo)}~${fmt(hi)} 사이로 넣어 주세요.` : `${fmt(lo)} 이상으로 넣어 주세요.` };
  return { ok: true, value: t };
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
export const needsInput = (s: SchoolRecordSchoolDto) => { const c = entryCount(s); return c.open > 0 && c.filled === 0; };
/** 모든 열린 묶음에 값이 있으면 '입력함' */
export const allEntered = (s: SchoolRecordSchoolDto) => { const c = entryCount(s); return c.open > 0 && c.filled === c.open; };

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
};
