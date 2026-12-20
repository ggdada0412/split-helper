const pad = (n) => String(n).padStart(2, '0')

/** 顯示用：2026/05/01 14:30；沒有時間（0 或無效）時回傳「—」。 */
export function formatDateTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return '—'
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 檔名用：YYYYMMDD_HHMM（使用本地時間）。 */
export function formatTimestamp(date = new Date()) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`
}
