import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-11-25 담당자 R22·R24 화면 반영
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("R22: withheld rows keep the server's school position only when it is verified", () => {
  const pure = src("../src/lib/report-pure.ts");
  assert.match(pure, /const verifiedRank = score !== null && x\.reason !== "final_cutoffs_pending" && x\.reason !== "school_record_input_required" && rank\?\.basis === scoreKind/);
  const parts = src("../src/app/admissions/possibilities/parts.tsx");
  // 2026-12-18: 실채점 보류 줄도 서버가 검증된 대학 안 위치를 보내면 보인다(verifiedRank 가 거른 값만)
  assert.match(parts, /const withheldRank = !rk \? c1\?\.centralRank : undefined;/);
});
test("R24: automatic candidates drop rows the server marked as condition or minimum unmet", () => {
  const view = src("../src/lib/provisional-view.ts");
  assert.match(view, /export function blockedCsatRecommendationIds/);
  assert.match(view, /if \(typeof id !== "string" \|\| blocked\.has\(id\) \|\| isCsatHeld\(id\)\) continue;/);
});
test("R24: 3페이지 재사용 열쇠에 판 번호를 넣지 않는다(4페이지 조회마다 다시 만들지 않게)", () => {
  const ops = src("../src/lib/report-ops.ts");
  // 2026-11-27 대표님 결정: 판 번호 대신 미충족 확정 목록 지문(eligibilityFingerprint)을 넣는다
  // 2026-11-27 대표님 결정(담당자 후속 ① 대안): 묶음 교체 표시(csatEpoch)도 넣는다 — 묶음을 바꾸면 옛 결과를 쓰지 않는다
  // 2026-12-14 담당자 회신17 답신 P4: 실채점만 리포트 개정 번호를 붙인다(가채점·다른 시험 열쇠는 그대로)
  assert.match(ops, /referenceCacheVersion, r\.report_id, r\.profile_id, r\.candidates\?\.catalog_version \?\? null,\n  eligibilityFingerprint\(r\), epoch, \.\.\.\(isCsatFinalOverall\(r\.overall\) \? \["final-v4-member-w1-501-r6-whole050", CAMPUS_RULES, r\.report_version\] : \[\]\),/);
  // 2026-12-13: 연도별 합격선(서버 dep_r105)을 띠에 담으면서 열쇠 판을 올렸다(옛 기억을 쓰지 않게)
  assert.match(ops, /"p4-v4", report\.report_id, report\.profile_id, report\.report_version, targets, eligibilityFingerprint\(report\), epoch\]/);
  assert.match(ops, /"p4scan-v3", report\.report_id, report\.profile_id, report\.report_version, scan, eligibilityFingerprint\(report\), epoch\]/);
  assert.match(ops, /const CSAT_EPOCH_KEY = "jt:csat-cache-epoch";/);
});
test("R21 B: server no-comparison rows show '비교 자료 없음' (not an eligibility failure)", async () => {
  const s = src("../src/lib/csat-conditions.ts");
  assert.match(s, /if \(min === "nocomp"\) return \{ label: "비교 자료 없음", cls: "check"/);
  assert.match(src("../src/lib/report-ops.ts"), /for \(const id of c\?\.csat_no_comparison \?\? \[\]\) out\[id\] = "nocomp";/);
});
