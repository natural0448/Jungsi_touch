import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nameUnsure, offeringsById, renameCandidates, renameGroups, renameOffering } from "../src/lib/offering-names.ts";

const row = (id, o = {}) => ({ offering_id: id, academic_year: 2027, university_id: "018", university_name: "건국대학교(글로컬)", campus: null, department: "경영학과", track: "수능(KU일반학생)-나군", group: "나", region: null, wildcard_group: null, ...o });
const right = offeringsById([row("2027:1000001771", { university_id: "x", university_name: "건국대학교", campus: "서울", region: "서울", department: "다른 값" })]);

test("판정 묶음의 본교 학과를 검색 응답의 학교 이름·캠퍼스로", () => {
  const band = { code: "stable" };
  const g = renameGroups([{ university_id: "018", offerings: [{ offering: row("2027:1000001771"), reference_band: band }, { offering: row("2027:1000001830") }] }], right);
  const [a, b] = g[0].offerings;
  assert.deepEqual([a.offering.university_name, a.offering.campus, a.offering.region], ["건국대학교", "서울", "서울"]);
  // 번호·학과·학교 코드·판정은 그대로
  assert.deepEqual([a.offering.offering_id, a.offering.department, a.offering.university_id], ["2027:1000001771", "경영학과", "018"]);
  assert.equal(a.reference_band, band);
  // 검색 응답에 없는 글로컬 학과는 그대로
  assert.equal(b.offering.university_name, "건국대학교(글로컬)");
});

test("이름이 이미 같거나 자료가 없으면 같은 객체, 캠퍼스 값이 비면 원래 값 유지", () => {
  const ok = row("2027:1000001771", { university_name: "건국대학교", campus: "서울", region: "서울" });
  assert.equal(renameOffering(ok, right), ok);
  const same = [{ offerings: [] }];
  assert.equal(renameGroups(same, new Map()), same);
  assert.equal(renameCandidates(null, right), null);
  const keep = renameOffering(row("a", { campus: "서울" }), offeringsById([row("a", { university_name: "건국대학교" })]));
  assert.equal(keep.campus, "서울");
});

test("저장된 추천 목록·와일드카드·판정 묶음 모두", () => {
  const it = () => ({ offering: row("2027:1000001771") });
  const c = renameCandidates({ basic_university_groups: [{ offerings: [it()] }], wildcards: [it()], reference_university_groups: [{ offerings: [it()] }], pending_offerings: [] }, right);
  for (const x of [c.basic_university_groups[0].offerings[0], c.wildcards[0], c.reference_university_groups[0].offerings[0]]) assert.equal(x.offering.university_name, "건국대학교");
});

test("전문가용 판정·리포트·인쇄본에 적용", () => {
  const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.match(src("lib/pro-p4.ts"), /groups: renameGroups\(groups, offeringsById\(r\.value\.search\?\.items\)\)/);
  assert.match(src("app/pro/students/[studentId]/student-view.tsx"), /renameCandidates\(pub\.candidates, moreOfferings\)/);
  assert.match(src("app/pro/students/[studentId]/print/print-sheet.tsx"), /renameCandidates\(snapshot\.report\.candidates, offeringsById\(state\.csat\?\.offerings\)\)/);
});

test("유리한 대학 찾기 아래 목록: 판정 묶음 이름이 불확실한 학교만 다시 읽는다", () => {
  assert.equal(nameUnsure(row("a")), true);
  assert.equal(nameUnsure(row("a", { campus: "서울", university_name: "건국대학교" })), false);
  assert.equal(nameUnsure(row("a", { university_name: "성신여자대학교" })), false);
  const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  assert.equal(src("app/admissions/favorable/page.tsx").match(/<StreamTray judged /g).length, 2);
  assert.match(src("app/pro/students/[studentId]/favorable/page.tsx"), /<StreamTray judged /);
  const tray = src("components/shortlist-tray-stream.tsx");
  assert.match(tray, /filter\(\(id\) => !settled\(id\)\)/);
  assert.match(tray, /if \(hit && \(fetchMissing \|\| settled\(id\)\)\) return item\(id, e, hit\)/);
});
