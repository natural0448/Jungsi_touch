"use server";

import { revalidatePath } from "next/cache";
import { apiMode } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

export type QuotaState = { ok?: string; error?: string } | null;

/** 교사별 학생 수 저장(본체 org_set_member_quota). 권한·합계·이미 쓴 수·본인인증은 DB 함수가 본다 */
export async function setQuotaAction(_prev: QuotaState, fd: FormData): Promise<QuotaState> {
  const member = Number(fd.get("member_id"));
  const raw = String(fd.get("quota") ?? "").trim();
  const quota = Number(raw);
  if (!Number.isSafeInteger(member) || member <= 0) return { error: "구성원을 찾지 못했습니다. 화면을 새로 고쳐 주세요." };
  if (!raw || !Number.isInteger(quota) || quota < 0) return { error: "학생 수는 0 이상의 정수로 넣어 주세요." };
  if (apiMode() === "synthetic") return { ok: "저장했습니다(합성 화면이라 실제로 바뀌지 않습니다)." };
  const supabase = await supabaseServer();
  if (!supabase) return { error: "지금 저장할 수 없습니다. 잠시 후 다시 해 주세요." };
  const { error } = await supabase.rpc("org_set_member_quota", { p_member: member, p_quota: quota });
  if (error) {
    const m = String(error.message ?? "");
    if (/[가-힣]/.test(m)) return { error: m.replace(/^.*?ERROR:\s*/, "") };
    if (/JWT|jwt|token/.test(m)) return { error: "로그인이 만료됐습니다. 새로 고친 뒤 다시 해 주세요." };
    return { error: "저장하지 못했습니다. 잠시 후 다시 해 주세요." };
  }
  revalidatePath("/pro/management");
  return { ok: "저장했습니다." };
}

/** DB 함수 오류를 화면 문구로(한글 문구는 그대로, 나머지는 일반 안내) */
function rpcError(e: { message?: string } | null, fallback: string): string {
  const m = String(e?.message ?? "");
  if (/[가-힣]/.test(m)) return m.replace(/^.*?ERROR:\s*/, "");
  if (/JWT|jwt|token/.test(m)) return "로그인이 만료됐습니다. 새로 고친 뒤 다시 해 주세요.";
  return fallback;
}

/** 교사·강사 → 기관 관리자: 학생 수 요청(본체 org_request_quota, 마이그레이션 118). 기관 관리자에게 알림이 간다 */
export async function requestQuotaAction(_prev: QuotaState, fd: FormData): Promise<QuotaState> {
  const org = Number(fd.get("org_id"));
  const raw = String(fd.get("extra") ?? "").trim();
  const extra = Number(raw);
  const note = String(fd.get("note") ?? "").trim().slice(0, 200);
  if (!Number.isSafeInteger(org) || org <= 0) return { error: "기관을 찾지 못했습니다. 화면을 새로 고쳐 주세요." };
  if (!raw || !Number.isInteger(extra) || extra < 1 || extra > 1000) return { error: "요청할 학생 수는 1명에서 1000명 사이로 넣어 주세요." };
  if (apiMode() === "synthetic") return { ok: "요청을 보냈습니다(합성 화면이라 실제로 보내지 않습니다)." };
  const supabase = await supabaseServer();
  if (!supabase) return { error: "지금 보낼 수 없습니다. 잠시 후 다시 해 주세요." };
  const { error } = await supabase.rpc("org_request_quota", { p_org: org, p_extra: extra, p_note: note || null });
  if (error) return { error: rpcError(error, "요청을 보내지 못했습니다. 잠시 후 다시 해 주세요.") };
  revalidatePath("/pro");
  return { ok: `기관 관리자에게 학생 ${extra}명을 요청했습니다. 수락·거절되면 알림으로 알려 드립니다.` };
}

/** 교사·강사: 처리 전 요청 취소 */
export async function cancelQuotaRequestAction(_prev: QuotaState, fd: FormData): Promise<QuotaState> {
  const id = Number(fd.get("request_id"));
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "요청을 찾지 못했습니다. 화면을 새로 고쳐 주세요." };
  if (apiMode() === "synthetic") return { ok: "취소했습니다(합성 화면)." };
  const supabase = await supabaseServer();
  if (!supabase) return { error: "지금 취소할 수 없습니다. 잠시 후 다시 해 주세요." };
  const { error } = await supabase.rpc("org_cancel_quota_request", { p_id: id });
  if (error) return { error: rpcError(error, "취소하지 못했습니다. 잠시 후 다시 해 주세요.") };
  revalidatePath("/pro");
  return { ok: "요청을 취소했습니다." };
}

/** 기관 관리자: 요청 수락·거절(본체 org_handle_quota_request). 수락하면 그 선생님 몫이 요청 수만큼 늘어난다 */
export async function handleQuotaRequestAction(_prev: QuotaState, fd: FormData): Promise<QuotaState> {
  const id = Number(fd.get("request_id"));
  const approve = fd.get("decision") === "approve";
  const note = String(fd.get("admin_note") ?? "").trim().slice(0, 200);
  if (!Number.isSafeInteger(id) || id <= 0) return { error: "요청을 찾지 못했습니다. 화면을 새로 고쳐 주세요." };
  if (apiMode() === "synthetic") return { ok: approve ? "수락했습니다(합성 화면)." : "거절했습니다(합성 화면)." };
  const supabase = await supabaseServer();
  if (!supabase) return { error: "지금 처리할 수 없습니다. 잠시 후 다시 해 주세요." };
  const { data, error } = await supabase.rpc("org_handle_quota_request", { p_id: id, p_approve: approve, p_note: note || null });
  if (error) return { error: rpcError(error, "처리하지 못했습니다. 잠시 후 다시 해 주세요.") };
  revalidatePath("/pro/management");
  return {
    ok: data === "approved" ? "수락했습니다. 그 선생님의 받은 학생 수를 늘렸습니다."
      : data === "acknowledged" ? "확인했습니다. 이 기관은 아직 교사별로 나누지 않아 받은 학생 수는 바꾸지 않았습니다."
      : "거절했습니다. 선생님에게 알림이 갑니다.",
  };
}
