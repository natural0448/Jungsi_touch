// 2026-12-17 서버 dep_r151(하태성 님 결정): 2페이지 학생부 입력을 학교마다 한 칸 직접 입력으로
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fieldOf, fieldHint, fieldCapText, checkSchoolRecordValue, needsInput, allEntered } from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const field = (o = {}) => ({ component: "교과·출결", cap: "100", min: "90", step: null, allowed: ["99", "99.5", "100"], input_open: true, open_groups: 13, closed_groups: 0, value: null, ...o });
const school = (f, groups = []) => ({ school_id: "141", school: "중앙대학교", saves_used: 0, saves_limit: 4, corrections_left: 3, updated_at: null, groups, field: f });

test("field 모양 확인, 없으면 null(묶음별 양식)", () => {
  assert.equal(fieldOf(school(field())).open_groups, 13);
  assert.equal(fieldOf(school(undefined)), null);
  assert.equal(fieldOf(school({ cap: "100" })), null);
});

test("안내: 9개 이하는 나열, 넘으면 '270~300, 1점 단위'", () => {
  assert.equal(fieldHint(field()), "가능한 점수: 99, 99.5, 100");
  const many = Array.from({ length: 31 }, (_, i) => String(270 + i));
  assert.equal(fieldHint(field({ allowed: many })), "가능한 점수: 270~300, 1점 단위");
  assert.equal(fieldHint(field({ allowed: null, min: "0", cap: "40", step: "0.5" })), "가능한 점수: 0~40, 0.5점 단위");
  assert.equal(fieldCapText(field({ cap: "300.00" })), "300");
});

test("값 확인: 허용 값은 숫자로 맞춤, 밖이면 저장 전에 막음, 단위 확인", () => {
  assert.deepEqual(checkSchoolRecordValue(field(), "99.50"), { ok: true, value: "99.5" });
  assert.equal(checkSchoolRecordValue(field(), "99.7").ok, false);
  assert.match(checkSchoolRecordValue(field(), "99.7").error, /가능한 점수: 99, 99\.5, 100 가운데 하나/);
  const free = field({ allowed: null, min: "0", cap: "40", step: "0.5" });
  assert.deepEqual(checkSchoolRecordValue(free, "39.5"), { ok: true, value: "39.5" });
  assert.match(checkSchoolRecordValue(free, "39.3").error, /0\.5점 단위/);
  assert.match(checkSchoolRecordValue(free, "41").error, /0~40 사이/);
});

test("카드 상태: field.value 로만('일부 입력' 없음)", () => {
  const g = (v) => ({ group_id: String(Math.random()), input_open: true, value: v, offering_ids: [] });
  const s = school(field({ value: null }), [g("100"), g(null)]);
  assert.equal(needsInput(s), true);
  assert.equal(allEntered(s), false);
  assert.equal(allEntered(school(field({ value: "99.5" }))), true);
  assert.equal(needsInput(school(field({ input_open: false }))), false);
});

test("화면·저장: 숫자 칸(고르기 상자 없음)·'/ 만점'·확인 중 안내, 저장 본문 { value }", () => {
  const f = read("src/app/reports/me/school-record-field-form.tsx");
  // 2026-12-21 dep_r215: 고르기 상자는 을지대 이수단위 구분 하나뿐(점수 칸은 숫자 그대로)
  assert.deepEqual(f.match(/<select[^>]*/g)?.map((x) => /name="eulji_units"/.test(x)), [true]);
  assert.match(f, /<span className="sr-cap">\/ \{cap\}<\/span>/);
  assert.match(f, /일부 학과는 반영 방식 확인 중/);
  assert.doesNotMatch(f, /placeholder/);
  assert.match(read("src/app/reports/me/school-record-actions.ts"), /\{ value: r\.value \}/);
  assert.match(read("src/lib/api/live.ts"), /school_record: \{ school_id: schoolId, \.\.\.payload \}/);
  assert.match(read("src/app/reports/me/school-records.tsx"), /className="sr-table"/);
});

test("전문가용(dep_pro_r117): ① 학교 카드·저장 동작·'내신 입력하기'는 학생 ① 영역으로", async () => {
  const { schoolRecordHref } = await import("../src/lib/school-record.ts");
  assert.equal(schoolRecordHref("10251", "/pro/students/s1?org=o1"), "/pro/students/s1?org=o1&sr=o%3A10251#school-record");
  assert.equal(schoolRecordHref("10251"), "/reports/me?sr=o%3A10251#school-record");
  const v = read("src/app/pro/students/[studentId]/student-view.tsx");
  assert.match(v, /action=\{saveProSchoolRecord\}/);
  assert.match(v, /srBase=\{proTabHref\(svc\.org_id, student\.student_id, ""\)\}/);
  const a = read("src/app/pro/actions.ts");
  assert.match(a, /school_record: \{ school_id: schoolId, value: r\.value(, \.\.\.\(d\.value \? \{ deduction: d\.value \} : \{\}\))? \}/);
  assert.match(read("src/lib/api/pro-source.ts"), /view: "school_records", school_id: schoolId/);
  assert.match(read("src/app/admissions/possibilities/catalog-browse.tsx"), /srBase=\{pro\?\.srBase\}/);
  assert.match(read("src/app/pro/students/[studentId]/possibilities/page.tsx"), /srBase: proTabHref\(v\.svc\.org_id, v\.student\.student_id, ""\)/);
});

test("영역 클래스는 화면 읽기 전용 숨김 .sr 과 겹치지 않는다(전문가 pro.css .et .pro .sr, 2026-12-17 운영)", () => {
  const r = read("src/app/reports/me/school-records.tsx");
  assert.match(r, /className="rp-sec rp-srec"/);
  assert.doesNotMatch(r, /className="[^"]*\bsr\b[^"-]*"/);
  assert.doesNotMatch(read("src/app/reports/me/report.css"), /\.rp \.sr /);
});
