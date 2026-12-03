"use server";

import { apiMode } from "@/lib/api";
import { supabaseServer } from "@/lib/supabase/server";

/** 알림 팝업 '읽음으로 표시'(본체 member_notifications, 마이그레이션 76). 본인 알림의 read_at 만 바꾼다(RLS·칸 권한이 막아 줌) */
export async function markNoticesRead(ids: number[]): Promise<void> {
  const clean = (Array.isArray(ids) ? ids : []).filter((x) => Number.isSafeInteger(x) && x > 0).slice(0, 20);
  if (!clean.length || apiMode() !== "live") return;
  const supabase = await supabaseServer();
  if (!supabase) return;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from("member_notifications").update({ read_at: new Date().toISOString() }).in("id", clean).eq("user_id", data.user.id).is("read_at", null);
}
