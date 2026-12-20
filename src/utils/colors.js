// Tailwind 需要完整的 class 字串才能產生樣式，因此在此列出完整名稱（含夜間模式）。
export const MEMBER_COLORS = [
  { key: 'indigo', avatar: 'bg-indigo-500 text-white', soft: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-200 dark:ring-indigo-500/30' },
  { key: 'sky', avatar: 'bg-sky-500 text-white', soft: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-500/30' },
  { key: 'emerald', avatar: 'bg-emerald-500 text-white', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/30' },
  { key: 'amber', avatar: 'bg-amber-500 text-white', soft: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30' },
  { key: 'rose', avatar: 'bg-rose-500 text-white', soft: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-500/30' },
  { key: 'violet', avatar: 'bg-violet-500 text-white', soft: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-500/30' },
  { key: 'teal', avatar: 'bg-teal-500 text-white', soft: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-200 dark:ring-teal-500/30' },
  { key: 'orange', avatar: 'bg-orange-500 text-white', soft: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-200 dark:ring-orange-500/30' },
  { key: 'fuchsia', avatar: 'bg-fuchsia-500 text-white', soft: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-200 dark:ring-fuchsia-500/30' },
  { key: 'lime', avatar: 'bg-lime-600 text-white', soft: 'bg-lime-50 text-lime-700 ring-lime-200 dark:bg-lime-500/15 dark:text-lime-200 dark:ring-lime-500/30' },
]

export const getColor = (index) => MEMBER_COLORS[(Number.isInteger(index) && index >= 0 ? index : 0) % MEMBER_COLORS.length]

/** 選擇目前最少人使用的顏色，讓顏色盡量不重複。 */
export function pickColorIndex(members) {
  const counts = MEMBER_COLORS.map(() => 0)
  for (const m of members) counts[m.color % MEMBER_COLORS.length]++
  const min = Math.min(...counts)
  return counts.indexOf(min)
}
