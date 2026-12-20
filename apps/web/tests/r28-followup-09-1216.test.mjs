import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 2026-12-16 담당자 회신28 후속 09: 화면 쪽 7행을 가짜 응답으로 확인한다
const { currentCampusRecommendation, proCampusRefind, CAMPUS_RULES } = await import("../src/lib/p4-campus-recommendation.dto.ts");
const { cutoffLine, noCmpReason } = await import("../src/lib/year-cutoffs.ts");
const page = readFileSync(new URL("../src/app/pro/students/[studentId]/favorable/page.tsx", import.meta.url), "utf8");
const auto = readFileSync(new URL("../src/app/pro/auto-find.tsx", import.meta.url), "utf8");
const cell = readFileSync(new URL("../src/app/admissions/possibilities/p1-year-cell.tsx", import.meta.url), "utf8");

const offering = { offering_id: "o1", department_name: "간호학과", judgment: "target" };
const item = { campus_key: "k", campus_name: "가 캠퍼스", mean_top_percent: "3.1", offering_id: "o1", department_name: "간호학과", advantage_delta_pp: "1.2", target_offerings: [offering] };
const wild = { state: "ready", eligible: 1, roster_size: 1, cards: [] };
const res = (o) => currentCampusRecommendation({ state: "ready", reason: null, lower_percent: "1", upper_percent: "5", eligible_campuses: 1, items: [item], wildcards: wild, ...o });
const teacher = { final: true, canEdit: true, enabled: true }, reader = { final: true, canEdit: false, enabled: true };

