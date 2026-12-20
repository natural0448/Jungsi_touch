import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { donggukCampusFix } from "../src/lib/dongguk-campus.ts";

const row = (id, o = {}) => ({ offering_id: id, academic_year: 2027, university_id: "055", university_name: "동국대학교(WISE)", campus: null, department: "x", track: "수능(일반전형)", group: "다", region: "서울", wildcard_group: null, ...o });

test("판정 단계 검색 응답의 동국대 서울·고양 행을 일반 검색과 같은 이름·캠퍼스로(14행 관찰)", () => {
  const s = donggukCampusFix(row("2027:1000002977"));
  assert.deepEqual([s.university_id, s.university_name, s.campus, s.region], ["0000100", "동국대학교", "서울", "서울"]);
  const g = donggukCampusFix(row("2027:1000007003"));
  assert.deepEqual([g.university_name, g.campus], ["동국대학교", "바이오메디(고양)"]);
  const w = donggukCampusFix(row("2027:1000003069", { region: "경북" }));
  assert.deepEqual([w.university_id, w.university_name, w.campus], ["0000101", "동국대학교(WISE)", "WISE"]);
  // 모집단위 번호·학과·군은 그대로
  assert.equal(s.offering_id, "2027:1000002977");
  assert.equal(s.department, "x");
});

test("이미 맞는 행·표에 없는 번호·다른 학교 코드는 그대로", () => {
  const ok = row("2027:1000002978", { university_id: "0000100", university_name: "동국대학교", campus: "서울" });
  assert.equal(donggukCampusFix(ok), ok);
  const other = row("2027:1000099999");
  assert.equal(donggukCampusFix(other), other);
  const odd = row("2027:1000002977", { university_id: "999" });
  assert.equal(donggukCampusFix(odd), odd);
});

test("목록 묶기 전에 적용", () => {
  assert.match(readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8"), /shown = shown\.map\(donggukCampusFix\);/);
});
