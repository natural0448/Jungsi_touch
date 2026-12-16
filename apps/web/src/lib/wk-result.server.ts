import "server-only";
import { WK_MAP, type WkTuple } from "./personal-private.server";
import type { Row, Cell, WkPublic } from "./p1-shape";
// Private distribution. Historic facts only. Never fill an estimate from a rank.
const map: Record<string, WkTuple> = WK_MAP;
export function wkMatch(anchor: Row | null | undefined): WkPublic | undefined {
  if (!anchor || anchor.y !== 2027 || !anchor.pk || !/^\d{10}$/.test(anchor.pk)) return;
  const t = map[anchor.pk];
  const prior=(anchor.hl??[]).filter(x=>x.academic_year===2026);
  if (!t || !anchor.scope27 || prior.some(x=>x.original_pk!==t[7])) return;
  if (!t || anchor.n !== "원광대학교" || anchor.d !== t[0] || anchor.g?.replace(/군$/, "") !== t[1] ||
      !["일반전형","수능(일반전형)"].includes(anchor.t ?? "")) return;
  const [, , quota, applicants,ratio,rank,page,,priorName,score,avg,kind,change] = t;
  const extra = process.env.JUNGSI_WK26_PUBLIC_STATS==="approved" && applicants!==null && ratio!==null && rank!==null
    ? { applicants,ratio,rank,score,avg } : undefined;
  return {quota,page,priorName,kind,change,extra};
}
export const wkCandidate = (pk:string) => Object.hasOwn(map,pk);
export function withWk(rows: Row[], previous: Row[]): Row[] {
  const a = rows.filter(r => r.y === 2027);
  if (a.length !== 1 || previous.some(r => r.y === 2026)) return previous;
  const anchor = a[0], wk = wkMatch(anchor);
  if (!wk) return previous;
  const cell = (): Cell => ({v:null,s:"not_published",r:null,u:null,l:null});
  return [...previous,{ y:2026,pk:map[anchor.pk!][7],ob:null,n:anchor.n,d:wk.priorName,t:anchor.t,g:anchor.g,c:null,rg:null,idv:1,
    rc:cell(),cr:cell(),ad:cell(),rk:cell(),c50:cell(),c70:cell(),alt:{s:"none",r:null,om:0,e:[]},wk }];
}
