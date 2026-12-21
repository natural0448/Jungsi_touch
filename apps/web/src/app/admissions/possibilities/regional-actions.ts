"use server";

import { AccessDenied, ConnectionError, getCaller, source } from "@/lib/api";
import { loadMine, regionalStep } from "@/lib/report-ops";
import { csatFinalOnly, provisionalOnly } from "@/lib/report-pure";
import { regionalView, type RegionalView } from "@/lib/regional-reference";

/*
  2026-12-21 서버 dep_r218: 지역22 4페이지 권역 확인 칸(개인용 실채점만, 전문가 경로에는 넣지 않는다).
  화면에서 점수·자격 판정·승인 표시를 보내지 않는다. 권역 키와 문항 확인(전부 true)만 보낸다.
  어떤 실패든 null — 칸 없이 원래 안내 그대로.
*/
const KEY = /^[A-Za-z0-9_.:-]{1,64}$/;

export async function regionalReference(offeringId: string, zoneKey: string | null, answers: Record<string, true> | null): Promise<RegionalView | null> {
  if (typeof offeringId !== "string" || !/^2027:\d{6,20}$/.test(offeringId)) return null;
  if (zoneKey !== null && (typeof zoneKey !== "string" || !KEY.test(zoneKey))) return null;
  if (answers !== null) {
    if (zoneKey === null || typeof answers !== "object" || Array.isArray(answers)) return null;
    const keys = Object.keys(answers);
    if (!keys.length || keys.length > 12 || !keys.every((k) => KEY.test(k) && answers[k] === true)) return null;
  }
  try {
    const caller = await getCaller();
    const src = source();
    const mine = await loadMine(src, caller);
    if (!mine || !csatFinalOnly(mine) || provisionalOnly(mine)) return null;
    const regional = zoneKey === null ? null : answers === null ? { zone_key: zoneKey } : { zone_key: zoneKey, answers };
    return regionalView(await regionalStep(src, caller, mine, offeringId, regional), offeringId);
  } catch (e) {
    if (e instanceof AccessDenied || e instanceof ConnectionError) return null;
    throw e;
  }
}
