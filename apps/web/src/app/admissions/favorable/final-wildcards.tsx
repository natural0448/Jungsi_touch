import { StarButton } from "@/components/star-button";
import { FieldTag } from "@/components/field-tag";
import { CsatBadge } from "@/components/csat-badge";
import type { BandCode, ReferenceBandDto } from "@/lib/dto";
import type { FinalWildcardsDto } from "@/lib/p4-campus-recommendation.dto";
import { FinalWildcardRest } from "./final-wildcards-rest";

/*
  2026-12-12 실채점 와일드카드(W1, 회신66·회신48). 모양은 기존 '비장의 한 수' 카드 그대로.
  서버가 W1 명부 919행 가운데 적정·소신·상향이면서 학교 환산 유불리가 확인된 학과만 골라 최대 4장 보낸다.
  2026-12-21 서버 dep_r213(하태성 님 결정): 유불리 음수(불리) 학과는 넣지 않는다(의약 안정 채움도). 0.00 은 넣는다. 0~4장.
  순서도 서버 순서(적정 → 소신 → 상향, 같은 단계는 유불리 큰 순, 앞 3장은 되도록 서로 다른 계열).
*/
const SUIT: Record<string, { label: string; mark: string }> = {
  nursing: { label: "간호", mark: "N" },
  medical: { label: "의료·수의", mark: "D" },
  pharmacy: { label: "약학", mark: "P" },
  health: { label: "보건", mark: "H" },
  education: { label: "교육", mark: "E" },
  contract: { label: "계약", mark: "C" },
  maritime: { label: "해양", mark: "M" },
  railway: { label: "철도", mark: "R" },
};
const pp = (v: string) => v.replace(/^\+/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

type Card = FinalWildcardsDto["cards"][number];

export function FinalWildcardDeck({ value, favs, notes = {} }: { notes?: Record<string,string>; value?: FinalWildcardsDto | null; favs: Set<string> | null }) {
  if (!value || !Array.isArray(value.cards)) return null;
  const cards = value.cards.filter((c) => c && SUIT[c.wildcard_group] && typeof c.offering_id === "string");
  return (
    <section className="wd" id="wildcard" aria-labelledby="wd-t">
      <div className="wd-hd">
        <span className="wd-kicker">WILD CARD</span>
        <h2 id="wd-t">
          비장의 한 수 <span className="num">{cards.length}</span>
          <small>장</small>
        </h2>
        <p>
          간호·교육·보건·의료·약학·계약·해양·철도 계열 가운데 적정·소신·상향이면서 이 대학 환산이 불리하지 않은 학과. 적정 → 소신 → 상향 순서, 같은 단계는 유불리가 큰 순서, 앞 3장은 되도록 서로 다른 계열.
          {cards.some((c) => c.band_code === "stable") && " 4장이 안 되면 의료·약학 계열 안정 학과로 채웁니다."}
        </p>
      </div>
      {cards.length === 0 ? (
        <p className="wd-empty">
          {value.state === "unavailable"
            ? "와일드카드 비교를 이번에 끝내지 못했습니다. 잠시 뒤 다시 열어 주세요."
            : <>이번 성적으로 조건을 갖춘 와일드카드 학과가 없습니다.<br />이 대학 방식이 불리한 학과는 넣지 않습니다.</>}
        </p>
      ) : (
        <>
          <ol className="wd-deck">
            {cards.slice(0, 1).map((c, i) => (
              <li key={c.offering_id} style={{ "--i": i } as React.CSSProperties}>
                <FinalWildCard note={notes[c.offering_id]} c={c} fav={favs ? favs.has(c.offering_id) : null} />
              </li>
            ))}
          </ol>
          {cards.length > 1 && (
            <FinalWildcardRest count={cards.length - 1}>
              {cards.slice(1).map((c, i) => (
                <li key={c.offering_id} style={{ "--i": i + 1 } as React.CSSProperties}>
                  <FinalWildCard note={notes[c.offering_id]} c={c} fav={favs ? favs.has(c.offering_id) : null} />
                </li>
              ))}
            </FinalWildcardRest>
          )}
        </>
      )}
      <p className="wd-foot">기본 추천과 같은 실채점 판정·환산 기준. 지원 자격과 전형 조건은 모집요강에서 확인하세요.</p>
    </section>
  );
}

function FinalWildCard({ c, fav, note }: { note?:string; c: Card; fav: boolean | null }) {
  const suit = SUIT[c.wildcard_group];
  const n = Number(c.school_gain);
  const name = [c.university_name, c.campus].filter(Boolean).join(" ");
  const band = { basis: "reference_threshold", code: c.band_code as BandCode, label: c.band_label, source: "g" } as unknown as ReferenceBandDto;
  return (
    <article className={`wc cat-${suit.mark}`} aria-label={`${suit.label} 와일드카드: ${name} ${c.department ?? ""}`}>
      <span className="wc-corner tl" aria-hidden="true">
        <b>{suit.label}</b>
        <i>{suit.mark}</i>
      </span>
      <span className="wc-corner br" aria-hidden="true">
        <b>{suit.label}</b>
        <i>{suit.mark}</i>
      </span>
      <div className="wc-top">
        <span className="wc-grp">{c.group ? `${c.group}군 · ` : ""}{c.track ?? "일반전형"}</span>
      </div>
      <p className="wc-univ">{name}</p>
      <h3 className="wc-unit">{c.department}</h3>
      <p className="wc-field">
        <FieldTag id={c.offering_id} />{note && <small> · {note}</small>}
        {fav !== null && <StarButton id={c.offering_id} on={fav} name={`${name} ${c.department ?? ""}`} />}
      </p>
      <p className="wc-why">
        <span>한 수인 이유</span>
        {n > 0
          ? `이 대학 환산에서 같은 점수대보다 위치가 ${pp(c.school_gain)}%p 올라갑니다.`
          : `${c.band_label} 판정이 나온 ${suit.label} 계열 학과입니다. 이 대학 환산은 ${n === 0 ? "총점과 비슷합니다" : `${pp(c.school_gain.replace(/^-/, ""))}%p 불리합니다`}.`}
      </p>
      <div className="wc-score">
        {c.school_score ? <b className="num">{c.school_score}</b> : <b>계산 보류</b>}
        <i>이 대학 환산 점수</i>
      </div>
      <div className="wc-bench">
        <span>
          <small>지원가능성</small>
          <CsatBadge band={band} id={c.offering_id} final />
        </span>
        <span>
          <small>환산 유불리</small>
          <b className="num">{`${n > 0 ? "+" : ""}${c.school_gain.replace(/^\+/, "")}%p`}</b>
        </span>
      </div>
    </article>
  );
}
