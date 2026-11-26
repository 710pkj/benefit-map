# 유스핏 (Youthfit)

내 조건(연령·지역·소득 구간·가구 특성)을 입력하면 받을 가능성이 있는 정부·지자체 혜택을 찾아 주는 웹서비스.
설계: [docs/design.md](docs/design.md)

## 스택

React + TypeScript + Tailwind (Vite) · Supabase (Postgres, Auth, RLS) · Netlify (정적 호스팅 + Functions)
데이터: 행정안전부 대한민국 공공서비스(혜택) 정보 API

## 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 로컬 개발 서버 (`.env.local` 필요, `.env.example` 참고) |
| `npm test` | 판정·파싱 단위 테스트 |
| `npm run build` | 타입 검사 + 빌드 |
| `npm run db:migrate` | `supabase/migrations/*.sql` 적용 |
| `npm run sync:local` | 정책 전체 동기화를 내 PC에서 1회 실행 (약 30초) |
| `npm run sync:events` | 축제·행사(한국관광공사 TourAPI) 동기화를 내 PC에서 1회 실행 |
| `npm run sync:youth` | 울산청년포털 '공모·지원사업' 수집을 내 PC에서 1회 실행 (약 30초) |
| `npm run probe` | API 응답 샘플을 `data/samples/`에 저장 |

로컬 스크립트는 키를 `%LOCALAPPDATA%\benefit-map\`의 `gov24.env`, `supabase.env`, `supabase-db-password.txt`에서 읽는다. 키는 저장소에 넣지 않는다.

## 폴더

```
src/lib/        conditions(JA 코드) · match(판정) · gov24(API 변환) · sync(동기화) · income(중위소득)
src/pages/      화면
netlify/functions/  sync-trigger · sync-policies-background · delete-account
supabase/migrations/
scripts/        db-migrate · sync-local · probe · analyze-conds
```
