import type { Metadata } from "next";
import Link from "@/components/link";
import { ConnectionNotice } from "@/components/connection-notice";
import { PageHead } from "@/components/page-head";
import { AccessDenied, ConnectionError, getCaller } from "@/lib/api";
import { proSource } from "@/lib/api/pro-source";
import type { ProMemberPageDto, ProOrganization, ProStudentDto } from "@/lib/pro-dto";
import { proAccess } from "@/lib/pro-access";
import { LogoForm } from "./logo-form";
import { orgLogo } from "@/lib/pro-logo";
import { ArchiveForm, AssignForm, HandleRequestForm, QuotaForm } from "./admin-forms";
import { seoulDate } from "@/lib/format";
import { listQuotaRequests, listQuotas } from "@/lib/pro-quota";
import "../pro.css";

export const metadata: Metadata = { title: "기관 관리 · 정시터치 전문가용" };
export const dynamic = "force-dynamic";

/*
  전문가용 기관 관리(계약 pro.members). 기관 관리자만: 구성원 목록, 교사별 학생 수, 학생 목록(추가한 날·성적 입력 상태)·보관. 담당 변경 칸은 2026-11-29 대표님 결정으로 뺐다.
  담당 변경·보관·학생 수 저장은 서버·DB가 본인인증을 마친 기관 관리자인지 다시 확인한다(2026-11-30 대표님 결정, OTP 요구 없앰). 성적 정정 기능은 여기에 없다(고객센터 전용).
  구성원은 이름(기관 관리자에게만, 2026-11-13)·역할로 보인다. 이메일은 보이지 않고, 서버가 이름을 주지 않으면 구성원 번호로 보인다.
*/
export default async function Page({ searchParams }: PageProps<"/pro/management">) {
  const head = <PageHead kicker="전문가용" title="기관 관리" desc="구성원과 교사별 학생 수, 학생을 관리합니다. 학생 수 저장, 담당 변경, 보관은 본인인증을 마친 기관 관리자 계정에서 할 수 있습니다." />;
  const sp = await searchParams;
  const orgParam = typeof sp.org === "string" ? sp.org : "";
  const orgs = await proAccess();
  const org = orgs?.find((o) => String(o.org_id) === orgParam) ?? (orgs?.length === 1 ? orgs[0] : undefined);
  const back = <Link className="btn" href={`/pro?org=${encodeURIComponent(orgParam)}`}>전문가용 홈</Link>;
  if (!org) return <>{head}<div className="wrap pg-body"><section className="gate flat"><h2>기관을 찾을 수 없습니다</h2><div className="acts">{back}</div></section></div></>;

  const caller = await getCaller();
  const src = proSource();
  let svc: ProOrganization | undefined;
  let members: ProMemberPageDto | null = null;
  let students: ProStudentDto[] = [];
  try {
    svc = (await src.session(caller)).organizations.find((o) => o.org_id === String(org.org_id));
    if (svc?.role === "org_admin") {
      members = await src.listMembers(caller, svc.org_id);
      students = (await src.listStudents(caller, svc.org_id, { limit: 100 })).items;
      // 2026-11-30 대표님 결정: 기관 관리자는 담당이 아닌 학생의 성적 상태를 보지 않는다 → 입력 상태 칸을 빼고 담당 지정(교사·열람 전용)을 둔다
    }
  } catch (e) {
    if (e instanceof ConnectionError) return <>{head}<ConnectionNotice e={e} /></>;
    if (!(e instanceof AccessDenied)) throw e;
  }
  const [quotas, requests, logo] = svc?.role === "org_admin" ? await Promise.all([listQuotas(org.org_id), listQuotaRequests(org.org_id), orgLogo(org.org_id)]) : [null, null, null];
  if (!svc || svc.role !== "org_admin")
    return <>{head}<div className="wrap pg-body"><section className="gate flat"><h2>기관 관리자만 쓸 수 있는 화면입니다</h2><div className="acts">{back}</div></section></div></>;
  const ROLE = { teacher: "교사", viewer: "열람 전용", org_admin: "기관 관리자" } as const;
  const label = (id: string) => {
    const m = members?.items.find((x) => x.subject_id === id);
    return m ? (m.display_name || `이름 준비 중 · ${m.member_id}번`) : "확인 안 된 구성원";
  };

  return (
    <>
      {head}
      <div className="wrap pg-body pro">
        <div className="pro-sechd">{back}</div>
        <section className="pro-sec" aria-labelledby="mem-h">
          <h2 id="mem-h">구성원 <span className="num">{members?.items.length ?? 0}</span></h2>
          <div className="tblwrap">
            <table className="tb">
              <thead><tr><th scope="col">구성원</th><th scope="col">역할</th><th scope="col">상태</th></tr></thead>
              <tbody>
                {(members?.items ?? []).map((m) => (
                  <tr key={m.subject_id}><th scope="row">{m.display_name || `이름 준비 중 · ${m.member_id}번`}</th><td>{ROLE[m.role]}</td><td>{m.status === "active" ? "이용 중" : "해제됨"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pro-note">구성원 초대·해제·역할 변경은 에듀터치 마이페이지 &lsquo;소속 기관 &gt; 구성원 관리&rsquo;에서 합니다.</p>
        </section>
        {/* 리포트 로고(2026-12-11 하태성 님 요청, 본체 135). 상담 리포트 인쇄본 머리에 들어간다 */}
        <section className="pro-sec" aria-labelledby="logo-h">
          <h2 id="logo-h">리포트 로고</h2>
          <LogoForm orgId={org.org_id} url={logo?.url ?? null} orgName={org.org_name} />
          <p className="pro-note">상담 리포트 인쇄본(학생용·선생님용)과 PDF 머리에 들어갑니다. PNG·JPG·WEBP, 2MB까지. 가로로 긴 로고가 잘 보입니다.</p>
        </section>
        {/* 학생 수 요청(2026-12-03 하태성 님 요청, 본체 118). 교사·강사가 보낸 요청을 수락·거절한다. 요청이 오면 머리글 알림 팝업으로도 뜬다 */}
        {requests && requests.length > 0 && (
          <section className="pro-sec pro-qreqs" aria-labelledby="req-h" id="requests">
            <h2 id="req-h">학생 수 요청 <span className="num">{requests.length}</span></h2>
            <div className="tblwrap">
              <table className="tb pro-cards">
                <thead><tr><th scope="col">선생님</th><th scope="col">요청</th><th scope="col">지금 받은 수 · 추가한 학생</th><th scope="col">요청한 때</th><th scope="col">처리</th></tr></thead>
                <tbody>
                  {requests.map((r) => {
                    const m = members?.items.find((x) => x.member_id === String(r.member_id));
                    const name = m?.display_name || `이름 준비 중 · ${r.member_id}번`;
                    return (
                      <tr key={r.id}>
                        <th scope="row">{name}</th>
                        <td data-label="요청"><b className="num">+{r.extra}명</b>{r.note && <small>{r.note}</small>}</td>
                        <td className="num" data-label="지금 받은 수 · 추가한 학생">{r.quota}명 · {r.used}명</td>
                        <td className="num" data-label="요청한 때">{seoulDate(r.created_at)}</td>
                        <td data-label="처리"><HandleRequestForm requestId={r.id} extra={r.extra} label={name} quotaMode={!!quotas?.[0]?.quota_mode} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="pro-note">
              {quotas?.[0]?.quota_mode
                ? "수락하면 그 선생님의 받은 학생 수가 요청한 만큼 늘어납니다. 나눠 준 합이 계약 학생 수를 넘으면 수락되지 않으니, 그때는 다른 선생님 몫을 줄이거나 에듀터치에 계약 학생 수 조정을 문의해 주세요."
                : "이 기관은 아직 교사별로 학생 수를 나누지 않아, 계약 학생 수 안에서 누구나 학생을 추가할 수 있습니다. '확인'을 누르면 받은 학생 수는 바꾸지 않고 선생님에게 확인했다고 알립니다. 계약 학생 수가 부족하면 에듀터치에 조정을 문의해 주세요."}
              {" "}수락·거절 결과는 선생님에게 알림으로 갑니다.
            </p>
          </section>
        )}
        {/* 교사별 학생 수(2026-11-29 대표님 요청: 이 화면에서 인원 배분). 본체 함수로 읽고 쓴다(lib/pro-quota) */}
        {quotas && quotas.length > 0 && (() => {
          const seats = quotas[0].seats;
          const given = quotas.reduce((n, q) => n + (q.quota ?? 0), 0);
          const added = quotas.reduce((n, q) => n + q.used, 0);
          const nameOf = (id: number) => members?.items.find((m) => m.member_id === String(id));
          return (
            <section className="pro-sec" aria-labelledby="quota-h" id="quota">
              <h2 id="quota-h">교사별 학생 수</h2>
              {seats != null && <p className="pro-quota-sum">계약 <b className="num">{seats}</b>명 · 나눠 준 합 <b className="num">{given}</b>명 · 아직 안 나눔 <b className="num">{Math.max(0, seats - given)}</b>명 · 추가한 학생 <b className="num">{added}</b>명</p>}
              <div className="tblwrap">
                <table className="tb pro-quota pro-cards">
                  <thead><tr><th scope="col">구성원</th><th scope="col">역할</th><th scope="col">추가한 학생</th><th scope="col">받은 학생 수</th></tr></thead>
                  <tbody>
                    {quotas.map((q) => {
                      const m = nameOf(q.member_id);
                      const name = m?.display_name || `이름 준비 중 · ${q.member_id}번`;
                      return (
                        <tr key={q.member_id}>
                          <th scope="row">{name}</th>
                          <td data-label="역할">{m ? ROLE[m.role] : ""}</td>
                          <td className="num" data-label="추가한 학생">{q.used}명</td>
                          <td data-label="받은 학생 수"><QuotaForm memberId={q.member_id} quota={q.quota ?? 0} used={q.used} seats={seats} label={name} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="pro-note">
                계약 학생 수를 선생님마다 나눠 주세요. 선생님은 받은 수만큼만 학생을 추가할 수 있습니다.
                {quotas[0].quota_mode ? " 지금 이 기관은 나눠 주기 방식이라, 받은 수가 0인 선생님은 학생을 추가하지 못합니다." : " 아직 아무에게도 나눠 주지 않아, 지금은 계약 수 안에서 누구나 추가할 수 있습니다. 한 명에게라도 정하면 그때부터 나눠 주기 방식이 됩니다."}
                {" "}담당을 바꿔도 학생 수는 처음 추가한 선생님 몫으로 셉니다. 이미 추가한 수보다 적게 줄일 수 없습니다.
              </p>
            </section>
          );
        })()}
        <section className="pro-sec" aria-labelledby="asg-h">
          <h2 id="asg-h">학생 <span className="num">{students.length}</span></h2>
          <div className="tblwrap">
            <table className="tb pro-students pro-cards">
              <thead><tr><th scope="col">학생</th><th scope="col">담당·열람</th><th scope="col">추가한 날</th><th scope="col">보관</th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.student_id}>
                    <th scope="row">{s.display_name}<small>{[s.class_label, s.class_number ? `${s.class_number}번` : null].filter(Boolean).join(" ")}</small></th>
                    <td data-label="담당·열람">
                      {s.assigned_teacher_ids.length ? s.assigned_teacher_ids.map(label).join(", ") : "없음"}
                      {members && (
                        <details className="pro-assign-more">
                          <summary>바꾸기</summary>
                          <AssignForm orgId={svc!.org_id} studentId={s.student_id} version={s.version} assigned={s.assigned_teacher_ids} members={members.items} idem={crypto.randomUUID()} />
                        </details>
                      )}
                    </td>
                    <td className="num" data-label="추가한 날">{seoulDate(s.created_at_utc)}</td>
                    <td data-label="보관"><ArchiveForm orgId={svc!.org_id} studentId={s.student_id} version={s.version} idem={crypto.randomUUID()} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pro-note">학생 정보·성적·리포트는 담당으로 지정된 구성원만 볼 수 있습니다. 기관 관리자도 담당이 아닌 학생의 성적은 볼 수 없습니다. 본인을 담당으로 지정했거나 받은 학생 수로 직접 추가한 학생은 교사처럼 성적을 입력할 수 있습니다. 열람 전용은 보기만 합니다. 담당을 바꾸면 체크한 사람 전체가 새 담당이 됩니다. 교사가 바뀌거나 해제돼도 학생 기록은 기관에 남습니다. 보관한 학생은 목록에서 숨겨지고, 계약 학생 수는 돌아오지 않습니다.</p>
        </section>
      </div>
    </>
  );
}
