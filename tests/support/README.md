# tests/support

- `p4_campus_selection.ts`: 유리한 대학 캠퍼스 추천 선택 규칙(담당자 v3 패치 원본, 2026-12-02). 이 사본은 CI 합성 시험
  `tests/p4_campus_selection.synthetic.mjs` 전용이다. 운영 서버 사본은 서버 배포판 dep_r70
  `supabase/functions/_shared/jungsi/application/p4_campus_selection.ts`에 같은 바이트로 있다
  (SHA-256 `0d658ebcb4287f3498307616df9674c96502134eddb1e18793c720701d708677`). 둘 중 하나를 바꾸면 다른 쪽도 같이 바꾼다.
