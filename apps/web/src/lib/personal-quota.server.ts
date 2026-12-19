import "server-only";
import { BY_SCHOOL } from "./personal-private.server";
import { displayReady, row2027For } from "./p1-snapshot";
import { r27Summary } from "./p1-shape";
import { allowAuto } from "./personal-restrictions.server";
import type { CampusRecommendationDto as Campus } from "./p4-campus-recommendation.dto";
const bySchool: Record<string, string[]> = BY_SCHOOL;
const names=new Map(Object.entries(bySchool).flatMap(([name,ids])=>ids.map(pk=>[pk,name] as const)));
export type QuotaView = { note:string; closed:boolean; count:number|null };
const unknown:QuotaView={note:"모집 인원·이월 조건 확인 필요",closed:false,count:null};
export async function quotaViews(ids:string[]) {
  const ready=await displayReady().catch(()=>null);
  const output:Record<string,QuotaView>={};
  const unique=[...new Set(ids.filter(id=>/^2027:[0-9]{10}$/.test(id)))];
  async function one(id:string) {
    output[id]=unknown;
    const pk=id.slice(5),name=names.get(pk);
    if (!ready || !name) return;
    const row=await row2027For(ready,name,pk).catch(()=>null);
    const q=row?.q27,s=r27Summary(q);
    if(s.hold || s.check || !q) return;
    const n=s.v===null?null:Number(s.v);
    if(q.st==="final" && n!==null) {
      output[id]={note:n===0?"최종 미모집":"최종 "+n+"명",closed:n===0,count:n};
    } else if(s.carry) {
      output[id]={note:n===null || n===0?"수시 이월 시에만 선발 · 최종 인원 미확정":"요강 "+n+"명 · 수시 이월 추가 가능",closed:false,count:null};
    } else if(n!==null) {
      output[id]={note:n===0?"최종 모집인원 발표 전":(s.initial?"최초 ":"요강 ")+n+"명",closed:false,count:n>0?n:null};
    }
  }
  for(let i=0;i<unique.length;i+=2)await Promise.all(unique.slice(i,i+2).map(one));
  return output;
}
export async function personalCampus(base:Campus|null) {
  const notes:Record<string,string>={};
  if (!base) return {campus:base,notes};
  const wild=base.wildcards;
  const candidates=Array.isArray(wild?.cards)?wild.cards.filter(x=>x && typeof x.offering_id==="string"):[];
  const ids=[...base.items.flatMap(c=>[c.offering_id,...c.target_offerings.map(t=>t.offering_id)]),...candidates.map(c=>c.offering_id)];
  const flags=await quotaViews(ids.filter(allowAuto));
  const ok=(id:string)=>allowAuto(id)&&!flags[id]?.closed;
  for (const [id,flag] of Object.entries(flags)) if(ok(id)) notes[id]=flag.note;
  const items=base.items.flatMap(c=>{
    const target_offerings=c.target_offerings.filter(t=>ok(t.offering_id));
    return ok(c.offering_id)&&target_offerings.some(t=>!t.p3_member)?[{...c,target_offerings}]:[]; // 2026-12-19 덧붙임 행만 남은 카드는 뺀다
  });
  const cards=candidates.filter(c=>ok(c.offering_id));
  const campus:Campus={...base,items,
    ...(base.state==="ready"&&!items.length?{state:"no_match" as const,reason:null}:{}),
    ...(wild?{wildcards:{...wild,cards}}:{})};
  return {campus,notes};
}
