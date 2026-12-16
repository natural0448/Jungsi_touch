import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 하태성 님 결정: 일반 회원 리포트 출력 시즌 5번(서버 dep_r131q export_quota·429 report_export_limit)
const q = await import("../src/lib/export-quota.ts");
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("문구: 새 판·이미 출력·모두 사용·인쇄 화면·상시 표시", () => {
  const base = { limit: 5, used: 2, remaining: 3, printed: false, charged: false };
  assert.equal(q.exportConfirmText(base), "리포트 출력은 5번 중 3번 남았습니다. 출력하면 2번 남습니다.");
  assert.equal(q.exportConfirmText({ ...base, printed: true }), "이미 출력한 내용입니다. 다시 출력해도 횟수가 줄지 않습니다. (5번 중 3번 남음)");
  const out = { ...base, used: 5, remaining: 0 };
  assert.equal(q.exportBlocked(out), true);
  assert.equal(q.exportConfirmText(out), "리포트 출력 5번을 모두 사용했습니다.");
  assert.equal(q.exportBlocked({ ...out, printed: true }), false);
  assert.equal(q.exportChargedText({ ...base, remaining: 2, charged: true }), "이번 출력으로 5번 중 2번 남았습니다");
  assert.equal(q.exportBadge(base), "출력 5번 중 3번 남음");
});

test("export_quota 가 없거나 모양이 틀리면 안내 없이 예전처럼", () => {
  assert.equal(q.quotaOf(undefined), null);
  assert.equal(q.quotaOf({ limit: 5 }), null);
  assert.equal(q.quotaOf({ limit: 0, used: 0, remaining: 0 }), null);
  assert.deepEqual(q.quotaOf({ limit: 5, used: 1, remaining: 4, printed: true }), { limit: 5, used: 1, remaining: 4, printed: true, charged: false });
  const fin = src("../src/app/reports/me/final/page.tsx");
  assert.match(fin, /const quota = quotaOf\(report\.export_quota\);/);
  assert.match(fin, /<PrintConfirm href=\{`\$\{p2\.path\}\/print`\} text=\{exportConfirmText\(quota\)\} blocked=\{exportBlocked\(quota\)\} \/>/);
  assert.match(fin, /href=\{`\$\{p2\.path\}\/print`\} prefetch=\{false\}>리포트 출력<\/Link>/);
});

test("인쇄 화면: 센 출력은 화면 도구 줄에만, 429 report_export_limit 은 모두 사용 안내", () => {
  const pr = src("../src/app/reports/me/print/page.tsx");
  assert.match(pr, /e instanceof ConnectionError && e\.code === "report_export_limit"/);
  assert.match(pr, /\{quota\?\.charged && <span className="pr-quota">\{exportChargedText\(quota\)\}<\/span>\}/);
  const css = src("../src/app/reports/me/report.css");
  assert.match(css, /@media print[\s\S]*\.et \.pr-tools\{display:none\}/);
  const pc = src("../src/app/reports/me/final/print-confirm.tsx");
  assert.match(pc, /\{!blocked && \(sent \? <span role="status">출력 요청을 보냈습니다\.[^<]*<\/span> :\s*<Link className="btn p" href=\{href\} prefetch=\{false\} onClick=/);
});