test("09-1 담당 교사·옛 판 no_match·widened 없음 → 한 번 다시 찾기, 지금 판으로 바뀐 뒤에는 안 찾음", () => {
  const old = res({ state: "no_match", items: [], rules: CAMPUS_RULES - 1 });
  assert.deepEqual(proCampusRefind(old, teacher), { refind: true, hideOld: true }); // 2026-12-17 규칙 6: 다시 찾는 동안 옛 카드 감춤
  assert.deepEqual(proCampusRefind(res({ state: "no_match", items: [], rules: CAMPUS_RULES }), teacher), { refind: false, hideOld: false });
  // 한 번만: 성적·규칙 판 열쇠를 sessionStorage 에 남기고, 남아 있으면 건너뛴다(실패해도 다시 돌지 않음)
  assert.match(page, /keySuffix=\{`:rules\$\{CAMPUS_RULES\}`\}/);
  assert.match(auto, /if \(sessionStorage\.getItem\(k\)\) \{\s*setSkipped\(true\);\s*return;/);
  assert.match(auto, /sessionStorage\.setItem\(k, "1"\);/);
  assert.match(auto, /if \(fired\.current\) return;\s*fired\.current = true;/);
});

test("09-2 담당 교사·옛 판 unavailable·comparison_unavailable → 옛 추천·카드 감추고 한 번 다시 찾기", () => {
  const old = res({ state: "unavailable", reason: "comparison_unavailable", items: [], rules: 2 });
  assert.deepEqual(proCampusRefind(old, teacher), { refind: true, hideOld: true });
  // 형식이 깨진 옛 값(rules 없음)도 unavailable 로 돌려 같은 길
  const broken = currentCampusRecommendation({ state: "ready", items: [{ target_offerings: [] }] });
  assert.equal(broken.state, "unavailable");
  assert.deepEqual(proCampusRefind(broken, teacher), { refind: true, hideOld: true });
  assert.match(page, /const finalWild = stale\.hideOld \? null : campus\?\.wildcards \?\? null;/);
  assert.match(page, /\{stale\.hideOld \? staleNotice : \(/);
  // 실패하면 오류 문구와 안내만, 재시도 반복 없음(자동 찾기는 한 번)
  assert.match(auto, /if \(skipped \|\| stale \|\| state\?\.error \|\|/);
});

test("09-3 담당 교사·지금 판(정상·실패, widened true/false) → 다시 찾기 없음", () => {
  for (const widened of [true, false, undefined]) {
    for (const o of [{}, { state: "no_match", items: [] }, { state: "unavailable", reason: "comparison_unavailable", items: [] }]) {
      const v = res({ ...o, rules: CAMPUS_RULES, ...(widened === undefined ? {} : { widened }) });
      assert.deepEqual(proCampusRefind(v, teacher), { refind: false, hideOld: false }, JSON.stringify({ widened, o }));
    }
  }
});

test("09-4 읽기 전용 교사·옛 판 추천 → 다시 찾기 없음, 옛 추천·카드 안 보임", () => {
  const old = res({ rules: 1 });
  assert.equal(old.state, "ready");
  assert.deepEqual(proCampusRefind(old, reader), { refind: false, hideOld: true });
  assert.deepEqual(proCampusRefind(old, { ...teacher, enabled: false }), { refind: false, hideOld: true });
  assert.match(page, /\{campus && stale\.hideOld && !refindWide \? \(\s*staleNotice/);
  assert.match(page, /담당 교사가 이 학생 화면을 열면 새 규칙으로 다시 찾습니다\./);
  // 가채점(실채점 아님)은 상관없음
  assert.deepEqual(proCampusRefind(old, { ...reader, final: false }), { refind: false, hideOld: false });
});

test("09-5 학생·리포트가 바뀐 뒤 늦게 온 응답은 버림", () => {
  // 보낸 대상과 지금 대상이 다르면 화면을 새로 받지 않고 오류도 보이지 않는다
  assert.match(auto, /export const autoFindTarget = \(f: Record<string, string>\) => `\$\{f\.org_id \?\? ""\}\|\$\{f\.student_id \?\? ""\}\|\$\{f\.profile_id \?\? ""\}`;/);
  assert.match(auto, /sent\.current = autoFindTarget\(fields\);/);
  assert.match(auto, /if \(sent\.current !== target\) return;\s*refreshStarted\.current = true;/);
  assert.match(auto, /\{state\?\.error && !stale && <p className="err"/);
  // 학생·성적이 바뀌면 AutoFind 를 새로 만든다(이전 상태를 이어받지 않음)
  assert.equal((page.match(/<AutoFind key=\{`\$\{v\.student\.student_id\}:\$\{v\.shown\.profile_id\}/g) ?? []).length, 3);
});

const c = (p) => ({ academic_year: 2026, published_metric: "최종등록자 70%컷", cutoff_top_percent: p });
test("09-6 비교 못 하는 줄 → 차이 숨김·까닭 표시, 발표 값은 그대로", () => {
  assert.equal(cutoffLine(c("8.25"), null).cmp, undefined);
  assert.equal(noCmpReason(false, false), "내 위치 없음");
  assert.equal(noCmpReason(true, true), "지표가 달라 비교 안 함");
  assert.match(cell, /mine: suppress \|\| !l\.mine \|\| !l\.cmp \? <span className="na">\{noCmpReason\(suppress, !!l\.mine\)\}<\/span> : cmpCell\(l\),/);
  // 지표가 다른 줄(실채점 전체 성적 잣대·전형 총점·환산점수 70%컷)
  assert.match(cell, /const suppress = special \|\| \(final && \(l\.basis === "overall" \|\| l\.metric\.includes\("전형 총점"\)\)\);/);
  // 발표 값 칸(pub)은 비교 여부와 상관없이 그린다
  assert.match(cell, /pub: <>\{pub\}\{l\.scope && <span className="cl-s"> · \{l\.scope\}<\/span>\}\{l\.sourceNote && <small className="cl-sn"> · \{l\.sourceNote\}<\/small>\}<\/>,\s*cut: `상위 \$\{l\.cutoff\}%`,/);
});

test("09-7 원래 정밀도로 뺀 뒤 표시 단위로 반올림, 표시값 0 이면 '같은 수준'", () => {
  // 보이는 값은 10.00 과 10.00 이지만 실제 차이 0.0098 → 0.01%p 앞
  assert.deepEqual(cutoffLine(c("10.0049"), "9.9951").cmp, { dir: "ahead", gap: "0.01" });
  // 보이는 값끼리 빼면 0.01 이지만 실제 차이 0.004 → 0.00 → 같은 수준
  assert.deepEqual(cutoffLine(c("10.005"), "10.001").cmp, { dir: "ahead", gap: "0.00" });
  assert.deepEqual(cutoffLine(c("4.10"), "4.1").cmp, { dir: "same", gap: "0.00" });
  // 6자리 넘는 내 위치도 원래 정밀도로
  assert.deepEqual(cutoffLine(c("5.0000001"), "5.0000002").cmp, { dir: "behind", gap: "0.00" });
  assert.match(cell, /if \(c\.dir === "same" \|\| c\.gap === "0\.00"\) return "같은 수준";/);
  assert.match(cell, /const cls = l\.cmp\.gap === "0\.00" \? "same" : l\.cmp\.dir;/);
});
