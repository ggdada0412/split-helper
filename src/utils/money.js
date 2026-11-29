// 所有金額計算以「分」(cents) 的整數進行，避免浮點誤差。

export const toCents = (value) => Math.round(Number(value) * 100)

export const fromCents = (cents) => cents / 100

export function formatMoney(cents, { sign = false } = {}) {
  const abs = Math.abs(cents) / 100
  const text = abs.toLocaleString('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
  const prefix = sign ? (cents > 0 ? '+' : cents < 0 ? '-' : '') : cents < 0 ? '-' : ''
  return `${prefix}$${text}`
}

/**
 * 將金額平均分給參與者。無法整除的「分」依序分配給前面的成員，
 * 確保所有分攤加總等於原金額。
 * @returns {Map<string, number>} memberId -> cents
 */
export function splitAmount(totalCents, participantIds) {
  const shares = new Map()
  const n = participantIds.length
  if (n === 0 || totalCents <= 0) return shares
  const base = Math.floor(totalCents / n)
  let remainder = totalCents - base * n
  for (const id of participantIds) {
    shares.set(id, base + (remainder > 0 ? 1 : 0))
    if (remainder > 0) remainder--
  }
  return shares
}
