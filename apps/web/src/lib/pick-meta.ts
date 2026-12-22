import type { PickMeta } from "./pick-store";
import { siteName } from "./teaching-site";

/** 담기 버튼이 띠에 바로 보일 이름·모집군(서버·브라우저 어디서든 부른다) */
export function pickMeta(o: { offering_id: string; university_name: string; department: string; group?: string | null; campus?: string | null }): PickMeta {
  return { offering_id: o.offering_id, university_name: siteName(o), department: o.department, group: o.group ?? null };
}
