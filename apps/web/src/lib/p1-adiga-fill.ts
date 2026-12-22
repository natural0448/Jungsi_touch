import type { Cell, Row } from "./p1-shape";

/**
 * 1페이지 빈 50%·70%컷 칸을 대학어디가 발표값으로 채운다(2026-11-17 대표님 결정).
 * - 값은 DB의 대학어디가 원문 관측만, 같은 칸 후보가 여럿이면 어디가 첫 화면 표와 일치하는 값만 쓴다(화면팀이 대조해 만든 표).
 * - 이미 보이는 값은 바꾸지 않는다. 빈칸만 채운다.
 * - 표는 공개 저장소가 아니라 화면 서버 KV(ADIGA_FILL_KEY)에 둔다.
 */
export const ADIGA_FILL_KEY = "p1-adiga-fill:v1";
export const ADIGA_FILL_FORMAT = "jungsi.p1-adiga-fill/v1";
export const ADIGA_FILL_STATUS = "screen_adiga_fill";
const BASIS = "대학 환산점수";
const SLOTS = [["c50", "50%컷", 50], ["c70", "70%컷", 70]] as const;
const KEY = /^(2024|2025|2026)\|[0-9]{1,12}\|(50|70)%컷$/;
const VALUE = /^[0-9]{1,4}(?:\.[0-9]{1,4})?$/;
const MAX = 20000;
const RANK_KEY = /^(2024|2025|2026)\|[0-9]{1,12}\|[^|]{1,80}\|[가나다]$/;
const RANK_VALUE = /^[1-9][0-9]{0,5}$/;
const FILL_VALUE = /^(?:0|[1-9][0-9]{0,5}|undisclosed|unavailable)$/;
/** PK 미연결 관측 행(ob) 키: 학년도|observation:sha256 (2026-12-11 화면팀, 입학처 공식 값으로 채움) */
const OBS_KEY = /^(2024|2025|2026)\|observation:[0-9a-f]{64}$/;
/** 충원 칸 사유 코드(2026-11-19 대표님: 빈칸 없음, 발표 안 함·자료 없음은 '미발표') */
export const FILL_UNDISCLOSED = "fill_undisclosed";
/** 모집인원·경쟁률 칸 사유 코드: 대학어디가 원문 대조로 대학이 발표하지 않은 것이 확인됨(2026-12-15 화면팀 채움 표 v2) */
export const RECRUIT_UNDISCLOSED = "recruit_undisclosed";
const RC_VALUE = /^(?:0|[1-9][0-9]{0,5}|undisclosed)$/;
const CR_VALUE = /^(?:[0-9]{1,4}(?:\.[0-9]{1,4})?|undisclosed)$/;
/** 성적 칸 사유 코드: 3인 이하라 대학이 성적을 발표하지 않음 */
export const STATS_LE3 = "stats_le3_undisclosed";
/** 정본이 출처로 확인한 공식 미발표 상태(current_public_catalog 의 publication_status) */
export const OFFICIAL_NOT_PUBLISHED = "not_published";
const STAT_LABELS = new Set(["50%컷", "70%컷", "평균", "최저", "최고", "80%컷", "85%컷", "90%컷", "100%컷"]);
/** 원문 기준 표기 → 화면 기준 이름(p1-published-stats 의 BASIS_ORDER) */
const STAT_BASIS: Record<string, string> = {
  "대학 환산점수": "대학 환산점수",
  "수능 백분위(대학 반영 방식)": "대학 반영 백분위",
  "수능 등급 평균": "발표 수능 평균등급",
  "수능 성적(대학 발표 기준)": "대학 발표 총점",
};
/** 성적 칸 사유 코드 → 화면 문구(2026-11-20 대표님: 성적 칸도 빈칸 없음) */
export const STATS_CODE_TEXT: Record<string, string> = {
  le3: "3인 이하 미발표", no_recruit: "모집 없음", no_registrant: "등록자 없음", not_csat: "수능 미반영", undisclosed: "미발표",
};
/** p1-published-stats 의 statName 과 같은 규칙으로 50·70%컷 이름만 맞춘다(시험이 TS 확장자 없이 불러오도록 값 가져오기를 두지 않음) */
const cutName = (l: string | null) => {
  const m = /^(\d{1,3})(?:%컷|%cut|_percent_cut|%)$/i.exec((l ?? "").replace(/\s+/g, ""));
  return m ? `${Number(m[1])}%컷` : null;
};

