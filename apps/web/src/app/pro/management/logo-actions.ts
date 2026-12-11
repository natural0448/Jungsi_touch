"use server";

import { revalidatePath } from "next/cache";
import { apiMode } from "@/lib/api";
import { orgLogo, ORG_LOGO_BUCKET } from "@/lib/pro-logo";
import { supabaseServer } from "@/lib/supabase/server";

export type LogoState = { ok?: string; error?: string } | null;

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 2 * 1024 * 1024;

function rpcError(e: { message?: string } | null, fallback: string): string {
  const m = String(e?.message ?? "");
  if (/[가-힣]/.test(m)) return m.replace(/^.*?ERROR:\s*/, "");
  if (/JWT|jwt|token/.test(m)) return "로그인이 만료됐습니다. 새로 고친 뒤 다시 해 주세요.";
  return fallback;
}

/** 리포트 로고 올리기·빼기(본체 org_set_logo, 마이그레이션 135). 권한(본인인증을 마친 기관 관리자)은 DB 함수와 저장소 정책이 본다 */
export async function setLogoAction(_prev: LogoState, fd: FormData): Promise<LogoState> {
  const org = Number(fd.get("org_id"));
  if (!Number.isSafeInteger(org) || org <= 0) return { error: "기관을 찾지 못했습니다. 화면을 새로 고쳐 주세요." };
  const remove = fd.get("remove") === "1";
  const file = fd.get("logo");
  let ext = "";
  if (!remove) {
    if (!(file instanceof File) || file.size === 0) return { error: "로고 파일을 골라 주세요." };
    ext = TYPES[file.type] ?? "";
    if (!ext) return { error: "로고는 PNG·JPG·WEBP 파일로 올려 주세요." };
    if (file.size > MAX_BYTES) return { error: "파일이 2MB보다 큽니다. 크기를 줄여 다시 올려 주세요." };
  }
  if (apiMode() === "synthetic") return { ok: "저장했습니다(합성 화면이라 실제로 바뀌지 않습니다)." };
  const supabase = await supabaseServer();
  if (!supabase) return { error: "지금 저장할 수 없습니다. 잠시 후 다시 해 주세요." };
  const old = await orgLogo(org);
  const bucket = supabase.storage.from(ORG_LOGO_BUCKET);

  if (remove) {
    const { error } = await supabase.rpc("org_set_logo", { p_org: org, p_path: null });
    if (error) return { error: rpcError(error, "로고를 빼지 못했습니다. 잠시 후 다시 해 주세요.") };
    if (old) await bucket.remove([old.path]).catch(() => null);
    revalidatePath("/pro/management");
    return { ok: "로고를 뺐습니다." };
  }

  const path = `${org}/${crypto.randomUUID()}.${ext}`;
  const up = await bucket.upload(path, file as File, { contentType: (file as File).type, upsert: false });
  if (up.error) return { error: "로고를 올리지 못했습니다. 본인인증을 마친 기관 관리자 계정인지 확인해 주세요." };
  const { error } = await supabase.rpc("org_set_logo", { p_org: org, p_path: path });
  if (error) {
    await bucket.remove([path]).catch(() => null);
    return { error: rpcError(error, "로고를 저장하지 못했습니다. 잠시 후 다시 해 주세요.") };
  }
  if (old && old.path !== path) await bucket.remove([old.path]).catch(() => null);
  revalidatePath("/pro/management");
  return { ok: "로고를 저장했습니다. 리포트 인쇄본 머리에 들어갑니다." };
}
