import { p34Updating } from "@/lib/p34-maintenance";
import { P34MaintenanceNotice } from "@/components/p34-maintenance-notice";
import { ConnectionNotice } from "@/components/connection-notice";
import type { Metadata } from "next";
import { RESULT_ROBOTS } from "@/lib/crawl-policy";
import { Suspense } from "react";
import Link from "@/components/link";
import { PaidGate } from "@/components/paid-gate";
import { PageHead } from "@/components/page-head";
import { BookLoading } from "@/components/book-loading";
import { getCaller, sessionOrDown, source } from "@/lib/api";
import { memberName } from "@/lib/member-name";
import { lockFor, page } from "@/lib/routes";
import { PICK_GROUP_LIMIT, PICK_TOTAL_LIMIT } from "@/lib/picked-view";
import { CatalogBrowse } from "./catalog-browse";
import { listKey } from "./query";

const route = page("PAGE-03");
const FEATURES = ["추천에 없는 대학·학과까지 직접 검색", "모집단위별 내 환산점수와 지원가능성, 환산 유불리", "마음에 드는 곳을 핵심 지원 학교에 담아 리포트로 정리"];
export const metadata: Metadata = { robots: RESULT_ROBOTS, title: route.label };

export default async function Page({ searchParams }: PageProps<"/admissions/possibilities">) {
  const head = (
    <PageHead
      kicker={`PAGE ${route.number}`}
      title={route.label}
      desc={
        // 2026-11-28 대표님 요청: 담기 설명을 잘 보이게 — 한 줄 요약 + 세 단계
        <span className="fav-lead">
          <span className="fav-lead-main">대학이나 학과를 검색해 모집단위별 내 환산점수와 지원가능성, 환산 유불리를 확인하세요.</span>
          <span className="fav-lead-steps">
            <span><em>1</em><span>대학이나 학과 이름으로 찾기</span></span>
            <span><em>2</em><span>지원할 학과 담기 (군별 {PICK_GROUP_LIMIT}곳, 최대 {PICK_TOTAL_LIMIT}곳)</span></span>
            <span><em>3</em><span>리포트에서 담은 학과 비교하기</span></span>
          </span>
        </span>
      }
      side={<Link prefetch={false} className="btn" href={page("PAGE-04").path}>유리한 대학 추천 다시 보기</Link>}
    />
  );

  if (await p34Updating(await searchParams)) return <>{head}<P34MaintenanceNotice /></>;
  const caller = await getCaller();
  const src = source();
  const naming = memberName(); // 대기 화면 문구용. 서비스 API 와 별개 조회라 함께 보낸다
  const { session, down } = await sessionOrDown(src, caller);
  if (down) return <>{head}<ConnectionNotice e={down} /></>;
  // 화면 표시용 잠금. 서버가 검색을 403 으로 막아도 아래 catch 가 같은 안내를 그린다
  const lock = lockFor(session, route);
  if (lock) return <>{head}<PaidGate kind={lock} route={route} features={FEATURES} /></>;

  const sp = await searchParams;
  const name = await naming;
  // 머리글은 바로 보이고, 검색과 내 분석을 기다리는 본문 자리에는 책 넘김 대기 화면을 둔다(2026-11-18 대표님 요청).
  // 검색·다음 30개·필터로 조건이 바뀌면 경계의 key 가 바뀌어 옛 목록 대신 다시 책 넘김을 보인다(2026-11-21 대표님 지적)
  return (
    <>
      {head}
      <Suspense key={listKey(sp)} fallback={<BookLoading name={name} kind="possibilities" />}>
        <CatalogBrowse src={src} caller={caller} sp={sp} route={route} features={FEATURES} />
      </Suspense>
    </>
  );
}
