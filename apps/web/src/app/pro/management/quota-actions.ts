"use server";

import { revalidatePath } from "next/cache";
import { apiMode } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

export type QuotaState = { ok?: string; error?: string } | null;

/** 교사별 학생 수 저장(본체 org_set_member_quota). 권한·합계·이미 쓴 수·2단계 인증은 DB 함수가 본다 */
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
