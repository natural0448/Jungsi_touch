// 2026-12-16 모집군 여러 개(쉼표, 서버 dep_r142·dep_pro_r112). 다른 파일을 가져오지 않는다(테스트가 바로 읽음)
const GROUP_ORDER = ["가", "나", "다"];
/** 가·나·다만, 칩 순서로 고정 */
export function groupList(v: string | null | undefined): string[] {
  const s = new Set((v ?? "").split(",").map((x) => x.trim()));
  return GROUP_ORDER.filter((g) => s.has(g));
}
/** 비었거나 세 군을 다 고르면 전체(없음) */
export function groupValue(list: readonly string[]): string | undefined {
  const l = GROUP_ORDER.filter((g) => list.includes(g));
  return l.length && l.length < GROUP_ORDER.length ? l.join(",") : undefined;
}
