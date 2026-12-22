import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 서버 dep_pro_r103: 전문가 빼기는 같은 /bookmarks 에 selected:false. 스위치 JUNGSI_PRO_BOOKMARK_REMOVE
const src = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("빼기 요청은 /bookmarks + selected:false(옛 /bookmarks/remove 없음)", () => {
  const s = src("../src/lib/api/pro-source.ts");
  assert.doesNotMatch(s, /\/bookmarks\/remove`/);
  assert.match(s, /\/bookmarks`, \{ report_id: reportId, offering_id: offeringId, selected: false \}, key\)/);
});

test("스위치: 켜져 있고, 꺼지면 ×·빼기·담음 해제를 숨기거나 막는다", () => {
  assert.match(src("../wrangler.jsonc"), /"JUNGSI_PRO_BOOKMARK_REMOVE": "1"/);
  const pb = src("../src/components/pick-button.tsx");
  assert.match(pb, /const locked = saved && !!scope && scope\.can_remove === false;/);
  assert.match(pb, /if \(locked && variant === "x"\) return null;/);
  for (const p of ["../src/app/pro/students/[studentId]/favorable/page.tsx", "../src/app/pro/students/[studentId]/possibilities/page.tsx"]) {
    assert.match(src(p), /can_remove: proBookmarkRemoveEnabled\(\)/);
  }
  assert.match(src("../src/app/pro/p4-actions.ts"), /if \(!selected && !proBookmarkRemoveEnabled\(\)\)/);
  assert.match(src("../src/app/pro/actions.ts"), /if \(!proBookmarkRemoveEnabled\(\)\) return/);
  for (const p of ["../src/app/pro/candidates-view.tsx", "../src/app/pro/counsel-view.tsx"]) {
    const s = src(p);
    assert.equal((s.match(/act=\{removeStudentBookmark\}/g) ?? []).length, (s.match(/proBookmarkRemoveEnabled\(\) && <ActionButton act=\{removeStudentBookmark\}/g) ?? []).length);
  }
});

test("담기·빼기 뒤 학생 읽기 기억을 새 세대로(thenBump)", () => {
  const s = src("../src/lib/api/pro-source.ts");
  assert.match(s, /addBookmark: \(caller, orgId, id, reportId, offeringId, key\) =>\n    thenBump\(orgId, id, write\(/);
  assert.match(s, /removeBookmark: \(caller, orgId, id, reportId, offeringId, key\) =>\n    thenBump\(orgId, id, write\(/);
});