export type AdigaFill = ReadonlyMap<string, string>;

/** KV 문자열을 검사해 표로 바꾼다. 형식이 하나라도 어긋나면 표 전체를 쓰지 않는다(null). */
export function parseAdigaFill(text: string | null): AdigaFill | null {
  if (text === null) return null;
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { return null; }
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
  const { format, cells, ranks, fills, confirmed, observed } = doc as { format?: unknown; cells?: unknown; ranks?: unknown; fills?: unknown; confirmed?: unknown; observed?: unknown };
  if (format !== ADIGA_FILL_FORMAT || !cells || typeof cells !== "object" || Array.isArray(cells)) return null;
  const entries = Object.entries(cells as Record<string, unknown>);
  if (entries.length === 0 || entries.length > MAX) return null;
  const out = new Map<string, string>();
  for (const [k, v] of entries) {
    if (!KEY.test(k) || typeof v !== "string" || !VALUE.test(v)) return null;
    out.set(k, v);
  }
  // 최종 합격 예비번호(담당자 v41 후속 대조로 원문에서 확인된 양수, 2026-11-19). 키: 학년도|PK|전형|군
  if (ranks !== undefined) {
    if (!ranks || typeof ranks !== "object" || Array.isArray(ranks)) return null;
    const rs = Object.entries(ranks as Record<string, unknown>);
    if (rs.length > MAX) return null;
    for (const [k, v] of rs) {
      if (!RANK_KEY.test(k) || typeof v !== "string" || !RANK_VALUE.test(v)) return null;
      out.set(`R|${k}`, v);
    }
  }
  // 대학어디가 원본의 성적(50%·70%컷) 또는 3인 이하 미발표(le3). 키: 학년도|PK|전형|군
  const { stats } = doc as { stats?: unknown };
  if (stats !== undefined) {
    if (!stats || typeof stats !== "object" || Array.isArray(stats)) return null;
    const ss = Object.entries(stats as Record<string, unknown>);
    if (ss.length > MAX) return null;
    for (const [k, v] of ss) {
      if (!RANK_KEY.test(k)) return null;
      if (typeof v === "string") {
        if (!Object.hasOwn(STATS_CODE_TEXT, v)) return null;
        out.set(`S|${k}`, v);
        continue;
      }
      if (!Array.isArray(v) || v.length < 1 || v.length > 4) return null;
      for (const it of v) {
        const { label, value, basis } = (it ?? {}) as { label?: unknown; value?: unknown; basis?: unknown };
        if (typeof label !== "string" || !STAT_LABELS.has(label) || typeof value !== "string" || !VALUE.test(value)) return null;
        if (typeof basis !== "string" || !Object.hasOwn(STAT_BASIS, basis)) return null;
        out.set(`S|${k}|${label}`, `${STAT_BASIS[basis]}\u0000${value}`);
      }
    }
  }
  // 대학어디가 '전형 결과' 표의 충원인원(명, 2026-11-19 화면팀 원문 대조). 0은 원문 표 값이 0인 칸만 담는다
  if (fills !== undefined) {
    if (!fills || typeof fills !== "object" || Array.isArray(fills)) return null;
    const fs = Object.entries(fills as Record<string, unknown>);
    if (fs.length > MAX) return null;
    for (const [k, v] of fs) {
      if (!RANK_KEY.test(k) || typeof v !== "string" || !FILL_VALUE.test(v)) return null;
      out.set(`F|${k}`, v);
    }
  }
  // 2026-11-24 담당자 회신12 03·03c: 정본 칸이 이미 보이는 실제 충원 인원(명)과 같은 값이면 '확인된 실제 충원 인원'으로 올린다.
  // 값이 다르면 아무것도 바꾸지 않는다(관측 ID·원문 좌표는 데이터팀 결속 자료에 있다). 키: 학년도|PK|전형|군
  if (confirmed !== undefined) {
    if (!confirmed || typeof confirmed !== "object" || Array.isArray(confirmed)) return null;
    const cs = Object.entries(confirmed as Record<string, unknown>);
    if (cs.length > MAX) return null;
    for (const [k, v] of cs) {
      if (!RANK_KEY.test(k) || typeof v !== "string" || !/^\d{1,6}$/.test(v)) return null;
      out.set(`C|${k}`, v);
    }
  }
  // 2026-12-11: PK가 아직 연결되지 않은 관측 행(대구대·한신대 등 통합모집 계열)의 충원인원. 대학 입학처 공식 자료로 화면팀이 확인한 값만
  if (observed !== undefined) {
    if (!observed || typeof observed !== "object" || Array.isArray(observed)) return null;
    const os = Object.entries(observed as Record<string, unknown>);
    if (os.length > MAX) return null;
    for (const [k, v] of os) {
      if (!OBS_KEY.test(k) || typeof v !== "string" || !FILL_VALUE.test(v)) return null;
      out.set(`O|${k}`, v);
    }
  }
  // 2026-12-15 화면팀 채움 표 v2: 모집인원(rc)·경쟁률(cr). 키: 학년도|PK|전형|군, 값 {"rc"?, "cr"?}. 'undisclosed'는 대학 미발표(원문 대조 확인)
  const { recruit } = doc as { recruit?: unknown };
  if (recruit !== undefined) {
    if (!recruit || typeof recruit !== "object" || Array.isArray(recruit)) return null;
    const es = Object.entries(recruit as Record<string, unknown>);
    if (es.length > MAX) return null;
    for (const [k, v] of es) {
      if (!RANK_KEY.test(k) || !v || typeof v !== "object" || Array.isArray(v)) return null;
      const o = v as Record<string, unknown>;
      const keys = Object.keys(o);
      if (keys.length === 0 || keys.some((x) => x !== "rc" && x !== "cr")) return null;
      if (o.rc !== undefined && (typeof o.rc !== "string" || !RC_VALUE.test(o.rc))) return null;
      if (o.cr !== undefined && (typeof o.cr !== "string" || !CR_VALUE.test(o.cr))) return null;
      if (typeof o.rc === "string") out.set(`RC|${k}`, o.rc);
      if (typeof o.cr === "string") out.set(`CR|${k}`, o.cr);
    }
  }
  // 2026-12-15 담당자 회신24·25 E/05a: 이상값 칸. 키는 cells 와 같은 학년도|PK|50%컷·70%컷, 값은 1.
  // mask: 원값(DB 원본·cells 모두)은 두고 화면에서 숫자만 숨긴다('확인 중'). nodiff: 값은 보이되 학년도 비교·위치 비교에서 뺀다
  for (const [name, tag] of [["mask", "HM"], ["nodiff", "HN"]] as const) {
    const h = (doc as Record<string, unknown>)[name];
    if (h === undefined) continue;
    if (!h || typeof h !== "object" || Array.isArray(h)) return null;
    const hs = Object.entries(h as Record<string, unknown>);
    if (hs.length > MAX) return null;
    for (const [k, v] of hs) {
      if (!KEY.test(k) || v !== 1) return null;
      out.set(`${tag}|${k}`, "1");
    }
  }
  // 2026-12-15 담당자 회신26 답신(채움 표 v15).
  // rnote: 모집인원·경쟁률 꼬리 문구(키 학년도|PK|전형|군). nodelta: 학년도 간 점수 차이만 뺌(키 cells 와 같음, 값 1). scale: 그해 만점(값 "600" 등)
  const { rnote, nodelta, scale } = doc as { rnote?: unknown; nodelta?: unknown; scale?: unknown };
  const objectOf = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>) : null);
  if (rnote !== undefined) {
    const es = objectOf(rnote);
    if (!es || es.length > MAX) return null;
    for (const [k, v] of es) {
      if (!RANK_KEY.test(k) || typeof v !== "string" || !/^[가-힣A-Za-z0-9 ·()]{1,30}$/.test(v)) return null;
      out.set(`RN|${k}`, v.trim());
    }
  }
  if (nodelta !== undefined) {
    const es = objectOf(nodelta);
    if (!es || es.length > MAX) return null;
    for (const [k, v] of es) {
      if (!KEY.test(k) || v !== 1) return null;
      out.set(`ND|${k}`, "1");
    }
  }
  if (scale !== undefined) {
    const es = objectOf(scale);
    if (!es || es.length > MAX) return null;
    for (const [k, v] of es) {
      if (!KEY.test(k) || typeof v !== "string" || !/^[1-9][0-9]{1,4}$/.test(v)) return null;
      out.set(`SC|${k}`, v);
    }
  }
  return out;
}

