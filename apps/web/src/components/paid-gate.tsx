import Link from "@/components/link";
import { adminMfaPending } from "@/lib/admin-mfa";
import { PASS_HREF, edutouch, loginHref } from "@/lib/links";
import { page, type PageRoute } from "@/lib/routes";
import { proAccess } from "@/lib/pro-access";
import { LockIcon } from "./icons";

/** 2단계 인증(OTP)을 마친 뒤 정시터치의 그 화면으로 돌아오는 에듀터치 주소 */
function mfaHref(jungsiPath: string): string {
  return edutouch(`/mfa?next=${encodeURIComponent(`/jeongsi${jungsiPath}`)}`);
}

/** 유료 화면의 막힘 안내. 일반 회원에게 결과·건수를 그리지 않고 이것만 보인다 */
export async function PaidGate({ kind, route, features }: { kind: "login" | "paid"; route: PageRoute; features: string[] }) {
  const p1 = page("PAGE-01");
  // 관리자인데 지금 로그인이 2단계 인증 전(aal1)이면 이용권 안내 대신 2단계 인증 안내(11-11 운영에서 조용히 막힘)
  if (kind === "paid" && (await adminMfaPending())) {
    return (
      <div className="wrap pg-body">
        <section className="gate pass" aria-labelledby="gate-h">
          <div className="ic"><LockIcon size={20} /></div>
          <h2 id="gate-h">관리자 계정은 2단계 인증을 마치면 열립니다</h2>
          <p>지금 로그인은 비밀번호만 거쳤습니다. 2단계 인증(OTP)을 마치면 {route.label}를 관리자 권한으로 볼 수 있습니다.</p>
          <div className="acts">
            <a className="btn p" href={mfaHref(route.path)}>2단계 인증 하기</a>
            <Link className="btn" href={p1.path}>{p1.label} 보기</Link>
          </div>
        </section>
      </div>
    );
  }
  // 2026-12-15 하태성 님 요청: 기관 구성원(교사·기관 관리자)이 개인 이용권 없이 개인용 유료 화면에 오면 이용권 안내 대신
  // 전문가용 학생 화면으로 보낸다(학생 성적·분석은 학생별로 전문가용에서 한다). 소속 확인을 못 하면 지금 안내 그대로
  const orgs = kind === "paid" ? await proAccess() : null;
  if (orgs && orgs.length > 0) {
    const proHref = orgs.length === 1 ? `/pro?org=${orgs[0].org_id}` : "/pro";
    return (
      <div className="wrap pg-body">
        <section className="gate pass" aria-labelledby="gate-h">
          <div className="ic"><LockIcon size={20} /></div>
          <h2 id="gate-h">{route.id === "PAGE-02" ? "학생 성적은 전문가용 학생 화면에서 입력합니다" : `학생별 ${route.label}는 전문가용 학생 화면에서 봅니다`}</h2>
          <p>기관 계정은 학생을 골라 성적 입력, 유리한 대학 찾기, 전체 대학·학과, 정시 리포트를 학생별로 씁니다. 개인용 화면은 개인 이용권이 있어야 열립니다.</p>
          <div className="acts">
            <Link className="btn p" href={proHref}>전문가용 학생 목록</Link>
            <Link className="btn" href={p1.path}>{p1.label} 보기</Link>
          </div>
        </section>
      </div>
    );
  }
  return (
    <div className="wrap pg-body">
      <section className="gate pass" aria-labelledby="gate-h">
        <div className="ic"><LockIcon size={20} /></div>
        {kind === "login" ? (
          <>
            <h2 id="gate-h">로그인하고 이용권으로 여는 화면입니다</h2>
            <p>{route.label}는 이용권 회원 전용입니다. 먼저 로그인해 주세요.</p>
            <div className="acts">
              <a className="btn p" href={loginHref(route.path)}>에듀터치 로그인</a>
              <Link className="btn" href={p1.path}>{p1.label} 보기</Link>
            </div>
          </>
        ) : (
          <>
            <h2 id="gate-h">{route.label}는 이용권 회원 전용입니다</h2>
            <ul>
              {features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <div className="acts">
              <a className="btn t" href={PASS_HREF}>이용권 보기</a>
              <Link className="btn" href={p1.path}>{p1.label} 보기</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
