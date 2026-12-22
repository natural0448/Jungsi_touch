import { REPORT_TAB } from "@/lib/routes";
import { siteName } from "@/lib/teaching-site";
import Link from "@/components/link";
import { TrayLive, type TrayRow } from "@/components/tray-live";
import type { PickedItem } from "@/lib/shortlist";
import { page } from "@/lib/routes";
import { PICK_GROUP_LIMIT, PICK_TOTAL_LIMIT } from "@/lib/picked-view";

/* 담기 한도(서버 판단): 같은 모집군 5개 · 전체 15개(대표님 요청 2026-11-21, 전에는 4·12) — lib/picked-view. 화면은 셈만 보이고 막는 것은 서버다 */

/**
 * 핵심 지원 학교 띠. 3·4페이지가 같은 report.shortlist 를 보여 주고 2페이지 리포트로 잇는다.
 * 군별 담은 수를 '가군 2/5 · 나군 1/5 · 다군 0/5 · 전체 3/15'로 함께 보인다(대표님 요청 2026-11-22, 한도 11-21).
 * 이름·모집군은 띠를 그리기 전에 모두 받아 한 번에 그린다(shortlist-tray-stream.tsx)
 * 2026-12-16 하태성 님 요청: 담은 학교를 가·나·다군 줄로 나눠 가로로 감싸고(15개여도 세로로 길게 쌓이지 않게), 접기·펼치기,
 * 학교마다 x(빼기, 담기 버튼과 같은 동작 — 전문가용은 그 학생 담기에서 뺀다). '…에서도 같은 목록' 버튼은 뺐다
 */
/** links: 전문가용 학생 탭(2026-11-23)은 같은 띠를 그 학생의 ④ 탭 주소로 잇는다 */
export function ShortlistTray({ items, other, links }: { items: PickedItem[]; other: "PAGE-03" | "PAGE-04"; links?: { other: string; report: string; reportLabel?: string } }) {
  const to = page(other);
  const nameOf = (s: PickedItem) => (s.offering ? `${siteName(s.offering)} ${s.offering.department}` : "지금 목록에서 찾을 수 없는 모집단위");
  // 2026-12-22: 셈·목록은 TrayLive(브라우저)가 그린다 — 방금 누른 담기·빼기를 저장 응답 전에 바로 보이게
  const rows: TrayRow[] = items.map((s) => ({ id: s.offering_id, name: nameOf(s), group: s.offering?.group ?? null, stale: s.entry.assessment_status === "needs_revalidation" }));
  return (
    <div className="tray">
      <div className="wrap">
        <TrayLive
          rows={rows}
          groupLimit={PICK_GROUP_LIMIT}
          totalLimit={PICK_TOTAL_LIMIT}
          empty={other === "PAGE-03" ? `담은 곳이 없습니다. ${to.label}에서 담기를 누르세요.` : "담은 곳이 없습니다. 담기를 누르세요."}
          report={<Link className="btn p" href={links?.report ?? REPORT_TAB.path}>{links?.reportLabel ?? "리포트에서 정리"}</Link>}
        />
      </div>
    </div>
  );
}