/**
 * 이상값 보류 표시(mask 가 nodiff 보다 앞선다), 학년도 차이 제외(nodelta), 만점(scale).
 * 같은 이름(50%컷·70%컷)의 대체 통계 칸에도 같은 표시를 붙인다
 */
function withHolds(r: Row, fill: AdigaFill): Row {
  let next: Row | null = null;
  for (const [slot, label] of SLOTS) {
    const k = `${r.y}|${r.pk}|${label}`;
    const h = fill.has(`HM|${k}`) ? "mask" : fill.has(`HN|${k}`) ? "nodiff" : null;
    const nd = fill.has(`ND|${k}`), fs = fill.get(`SC|${k}`);
    if (h === null && !nd && fs === undefined) continue;
    const mark = (c: Cell): Cell => ({ ...c, ...(h ? { h } : {}), ...(nd ? { nd: 1 as const } : {}), ...(fs !== undefined ? { fs } : {}) });
    next ??= { ...r };
    next[slot] = mark(next[slot]);
    if (next.alt.e.some((e) => cutName(e.l) === label)) {
      next.alt = { ...next.alt, e: next.alt.e.map((e) => (cutName(e.l) === label ? mark(e) : e)) };
    }
  }
  return next ?? r;
}

const filled = (label: string, p: number, v: string): Cell => ({
  v, s: ADIGA_FILL_STATUS, r: null, u: null, l: label, b: BASIS, co: "final_registrants", cc: "final_registrants",
  p, bc: "university_converted_score", at: null, ctx: null, url: null,
});

