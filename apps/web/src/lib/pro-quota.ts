import "server-only";
import { apiMode } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

/*
  교사별 학생 수(2026-11-29 대표님 결정, 에듀터치 본체 마이그레이션 108). 기관 관리자가 계약 학생 수 안에서
  교사·기관 관리자마다 몫을 나눠 준다. 본체 함수를 로그인한 본인 토큰으로 부른다(jeongsi_pro_access 와 같은 방식, 서버 비밀 키 없음).
  - 읽기 org_member_quota_list(p_org): 같은 기관 활성 기관 관리자만 줄이 온다
  - 쓰기 org_set_member_quota(p_member, p_quota): 기관 관리자 + 본인인증(11-30부터, 전에는 2단계 인증), 합계·이미 쓴 수는 DB 가 막는다
  학생 추가 때 몫 확인은 전문가용 서버(pro-api r55)가 한다.
*/
export type QuotaRow = { member_id: number; quota: number | null; used: number; seats: number | null; quota_mode: boolean };

function valid(r: unknown): r is QuotaRow {
  const o = r as Record<string, unknown>;
  return !!o && Number.isSafeInteger(o.member_id) && (o.quota === null || Number.isSafeInteger(o.quota)) &&
    Number.isSafeInteger(o.used) && (o.seats === null || Number.isSafeInteger(o.seats)) && typeof o.quota_mode === "boolean";
}

/** null = 읽지 못함(칸을 빼고 마이페이지 안내만 둔다) */
export async function listQuotas(orgId: number): Promise<QuotaRow[] | null> {
  if (apiMode() === "synthetic") {
    return [
      { member_id: 1, quota: 5, used: 0, seats: 30, quota_mode: true },
      { member_id: 2, quota: 3, used: 2, seats: 30, quota_mode: true },
    ];
  }
  try {
    const supabase = await supabaseServer();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("org_member_quota_list", { p_org: orgId });
    if (error || !Array.isArray(data)) return null;
    return data.filter(valid);
  } catch {
    return null;
  }
}

/** 본인 몫(본체 org_my_quota, 마이그레이션 109). 교사·기관 관리자 본인 것만. null = 읽지 못함(표시를 뺀다) */
export type MyQuota = { quota: number; used: number; quota_mode: boolean; seats: number | null };
export async function myQuota(orgId: number): Promise<MyQuota | null> {
  if (apiMode() === "synthetic") return { quota: 3, used: 2, quota_mode: true, seats: 30 };
  try {
    const supabase = await supabaseServer();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("org_my_quota", { p_org: orgId });
    const r = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
    if (error || !r || !Number.isSafeInteger(r.quota) || !Number.isSafeInteger(r.used) || typeof r.quota_mode !== "boolean") return null;
    return { quota: r.quota as number, used: r.used as number, quota_mode: r.quota_mode, seats: Number.isSafeInteger(r.seats) ? (r.seats as number) : null };
  } catch {
    return null;
  }
}
