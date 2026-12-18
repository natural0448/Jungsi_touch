// 2026-12-17 하태성 님 결정(서버 dep_r147): 2페이지 대학별 내신 점수 입력, 4·3페이지 '내신 반영'·'입력하기', 저장 뒤 재사용 열쇠
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  schoolRecordsOf, savesLeft, correctionsAfterSave, schoolRecordLocked, correctionsLeft, checkSchoolRecordValue,
  orderSchoolRecords, schoolOfOffering, schoolRecordHref, isSchoolRecordApplied, needsInput,
} from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const g = (o = {}) => ({ group_id: "g1", campus: null, track: "일반", round: "가", component: "교과·출결", cap: "100", assumed: "98.5", min: "80", step: "0.01", allowed: [], note: "", input_open: true, offering_ids: ["2027:1"], departments: [], value: null, ...o });
const s = (o = {}) => ({ school_id: "141", school: "가나대학교", saves_used: 0, saves_limit: 4, corrections_left: 3, updated_at: null, groups: [g()], ...o });

test("응답 모양: 형식이 다르면 null, 학교 번호 3자리만", () => {
  assert.equal(schoolRecordsOf({ format: "x", schools: [] }), null);
  const d = schoolRecordsOf({ format: "jungsi.school-record/v1", academic_year: 2027, schools: [s(), { ...s(), school_id: "14" }] });
  assert.equal(d.schools.length, 1);
});

test("횟수: 첫 입력 1회 + 정정 3회, 4번 다 쓰면 잠금, 관리자는 한도 없음", () => {
  assert.equal(savesLeft(s()), 4);
  assert.equal(correctionsAfterSave(s()), 3);
  assert.equal(correctionsAfterSave(s({ saves_used: 3 })), 0);
  assert.equal(schoolRecordLocked(s({ saves_used: 4 })), true);
  assert.equal(schoolRecordLocked(s({ saves_used: 3 })), false);
  assert.equal(savesLeft(s({ saves_limit: null })), null);
  assert.equal(correctionsAfterSave(s({ saves_limit: null })), null);
  assert.equal(schoolRecordLocked(s({ saves_limit: null, saves_used: 9 })), false);
  assert.equal(correctionsLeft(s({ saves_used: 2, corrections_left: 2 })), 2);
});

test("입력 확인: 빈 칸은 입력 안 함, 범위·소수 둘째 자리·허용 목록", () => {
  assert.deepEqual(checkSchoolRecordValue(g(), " "), { ok: true, value: null });
  assert.deepEqual(checkSchoolRecordValue(g(), "99.5"), { ok: true, value: "99.5" });
  assert.equal(checkSchoolRecordValue(g(), "100.01").ok, false);
  assert.equal(checkSchoolRecordValue(g(), "79.99").ok, false);
  // 2026-12-18 서버 dep_r178: 소수 넷째 자리까지 받고(화면은 그대로 보냄) 검사는 둘째 자리 사사오입 값으로
  assert.deepEqual(checkSchoolRecordValue(g(), "99.555"), { ok: true, value: "99.555" });
  assert.deepEqual(checkSchoolRecordValue(g(), "100.004"), { ok: true, value: "100.004" });
  assert.equal(checkSchoolRecordValue(g(), "100.005").ok, false);
  assert.equal(checkSchoolRecordValue(g(), "79.995").ok, true);
  assert.equal(checkSchoolRecordValue(g(), "79.994").ok, false);
  assert.equal(checkSchoolRecordValue(g(), "99.12345").ok, false);
  assert.equal(checkSchoolRecordValue(g(), "abc").ok, false);
  const listed = g({ allowed: [10, "9.5"] });
  assert.deepEqual(checkSchoolRecordValue(listed, "10"), { ok: true, value: "10" });
  assert.equal(checkSchoolRecordValue(listed, "9").ok, false);
  assert.deepEqual(checkSchoolRecordValue(listed, "9.504"), { ok: true, value: "9.5" });
});

