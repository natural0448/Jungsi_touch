"use client";
/*
  2026-12-22 하태성 님 요청: 4페이지 지역·모집군·지원가능성·즐겨찾기 칩은 눌러도 바로 조회하지 않는다.
  선택 표시만 바꾸고, [검색]을 누르면 대학명·학과명과 함께 한 번에 조회한다(주소 쿼리 형식 region·group·st·fav 그대로).
  값은 검색 폼(id)에 form 속성으로 붙는 숨은 칸으로 보낸다.
*/
import { useState } from "react";

type Item = { v: string; label: string };
type Row = { k: "region" | "group" | "st"; label: string; items: Item[]; hint?: string };
type Sel = Record<"region" | "group" | "st", string[]> & { fav: boolean };

const value = (k: Row["k"], items: Item[], picked: string[]) => {
  const l = items.map((i) => i.v).filter((v) => picked.includes(v));
  if (!l.length) return "";
  // 모집군은 세 군을 다 고르면 전체(query.ts groupValue 와 같다)
  if (k === "group" && l.length === items.length) return "";
  return l.join(",");
};
const same = (a: Sel, b: Sel, rows: Row[]) =>
  a.fav === b.fav && rows.every((r) => value(r.k, r.items, a[r.k]) === value(r.k, r.items, b[r.k]));

export function PendingFilters({ form, rows, initial, favCount }: { form: string; rows: Row[]; initial: Sel; favCount: number | null }) {
  const [sel, setSel] = useState<Sel>(initial);
  const dirty = !same(sel, initial, rows);
  const count = rows.reduce((n, r) => n + sel[r.k].length, 0) + (sel.fav ? 1 : 0);
  const toggle = (k: Row["k"], v: string) =>
    setSel((s) => ({ ...s, [k]: s[k].includes(v) ? s[k].filter((x) => x !== v) : [...s[k], v] }));
  return (
    <div className="pend-filters">
      {rows.map((r) => (
        <div key={r.k} className={r.k === "st" ? "cfilter st-filter" : "cfilter"}>
          <span className="lab">{r.label}</span>
          <div className="chips">
            <button type="button" className={sel[r.k].length ? undefined : "on"} aria-pressed={!sel[r.k].length} onClick={() => setSel((s) => ({ ...s, [r.k]: [] }))}>전체</button>
            {r.items.map((i) => {
              const on = sel[r.k].includes(i.v);
              return <button key={i.v} type="button" className={on ? "on" : undefined} aria-pressed={on} onClick={() => toggle(r.k, i.v)}>{i.label}</button>;
            })}
            {r.hint && <small className="chip-hint">{r.hint}</small>}
          </div>
          {value(r.k, r.items, sel[r.k]) && <input type="hidden" form={form} name={r.k} value={value(r.k, r.items, sel[r.k])} />}
        </div>
      ))}
      {favCount !== null && (
        <div className="cfilter">
          <span className="lab">즐겨찾기</span>
          <div className="chips">
            <button type="button" className={sel.fav ? "on" : undefined} aria-pressed={sel.fav} onClick={() => setSel((s) => ({ ...s, fav: !s.fav }))}>
              ★ 즐겨찾기만 보기 <b className="num">{favCount}</b>
            </button>
          </div>
          {sel.fav && <input type="hidden" form={form} name="fav" value="1" />}
        </div>
      )}
      <div className={dirty ? "pend-bar on" : "pend-bar"} aria-live="polite">
        {dirty
          ? <span>선택 <b className="num">{count}</b>개 · 검색을 눌러 적용</span>
          : <span>칩을 골라 둔 뒤 검색을 누르면 한 번에 찾습니다</span>}
        {dirty && <button className="btn p" type="submit" form={form}>검색</button>}
        {count > 0 && <button className="btn" type="button" onClick={() => setSel({ region: [], group: [], st: [], fav: false })}>선택 초기화</button>}
      </div>
    </div>
  );
}
