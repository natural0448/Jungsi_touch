"use server";

import { revalidatePath } from "next/cache";
import { getCaller, source } from "@/lib/api";
import { canRequestCorrection, csatReleaseOn, myLatestCorrection } from "@/lib/correction";
import { EXAM } from "@/lib/exam";
import { supabaseServer } from "@/lib/supabase/server";

export type CorrectionFormState = { ok: true } | { ok: false; error: string } | null;

/**
 * 성적 정정 요청 보내기. 서버 상태로 요청할 수 있는지 다시 확인하고 요청 줄을 넣는다.
 * 같은 단계의 접수·승인 요청이 이미 있으면 DB 유일 조건이 막는다.
 * 성적표 사진은 받지 않는다(2026-12-23 하태성 님 결정). 옛 화면이 사진을 보내도 저장하지 않는다.
 */
export async function requestCorrection(_prev: CorrectionFormState, fd: FormData): Promise<CorrectionFormState> {
  const text = String(fd.get("request_text") ?? "").trim();
  const savedRaw = String(fd.get("saved_scores") ?? "");
  if (!text || text.length > 500) return { ok: false, error: "바르게 고칠 점수를 500자 안에서 적어 주세요." };

  const supabase = await supabaseServer();
  if (!supabase) return { ok: false, error: "지금은 요청을 받을 수 없습니다. 잠시 뒤 다시 시도해 주세요." };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "로그인이 풀렸습니다. 다시 로그인한 뒤 요청해 주세요." };

  const st = await source().readScoreInputStatus(await getCaller(), EXAM.exam_id).catch(() => null);
  const latest = st ? await myLatestCorrection(EXAM.exam_id, st.stage) : null;
  if (!st || !latest) return { ok: false, error: "입력 상태를 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  const releaseOn = st.stage === "provisional" ? await csatReleaseOn(st.academic_year) : null;
  if (!canRequestCorrection(st, latest.row, releaseOn)) return { ok: false, error: "이 시험 단계에서는 지금 정정을 요청할 수 없습니다. 화면을 새로 고쳐 상태를 확인해 주세요." };

  let saved: unknown = null;
  try {
    saved = savedRaw ? JSON.parse(savedRaw) : null;
  } catch {
    saved = null;
  }

  const { error } = await supabase.from("jeongsi_correction_requests").insert({
    user_id: auth.user.id,
    exam_id: st.exam_id,
    stage: st.stage,
    entry_version: st.entry_version,
    saved_scores: saved,
    request_text: text,
  });
  if (error) {
    return { ok: false, error: error.code === "23505" ? "이 시험 단계에는 이미 접수된 정정 요청이 있습니다." : "요청을 저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요." };
  }
  revalidatePath("/reports/me");
  return { ok: true };
}