/**
 * 2026-12-22 서버 세션 요청: 대학어디가 원문의 의미 없는 특수값(9999·9999.x·99999 등)은 합격선·경쟁률 숫자가 아니다.
 * 원자료는 두고 화면 칸만 비운다(사유 SPECIAL_VALUE, 화면 '—'). 1P·4P·전문가용 모두 이 함수를 거친다
 */
export const SPECIAL_VALUE = "source_special_value_hidden";
const SPECIAL = /^9{4,}(?:\.[0-9]*)?$/;
const isSpecial = (v: string | null | undefined) => v != null && SPECIAL.test(v.trim());
function hideSpecial(r: Row): Row {
  let next: Row | null = null;
  for (const slot of ["c50", "c70", "rc", "cr", "ad", "rk"] as const) {
    if (!r[slot] || !isSpecial(r[slot].v)) continue;
    next ??= { ...r };
    next[slot] = { ...r[slot], v: null, r: SPECIAL_VALUE } as never;
  }
  if (r.alt?.e?.some((e) => isSpecial(e.v))) {
    next ??= { ...r };
    next.alt = { ...r.alt, e: r.alt.e.filter((e) => !isSpecial(e.v)) };
  }
  return next ?? r;
}

/**
 * 2026-12-23 담당자 v2 회신 03/02_홍익33: 홍익대 2026 정시 공시의 '50%' 열은 학교 추가 안내상 '정시 최종등록자 환산점수 평균'이다.
 * 이 33개 모집행(2027 PK)의 2026 '50%컷'은 50%컷으로 쓰지 않는다(원본·채움 표 어느 쪽에서 왔든 화면에서 비움).
 * 같은 행의 기존 평균 원문(예: 132.73)을 환산점수 평균으로 보고 ① 칸에 그대로 보인다. 70%컷·판정·위치는 그대로
 */
