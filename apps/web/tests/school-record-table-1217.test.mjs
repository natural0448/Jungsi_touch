// 2026-12-17 하태성 님 의견: 대학별 내신 점수를 학교 한 줄 표로(개인 2P·전문가 ①)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { componentPlain, fieldWhat, fieldRange, splitSchoolRecords, openOfferingCount, fieldValueText } from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const f = (o = {}) => ({ component: "교과·출결", cap: "300", min: null, step: null, allowed: [], input_open: true, open_groups: 1, closed_groups: 0, value: null, ...o });
const sc = (id, name, fo, ids = ["2027:1"]) => ({ school_id: id, school: name, saves_used: 0, saves_limit: 4, corrections_left: 3, updated_at: null, groups: [{ group_id: id, input_open: fo?.input_open ?? true, offering_ids: ids, departments: [] }], field: fo });

test("반영 요소는 학생 말로", () => {
  assert.equal(componentPlain("출결 단독"), "출결 점수");
  assert.equal(componentPlain("교과·출결"), "교과+출결 합산");
  assert.equal(componentPlain("교과·출석 합계"), "교과+출결 합산");
  assert.equal(componentPlain("정량 교과"), "교과 점수");
  assert.equal(componentPlain("교과·출결 순점수"), "교과+출결 합산");
  assert.equal(componentPlain(null), "학생부 점수");
  assert.equal(fieldWhat(f({ component: "출결 단독", cap: "100.00" })), "출결 점수 100점 만점");
  assert.equal(fieldRange(f({ allowed: ["99", "100"] })), "99, 100");
  assert.equal(fieldValueText("100.00"), "100");
});

test("순서: 담은 학교 → 입력할 학교 → 확인 중, 묶음 안은 이름순", () => {
  const r = splitSchoolRecords([
    sc("3", "한양대학교", f()), sc("1", "가천대학교", f(), ["2027:9"]), sc("2", "중앙대학교", f(), ["2027:5"]),
    sc("4", "경일대학교", f({ input_open: false })), sc("5", "국립강릉원주대학교", f()),
  ], new Set(["2027:9", "2027:5"]));
  assert.deepEqual(r.mine.map((s) => s.school), ["가천대학교", "중앙대학교"]);
  assert.deepEqual(r.rest.map((s) => s.school), ["국립강릉원주대학교", "한양대학교"]);
  assert.deepEqual(r.closed.map((s) => s.school), ["경일대학교"]);
  assert.equal(openOfferingCount(sc("1", "x", f(), ["2027:1", "2027:2", "2027:1"])), 2);
});

test("화면: 어디서 계산·확인 중 접힘·상태·저장 확인·결과 보기·흐린 글씨 없음", () => {
  const s = read("src/app/reports/me/school-records.tsx");
  assert.match(s, /어디서 계산하나요\?/);
  assert.match(s, /2027학년도 내점수&rsquo;의 <b>산출점수<\/b>/); // 2026-12-18 어디가 산출점수 경로로 문구 교체
  assert.match(s, /반영 방식 확인 중인 학교 \{closed\.length\}곳 — 확인되면 입력칸이 열립니다/);
  assert.match(s, /이 학교 학과 \$\{n\}곳이 다시 판정됩니다/);
  assert.match(s, /\{list\.length\}곳\{done > 0 && ` · 입력함 \$\{done\}`\}/);
  const form = read("src/app/reports/me/school-record-field-form.tsx");
  assert.match(form, /입력함 \{entered\}점(\{f\.calc \? " \(대학 계산\)" : ""\})? · /);
  assert.match(form, /className="sr-st need">입력 전/);
  assert.match(form, /저장 뒤 정정 <b>\{after\}회<\/b> 남음/);
  assert.match(form, /className="sr-err" role="alert"/);
  const css = read("src/app/reports/me/report.css");
  const block = css.slice(css.indexOf("학교 한 줄 표"));
  assert.doesNotMatch(block, /color:var\(--sub\)/);
  assert.match(read("src/app/pro/students/[studentId]/student-view.tsx"), /resultHref=\{\(school\) => proTabHref\(srOrg, srStudent, "possibilities"/);
  assert.match(read("src/app/reports/me/page.tsx"), /pickedExtra=\{myFavorites\(\)/);
  for (const t of [s, form]) assert.doesNotMatch(t, />[^<{]*(참고|입결|누백|드립니다)/);
});
