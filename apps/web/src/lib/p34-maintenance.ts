import "server-only";
import { isEdutouchAdmin } from "@/lib/admin";

/*
  3·4페이지(유리한 대학 찾기, 전체 대학·학과 가능성 보기) 업데이트 안내 스위치(2026-12-11 하태성 님 요청).
  화면 서버 KV(JT_SHARED_CACHE)의 P34_MAINTENANCE_KEY 값이 "on" 이면 회원에게 본문 대신 업데이트 안내를 보인다.
  에듀터치 관리자는 그대로 본 화면을 본다(복구 확인용). 키를 지우거나 "off" 로 두면 다시 배포하지 않아도 1분 안에 풀린다.
  KV 를 못 읽으면 안내를 띄우지 않는다(평소 화면이 기본).
*/
export const P34_MAINTENANCE_KEY = "p34-maintenance:v1";
const TTL_MS = 60_000;
let cached: { on: boolean; at: number } | null = null;

async function switchOn(): Promise<boolean> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.on;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = (await getCloudflareContext({ async: true })).env as Record<string, unknown>;
    const kv = env.JT_SHARED_CACHE as { get(k: string, t: "text"): Promise<string | null> } | undefined;
    if (!kv || typeof kv.get !== "function") return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const text = await Promise.race([
      kv.get(P34_MAINTENANCE_KEY, "text"),
      new Promise<null>((done) => { timer = setTimeout(() => done(null), 2000); }),
    ]).finally(() => clearTimeout(timer));
    const on = (text ?? "").trim() === "on";
    cached = { on, at: Date.now() };
    return on;
  } catch {
    return false;
  }
}

/**
 * 이 요청에 업데이트 안내를 보여야 하는지. 스위치가 켜져 있고 관리자가 아닐 때만 true.
 * 주소에 ?p34=member 가 있으면 관리자도 회원과 같은 안내를 본다(회원 화면 확인용, 2026-12-11)
 */
export async function p34Updating(sp?: Record<string, string | string[] | undefined>): Promise<boolean> {
  if (!(await switchOn())) return false;
  if (sp?.p34 === "member") return true;
  return !(await isEdutouchAdmin().catch(() => false));
}
