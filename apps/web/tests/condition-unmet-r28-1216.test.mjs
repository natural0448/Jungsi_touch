import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 회신28 후속 3절: 목포 약학 0542·8002, 상지 한의예 A 7220 조건 탈락은 '지원 조건 미충족'(7222도 condition이면 같게, 보류 경로는 그대로)
const c = readFileSync(new URL("../src/lib/csat-conditions.ts", import.meta.url), "utf8");

test("세 행은 MISMATCH 앞에서 지원 조건 미충족", () => {
  assert.match(c, /const MOKPO_PHARM = new Set\(\["2027:1000000542", "2027:1000008002"\]\);/);
  const branch = c.slice(c.indexOf('if (min === "condition")'), c.indexOf('if (min === "cap")'));
  const at = (t) => branch.indexOf(t);
  assert.ok(at("MOKPO_PHARM.has(offeringId)") > 0 && at("MOKPO_PHARM.has(offeringId)") < at("return MISMATCH("));
  assert.match(c, /const SANGJI_A = new Set\(\["2027:1000007220", "2027:1000007222"\]\);/);
  assert.ok(at("SANGJI_A.has(offeringId)") > 0 && at("SANGJI_A.has(offeringId)") < at("return MISMATCH("));
  assert.match(branch, /국립목포대 약학과는 수학 미적분 또는 기하와 과학탐구 2과목\(화학·생명과학 계열 1과목 이상\) 응시를 지원 자격으로 합니다\. 지금 입력한 과목은 이 조건을 채우지 않습니다\./);
  assert.match(branch, /상지대 한의예과 A형은 수학 미적분 또는 기하와 서로 다른 과학탐구 2과목 응시를 지원 자격으로 합니다\. 지금 입력한 과목은 이 조건을 채우지 않습니다\./);
  // 7222 보류(비교 기준 확인 필요) 경로의 수학 안내는 그대로
  assert.match(c, /v\.label === "지원 조건 미충족"\) return v/);
});
