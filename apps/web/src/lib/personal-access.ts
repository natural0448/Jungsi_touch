// 개인용·전문가용 공통(2026-12-18 하태성 님 결정: 전문가용 ②·③·④·인쇄에도 같은 명부·규칙). Normalise only an exact offering key.
export const excluded = new Set<string>(["2027:1000002877","2027:1000003931"]);
export const outside = (pk: string) => excluded.has(pk.startsWith("2027:") ? pk : "2027:" + pk);
export const gaps: Record<string,string> = {"2027:1000001125":"하향 · 상향 · 도전","2027:1000002037":"상향 · 도전","2027:1000002441":"상향","2027:1000005306":"적정","2027:1000005309":"도전","2027:1000005319":"소신","2027:1000007403":"상향","2027:1000010089":"하향","2027:1000010090":"하향","2027:1000010091":"하향","2027:1000010092":"하향","2027:1000010093":"하향","2027:1000010094":"하향","2027:1000010735":"상향","2027:1000010736":"상향","2027:1000010737":"상향","2027:1000010738":"상향","2027:1000010739":"상향","2027:1000010740":"상향","2027:1000010741":"상향","2027:1000011360":"안정 · 하향"};
export const physicians = new Set<string>(["2027:1000010340","2027:1000010341","2027:1000010342","2027:1000010343","2027:1000010344","2027:1000010345","2027:1000010743","2027:1000010744","2027:1000010745","2027:1000010746","2027:1000010747","2027:1000010748","2027:1000010749","2027:1000010865","2027:1000010866","2027:1000010867"]);
export function conditions(id: string) {
  switch(id) {
    case "2027:1000011360": return "SK하이닉스 협약 채용조건형 계약학과 · 채용 조건을 확인하세요. 전용 비교점은 별도 기준입니다.";
    case "2027:1000007403": return "해당 모집단위의 최종 양수 인원과 강원 권역 지원 자격 확인 후에만 별도 비교가 가능합니다.";
    case "2027:1000001750": return "수능 95%만 비교 · 인적성면접 5% 미포함";
    case "2027:1000005785": return "수능 70%만 비교 · 나머지 전형 요소 미포함";
    default: return physicians.has(id) ? "최종 모집인원과 권역 자격, 응시 조건 및 수능최저를 모두 확인해야 합니다." : "";
  }
}

export function inputConflict(id:string,a?:import("./dto").OverallAnalysisDto|null) {
  if (!a || !Array.isArray(a.subjects) || !["2027:1000000542","2027:1000008002","2027:1000007220","2027:1000007222"].includes(id))return false;
  const slot=(key:string)=>a.subjects.filter(s=>s.area===key);
  const m=slot("math"), i=slot("inquiry1"), j=slot("inquiry2");
  const norm=(s?:string|null)=>s?.normalize("NFKC").replace(/\s+/g,"");
  return m.length!==1 || !norm(m[0]?.choice) || i.length!==1 || j.length!==1 ||
    !norm(i[0]?.subject) || !norm(j[0]?.subject) || norm(i[0].subject)===norm(j[0].subject);
}
export const checkInput={label:"응시 정보 확인 필요",cls:"check",desc:"수학 선택과목과 서로 다른 탐구 두 과목을 확인해 주세요."} as const;

// This restriction belongs to CSAT search only. Preserve the original non-CSAT year rows.
const outsideCsat = new Set<string>(["2027:1000002509","2027:1000002510","2027:1000002512","2027:1000010768","2027:1000010769","2027:1000010770"]);
export const outsideSearch = (pk:string) => outside(pk) || outsideCsat.has(pk.startsWith("2027:")?pk:"2027:"+pk);
