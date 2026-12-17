"use client";

import { useEffect, useState } from "react";
import Link from "@/components/link";
import { srInputOfferings } from "@/app/sr-input-actions";
import { schoolRecordHref } from "@/lib/school-record";

/**
 * 2026-12-17 담당자 회신 r2.1: 내신을 아직 넣지 않은 학생부 반영 줄은 단계 옆에 '수능 성분 비교' + '내신 넣으면 반영'(2페이지 그 학교로).
 * 입력칸이 열린 모집단위 번호는 첫 표시 뒤 한 번만 받고(계정 동시 요청 한도) 이 탭에 30분 기억한다. 못 받으면 아무것도 그리지 않는다.
 * 전문가용은 주소(/pro/students/학생?org=기관)에서 학생·기관을 읽는다
 */
type Scope = { key: string; org?: string; student?: string; base?: string };
const TTL = 30 * 60 * 1000;
const loaded = new Map<string, Promise<Set<string> | null>>();

function scopeOf(): Scope | null {
  if (typeof window === "undefined") return null;
  const path = window.location.pathname.replace(/^\/jeongsi/, "");
  const m = /^\/pro\/students\/([^/]+)/.exec(path);
  if (m) {
    const org = new URLSearchParams(window.location.search).get("org") ?? "";
    const student = decodeURIComponent(m[1]);
    if (!org) return null;
    return { key: `sr-in:${org}:${student}`, org, student, base: `/pro/students/${encodeURIComponent(student)}?org=${encodeURIComponent(org)}` };
  }
  if (path.startsWith("/pro")) return null;
  return { key: "sr-in:me" };
}

function load(sc: Scope): Promise<Set<string> | null> {
  const hit = loaded.get(sc.key);
  if (hit) return hit;
  const p = (async () => {
    try {
      const raw = window.sessionStorage.getItem(sc.key);
      if (raw) {
        const v = JSON.parse(raw) as { at: number; ids: string[] };
        if (Date.now() - v.at < TTL && Array.isArray(v.ids)) return new Set(v.ids);
      }
    } catch { /* 기억 못 해도 된다 */ }
    // 화면의 판정 요청과 겹치지 않게 조금 뒤에
    await new Promise((r) => setTimeout(r, 1500));
    const ids = await srInputOfferings(sc.org, sc.student).catch(() => null);
    if (!ids) { loaded.delete(sc.key); return null; }
    try { window.sessionStorage.setItem(sc.key, JSON.stringify({ at: Date.now(), ids })); } catch { /* 무시 */ }
    return new Set(ids);
  })();
  loaded.set(sc.key, p);
  return p;
}

function useSrInput(id: string): { base?: string } | null {
  const [st, setSt] = useState<{ base?: string } | null>(null);
  useEffect(() => {
    const sc = scopeOf();
    if (!sc) return;
    let live = true;
    load(sc).then((ids) => { if (live && ids?.has(id)) setSt({ base: sc.base }); });
    return () => { live = false; };
  }, [id]);
  return st;
}

/** 단계 배지 옆. id: 모집단위 번호. 입력칸이 열린 줄에만 보인다 */
export function SrInputHint({ id }: { id: string }) {
  const st = useSrInput(id);
  if (!st) return null;
  return (
    <>
      <small className="sr-tag cmp" title="내신을 넣기 전이라 수능 성분만 비교한 단계입니다. 넣으면 그 점수로 다시 판정합니다.">수능 성분 비교</small>
      <Link className="sr-go" href={schoolRecordHref(id, st.base)}>내신 넣으면 반영</Link>
    </>
  );
}

/** '학생부 추정' 줄(공식 기본점 추정)의 입력 링크만 */
export function SrInputLink({ id, wrap = false }: { id: string; wrap?: boolean }) {
  const st = useSrInput(id);
  if (!st) return null;
  const a = <Link className="sr-go" href={schoolRecordHref(id, st.base)}>내신 넣으면 반영</Link>;
  return wrap ? <p className="key">내신을 넣기 전이라 수능 성분만 비교했습니다. {a}</p> : a;
}
