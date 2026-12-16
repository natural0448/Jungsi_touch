import type { CatalogSearchDto, OfferingDto as O } from "@/lib/dto";
import { regionMoves, schoolMatches, movedOut } from "@/lib/teaching-region";
import { outsideSearch as outside } from "@/lib/personal-access";
type Result = CatalogSearchDto<O>;
type Query = { region?:string; university_q?:string; department_q?:string; group?:string; offset?:number };
const unique = (xs:O[]) => Array.from(new Map(xs.map(o=>[o.offering_id,o])).values());
const name = (o:O) => o.university_name.replace(/^국립/,"");
const byName=(a:O,b:O) => name(a).localeCompare(name(b),"ko");
const compare = (a:O,b:O) => byName(a,b) || a.offering_id.localeCompare(b.offering_id);
const fail = ():never => { throw new Error("catalog_page_incomplete"); };

// Match server school order. Complete tied schools before the stable offering key sort.
// A removed row shifts the target window left, an incoming row shifts it right.
export async function personalPage(seed: Result, pg:number, size:number, q:Query, read:(q:Query)=>Promise<Result>):Promise<Result> {
  const n=seed.matching_offering_count;
  if (n===null || typeof n!=="number" || seed.status!=="ready") return seed;
  const moves=regionMoves(q.region ?? "",q.university_q);
  const xSchools=["대전가톨릭대학교","수원가톨릭대학교","광신대학교","울산대학교"].filter(s=>schoolMatches(s,q.university_q));
  if (!moves.in.length && !moves.out.length && !xSchools.length && !(seed.items??[]).some(o=>outside(o.offering_id)||movedOut(o,q.region))) return seed;
  const from=(pg-1)*size;
  function rows(r:Result,offset:number,count:number):O[] {
    if(r.status!=="ready" || r.catalog_version!==seed.catalog_version || r.matching_offering_count!==count ||
       !r.items || r.items.length!==Math.min(size,Math.max(0,count-offset)) || unique(r.items).length!==r.items.length) fail();
    return r.items ?? [];
  }
  const outgoing:O[]=[], incoming:O[]=[];
  const small=n<=size && from===0;
  if(small) outgoing.push(...rows(seed,0,n).filter(o=>outside(o.offering_id)||movedOut(o,q.region)));
  const groups=new Map<string,Set<string>>();
  for(const [u,r] of [...moves.in,...(small ? [] : moves.out)]){
    if(!groups.has(r)) groups.set(r,new Set());
    groups.get(r)!.add(u);
  }
  if(!small && xSchools.length) groups.set(q.region ?? "",new Set([...(groups.get(q.region ?? "")??[]),...xSchools]));
  for(const [region,names] of groups) {
    const schoolQuery={...q,university_q:[...names].join(","),region:region||undefined};
    let total:number|undefined;
    for(let i=0;;i+=size) {
      const part=await read({...schoolQuery,offset:i});
      const m=part.matching_offering_count;
      if(typeof m!=="number" || m>800 || (total!==undefined && total!==m)) return fail();
      total=m;
      for(const o of rows(part,i,m)) {
        if(!names.has(o.university_name)) continue;
        if(outside(o.offering_id) && xSchools.includes(o.university_name) && region===(q.region??"")) outgoing.push(o);
        else if(moves.in.some(([u,r,c])=>u===o.university_name && r===o.region && c===(o.campus??""))) incoming.push(o);
        else if(!small && movedOut(o,q.region)) outgoing.push(o);
      }
      if(i+size>=m)break;
    }
  }
  const drop=unique(outgoing),add=unique(incoming).filter(o=>!outside(o.offering_id));
  const blocked=new Set(drop.map(o=>o.offering_id));
  const count=n-drop.length+add.length;
  if(count<0 || (count && from>=count) || (!count && (seed.items??[]).some(o=>!blocked.has(o.offering_id)&&!outside(o.offering_id)&&!movedOut(o,q.region))))return fail();
  if(!small && !drop.length && !add.length && !seed.items?.some(o=>outside(o.offering_id)||movedOut(o,q.region)))return seed;
  // Read only the visible span plus the maximum possible displacement.
  // If a school crosses the left boundary, count its removed rows explicitly.
  let start=Math.max(0,from-add.length);
  const end=Math.min(n,from+size+drop.length);
  const raw:O[]=[];
  const batch=async (i:number)=>rows(i===from ? seed : await read({...q,offset:i}),i,n);
  for(let i=start;i<end;i+=size) raw.push(...await batch(i));
  // Complete school ties before sorting by ID. Never move a tied row across a page twice.
  let leftProbe=0,rightProbe=0;
  while(start>0 && raw.length) {
    if(++leftProbe>16)return fail();
    const left=Math.max(0,start-size),chunk=(await batch(left)).slice(0,start-left);
    if(!chunk.length || byName(chunk[chunk.length-1],raw[0])!==0)break;
    const linked=chunk.filter(o=>byName(o,raw[0])===0);
    raw.unshift(...linked);start-=linked.length;
    if(chunk.length!==linked.length)break;
  }
  while(start+raw.length<n && raw.length) {
    if(++rightProbe>16)return fail();
    const chunk=await batch(start+raw.length);
    const linked=chunk.filter(o=>byName(o,raw[raw.length-1])===0);
    raw.push(...linked);
    if(!linked.length || linked.length!==chunk.length)break;
  }
  if(unique(raw).length!==raw.length) return fail();
  const before=start ? start-drop.filter(o=>raw.length && compare(o,raw[0])<0).length : 0;
  const sorted=unique([...raw.filter(o=>!blocked.has(o.offering_id)&&!outside(o.offering_id)&&!movedOut(o,q.region)),...add]).sort(compare);
  const items=sorted.slice(from-before,from-before+size);
  if(items.length!==Math.min(size,count-from))return fail();
  return {...seed,items,matching_offering_count:count,matching_school_count:start===0&&end===n ?
    new Set(sorted.map(o=>o.university_id)).size:null,next_cursor:null};
}
