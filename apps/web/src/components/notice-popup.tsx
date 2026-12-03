"use client";

import { useEffect, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markNoticesRead } from "@/app/notice-actions";

/*
  새 알림 팝업(2026-12-03 하태성 님 요청). 머리글 종 표시만으로는 어떤 알림인지 몰라, 읽지 않은 알림이 있으면 화면에 들어올 때
  내용을 작은 창으로 띄운다. 에듀터치 본체 머리글에도 같은 창이 있고, '이미 띄운 알림' 기록(localStorage)을 같은 키로 함께 쓴다
  (같은 도메인이라 본체에서 본 알림이 정시터치에서 다시 뜨지 않는다).
  - 닫기: 이번 알림은 다시 띄우지 않는다(읽지 않음 표시·종은 그대로).
  - 읽음으로 표시 / 바로 가기: 그 알림을 읽음으로 바꾼다.
  주소(link)는 본체 기준 경로라 next/link 대신 <a> 로 연다(정시터치 basePath 가 붙지 않게).
*/
export type Notice = { id: number; title: string; body: string | null; link: string | null; created_at: string };

const KEY = "et-notice-popup-seen";

const EVT = "et-notice-popup-seen";

function parse(raw: string | null): number[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x) => Number.isSafeInteger(x)) : [];
  } catch {
    return [];
  }
}
function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVT, cb); };
}
function remember(ids: number[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...parse(readRaw()), ...ids])].slice(-100)));
  } catch {
    /* 저장이 막힌 브라우저면 다음 화면에서 다시 뜬다 */
  }
  window.dispatchEvent(new Event(EVT));
}

function when(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(d);
}

export function NoticePopup({ items }: { items: Notice[] }) {
  // 서버 그림에는 띄우지 않고(null), 브라우저에서 '이미 띄운 알림' 기록을 읽은 뒤 띄운다
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const seen = new Set(parse(raw));
  const queue = raw === null ? [] : items.filter((n) => !seen.has(n.id));
  const [, start] = useTransition();
  const router = useRouter();

  useEffect(() => {
    if (!queue.length) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const cur = queue[0];
  if (!cur) return null;
  const rest = queue.length - 1;

  function next() {
    remember([cur.id]);
  }
  function close() {
    remember(queue.map((n) => n.id));
  }
  function read() {
    const id = cur.id;
    next();
    start(async () => { await markNoticesRead([id]); router.refresh(); });
  }

  return (
    <div className="notice-pop" role="dialog" aria-modal="false" aria-labelledby="notice-pop-t">
      <div className="notice-pop-hd">
        <span className="notice-pop-k">새 알림{rest > 0 && <> · {rest + 1}개</>}</span>
        <button type="button" className="notice-pop-x" onClick={close} aria-label="알림 창 닫기">×</button>
      </div>
      <p id="notice-pop-t" className="notice-pop-t">{cur.title}</p>
      {cur.body && <p className="notice-pop-b">{cur.body}</p>}
      <p className="notice-pop-w">{when(cur.created_at)}</p>
      <div className="notice-pop-acts">
        {cur.link && (
          <a
            className="btn p"
            href={cur.link}
            onClick={async (e) => {
              e.preventDefault();
              const href = cur.link!;
              remember([cur.id]);
              try { await markNoticesRead([cur.id]); } catch { /* 읽음 실패해도 이동은 한다 */ }
              window.location.assign(href);
            }}
          >바로 가기</a>
        )}
        <button type="button" className="btn" onClick={read}>읽음으로 표시</button>
        {rest > 0 ? <button type="button" className="btn" onClick={next}>다음 알림</button> : <a className="btn" href="/mypage/alerts" onClick={close}>알림 모두 보기</a>}
      </div>
    </div>
  );
}
