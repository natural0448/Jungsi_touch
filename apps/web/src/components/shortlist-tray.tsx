import { REPORT_TAB } from "@/lib/routes";
import { siteName } from "@/lib/teaching-site";
import Link from "@/components/link";
import { PickButton } from "@/components/pick-button";
import { TrayFold } from "@/components/tray-fold";
import type { PickedItem } from "@/lib/shortlist";
import { page } from "@/lib/routes";
import { groupPicked, PICK_GROUP_LIMIT, PICK_TOTAL_LIMIT } from "@/lib/picked-view";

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
  const grouped = groupPicked(items);
  const rows = [...grouped.groups.map((g) => ({ key: g.group, label: `${g.group}군`, n: g.items.length, items: g.items })), ...(grouped.other.length ? [{ key: "etc", label: "군 확인 중", n: grouped.other.length, items: grouped.other }] : [])];
  const nameOf = (s: PickedItem) => (s.offering ? `${siteName(s.offering)} ${s.offering.department}` : "지금 목록에서 찾을 수 없는 모집단위");
  const head = (
    <>
      <span className="t">
        핵심 지원 학교 <b className="num">{items.length}</b>
      </span>
      <span className="quota" aria-label="모집군별 담은 수">
        {grouped.groups.map((g) => (
          <span key={g.group} className={g.items.length >= PICK_GROUP_LIMIT ? "full" : undefined}>
            {g.group}군 <b className="num">{g.items.length}</b>/{PICK_GROUP_LIMIT}
          </span>
        ))}
        <span className={items.length >= PICK_TOTAL_LIMIT ? "full" : undefined}>
          전체 <b className="num">{items.length}</b>/{PICK_TOTAL_LIMIT}
        </span>
      </span>
    </>
  );
  return (
    <div className="tray">
      <div className="wrap">
        <div className="in">
          {items.length ? (
            <TrayFold head={head}>
              {rows.filter((r) => r.n > 0).map((r) => (
                <div key={r.key} className="grow">
                  <span className="g">{r.label}</span>
                  <span className="names">
                    {r.items.map((s) => (
                      <span key={s.offering_id} className={`pill${s.entry.assessment_status === "needs_revalidation" ? " stale" : ""}`}>
                        <span className="nm">{nameOf(s)}</span>
                        <PickButton id={s.offering_id} on variant="x" label={nameOf(s)} />
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </TrayFold>
          ) : (
            <div className="fold">
              <div className="head">{head}</div>
              <span className="none">{other === "PAGE-03" ? `담은 곳이 없습니다. ${to.label}에서 담기를 누르세요.` : "담은 곳이 없습니다. 담기를 누르세요."}</span>
            </div>
          )}
          <Link className="btn p" href={links?.report ?? REPORT_TAB.path}>{links?.reportLabel ?? "리포트에서 정리"}</Link>
        </div>
      </div>
    </div>
  );
}
