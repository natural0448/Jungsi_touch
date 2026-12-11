import "server-only";
import { apiMode } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

/*
  전문가용 기관 로고(2026-12-11 하태성 님 요청, 에듀터치 본체 마이그레이션 135). 상담 리포트 인쇄본 머리에 넣는다.
  읽기는 그 기관 구성원만(organization_logos RLS), 파일은 공개 저장소 org-logos. 올리기·빼기는 기관 관리 화면(logo-actions.ts).
  표가 아직 없거나 못 읽으면 null — 리포트는 로고 없이 그대로 나온다.
*/
export const ORG_LOGO_BUCKET = "org-logos";

export async function orgLogo(orgId: number | string): Promise<{ url: string; path: string } | null> {
  if (apiMode() !== "live") return null;
  const id = Number(orgId);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  try {
    const supabase = await supabaseServer();
    if (!supabase) return null;
    const { data, error } = await supabase.from("organization_logos").select("path").eq("org_id", id).maybeSingle();
    if (error || typeof data?.path !== "string" || !data.path) return null;
    const url = supabase.storage.from(ORG_LOGO_BUCKET).getPublicUrl(data.path).data.publicUrl;
    return url ? { url, path: data.path } : null;
  } catch {
    return null;
  }
}
