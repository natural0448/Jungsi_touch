import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CRAWL_ROBOTS, RESULT_ROBOTS } from "../src/lib/crawl-policy.ts";
import { USAGE_NOTICE, USAGE_NOTICE_PRINT, USAGE_NOTICE_PRO, USAGE_NOTICE_PRO_PRINT, showsUsageNotice, usageNoticeFor } from "../src/lib/usage-notice.ts";

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

test("이용 제한 안내는 분석 결과 화면에만 보인다", () => {
  for (const p of ["/admissions/possibilities", "/admissions/favorable", "/reports/me", "/reports/me/final", "/pro/students/a1", "/pro/students/a1/favorable", "/pro/students/a1/possibilities", "/pro/students/a1/report"]) {
    assert.equal(showsUsageNotice(p), true, p);
    assert.equal(showsUsageNotice(`/jeongsi${p}`), true, p);
  }
  for (const p of ["/", "/guide", "/admissions/results", "/pro", "/pro/management", "/reports/me/print", "/pro/students/a1/print"]) assert.equal(showsUsageNotice(p), false, p);
});

test("인쇄본 문구와 결과 화면 robots", () => {
  assert.equal(USAGE_NOTICE_PRINT, "이 화면의 분석 결과는 회원 본인만 이용할 수 있습니다. 공유, 자동 수집, AI 학습·증류에 이용하는 것은 금지되며 법적 조치 대상이 됩니다(이용약관 제10조).");
  assert.equal(RESULT_ROBOTS, `${CRAWL_ROBOTS}, noai, noimageai`);
  assert.equal(USAGE_NOTICE_PRO_PRINT, "이 화면의 분석 결과는 담당 선생님과 해당 학생의 상담에만 이용할 수 있습니다. 그 밖의 공유, 자동 수집, AI 학습·증류에 이용하는 것은 금지되며 법적 조치 대상이 됩니다(이용약관 제10조).");
  assert.match(read("app/reports/me/print/page.tsx"), /\{USAGE_NOTICE_PRINT\}/);
  assert.match(read("app/pro/students/[studentId]/print/print-sheet.tsx"), /\{USAGE_NOTICE_PRO_PRINT\}/);
  for (const p of ["/pro/students/a1", "/jeongsi/pro/students/a1/report"]) assert.equal(usageNoticeFor(p), USAGE_NOTICE_PRO);
  for (const p of ["/reports/me", "/jeongsi/admissions/favorable"]) assert.equal(usageNoticeFor(p), USAGE_NOTICE);
  const s = "app/pro/students/[studentId]";
  for (const p of ["app/admissions/favorable", "app/admissions/possibilities", "app/reports/me", "app/reports/me/final", "app/reports/me/print", s, `${s}/favorable`, `${s}/possibilities`, `${s}/report`, `${s}/print`]) assert.match(read(`${p}/page.tsx`), /metadata: Metadata = \{ robots: RESULT_ROBOTS,/);
});
