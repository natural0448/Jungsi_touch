import Link from "@/components/link";
import type { CorrectionEntryKind } from "@/lib/correction-entry";

const TEXT: Record<CorrectionEntryKind, { title: string; body: string; button: string | null }> = {
  request: { title: "입력한 성적이 성적표와 다른가요?", body: "고칠 점수를 적어 정정을 요청하세요. 승인되면 성적을 다시 입력할 수 있습니다. 정정은 한 번만 가능합니다.", button: "성적 정정 요청" },
  pending: { title: "정정 요청 확인 중", body: "승인되면 성적을 다시 입력할 수 있습니다.", button: "정정 요청 상태" },
  returned: { title: "정정 요청이 반려되었습니다", body: "반려 사유를 확인하고 다시 요청해 주세요.", button: "사유 보기·다시 요청" },
  granted: { title: "정정 요청이 승인되었습니다", body: "이번에 저장하면 더 고칠 수 없습니다. 모든 과목을 성적표와 대조해 주세요.", button: "성적 다시 입력" },
  used: { title: "성적 정정 완료", body: "정정 1회를 사용해 더 고칠 수 없습니다.", button: null },
  preview: { title: "입력한 성적이 성적표와 다른가요?", body: "회원에게 보이는 칸입니다. 이 계정은 입력 횟수 제한이 없어 정정 요청 없이 '새 성적 입력'을 쓰면 됩니다.", button: "성적 정정 요청" },
};

/** 과목별 결과 위의 '성적 정정' 칸 */
export function CorrectionEntry({ kind, path }: { kind: CorrectionEntryKind; path: string }) {
  const t = TEXT[kind];
  return (
    <section className="rp-fix" aria-labelledby="fix-h">
      <div>
        <h2 id="fix-h">{t.title}</h2>
        <p>{t.body}</p>
      </div>
      {t.button && <Link className="btn p" href={kind === "granted" ? `${path}?edit=1` : `${path}?correct=1`}>{t.button}</Link>}
    </section>
  );
}
