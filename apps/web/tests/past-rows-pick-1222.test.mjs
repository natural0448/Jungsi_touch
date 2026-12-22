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
test("담기는 누르는 즉시 버튼·띠에 반영하고, 성공 응답은 화면 전체를 다시 계산하지 않는다", () => {
  assert.match(pick, /const on = delta \? delta\.on : saved;/);
  assert.match(pick, /setPickDelta\(id, !on, meta\)/);
  assert.match(pick, /if \(r\.error\) clearPickDelta/);
  assert.match(pick, /<form action=\{submit\}/);
  const tray = readFileSync(new URL("../src/components/tray-live.tsx", import.meta.url), "utf8");
  assert.match(tray, /usePickDeltas\(\)/);
  const act = readFileSync(new URL("../src/app/shortlist-actions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(act.split("return { error: null };\n}")[0].slice(-400), /revalidatePath\("\/", "layout"\);\n  return/);
  assert.match(act, /kind: "jt_pick"/);
});
