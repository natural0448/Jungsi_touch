// 2026-12-23: 정정 요청이 저장된 뒤에만 본체에 관리자 알림을 부탁하고, 점수·이름은 보내지 않는다
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("저장 성공 뒤에만 알리고 실패해도 접수는 그대로", () => {
  const f = readFileSync(new URL("../src/app/reports/me/correction-form.tsx", import.meta.url), "utf8");
  assert.match(f, /if \(r\?\.ok\) void fetch\("\/notify\/correction", \{ method: "POST", keepalive: true \}\)\.catch/);
  assert.match(f, /useActionState<CorrectionFormState, FormData>\(sendRequest, null\)/);
  assert.doesNotMatch(f, /fetch\([^)]*body/);
});
