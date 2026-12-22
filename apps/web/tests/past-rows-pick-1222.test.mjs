// 2026-12-22 하태성 님 지적: 4P 연도별 표 과거 인원·경쟁률·충원(같은 PK 미연결 행), 담기 즉시 반영
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const snap = readFileSync(new URL("../src/lib/p1-snapshot.ts", import.meta.url), "utf8");
const pick = readFileSync(new URL("../src/components/pick-button.tsx", import.meta.url), "utf8");
test("연결 없는 해는 같은 PK 미연결 행이 정확히 하나일 때만", () => {
  assert.match(snap, /const own = `pk:\$\{pk27\}`/);
  assert.match(snap, /r\.y === y && r\.pk === pk27 && unitKey\(r\) === own/);
  assert.match(snap, /if \(same\.length === 1\) linked\.push\(same\[0\]\)/);
});
test("담기 버튼은 누르는 즉시 바뀌고 보낼 값은 저장된 상태 기준", () => {
  assert.match(pick, /useOptimistic\(saved\)/);
  assert.match(pick, /name="selected" value=\{saved \? "0" : "1"\}/);
  assert.match(pick, /<form action=\{submit\}/);
});
