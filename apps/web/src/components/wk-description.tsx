import type { WkPublic } from "@/lib/p1-shape";
export function WkDescription({ value:v }: { value:WkPublic }) {
  const plain=v.change==="연속" || v.change==="동일 모집단위";
  return <>{!plain && <small>2026 {v.priorName} · {v.change} · </small>}
    {v.kind==="zero"?"2026학년도 모집 0명":v.kind==="small"?"모집인원 3명 이하로 성적 비공개":
      v.extra?.score && v.extra.avg ? <>최종등록자 70%컷 {v.extra.score}점 · 70%컷 평균 백분위 {v.extra.avg}</> :
      "2026학년도 발표 성적은 원문에서 확인"}
    {v.extra && <small> · 충원합격순위 {v.extra.rank}번</small>}<small> · 정시요강 {v.page}쪽</small></>;
}
