// 共用的 Tailwind class 組合（湖水青主色、薄荷綠選中、淡粉紅危險操作；皆含夜間模式）。

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:bg-slate-800 dark:focus:ring-teal-900/50'

const btnBase =
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40'

export const btnPrimary = `${btnBase} bg-teal-600 px-4 py-2.5 text-white shadow-sm hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500`
export const btnSecondary = `${btnBase} bg-slate-100 px-4 py-2.5 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700`
export const btnOutline = `${btnBase} border border-teal-200 bg-white px-4 py-2.5 text-teal-700 hover:bg-teal-50 dark:border-teal-800 dark:bg-transparent dark:text-teal-200 dark:hover:bg-teal-900/30`
/** 淡粉紅外框：刪除、撤銷等危險操作 */
export const btnDanger = `${btnBase} border border-rose-200 bg-white px-4 py-2.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-transparent dark:text-rose-300 dark:hover:bg-rose-950/40`
const small = (cls) => cls.replace('px-4 py-2.5', 'px-3 py-1.5').replace('text-sm', 'text-xs')
const large = (cls) => cls.replace('py-2.5', 'py-3')
export const btnPrimarySm = small(btnPrimary)
export const btnOutlineSm = small(btnOutline)
export const btnDangerSm = small(btnDanger)
export const btnPrimaryLg = large(btnPrimary)
export const btnSecondaryLg = large(btnSecondary)
export const btnOutlineLg = large(btnOutline)
export const btnSuccessLg = large(btnPrimary)
  .replace('bg-teal-600 ', 'bg-emerald-500 ')
  .replace('hover:bg-teal-700', 'hover:bg-emerald-600')
  .replace('dark:bg-teal-600 dark:hover:bg-teal-500', 'dark:bg-emerald-600 dark:hover:bg-emerald-500')
export const inputSmCls = inputCls.replace('py-2.5', 'py-1.5')

export const iconBtn =
  'rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200'
export const iconBtnDanger =
  'rounded-lg border border-transparent p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-300'

/** 選中的標籤（淺薄荷綠） / 未選中 */
export const chipOn = 'bg-teal-50 font-medium text-teal-800 ring-teal-300 dark:bg-teal-500/15 dark:text-teal-100 dark:ring-teal-600'
export const chipOff =
  'bg-white text-slate-400 ring-slate-200 hover:ring-slate-300 dark:bg-slate-900 dark:text-slate-500 dark:ring-slate-700 dark:hover:ring-slate-600'

export const subtleBox = 'rounded-2xl bg-slate-50 dark:bg-slate-800/60'
export const labelCls = 'mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400'
export const textMuted = 'text-slate-500 dark:text-slate-400'
export const textStrong = 'text-slate-800 dark:text-slate-100'
