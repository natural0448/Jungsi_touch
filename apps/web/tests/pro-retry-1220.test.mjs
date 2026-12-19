import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../src/lib/api/pro-source.ts", import.meta.url), "utf8");

test("전문가용 읽기·화면 계산 요청은 본문 없는 503·502·504·546에 1.5초 뒤 한 번 더(개인용과 같은 규칙)", () => {
  assert.match(src, /async function sendOnceMore\(path: string, init: RequestInit, replayable: boolean\)/);
  assert.match(src, /res\.status !== 503 && res\.status !== 546 && res\.status !== 502 && res\.status !== 504/);
  assert.match(src, /c !== undefined && c !== "backend_dependency_unavailable"\) return res/);
  assert.match(src, /PRO_RETRY_MS = 1500/);
  assert.match(src, /sendOnceMore\(path, \{ headers: headers\(caller\) \}, true\)/);
  // 저장하는 쓰기는 다시 보내지 않는다
  assert.match(src, /sendOnceMore\(path, \{ method, headers: outgoing, body: JSON\.stringify\(body\) \}, render\)/);
  assert.equal((src.match(/await send\(/g) ?? []).length, 1); // sendOnceMore 안의 첫 요청뿐
});
