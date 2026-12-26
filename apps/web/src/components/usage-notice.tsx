"use client";

import { usePathname } from "next/navigation";
import { edutouch } from "@/lib/links";
import { USAGE_TERMS, showsUsageNotice, usageNoticeFor } from "@/lib/usage-notice";

/** 바닥글의 이용 제한 안내. 분석 결과가 나오는 화면에서만 보인다 */
export function UsageNotice() {
  const path = usePathname() ?? "";
  if (!showsUsageNotice(path)) return null;
  return (
    <p>
      {usageNoticeFor(path)}(<a className="jt-terms" href={edutouch("/terms")}>{USAGE_TERMS}</a>).
    </p>
  );
}