export const METRIC_IS_MEAN = "source_column_is_mean";
const HONGIK_2026_MEAN = new Set([
  "1000005716", "1000005717", "1000005718", "1000005719", "1000005720", "1000005721", "1000005722", "1000005723", "1000005724",
  "1000005725", "1000005726", "1000005727", "1000005728", "1000005729", "1000005730", "1000005731", "1000005732", "1000005733",
  "1000005734", "1000005735", "1000005736", "1000005737", "1000005738", "1000005739", "1000005740", "1000005741", "1000005742",
  "1000005743", "1000005745", "1000005746", "1000005747", "1000005748", "1000005749",
]);
/** 4페이지 연도별 근거: 이 모집행·학년도의 '50%컷'이 실제로는 평균인지(offering_id '2027:PK' 또는 PK) */
export const isMeanColumn = (pk: string, year: number) => year === 2026 && HONGIK_2026_MEAN.has(pk.slice(pk.lastIndexOf(":") + 1));
function meanColumn(r: Row): Row {
  if (r.y !== 2026 || r.pk === null || !HONGIK_2026_MEAN.has(r.pk)) return r;
  const { h: _h, nd: _nd, fs: _fs, ...rest } = r.c50;
  const c50: Cell = { ...rest, v: null, r: METRIC_IS_MEAN };
  const e = r.alt.e.map((c) => (cutName(c.l) === null && (c.l ?? "").replace(/\s+/g, "") === "평균" && c.v !== null && c.v.trim() !== ""
    ? { ...c, b: BASIS, co: "final_registrants", cc: "final_registrants", bc: "university_converted_score" }
    : cutName(c.l) === "50%컷" ? { ...c, v: null, r: METRIC_IS_MEAN } : c));
  return { ...r, c50, alt: { ...r.alt, e } };
}

/** 행을 바꾸지 않고, 채운 칸이 있는 행만 새 객체로 돌려준다. 특수값 칸은 채움표가 없어도 비운다 */
export function applyAdigaFill(rows: Row[], fill: AdigaFill | null): Row[] {
  return (!fill || fill.size === 0 ? rows : fillRows(rows, fill)).map((r) => meanColumn(hideSpecial(r)));
}

