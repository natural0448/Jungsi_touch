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

/*
  학생 수 요청(2026-12-03 하태성 님 요청, 본체 마이그레이션 118). 교사·강사가 기관 관리자에게 "N명 더 나눠 달라"고 보낸다.
  요청이 오면 기관 관리자에게 회원 알림이 가고(머리글 알림 팝업), 기관 관리 화면 '학생 수 요청'에서 수락·거절한다.
*/
export type MyQuotaRequest = { id: number; extra: number; note: string | null; status: "pending" | "approved" | "acknowledged" | "declined" | "cancelled"; admin_note: string | null; quota_after: number | null; created_at: string; handled_at: string | null };
const REQ_STATUS = new Set(["pending", "approved", "acknowledged", "declined", "cancelled"]);

/** 내 마지막 요청(처리 안 된 것 먼저). null = 요청 없음, undefined = 읽지 못함(마이그레이션 118 전 등 — 요청 버튼을 숨긴다) */
export async function myQuotaRequest(orgId: number): Promise<MyQuotaRequest | null | undefined> {
  if (apiMode() === "synthetic") return null;
  try {
    const supabase = await supabaseServer();
    if (!supabase) return undefined;
    const { data, error } = await supabase.rpc("org_my_quota_request", { p_org: orgId });
    if (error || !Array.isArray(data)) return undefined;
    const r = data[0] as Record<string, unknown> | undefined;
    if (!r || !Number.isSafeInteger(r.id) || !Number.isSafeInteger(r.extra) || !REQ_STATUS.has(String(r.status))) return null;
    return r as unknown as MyQuotaRequest;
  } catch {
    return undefined;
  }
}

export type QuotaRequestRow = { id: number; member_id: number; extra: number; note: string | null; created_at: string; quota: number; used: number };

/** 기관 관리자: 처리 안 된 요청. null = 읽지 못함(마이그레이션 118 전 등) */
export async function listQuotaRequests(orgId: number): Promise<QuotaRequestRow[] | null> {
  if (apiMode() === "synthetic") return [{ id: 1, member_id: 2, extra: 5, note: "3학년 2반 추가 상담", created_at: new Date().toISOString(), quota: 3, used: 2 }];
  try {
    const supabase = await supabaseServer();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("org_quota_request_list", { p_org: orgId });
    if (error || !Array.isArray(data)) return null;
    return (data as Record<string, unknown>[]).filter((r) => Number.isSafeInteger(r.id) && Number.isSafeInteger(r.member_id) && Number.isSafeInteger(r.extra)) as unknown as QuotaRequestRow[];
  } catch {
    return null;
  }
}
