// 2027 개인용 을지대 일반Ⅰ. 외부에서 환산한 최종 교과점수를 받는다.
export const EULJI_RULE = "EULJI_2027_I_U80_V1";
export const euljiLabels = {
  unknown: "확인 전", lt80: "80단위 미만", ge80: "80단위 이상",
} as const;
export type EuljiBand = keyof typeof euljiLabels;
export const isBand = (v: unknown): v is EuljiBand =>
  v === "unknown" || v === "lt80" || v === "ge80";
export const unitLimits = {
  unknown: [1000, 9400], lt80: [940, 9400], ge80: [1000, 10000]
} as const;
export function checkEulji(value: unknown, band: unknown):
  { ok: true; band: EuljiBand; value: string } | { ok: false; error: string } {
  if (!isBand(band)) return {ok:false,error:"교과 반영 이수단위 구분을 선택해 주세요."};
  const raw = typeof value === "string" ? value.trim() : "";
  if (!/^[0-9]{1,3}(?:\.[0-9]{1,2})?$/.test(raw))
    return {ok:false,error:"이미 환산된 점수를 소수 둘째 자리까지 입력해 주세요."};
  const [n, frac = ""] = raw.split(".");
  const pts = Number(n) * 100 + Number(frac.padEnd(2,"0"));
  const [lo, hi] = unitLimits[band];
  if (pts < lo || pts > hi)
    return {ok:false,error:band === "unknown"
      ? "10~94점 범위 밖의 점수는 반영 이수단위 구분을 먼저 확인해 주세요."
      : euljiLabels[band] + "에 해당하면 " + (lo/100).toFixed(2) + "~" + (hi/100).toFixed(2) + "점까지 입력할 수 있어요."};
  return {ok:true,band,value:raw};
}