function fillRows(rows: Row[], fill: AdigaFill): Row[] {
  return rows.map((r) => {
    if (r.y >= 2027) return r;
    if (r.pk === null) {
      const people = r.ob ? fill.get(`O|${r.y}|${r.ob}`) : undefined;
      if (people === undefined || r.ad.s === OFFICIAL_NOT_PUBLISHED || (r.ad.v ?? "").trim() !== "") return r;
      const missing = people === "undisclosed" || people === "unavailable";
      return { ...r, ad: { v: missing ? null : people, s: ADIGA_FILL_STATUS, r: missing ? FILL_UNDISCLOSED : null, u: missing ? null : "명", l: "충원인원", at: null, ctx: null } };
    }
    let next: Row | null = null;
    // 학년도·PK·전형·군이 같은 검수된 발표값만 각 빈 칸에 채운다.
    const key = `${r.y}|${r.pk}|${r.t ?? ""}|${(r.g ?? "").replace(/군$/, "")}`;
    const rank = fill.get(`R|${key}`), people = fill.get(`F|${key}`);
    // 이전 KV의 값은 정본이 미발표로 판정한 칸을 덮지 않는다.
    if (r.rk.s !== OFFICIAL_NOT_PUBLISHED && (r.rk.v ?? "").trim() === "" && rank !== undefined) {
      next = { ...r, rk: { v: rank, s: ADIGA_FILL_STATUS, r: null, u: "번", l: "최종 합격 예비번호", at: null, ctx: null } };
    }
    const confirmedPeople = fill.get(`C|${key}`);
    if (confirmedPeople !== undefined && r.ad.u === "명" && r.ad.s !== OFFICIAL_NOT_PUBLISHED && r.ad.s !== "verified_official" &&
      (r.ad.v ?? "").trim().replace(/\.0+$/, "") === confirmedPeople) {
      next = { ...(next ?? r), ad: { ...r.ad, s: ADIGA_FILL_STATUS, r: null, l: "충원인원" } };
    }
    if (r.ad.s !== OFFICIAL_NOT_PUBLISHED && (r.ad.v ?? "").trim() === "" && people !== undefined) {
      const missing = people === "undisclosed" || people === "unavailable";
      next = { ...(next ?? r), ad: { v: missing ? null : people, s: ADIGA_FILL_STATUS, r: missing ? FILL_UNDISCLOSED : null, u: missing ? null : "명", l: "충원인원", at: null, ctx: null } };
    }
    // 모집인원·경쟁률(2026-12-15): 빈 칸만, 정본 not_published 는 덮지 않는다. 미발표는 값 없이 사유 코드만
    for (const [slot, tag] of [["rc", "RC"], ["cr", "CR"]] as const) {
      const v = fill.get(`${tag}|${key}`);
      const cur = (next ?? r)[slot];
      if (v === undefined || cur.s === OFFICIAL_NOT_PUBLISHED || (cur.v ?? "").trim() !== "") continue;
      next = { ...(next ?? r), [slot]: v === "undisclosed"
        ? { ...cur, v: null, s: ADIGA_FILL_STATUS, r: RECRUIT_UNDISCLOSED }
        : { ...cur, v, s: ADIGA_FILL_STATUS, r: null, u: slot === "rc" ? "명" : (cur.u ?? "대1") } };
    }
    const code = fill.get(`S|${key}`);
    let addedStats = false;
    for (const [slot, label, p] of SLOTS) {
      const cur = (next ?? r)[slot];
      if (cur.v !== null && cur.v.trim() !== "") continue;
      const v = fill.get(`S|${key}|${label}`);
      if (v !== undefined) {
        const [basis, value] = v.split("\u0000");
        next ??= { ...r };
        next[slot] = { ...filled(label, p, value), b: basis };
        addedStats = true;
      }
    }
    // 50%·70%컷 밖의 지표(평균·최저·최고·다른 %컷)는 대체 통계 목록에 붙인다. 이미 값이 보이는 행에는 붙이지 않는다
    const base = next ?? r;
    const shown = [base.c50, base.c70, ...base.alt.e].some((c) => c.v !== null && c.v.trim() !== "");
    if (!shown || addedStats) {
      const extra: Cell[] = [];
      for (const label of STAT_LABELS) {
        if (label === "50%컷" || label === "70%컷") continue;
        const v = fill.get(`S|${key}|${label}`);
        if (v === undefined) continue;
        const [basis, value] = v.split("\u0000");
        extra.push({ v: value, s: ADIGA_FILL_STATUS, r: null, u: null, l: label, b: basis, co: "final_registrants", cc: "final_registrants", at: null, ctx: null } as Cell);
      }
      if (extra.length) {
        next ??= { ...r };
        next.alt = { ...base.alt, e: [...base.alt.e, ...extra] };
        addedStats = true;
      }
    }
    if (code !== undefined && !addedStats && !shown) {
      next ??= { ...r };
      next.c50 = { ...(next.c50), r: `${STATS_LE3}:${code}` };
    }
    for (const [slot, label, p] of SLOTS) {
      const cur = r[slot];
      if (cur.v !== null && cur.v.trim() !== "") continue;
      const v = fill.get(`${r.y}|${r.pk}|${label}`);
      if (v === undefined) continue;
      // 같은 이름·같은 기준의 다른 값이 이미 있으면 화면이 둘 다 숨기므로 채우지 않는다
      if (r.alt.e.some((e) => cutName(e.l) === label && e.v !== null && e.v.trim() !== "" && (e.b ?? null) === BASIS)) continue;
      next ??= { ...r };
      next[slot] = filled(label, p, v);
    }
    const marked = withHolds(next ?? r, fill);
    const rn = fill.get(`RN|${key}`);
    return rn ? { ...marked, rn } : marked;
  });
}

/**
 * 그해 정시에서 뽑지 않은 행(2026-11-20 대표님 결정): 모집인원이 0이고 대학 발표 성적 값이 하나도 없으면
 * 모집인원 칸에 '모집 없음'을 쓰고 충원·경쟁률·추정 칸은 비운다. 성적 값이 있는 0명 행(수시 이월 선발 가능)은 그대로 둔다.
 */
export function noRecruit(r: Pick<Row, "y" | "rc" | "c50" | "c70" | "alt">): boolean {
  if (r.y >= 2027 || r.rc.v === null || !/^0+$/.test(r.rc.v.trim())) return false;
  const has = (c: Cell) => c.v !== null && c.v.trim() !== "";
  return !has(r.c50) && !has(r.c70) && !r.alt.e.some(has);
}
