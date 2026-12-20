import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileJson, FileSpreadsheet, Upload } from 'lucide-react'
import { ConfirmDialog, Modal } from './ui.jsx'
import { btnDanger, btnOutline, btnPrimary, btnSecondary, inputCls } from './styles.js'
import { downloadTextFile, backupFileName, buildBackupJson } from '../utils/export.js'
import {
  buildImportPlan,
  buildSampleCsv,
  decodeCsvBuffer,
  detectColumnMapping,
  FIELD_DEFS,
  parseCsv,
  validateCsvFile,
} from '../utils/importCsv.js'
import { parseBackup } from '../utils/schema.js'
import { formatMoney } from '../utils/money.js'
import { formatDateTime } from '../utils/format.js'

const MAX_JSON_BYTES = 5 * 1024 * 1024

function DropZone({ accept, label, hint, onFile }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (file) onFile(file)
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
        dragging
          ? 'border-teal-400 bg-teal-50 dark:border-teal-500 dark:bg-teal-500/10'
          : 'border-slate-200 bg-slate-50/60 hover:border-teal-300 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-teal-600'
      }`}
    >
      <Upload className="mb-2 h-6 w-6 text-teal-600 dark:text-teal-300" />
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // 允許重複選同一個檔案
          if (file) onFile(file)
        }}
      />
    </div>
  )
}

function ErrorBox({ children }) {
  return (
    <p
      role="alert"
      className="mt-3 flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

function CsvTab({ members, onImportCsv }) {
  const [csv, setCsv] = useState(null)
  const [error, setError] = useState('')

  const plan = useMemo(
    () => (csv && csv.mapping.amount >= 0 ? buildImportPlan({ rows: csv.rows, mapping: csv.mapping, members }) : null),
    [csv, members],
  )

  const handleFile = async (file) => {
    setError('')
    const problem = validateCsvFile(file)
    if (problem) {
      setCsv(null)
      return setError(problem)
    }
    try {
      const { text, encoding } = decodeCsvBuffer(await file.arrayBuffer())
      const rows = parseCsv(text)
      const hasData = rows.slice(1).some((r) => r.some((c) => String(c).trim() !== ''))
      if (rows.length === 0) throw new Error('檔案沒有任何內容')
      if (!hasData) throw new Error('只有標題列，沒有可匯入的資料列')
      setCsv({ fileName: file.name, encoding, rows, mapping: detectColumnMapping(rows[0]) })
    } catch (e) {
      setCsv(null)
      setError(e.message)
    }
  }

  const downloadSample = () => downloadTextFile('帳單範例.csv', '\uFEFF' + buildSampleCsv(members), 'text/csv')
  const headers = csv?.rows[0] ?? []
  const merged = plan
    ? [
        ...plan.ready.map((r) => ({ row: r.row, ok: true, title: r.expense.title, text: `${formatMoney(Math.round(r.expense.amount * 100))}` })),
        ...plan.issues.map((i) => ({ row: i.row, ok: false, title: i.draft.title, text: i.reasons.map((x) => x.message).join('；') })),
      ].sort((a, b) => a.row - b.row)
    : []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          欄位建議：品項、金額、付款人、參與者（用「、」分隔，或填「全員」）、備註、服務費%。
        </p>
        <button onClick={downloadSample} className={btnOutline}>
          <Download className="h-4 w-4" />
          下載範例 CSV
        </button>
      </div>

      <DropZone accept=".csv,text/csv" label="選擇或拖曳 .csv 檔案到這裡" hint="支援 UTF-8 與 Excel 繁中版的 Big5 編碼，上限 2 MB" onFile={handleFile} />
      {error && <ErrorBox>{error}</ErrorBox>}

      {csv && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <FileSpreadsheet className="mr-1 inline h-4 w-4 text-teal-600" />
            <b>{csv.fileName}</b>（{csv.encoding}，共 {csv.rows.length - 1} 列資料）
          </p>

          <div>
            <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">欄位對應（可手動調整）</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {FIELD_DEFS.map((f) => (
                <label key={f.key} className="text-xs text-slate-500 dark:text-slate-400">
                  {f.label}
                  {f.required && <span className="text-rose-500"> *</span>}
                  <select
                    value={csv.mapping[f.key]}
                    onChange={(e) => setCsv((c) => ({ ...c, mapping: { ...c.mapping, [f.key]: Number(e.target.value) } }))}
                    className={`${inputCls} mt-1`}
                  >
                    <option value={-1}>（不使用）</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {String(h).trim() || `第 ${i + 1} 欄`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {csv.mapping.amount < 0 && <ErrorBox>請指定「金額」對應到哪一欄，才能繼續。</ErrorBox>}
          </div>

          {plan && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 dark:text-slate-400">
                      {FIELD_DEFS.map((f) => (
                        <th key={f.key} className="py-1 pr-2 font-medium">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {csv.rows.slice(1, 4).map((r, i) => (
                      <tr key={i}>
                        {FIELD_DEFS.map((f) => (
                          <td key={f.key} className="max-w-[10rem] truncate py-1 pr-2">
                            {csv.mapping[f.key] >= 0 ? r[csv.mapping[f.key]] : <span className="text-slate-300">—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-[11px] text-slate-400">以上為前 3 列預覽</p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                  可直接匯入 <span className="text-teal-700 dark:text-teal-300">{plan.ready.length}</span> 筆，待確認{' '}
                  <span className="text-amber-700 dark:text-amber-300">{plan.issues.length}</span> 筆
                  {plan.blankCount > 0 && <span className="text-slate-400">（略過 {plan.blankCount} 列空白）</span>}
                </p>
                <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
                  {merged.slice(0, 30).map((m) => (
                    <li key={m.row} className="flex items-start gap-1.5">
                      {m.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <span>
                        第 {m.row} 列　{m.title}　<span className={m.ok ? 'text-slate-500' : 'text-amber-700 dark:text-amber-300'}>{m.text}</span>
                      </span>
                    </li>
                  ))}
                  {merged.length > 30 && <li className="text-slate-400">…另有 {merged.length - 30} 列</li>}
                </ul>
                {plan.issues.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    待確認的列不會中斷匯入，會放進主畫面上方的「待確認」清單，讓你逐筆修正、忽略或復原。
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  disabled={plan.ready.length + plan.issues.length === 0}
                  onClick={() => onImportCsv({ expenses: plan.ready.map((r) => r.expense), issues: plan.issues })}
                  className={btnPrimary}
                >
                  匯入 {plan.ready.length} 筆{plan.issues.length > 0 ? `，${plan.issues.length} 筆加入待確認` : ''}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function JsonTab({ state, onRestore }) {
  const [result, setResult] = useState(null) // { fileName, parsed }
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)

  const handleFile = async (file) => {
    setError('')
    setResult(null)
    if (!/\.json$/i.test(file.name)) return setError('只支援 .json 備份檔')
    if (file.size === 0) return setError('檔案是空的')
    if (file.size > MAX_JSON_BYTES) return setError('檔案太大（上限 5 MB）')
    try {
      const parsed = parseBackup(await file.text())
      if (!parsed.ok) return setError(`這不是有效的備份檔：${parsed.errors.join('；')}`)
      setResult({ fileName: file.name, parsed })
    } catch (e) {
      setError(`讀取檔案失敗：${e.message}`)
    }
  }

  const s = result?.parsed.state
  return (
    <div className="space-y-5">
      <section>
        <h3 className="mb-1 text-sm font-semibold text-slate-800 dark:text-slate-100">匯出完整備份</h3>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
          把目前所有資料（成員、消費、還款、設定、待確認事項）存成 JSON，含版本與匯出時間。
        </p>
        <button onClick={() => downloadTextFile(backupFileName(), buildBackupJson(state), 'application/json')} className={btnOutline}>
          <FileJson className="h-4 w-4" />
          下載 JSON 備份
        </button>
      </section>

      <section>
        <h3 className="mb-1 text-sm font-semibold text-slate-800 dark:text-slate-100">從備份還原</h3>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
          還原會<b>覆蓋目前所有資料</b>。覆蓋前會先驗證格式，並把目前資料另存一份在瀏覽器中作為保險。
        </p>
        <DropZone accept=".json,application/json" label="選擇或拖曳 .json 備份檔到這裡" hint="可還原本程式匯出的備份，也接受舊版 v1 資料" onFile={handleFile} />
        {error && <ErrorBox>{error}</ErrorBox>}
        {result && (
          <div className="mt-3 space-y-2 rounded-2xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
            <p className="font-medium text-slate-800 dark:text-slate-100">
              <CheckCircle2 className="mr-1 inline h-4 w-4 text-teal-600" />
              {result.fileName} 驗證通過
            </p>
            <ul className="space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
              <li>活動：{s.title}</li>
              <li>
                {s.members.length} 位成員、{s.expenses.length} 筆消費、{s.repayments.length} 筆還款、{s.pendingIssues.length} 筆待確認
              </li>
              <li>
                備份格式：v{result.parsed.meta.fromVersion}
                {result.parsed.meta.exportedAt && `，匯出時間：${formatDateTime(Date.parse(result.parsed.meta.exportedAt))}`}
              </li>
              {result.parsed.notes.map((n) => (
                <li key={n} className="text-amber-700 dark:text-amber-300">
                  ⚠ {n}
                </li>
              ))}
            </ul>
            <button onClick={() => setConfirming(true)} className={btnDanger}>
              覆蓋目前資料並還原
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirming}
        title="確定要覆蓋目前資料？"
        message={`目前的資料會被「${result?.fileName}」取代。這個動作無法在畫面上復原，但還原前會自動把目前資料另存在瀏覽器的 split-helper:pre-restore。`}
        confirmText="覆蓋並還原"
        onConfirm={() => {
          setConfirming(false)
          onRestore(result.parsed.state)
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  )
}

function ImportBody({ onClose, members, state, onImportCsv, onRestore }) {
  const [tab, setTab] = useState('csv')
  const tabs = [
    ['csv', 'CSV 帳單匯入'],
    ['json', 'JSON 備份與還原'],
  ]
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={Upload}
      title="匯入與備份"
      subtitle="全部在你的瀏覽器內處理，不會上傳任何資料"
      footer={
        <button onClick={onClose} className={btnSecondary}>
          關閉
        </button>
      }
    >
      <div role="tablist" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-lg py-1.5 text-sm font-medium transition ${
              tab === key ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-700 dark:text-teal-200' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'csv' ? <CsvTab members={members} onImportCsv={onImportCsv} /> : <JsonTab state={state} onRestore={onRestore} />}
    </Modal>
  )
}

export default function ImportModal({ open, ...props }) {
  return open ? <ImportBody {...props} /> : null
}
