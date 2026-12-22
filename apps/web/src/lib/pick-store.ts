"use client";

import { useSyncExternalStore } from "react";

/**
 * 담기·빼기를 누른 즉시 화면 전체(버튼·핵심 지원 학교 띠·군별 수)에 반영하는 브라우저 쪽 기록(2026-12-22 하태성 님 지적: 담기 반영 4초).
 * 저장 액션은 4페이지 전체를 다시 계산하지 않으므로(응답 = 저장 시간), 서버가 그린 값 위에 이 기록을 덮어 보인다.
 * - 저장 실패면 그 기록을 지워 서버 값으로 돌아간다.
 * - 서버가 그린 값이 기록과 같아지면(다음 화면 이동 때 새로 읽은 값) 기록을 지운다.
 */
export type PickMeta = { offering_id: string; university_name: string; department: string; group: string | null; campus?: string | null };
type Entry = { on: boolean; meta?: PickMeta };
let state: ReadonlyMap<string, Entry> = new Map();
const listeners = new Set<() => void>();
const emit = () => { for (const l of listeners) l(); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => state;
const EMPTY: ReadonlyMap<string, Entry> = new Map();

export function setPickDelta(id: string, on: boolean, meta?: PickMeta) {
  const next = new Map(state);
  next.set(id, { on, meta: meta ?? state.get(id)?.meta });
  state = next; emit();
}
export function clearPickDelta(id: string) {
  if (!state.has(id)) return;
  const next = new Map(state); next.delete(id); state = next; emit();
}
export function usePickDeltas(): ReadonlyMap<string, Entry> {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
