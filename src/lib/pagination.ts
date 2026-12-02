export const totalPages = (count: number, size: number) => Math.max(1, Math.ceil(count / size))

/** 페이지 버튼 목록: 처음 · 현재 앞뒤 2개 · 끝, 사이가 2칸 이상 비면 '…' */
export function pageList(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  let start = Math.max(2, current - 2)
  let end = Math.min(total - 1, current + 2)
  if (current <= 3) end = 5
  if (current >= total - 2) start = total - 4
  const out: (number | '…')[] = [1]
  if (start === 3) out.push(2)
  else if (start > 3) out.push('…')
  for (let p = start; p <= end; p++) out.push(p)
  if (end === total - 2) out.push(total - 1)
  else if (end < total - 2) out.push('…')
  out.push(total)
  return out
}
