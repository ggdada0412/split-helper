import { useCallback, useEffect, useState } from 'react'

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null // 某些瀏覽器設定下存取 localStorage 會直接丟例外
  }
}

/**
 * 從儲存空間讀取資料（純邏輯，可用假的 storage 測試）。
 *
 * 順序：
 *   1. 讀 key。成功就用。
 *   2. key 不存在或內容損毀時，若有 legacyKey 就讀舊版並用 migrate 升級。舊版資料不會被修改。
 *   3. 都沒有就回傳 initialValue。
 * 損毀的原始內容會先複製到 `${key}:corrupt-<時間>`，避免之後的寫入把它蓋掉而無法人工救援。
 *
 * @returns {{ value, status: 'ok'|'migrated'|'recovered'|'empty'|'error'|'unavailable', error: string|null }}
 */
export function readPersisted(storage, key, initialValue, { legacyKey, migrate } = {}) {
  const fail = (value, status, error) => ({ value, status, error })
  if (!storage) {
    return fail(initialValue, 'unavailable', '無法使用瀏覽器儲存空間（可能是無痕模式或已被停用），本次資料不會被保存。')
  }
  let error = null
  const convert = (parsed) => (migrate ? migrate(parsed) : parsed)

  let raw = null
  try {
    raw = storage.getItem(key)
  } catch (e) {
    return fail(initialValue, 'error', `讀取儲存空間失敗：${e.message}`)
  }
  if (raw !== null) {
    try {
      return fail(convert(JSON.parse(raw)), 'ok', null)
    } catch (e) {
      const backupKey = `${key}:corrupt-${Date.now()}`
      let saved = false
      try {
        storage.setItem(backupKey, raw)
        saved = true
      } catch {
        // 空間不足時無法備份，仍繼續流程
      }
      error = `目前的資料無法讀取（${e.message}）。${saved ? `原始內容已備份到「${backupKey}」。` : ''}`
    }
  }

  if (legacyKey) {
    try {
      const legacyRaw = storage.getItem(legacyKey)
      if (legacyRaw !== null) {
        const value = convert(JSON.parse(legacyRaw))
        return fail(value, error ? 'recovered' : 'migrated', error ? `${error}已改用舊版資料還原。` : null)
      }
    } catch (e) {
      error = `${error ?? ''}舊版資料也無法讀取（${e.message}）。`
    }
  }
  return fail(initialValue, error ? 'error' : 'empty', error ? `${error}已使用空白資料開始。` : null)
}

/**
 * 同步到 localStorage 的 state。
 * 回傳 [value, setValue, meta]，meta 包含 status（載入結果）、error（需要提示使用者的訊息）、writeError。
 * 讀取失敗不會丟例外，所以不會白屏。
 */
export function useLocalStorage(key, initialValue, options = {}) {
  const [loaded] = useState(() => readPersisted(getStorage(), key, initialValue, options))
  const [value, setValue] = useState(loaded.value)
  const [error, setError] = useState(loaded.error)
  const [writeError, setWriteError] = useState(null)

  useEffect(() => {
    const storage = getStorage()
    if (!storage) return
    try {
      storage.setItem(key, JSON.stringify(value))
      setWriteError(null)
    } catch (e) {
      setWriteError(`儲存失敗（${e.message}）。請先匯出 JSON 備份，避免資料遺失。`)
    }
  }, [key, value])

  const dismissError = useCallback(() => {
    setError(null)
    setWriteError(null)
  }, [])

  return [value, setValue, { status: loaded.status, error, writeError, dismissError }]
}
