// 2026-12-17 서버 dep_r148(하태성 님 결정): 내신 넣은 줄도 내 환산점수(수능 + 내신)·위치(수능 반영분 기준)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { schoolRecordSplit } from "../src/lib/school-record.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const b = (o = {}) => ({ score_scope: "school_record_applied", school_record_points: "100.00", school_score: { central: "593.70", low: "593.70", high: "593.70" }, ...o });

test("총점 = 수능 반영분 + 입력 내신", () => {
  assert.deepEqual(schoolRecordSplit(b()), { total: "593.70", csat: "493.70", record: "100", assumed: false, word: "가정" });
  assert.deepEqual(schoolRecordSplit(b({ school_record_points: "99.50" })), { total: "593.70", csat: "494.20", record: "99.5", assumed: false, word: "가정" });
  assert.deepEqual(schoolRecordSplit(b({ school_record_points: "27.25", school_score: { central: "300.1" } })), { total: "300.1", csat: "272.85", record: "27.25", assumed: false, word: "가정" });
});
test("내신 줄이 아니거나 값이 이상하면 나누지 않는다", () => {
  assert.equal(schoolRecordSplit(b({ score_scope: "csat_component" })), null);
  assert.equal(schoolRecordSplit(b({ school_record_points: undefined })), null);
  assert.equal(schoolRecordSplit(b({ school_score: { central: null } })), null);
  assert.equal(schoolRecordSplit(b({ school_record_points: "1e3" })), null);
  assert.equal(schoolRecordSplit(b({ school_record_points: "700.00" })), null);
});
test("화면: 목록 점수 칸·상세·담은 학교 위치에 수능 반영분 기준", () => {
  assert.match(read("src/components/csat-badge.tsx"), /`\(수능 \$\{split\.csat\} \+ 내신 \$\{split\.record\}\)`/);
  const p = read("src/app/admissions/possibilities/parts.tsx");
  assert.match(p, /`수능 \$\{split\.csat\} \+ 내신 \$\{split\.record\}`/);
  assert.match(p, /\{rankNote && <p className="key">\{SCHOOL_RECORD_RANK_NOTE\}/);
  assert.match(read("src/app/reports/me/csat-picked.tsx"), /· 수능 반영분 기준/);
});
