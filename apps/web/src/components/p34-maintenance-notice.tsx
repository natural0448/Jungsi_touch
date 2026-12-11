/* 3·4페이지 업데이트 안내(lib/p34-maintenance.ts 스위치가 켜졌을 때). 문구는 2026-12-11 하태성 님 요청 그대로 */
export function P34MaintenanceNotice() {
  return (
    <div className="wrap pg-body">
      <section className="gate" aria-labelledby="p34-maint-h">
        <h2 id="p34-maint-h">현재 실채점 자료 반영으로 데이터 업데이트 중입니다</h2>
        <p>빠르게 자료를 반영하여 실제 성적을 이용한 정시 판정을 할 수 있도록 하겠습니다.</p>
      </section>
    </div>
  );
}
