import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 서버 dep_pro_r101: 전문가용 ③ 검색이 개인용 지금 공개 카탈로그·offset 을 쓴다 → 쪽 번호(pg:N)를 되살린다
const src = readFileSync(new URL("../src/app/admissions/possibilities/catalog-browse.tsx", import.meta.url), "utf8");

test("전문가용 ③ 조건 없는/검색어 목록은 pg:N → offset=(N-1)*30, 첫 쪽도 offset=0", () => {
  assert.match(src, /const proPlain = !!pro && !cur\.fav && !cur\.st;/);
  assert.match(src, /const listPaged = plainList \|\| proPlain;/);
  assert.match(src, /serverCursor \? \{ cursor: serverCursor \} : proPlain \? \{ offset: String\(\(plainPage - 1\) \* LIMIT\) \} : \{\}/);
  // 화면 커서는 서버로 보내지 않는다
  assert.match(src, /!\/\^\(st\|sp\|pg\|rg\):\/\.test\(cur\.cursor\)/);
  assert.match(src, /if \(!pages && listPaged && typeof res\.matching_offering_count === "number"\)/);
});

test("지역 보정: 전문가용 쪽 번호 목록은 전문가용 검색으로 학교 줄을 받고 덧붙인 쪽 판정을 따로 받는다", () => {
  assert.match(src, /regionAdjust\(fetchRows, pro \? "pro" : "me"[^\n]*\{ outRows: true \}\)/);
  assert.match(src, /cur\.fav \|\| regionRows \? await pro\.byIds/);
  // 같은 보정을 두 번 하지 않는다(아래 필터·커서 방식 블록은 쪽 번호 목록이 아닐 때만)
  assert.match(src, /if \(!privateRegionDone && cur\.region && !listPaged && !cur\.fav && provisional && report\)/);
  assert.match(src, /const rgCur = cur\.region && !listPaged && \(pro \|\| !cur\.st\) \? parseRegionCursor/);
  // 서버 줄이 모두 빠지면 덧붙인 줄을 1쪽부터
  assert.match(src, /const serverPages = allOut \? 0 : Math\.ceil/);
});

test("전문가용 검색 형식에 offset", () => {
  const dto = readFileSync(new URL("../src/lib/pro-dto.ts", import.meta.url), "utf8");
  assert.match(dto, /offset\?: string;/);
});

test("지역 보정: 학교 줄을 못 받아도 쪽 수가 열 때마다 같다(표의 묶음 수, 못 받은 학교는 한 번 더)", () => {
  const ra = readFileSync(new URL("../src/app/admissions/possibilities/region-adjust.ts", import.meta.url), "utf8");
  assert.match(ra, /got\[i\] = await schoolRowsOnce/);
  assert.match(ra, /if \(ins\.some\(\(x\) => x === null\) \|\| outs\?\.some\(\(x\) => x === null\)\) return estimate\(\);/);
  assert.match(ra, /inCount: moves\.in\.reduce\(\(n, e\) => n \+ e\[4\], 0\)/);
  assert.match(ra, /catch \{\n    return estimate\(\);/);
  assert.match(src, /regionPages = Math\.max\(1, serverPages \+ Math\.ceil\(adj\.inCount \/ LIMIT\)\)/);
  assert.match(src, /groups\.length === 0 && regionMissing \?/);
  assert.match(src, /if \(adj && !adj\.estimate\) \{/);
});

test("핵심 지원 학교 띠: 군별 줄·학교마다 x·접기, '…에서도 같은 목록' 버튼 없음", () => {
  // 2026-12-22: 셈·목록은 tray-live.tsx(브라우저)로 옮김
  const t = readFileSync(new URL("../src/components/shortlist-tray.tsx", import.meta.url), "utf8") + readFileSync(new URL("../src/components/tray-live.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(t, /\}에서도 같은 목록<\/Link>/);
  assert.match(t, /<PickButton id=\{s\.id\} on=\{saved\.has\(s\.id\)\} variant="x" label=\{s\.name\} \/>/);
  assert.match(t, /className="grow"/);
  assert.match(t, /<TrayFold head=\{head\}>/);
  assert.match(t, /links\?\.reportLabel \?\? "리포트에서 정리"/);
  const pb = readFileSync(new URL("../src/components/pick-button.tsx", import.meta.url), "utf8");
  // 빼기는 담기와 같은 동작(selected=0, 전문가용은 ProScopeFields 로 그 학생)
  assert.match(pb, /variant === "x" \?/);
  assert.match(pb, /<ProScopeFields \/>/);
  const css = readFileSync(new URL("../src/styles/offering.css", import.meta.url), "utf8");
  assert.match(css, /\.et \.tray \.rows\{[^}]*max-height:38vh/);
});
