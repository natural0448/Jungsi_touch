/** 로그인 토큰의 사용자 번호(sub). 서명 확인은 서버가 하고, 화면은 목록을 거르는 데만 쓴다. 읽지 못하면 null */
export function subjectOf(token: string | null): string | null {
  try {
    const part = token?.split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: unknown };
    return typeof json.sub === "string" && /^[0-9a-f-]{36}$/i.test(json.sub) ? json.sub : null;
  } catch {
    return null;
  }
}
