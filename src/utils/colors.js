// Tailwind 需要完整的 class 字串才能產生樣式，因此在此列出完整名稱。
export const MEMBER_COLORS = [
  { key: 'indigo', avatar: 'bg-indigo-500 text-white', soft: 'bg-indigo-50 text-indigo-700 ring-indigo-200' },
  { key: 'sky', avatar: 'bg-sky-500 text-white', soft: 'bg-sky-50 text-sky-700 ring-sky-200' },
  { key: 'emerald', avatar: 'bg-emerald-500 text-white', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  { key: 'amber', avatar: 'bg-amber-500 text-white', soft: 'bg-amber-50 text-amber-700 ring-amber-200' },
  { key: 'rose', avatar: 'bg-rose-500 text-white', soft: 'bg-rose-50 text-rose-700 ring-rose-200' },
  { key: 'violet', avatar: 'bg-violet-500 text-white', soft: 'bg-violet-50 text-violet-700 ring-violet-200' },
  { key: 'teal', avatar: 'bg-teal-500 text-white', soft: 'bg-teal-50 text-teal-700 ring-teal-200' },
  { key: 'orange', avatar: 'bg-orange-500 text-white', soft: 'bg-orange-50 text-orange-700 ring-orange-200' },
  { key: 'fuchsia', avatar: 'bg-fuchsia-500 text-white', soft: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200' },
  { key: 'lime', avatar: 'bg-lime-600 text-white', soft: 'bg-lime-50 text-lime-700 ring-lime-200' },
]

export const getColor = (index) => MEMBER_COLORS[index % MEMBER_COLORS.length]

/** 選擇目前最少人使用的顏色，讓顏色盡量不重複。 */
export function pickColorIndex(members) {
  const counts = MEMBER_COLORS.map(() => 0)
  for (const m of members) counts[m.color % MEMBER_COLORS.length]++
  const min = Math.min(...counts)
  return counts.indexOf(min)
}
