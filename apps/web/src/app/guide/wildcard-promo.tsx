import Link from "@/components/link";
import { WILDCARD_GROUP_LABEL, MAX_SELECTED } from "@/lib/wildcard-layout";

/*
  이용 안내 — 실채점에서 열리는 '비장의 한 수(와일드카드)' 홍보(대표님 2026-11-29, 본체 소개 화면 #673 과 같은 내용).
  사실은 와일드카드 화면(admissions/favorable/wildcard.tsx·lib/wildcard-layout.ts)과 같게: 계열 이름·최대 장수는 그 파일에서 읽는다.
  가채점 기간에는 카드가 보이지 않고 12월 14일 실채점 분석과 함께 열린다(대표님 11-23 결정).
  카드 그림에 대학·학과 이름이나 점수를 넣지 않는다. 확률·약속처럼 들리는 표현은 쓰지 않는다(금지어 목록은 tests/guide-tab).
*/

const GROUPS = Object.values(WILDCARD_GROUP_LABEL).join("·");
const SUITS = [
  { mark: "N", label: WILDCARD_GROUP_LABEL.nursing, tone: "a" },
  { mark: "E", label: WILDCARD_GROUP_LABEL.education, tone: "b" },
  { mark: "C", label: WILDCARD_GROUP_LABEL.contract, tone: "c" },
  { mark: "R", label: WILDCARD_GROUP_LABEL.railway, tone: "d" },
];

export function WildcardPromo({ favorableHref, favorableLabel }: { favorableHref: string; favorableLabel: string }) {
  const points = [
    { t: "놓치기 쉬운 계열을 따로", d: `${GROUPS}처럼 졸업 뒤 진로가 분명한 계열에서, 내 실채점 성적으로 지원 검토 범위(도전·핵심·여유)에 드는 학과를 골라 드립니다.` },
    { t: `최대 ${MAX_SELECTED}장, 순서까지`, d: `여유 → 핵심 → 도전 순서로 최대 ${MAX_SELECTED}장을 보여 드립니다. 앞 3장은 되도록 서로 다른 계열로 고릅니다.` },
    { t: "수능 밖 조건도 카드에", d: "선원건강진단, 철도운전 신체·적성검사, 수능 최저기준처럼 점수만으로는 알 수 없는 조건을 카드에 함께 적습니다." },
  ];
  return (
    <section className="gw" id="wildcard" aria-labelledby="gw-t">
      <div className="wrap gw-in">
        <div className="gw-text">
          <p className="gw-badge"><b>12.14</b><span>실채점 분석과 함께 공개</span></p>
          <h2 id="gw-t">실채점에는<br /><em>&lsquo;비장의 한 수&rsquo;</em>가 열립니다</h2>
          <p className="gw-lead">
            성적표가 나오면 정시터치가 <b>와일드카드</b>를 꺼내 드립니다. 점수 순서만 보고 대학을 고르면 지나치기 쉬운 계열에서,
            내 성적으로 지원을 검토해 볼 만한 학과를 카드로 따로 모아 보여 드립니다.
          </p>
          <ol className="gw-points">
            {points.map((p, i) => (
              <li key={p.t}>
                <span className="gw-no" aria-hidden="true">{i + 1}</span>
                <div><b>{p.t}</b><p>{p.d}</p></div>
              </li>
            ))}
          </ol>
          <p className="gw-foot">
            가채점 기간에는 보이지 않습니다. 12월 14일부터 실채점 성적을 넣으면 <Link href={favorableHref}>{favorableLabel}</Link> 화면에서 카드로 열립니다(이용권).
          </p>
        </div>
        <div className="gw-table" aria-hidden="true">
          <ul className="gw-deck">
            {SUITS.map((s, i) => (
              <li key={s.mark} className={`gw-card t-${s.tone}`} style={{ "--i": i } as React.CSSProperties}>
                <span className="gw-corner"><b>{s.mark}</b><i>{s.label}</i></span>
                <span className="gw-face">
                  <svg viewBox="0 0 40 40" width="40" height="40"><path d="M20 4l4.6 10.4L36 15.6l-8.6 7.6 2.6 11.2L20 28.6 10 34.4l2.6-11.2L4 15.6l11.4-1.2z" fill="currentColor" /></svg>
                  <small>12.14 공개</small>
                </span>
                <span className="gw-corner gw-corner-b"><b>{s.mark}</b><i>{s.label}</i></span>
              </li>
            ))}
          </ul>
          <p className="gw-table-cap">비장의 한 수 · 최대 {MAX_SELECTED}장</p>
        </div>
      </div>
    </section>
  );
}
