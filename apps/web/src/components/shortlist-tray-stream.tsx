import { outside } from "@/lib/personal-access";
import "server-only";
import { ShortlistTray } from "@/components/shortlist-tray";
import { nameUnsure } from "@/lib/offering-names";
import { AccessDenied, ConnectionError, type Caller, type JungsiSource } from "@/lib/api";
import type { OfferingDto, ReportDto, ShortlistEntryDto } from "@/lib/dto";
import type { PickedItem } from "@/lib/shortlist";

/*
  3·4페이지 핵심 지원 학교 띠(2026-11-10 부담당자 보완 요청).
  지금 목록에 없는 담은 곳은 이름·모집군을 offering.read(건당 1회)로 받는다. 군별 담은 수(가군 2/5 …)를 세려면
  모집군이 필요해(대표님 요청 2026-11-22) 이름과 함께 모두 받은 뒤 띠를 한 번에 그린다. 부르는 쪽은 Suspense(fallback 없음)로 감싸
  목록은 띠를 기다리지 않는다. 받지 못한 곳은 '지금 목록에서 찾을 수 없는 모집단위'로 두고 전체 수에만 센다.
  2026-12-26: judged(목록 이름이 판정 묶음에서 옴)이면 본교·분교가 한 이름으로 온 학교는 이름을 다시 읽는다(건국대 서울 학과가 글로컬로 나오던 것).
*/
export async function StreamTray({ report, known, src, caller, other, links, fetchMissing, judged = false }: { report: ReportDto; known: OfferingDto[]; src: JungsiSource; caller: Caller; other: "PAGE-03" | "PAGE-04"; links?: { other: string; report: string; reportLabel?: string }; fetchMissing?: (ids: string[]) => Promise<OfferingDto[]>; judged?: boolean }) {
  const byId = new Map(known.map((o) => [o.offering_id, o]));
  const entries = Object.entries(report.shortlist ?? {}).filter(([id, e]) => (fetchMissing || !outside(id)) && e && typeof e === "object" && e.selected);
  const settled = (id: string) => { const o = byId.get(id); return !!o && !(judged && nameUnsure(o)); };
  // 2026-12-15: 전문가용은 교사 계정이라 개인용 offering.read로 이름을 못 읽는다 — 전문가용 서버로 한 번에 받는다
  if (fetchMissing) {
    const missing = entries.map(([id]) => id).filter((id) => !settled(id));
    if (missing.length) for (const o of await fetchMissing(missing).catch(() => [] as OfferingDto[])) if (!settled(o.offering_id)) byId.set(o.offering_id, o);
  }
  const item = (id: string, entry: ShortlistEntryDto, offering: OfferingDto | null): PickedItem => ({ offering, offering_id: id, entry, assessment: report.analyses?.[id] ?? null });
  const items = await Promise.all(
    entries.map(async ([id, e]) => {
      const hit = byId.get(id);
      if (hit && (fetchMissing || settled(id))) return item(id, e, hit);
      if (fetchMissing) return item(id, e, null);
      try {
        return item(id, e, (await src.readOffering(caller, id))?.offering ?? hit ?? null);
      } catch (err) {
        // 띠는 보조 영역이다. 이름을 받지 못하면(어떤 오류든) 그 곳만 이름 없이 두고 화면 전체는 깨지 않는다(2026-11-22)
        if (!(err instanceof ConnectionError || err instanceof AccessDenied)) console.warn(`[jungsi-tray] offering.read failed: ${err instanceof Error ? err.message.slice(0, 160) : typeof err}`);
        return item(id, e, hit ?? null);
      }
    }),
  );
  return <ShortlistTray items={items} other={other} links={links} />;
}