test("순서: 연결로 온 학교 → 담은 학교 → 입력 필요 → 나머지", () => {
  const a = s({ school_id: "001", school: "다대학교", groups: [g({ value: "99", offering_ids: ["2027:a"] })] });
  const b = s({ school_id: "002", school: "가대학교", groups: [g({ value: "99", offering_ids: ["2027:b"] })] });
  const c = s({ school_id: "003", school: "나대학교", groups: [g({ value: null, offering_ids: ["2027:c"] })] });
  const d = s({ school_id: "004", school: "라대학교", groups: [g({ value: "99", offering_ids: ["2027:d"] })] });
  const rows = orderSchoolRecords([a, b, c, d], new Set(["2027:a"]), "004");
  assert.deepEqual(rows.map((r) => r.s.school_id), ["004", "001", "003", "002"]);
  assert.equal(needsInput(c), true);
  assert.equal(needsInput(s({ groups: [g({ input_open: false })] })), false);
  assert.equal(schoolOfOffering([a, b], "2027:b"), "002");
});

test("입력하기 연결·내신 반영 판정", () => {
  assert.equal(schoolRecordHref("2027:1000000001"), "/reports/me?sr=o%3A2027%3A1000000001#school-record");
  assert.equal(isSchoolRecordApplied({ score_scope: "school_record_applied" }), true);
  assert.equal(isSchoolRecordApplied({ score_scope: "csat_component" }), false);
});

test("2페이지: 실채점 리포트에 '대학별 내신 점수' 영역, 안내 문구", () => {
  const p = read("src/app/reports/me/page.tsx");
  assert.match(p, /stage === "final" && !provisional && \([\s\S]*<SchoolRecords /);
  assert.match(read("src/lib/school-record.ts"), /내신을 넣기 전에는 수능 성분만 비교합니다\. 넣으면 그 점수로 다시 판정합니다/);
  const f = read("src/app/reports/me/school-record-form.tsx");
  assert.match(f, /저장 후 정정은 <b>\{after\}회<\/b> 남습니다/);
  assert.match(f, /disabled=\{locked \|\| pending\}/);
  assert.match(f, /확인 중/);
});

test("저장: 요청 키 = 화면 키 + 내용 지문, 성공 뒤 재사용 표시 갱신", () => {
  const a = read("src/app/reports/me/school-record-actions.ts");
  assert.match(a, /`sr-\$\{idem\}-\$\{await sha\(body\)\}`/);
  assert.match(a, /bumpSchoolRecordToken\(/);
  assert.match(read("src/lib/api/live.ts"), /\{ school_record: \{ school_id: schoolId, \.\.\.payload \} \}/);
  assert.match(read("src/lib/api/live.ts"), /view: "school_records", school_id: schoolId/);
});

test("3·4·5페이지 재사용 열쇠와 분석 요청 키에 내신 저장 표시", () => {
  const r = read("src/lib/report-ops.ts");
  assert.equal((r.match(/await readCsatEpoch\(\)/g) ?? []).length, 1); // reuseEpoch 안에서만
  assert.equal((r.match(/await reuseEpoch\(report\)/g) ?? []).length, 3);
  assert.match(r, /const sr = await schoolRecordToken\(report\.report_id\);/);
});

test("비교 제한 명부는 내신 반영 판정을 가리지 않는다, 입력하기는 개인 실채점만", () => {
  assert.match(read("src/app/admissions/possibilities/mine-parts.tsx"), /const denied = !sr && \(/);
  assert.match(read("src/app/admissions/possibilities/catalog-browse.tsx"), /band\.score_scope!=="school_record_applied" && \(limited\(id\)==="axis"/);
  assert.match(read("src/app/reports/me/csat-picked.tsx"), /sourceBand\.score_scope!=="school_record_applied" && \(scope==="axis"/);
  assert.match(read("src/app/admissions/possibilities/mine-parts.tsx"), /final, policy \|\| srBase \? id : undefined, srBase\)/);
  assert.match(read("src/app/admissions/possibilities/parts.tsx"), /\{\(policy \|\| srBase\) && noJudgment\?\.label === "내신 입력 필요" &&/);
  assert.match(read("src/components/csat-badge.tsx"), />내신 반영<\/small>/);
});
