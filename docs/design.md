# 혜택모아 설계 (간소화판)

개인 맞춤 복지·지원 혜택 탐색 웹서비스. DB는 Supabase, 배포는 Netlify. 언어는 TypeScript 하나.

## 1. 원안에서 뺀 것

| 원안 | 간소화 | 이유 |
|---|---|---|
| **Python FastAPI 백엔드** | 없음. Netlify Functions 3개(TS) | Netlify 함수는 TS/JS(·Go) 기준, 상시 서버 불필요 |
| **테이블 15개** | 4개 | 값은 모두 직접 입력 → 출처·동의·감사 테이블 불필요 |
| **행안부 + 온통청년** | 행안부만 | 지자체·청년 정책도 포함. 부족하면 2차에 온통청년 |
| **AI 조건 추출** | 없음 | `supportConditions`가 JA 코드로 조건 제공 |
| **추천 결과 테이블** | 저장 안 함 | 브라우저에서 즉시 계산 |
| **알림 테이블·스케줄러** | 홈의 '마감 임박' | 메일 인프라 불필요 |
| **공공 마이데이터** | 제외 | 이용기관 승인 필요 |

## 2. 구조

```
[브라우저] React + TS + Tailwind (Vite)  ← Netlify 정적 호스팅
     │ supabase-js + publishable key (RLS가 보호)
     ▼
[Supabase] Auth · Postgres(profiles, policies, bookmarks, sync_runs) · RLS
     ▲ secret key로 upsert
[Netlify Functions]
  sync-trigger (예약, 매일 03:00 KST) → sync-policies-background (최대 15분) ← 행안부 API
  delete-account (/api/delete-account, 회원 탈퇴)
```

## 3. 정책 데이터 (확인한 사실, 2026-11-25)

- 주소: `https://api.odcloud.kr/api/gov24/v3/{serviceList|serviceDetail|supportConditions}`
- `page`, `perPage`(1000 동작 확인), 응답 `{ totalCount, currentCount, data[] }`, 기본 JSON
- 인증: `serviceKey`에 **Encoding 키를 그대로** 넣는다 (다시 인코딩하면 401). 또는 `Authorization: Infuser <Decoding 키>`
- 전체 10,895건, 개발계정 하루 10,000회. 전체 동기화 = 33회 호출, 약 27초
- `사용자구분`은 `개인||가구`처럼 `||`로 이어짐 → `is_personal` 생성 칼럼(개인·가구 포함 여부)
- `소관기관유형`: 중앙행정기관 · 공공기관(→ 전국) / 광역시도 · 시군구 · 교육청 · 지방공기업 · 지방출자_출연기관(→ 지역)
- 광역시도 16곳. 광주·전남은 `전남광주통합특별시`
- 지역 추출: 기관명이 시도 이름으로 시작하면 그 시도(+ 다음 낱말이 시·군·구면 시군구). 아니면 `소관기관코드`로 같은 코드의 지자체 행을 찾는다(지방공기업·출연기관은 상위 지자체 코드를 씀). 실데이터 지역 기관 9,250건 모두 해결
- `신청기한`은 대부분 자유 문장. 연도가 있는 날짜만 마감일로 인정(613건)

## 4. DB

`supabase/migrations/0001_init.sql` 참고. 적용: `npm run db:migrate` (Supavisor 세션 풀러, 적용 기록은 `_migrations`).

- 프로필은 JA 코드를 그대로 저장 → 판정이 집합 교집합으로 끝남
- `personal_codes`/`household_codes`: `null` = 미응답, `{}` = 해당 없음
- 소득은 금액이 아니라 구간 코드만 저장 (`src/lib/income.ts`, 2026 기준중위소득)
- RLS: 프로필·북마크는 본인만, 정책은 누구나 읽기, 쓰기는 secret key만, `sync_runs`는 secret key만

## 5. 자격 판정 (`src/lib/match.ts`)

| 조건 | 정책 쪽 | 프로필 쪽 |
|---|---|---|
| **지역** | sido / sigungu | sido / sigungu |
| **연령** | min_age~max_age (하한 0·상한 100 이상은 제한 없음) | birth_date → 만 나이 |
| **성별** | JA0101~0102 | gender_code |
| **소득** | JA0201~0205 | income_code |
| **개인 특성** | JA0301~0330 (해당없음 JA0322) | personal_codes |
| **가구 특성** | JA0401~0414 (해당없음 JA0410) | household_codes |

코드 그룹 규칙:
1. 코드가 없거나, 전부 걸렸거나, "해당사항없음" 코드가 걸렸으면 → 제한 없음
   (실데이터: 해당없음 단독이 개인 1,101건·가구 1,168건 → 특성 제한 없음으로 해석)
2. 프로필 값이 null → 확인 필요
3. 교집합 있음 → 충족
4. 없음 → 불일치. 단 수집 안 하는 장애·보훈·질병(JA0328~0330)이 걸려 있으면 확인 필요

최종: 불일치 1개↑ → 해당 없음 / 확인 필요 1개↑ 또는 조건 정보 전무 → 확인 필요 / 나머지 → 가능성 높음.
정렬: 상태 → 점수(충족 수, 관심 분야 +3, 시군구 +2·시도 +1, 마감 14일 이내 +2).
애매하면 탈락시키지 않고 확인 필요로 보낸다.

## 6. 화면

| 경로 | 내용 | 상태 |
|---|---|---|
| **`/`** | 가능성 높음·확인 필요 개수, 마감 임박 북마크, 프로필 빈칸 | 준비 중 |
| **`/profile`** | 구글 로그인, 4단계 폼, 탈퇴 | 준비 중 |
| **`/benefits`** | 후보 조회 → judge → 상태별 탭 | 준비 중 |
| **`/policies`, `/policies/:id`** | 검색(이름·분야·지역), 상세(조건·원문·신청 링크) | 동작 |
| **`/bookmarks`** | 저장 정책과 마감일 | 준비 중 |

## 7. 배포 체크리스트

- Netlify 환경변수: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` / 함수 전용 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GOV24_API_KEY`, `SYNC_SECRET` (비밀 키에 `VITE_` 금지)
- Supabase Auth: Site URL·Redirect URLs에 Netlify 도메인, Google provider 설정
- 예약 함수는 정식 배포에서만 돈다. 처음엔 Netlify 화면 "Run now"로 확인

## 8. 남은 확인 사항

- 개인 특성 그룹 안의 OR 해석이 맞는지 정책 30건 원문 대조
- 신청기한 자유 문장의 마감일 추출 범위 (현재 613/10,895)
