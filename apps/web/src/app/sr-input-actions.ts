"use server";

import { getCaller, source } from "@/lib/api";
import { proSource, validId } from "@/lib/api/pro-source";
import { EXAM } from "@/lib/exam";
import { schoolRecordsOf } from "@/lib/school-record";

/**
 * 2026-12-17 담당자 회신 r2.1(서버 dep_r156·dep_pro_r122): 내신 입력칸이 열린 모집단위 번호.
 * 3·4·5페이지(전문가 ②③④) 줄의 '내신 넣으면 반영' 링크를 붙일 곳을 가린다. 화면이 다 뜬 뒤 한 번만 부른다(계정 동시 요청 한도).
 * 실패하면 null — 링크 없이 둔다
 */
export async function srInputOfferings(org?: string, student?: string): Promise<string[] | null> {
  try {
    const caller = await getCaller();
    let raw: unknown;
    if (org || student) {
      if (!org || !student || !validId(org) || !validId(student)) return null;
      const src = proSource();
      if (!src.schoolRecords) return null;
      raw = await src.schoolRecords(caller, org, student, EXAM.exam_id, EXAM.pack_version, "final");
    } else {
      const src = source();
      if (!src.readSchoolRecords) return null;
      raw = await src.readSchoolRecords(caller);
    }
    const list = schoolRecordsOf(raw);
    if (!list) return null;
    const ids = new Set<string>();
    for (const s of list.schools) for (const g of s.groups) if (g.input_open) for (const id of g.offering_ids) if (typeof id === "string" && id.length <= 40) ids.add(id);
    return [...ids];
  } catch {
    return null;
  }
}
