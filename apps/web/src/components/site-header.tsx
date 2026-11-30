import Link from "@/components/link";
import type { Session } from "@/lib/dto";
import { untilDate } from "@/lib/format";
import { PASS_HREF, edutouch, loginHref } from "@/lib/links";
import { GUIDE_TAB, PAGES, REPORT_TAB, lockFor, page } from "@/lib/routes";
import { freeProvisionalUntil } from "@/lib/free-provisional";
import { Tabs, UserChip } from "./tabs";

/**
 * 정시터치 머리글. 에듀터치 로고와 색·글꼴로 같은 사이트임을 알리고, 화면 넷을 탭으로 둔다.
 * 잠금 표시는 서버가 알려 준 회원 등급(session.read)으로만 그린다.
 */
export function SiteHeader({ session, down = false }: { session: Session | null; down?: boolean }) {
  // 5번째 탭 '리포트'(2026-11-23): 잠금은 PAGE-02(성적 입력)와 같다
  // 1번째 탭 '이용 안내'(2026-11-25): 잠금 없음
  const tabs = [{ href: GUIDE_TAB.path, label: GUIDE_TAB.label, lock: null }, ...PAGES.map((p) => ({ href: p.path, label: p.label, lock: lockFor(session, p) })), { href: REPORT_TAB.path, label: REPORT_TAB.label, lock: lockFor(session, page("PAGE-02")) }];
  const freeUntil = freeProvisionalUntil(session);
  return (
    <header>
      <div className="jt-util">
        <div className="wrap">
          <a className="logo" href={edutouch("/")} aria-label="에듀터치 첫 화면">
            {/* 에듀터치 본체의 공개 로고를 그대로 쓴다(10-26 로고 확정, 본체 요청서). 로고가 바뀌면 함께 바뀐다 */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://edutouch.co.kr/brand/logo-horizontal.png" alt="EduTouch 에듀터치" width={550} height={108} />
          </a>
          <span className="jt-sep" aria-hidden="true" />
          {/* 루트(/)는 처음 온 사람은 이용 안내로, 안내를 본 사람은 1페이지로 보낸다(2026-11-25) */}
          <Link prefetch={false} href="/" className="jt-name">
            정시<em>터치</em>
          </Link>
          <div className="jt-user">
            <UserChip>
            {down ? (
              <span className="pass off">연결 대기</span>
            ) : !session ? (
              <a className="btn p" href={loginHref("/")}>로그인</a>
            ) : session.member_tier === "paid" ? (
              // 유료인데 만료일이 없으면 서버가 관리자 이용권 예외로 연 것이다(FE-ADMIN-ACCESS-01).
              // 실제 이용권이 있는 관리자는 서버가 그 만료일을 보내므로 날짜가 그대로 나온다
              session.entitlement_expires_at ? (
                // 좁은 휴대폰(≤400px)에서는 날짜를 줄여 머리글이 옆으로 밀리지 않게 한다(jungsi.css)
                <span className="pass">이용권<span className="pass-until"> {untilDate(session.entitlement_expires_at)}까지</span></span>
              ) : (
                <span className="pass">관리자 이용</span>
              )
            ) : freeUntil ? (
              // 가채점 무료 공개 기간(2026-11-26 대표님 결정): 일반 회원도 가채점 판정을 쓴다
              <>
                <span className="pass free"><span className="pass-lead">가채점 </span>무료<span className="pass-until"> {untilDate(freeUntil.toISOString())}까지</span><span className="pass-sm"> ~{untilDate(freeUntil.toISOString()).slice(5)}</span></span>
                <a className="btn t" href={PASS_HREF}>이용권 보기</a>
              </>
            ) : (
              <>
                <span className="pass off">일반 회원</span>
                <a className="btn t" href={PASS_HREF}>이용권 보기</a>
              </>
            )}
            </UserChip>
          </div>
        </div>
      </div>
      <nav className="jt-tabs" aria-label="정시터치 화면">
        <div className="wrap">
          <Tabs items={tabs} />
        </div>
      </nav>
      {freeUntil && (
        <div className="jt-free-strip" role="note">
          <div className="wrap">
            <b>{untilDate(freeUntil.toISOString())}까지 수능 가채점 판정을 무료로 공개합니다.</b> 대학별 판정과 유리한 대학 추천은 이용권 없이 볼 수 있습니다. 정확한 위치와 유불리 숫자, 상담 리포트, 12월 14일부터 나오는 실채점 판정은 이용권이 있어야 볼 수 있습니다.
          </div>
        </div>
      )}
    </header>
  );
}
