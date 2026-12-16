import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";

/*
  2026-12-17(서버 dep_r147): 내신 점수를 저장하면 같은 리포트·같은 판이어도 서버 판정이 달라진다.
  3·4·5페이지의 10분 재사용 결과와 분석 요청 키(같은 키면 서버가 처음 결과를 돌려준다)에 이 표시를 넣어, 저장 뒤에는 새로 받게 한다.
  - 같은 기기: 저장한 순간 쿠키(jt_sr = 리포트번호.시각)
  - 다른 기기: 이 화면 서버 데이터센터 캐시(내부 주소, 하루)
  둘 중 늦은 시각을 쓴다. 읽지 못하면 "0"(저장한 적 없음과 같다 — 저장 전 결과와 같은 열쇠).
*/
const COOKIE = "jt_sr";
const url = (reportId: string) => `https://jt-school-record.invalid/${encodeURIComponent(reportId)}`;
const DAY = 86_400;

function edge(): Cache | null {
  try {
    return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default ?? null;
  } catch {
    return null;
  }
}

/** 저장 성공 뒤(서버 액션 안에서만) */
export async function bumpSchoolRecordToken(reportId: string | null): Promise<void> {
  if (!reportId) return;
  const t = String(Date.now());
  try {
    (await cookies()).set(COOKIE, `${reportId}.${t}`, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DAY });
  } catch {
    // 쿠키를 못 써도 아래 캐시로
  }
  try {
    await edge()?.put(url(reportId), new Response(t, { headers: { "content-type": "text/plain", "cache-control": `public, max-age=${DAY}` } }));
  } catch {
    // 못 적으면 같은 기기 쿠키만
  }
}

/** 이 리포트의 마지막 내신 저장 표시. 한 화면 요청 안에서는 한 번만 읽는다 */
export const schoolRecordToken = cache(async (reportId: string): Promise<string> => {
  let best = 0;
  try {
    const v = (await cookies()).get(COOKIE)?.value ?? "";
    const i = v.lastIndexOf(".");
    if (i > 0 && v.slice(0, i) === reportId && /^[0-9]{10,16}$/.test(v.slice(i + 1))) best = Number(v.slice(i + 1));
  } catch {
    // 요청 밖(시험 등)
  }
  try {
    const hit = await edge()?.match(url(reportId));
    const t = hit ? (await hit.text()).trim() : "";
    if (/^[0-9]{10,16}$/.test(t)) best = Math.max(best, Number(t));
  } catch {
    // 캐시를 못 읽으면 쿠키만
  }
  return String(best);
});
