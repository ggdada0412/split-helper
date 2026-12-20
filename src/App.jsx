import { useEffect, useMemo, useRef, useState } from 'react'
import { Bug, FileText, Moon, Sun, Upload, X } from 'lucide-react'
import ActivityHeader from './components/ActivityHeader.jsx'
import MembersCard from './components/MembersCard.jsx'
import ExpenseForm from './components/ExpenseForm.jsx'
import ExpenseList from './components/ExpenseList.jsx'
import SummaryStats from './components/SummaryStats.jsx'
import BalanceCard from './components/BalanceCard.jsx'
import SettlementCard from './components/SettlementCard.jsx'
import PendingBanner from './components/PendingBanner.jsx'
import PendingIssuesModal from './components/PendingIssuesModal.jsx'
import ReportModal from './components/ReportModal.jsx'
import ImportModal from './components/ImportModal.jsx'
import { ConfirmDialog } from './components/ui.jsx'
import { useLocalStorage } from './hooks/useLocalStorage.js'
import { pickColorIndex } from './utils/colors.js'
import { fromCents, REMAINDER_RULES, REMAINDER_RULE_LABELS } from './utils/money.js'
import { computeBalances, planTransfers } from './utils/settle.js'
import { buildReportData } from './utils/export.js'
import { buildSummaryText } from './utils/summaryText.js'
import { copyText } from './utils/clipboard.js'
import { uid } from './utils/id.js'
import {
  createInitialState,
  migrateState,
  removeMemberFromState,
  STORAGE_KEY_PRE_RESTORE,
  STORAGE_KEY_V1,
  STORAGE_KEY_V2,
} from './utils/schema.js'

const INITIAL_STATE = createInitialState()
const STORAGE_OPTIONS = { legacyKey: STORAGE_KEY_V1, migrate: migrateState }

const headerBtn =
  'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-600 dark:hover:text-teal-200'
const headerBtnOn = 'border-teal-400 bg-teal-50 text-teal-700 dark:border-teal-600 dark:bg-teal-500/15 dark:text-teal-200'

export default function App() {
  const [data, setData, meta] = useLocalStorage(STORAGE_KEY_V2, INITIAL_STATE, STORAGE_OPTIONS)
  const { title, members, expenses, repayments, pendingIssues, settings } = data
  const rule = settings.remainderRule

  const [editingId, setEditingId] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState('')
  const [modal, setModal] = useState(null) // 'report' | 'import' | 'pending' | null
  const [dismissedSig, setDismissedSig] = useState('')
  const formRef = useRef(null)

  const editing = expenses.find((e) => e.id === editingId) ?? null

  // ---- 衍生資料（全部由消費與還款即時算出，不另外存放） ----
  const calc = useMemo(
    () => computeBalances(members, expenses, repayments, { remainderRule: rule }),
    [members, expenses, repayments, rule],
  )
  const plan = useMemo(() => planTransfers(calc.balances.map((b) => ({ id: b.member.id, amount: b.net }))), [calc])
  const skippedById = useMemo(() => new Map(calc.skippedExpenses.map((s) => [s.expense.id, s.reasons])), [calc])
  const openIssues = pendingIssues.filter((i) => i.status === 'open')

  const bannerSig = [
    ...openIssues.map((i) => i.id),
    ...calc.skippedExpenses.map((s) => `s:${s.expense.id}`),
    ...calc.warnings.map((w) => `w:${w.code}:${w.refId ?? ''}`),
  ].join('|')

  // ---- 主題與提示 ----
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#0f172a' : '#0d9488')
  }, [settings.theme])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const notifiedRef = useRef(false)
  useEffect(() => {
    if (notifiedRef.current) return
    notifiedRef.current = true
    if (meta.status === 'migrated') setToast('已將舊版（v1）資料升級為 v2，原本的 v1 資料仍原樣保留')
  }, [meta.status])

  const updateSettings = (patch) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))

  // ---- 成員 ----
  const addMember = (name) =>
    setData((d) => ({
      ...d,
      members: [...d.members, { id: uid(), name, color: pickColorIndex(d.members), aliases: [] }],
    }))
  const removeMember = (member) => {
    setData((d) => removeMemberFromState(d, member.id))
    setToast(`已移除 ${member.name}`)
  }

  // ---- 消費 ----
  const saveExpense = (payload) => {
    const now = Date.now()
    if (editing) {
      setData((d) => ({
        ...d,
        expenses: d.expenses.map((e) => (e.id === editing.id ? { id: e.id, createdAt: e.createdAt, ...payload, updatedAt: now } : e)),
      }))
      setEditingId(null)
      setToast('已更新這筆消費')
    } else {
      setData((d) => ({ ...d, expenses: [...d.expenses, { id: uid(), createdAt: now, updatedAt: now, ...payload }] }))
      setToast('已新增消費')
    }
  }

  const startEdit = (expense) => {
    setModal(null)
    setEditingId(expense.id)
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const deleteExpense = (expense) =>
    setConfirm({
      title: '刪除這筆消費？',
      message: `「${expense.title}」刪除後無法復原。`,
      confirmText: '刪除',
      onConfirm: () => {
        setData((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== expense.id) }))
        if (editingId === expense.id) setEditingId(null)
        setConfirm(null)
      },
    })

  // ---- 還款紀錄（兩段式：標記已轉帳 -> 收款人確認收到） ----
  const markTransferred = (t) =>
    setData((d) => {
      if (d.repayments.some((r) => r.status === 'pending' && r.fromId === t.from && r.toId === t.to)) return d
      return {
        ...d,
        repayments: [
          ...d.repayments,
          { id: uid(), fromId: t.from, toId: t.to, amount: fromCents(t.amount), createdAt: Date.now(), status: 'pending' },
        ],
      }
    })

  const confirmRepayment = (id) => {
    setData((d) => ({
      ...d,
      repayments: d.repayments.map((r) => (r.id === id ? { ...r, status: 'confirmed', confirmedAt: Date.now() } : r)),
    }))
    setToast('已確認收到，剩餘應轉金額已更新')
  }

  const undoRepayment = (repayment) => {
    const remove = () => {
      setData((d) => ({ ...d, repayments: d.repayments.filter((r) => r.id !== repayment.id) }))
      setConfirm(null)
      setToast('已撤銷還款紀錄')
    }
    if (repayment.status !== 'confirmed') return remove()
    setConfirm({
      title: '撤銷已確認的還款？',
      message: '這筆還款已計入結算。撤銷後，雙方的淨額會恢復，轉帳建議也會重新計算。',
      confirmText: '撤銷',
      onConfirm: remove,
    })
  }

  // ---- 待確認事項 ----
  const importCsv = ({ expenses: newExpenses, issues }) => {
    setData((d) => ({
      ...d,
      expenses: [...d.expenses, ...newExpenses],
      pendingIssues: [...d.pendingIssues, ...issues],
    }))
    setModal(null)
    setDismissedSig('')
    setToast(`已匯入 ${newExpenses.length} 筆消費${issues.length > 0 ? `，${issues.length} 筆待確認` : ''}`)
  }

  const resolveIssue = (id, { newMembers, aliasUpdates, expense }) => {
    const now = Date.now()
    setData((d) => ({
      ...d,
      members: [
        ...d.members.map((m) => {
          const add = aliasUpdates.filter((a) => a.memberId === m.id).map((a) => a.alias)
          return add.length > 0 ? { ...m, aliases: [...new Set([...(m.aliases ?? []), ...add])] } : m
        }),
        ...newMembers,
      ],
      expenses: [...d.expenses, expense],
      pendingIssues: d.pendingIssues.map((i) =>
        i.id === id ? { ...i, status: 'resolved', resolvedAt: now, resolvedExpenseId: expense.id } : i,
      ),
    }))
    setToast('已新增為消費')
  }

  const ignoreIssue = (id) =>
    setData((d) => ({ ...d, pendingIssues: d.pendingIssues.map((i) => (i.id === id ? { ...i, status: 'ignored' } : i)) }))

  const restoreIssue = (id) =>
    setData((d) => {
      const issue = d.pendingIssues.find((i) => i.id === id)
      if (!issue) return d
      const { resolvedExpenseId, resolvedAt, ...rest } = issue
      return {
        ...d,
        expenses: resolvedExpenseId ? d.expenses.filter((e) => e.id !== resolvedExpenseId) : d.expenses,
        pendingIssues: d.pendingIssues.map((i) => (i.id === id ? { ...rest, status: 'open' } : i)),
      }
    })

  // ---- 備份還原 ----
  const restoreState = (state) => {
    try {
      localStorage.setItem(STORAGE_KEY_PRE_RESTORE, JSON.stringify(data)) // 覆蓋前先保留目前資料
    } catch {
      // 空間不足時仍允許還原，使用者已在畫面上確認過
    }
    setData(state)
    setEditingId(null)
    setModal(null)
    setDismissedSig('')
    setToast('已從備份還原')
  }

  // ---- 複製 ----
  const handleCopy = async () => {
    try {
      const report = buildReportData({ title, members, expenses, repayments, settings, now: new Date() })
      await copyText(buildSummaryText(report))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setToast('複製失敗，請確認瀏覽器權限')
    }
  }

  const storageMessage = meta.error || meta.writeError
  const bannerHidden = dismissedSig === bannerSig
  const hasExpenses = expenses.length > 0

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <ActivityHeader
          title={title}
          onChange={(t) => setData((d) => ({ ...d, title: t }))}
          actions={
            <>
              <select
                value={rule}
                onChange={(e) => updateSettings({ remainderRule: e.target.value })}
                className={`${headerBtn} cursor-pointer`}
                aria-label="尾差規則"
                title="除不盡的尾差（最小到 $0.01）由誰吸收"
              >
                {REMAINDER_RULES.map((r) => (
                  <option key={r} value={r}>
                    尾差：{REMAINDER_RULE_LABELS[r]}
                  </option>
                ))}
              </select>
              <button onClick={() => setModal('import')} className={headerBtn}>
                <Upload className="h-4 w-4" />
                匯入／備份
              </button>
              <button onClick={() => setModal('report')} disabled={!hasExpenses} className={`${headerBtn} disabled:opacity-40`}>
                <FileText className="h-4 w-4" />
                報表
              </button>
              <button
                onClick={() => updateSettings({ devMode: !settings.devMode })}
                aria-pressed={settings.devMode}
                title="開發者模式：顯示整數分、未四捨五入比例、尾差調整與演算法"
                className={`${headerBtn} ${settings.devMode ? headerBtnOn : ''}`}
              >
                <Bug className="h-4 w-4" />
                <span className="hidden sm:inline">開發者</span>
              </button>
              <button
                onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
                aria-label={settings.theme === 'dark' ? '切換為日間模式' : '切換為夜間模式'}
                title={settings.theme === 'dark' ? '切換為日間模式' : '切換為夜間模式'}
                className={headerBtn}
              >
                {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </>
          }
        />

        {storageMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          >
            <p className="min-w-0 flex-1">{storageMessage}</p>
            <button onClick={meta.dismissError} className="shrink-0 rounded-lg p-1 hover:bg-rose-100 dark:hover:bg-rose-900/40" aria-label="關閉提示">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!bannerHidden && (
          <PendingBanner
            openIssueCount={openIssues.length}
            skippedCount={calc.skippedExpenses.length}
            warningCount={calc.warnings.length}
            onOpen={() => setModal('pending')}
            onDismiss={() => setDismissedSig(bannerSig)}
          />
        )}

        <main className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 lg:grid-cols-5 lg:gap-6">
          {/* 左欄：成員、表單、清單 */}
          <div className="space-y-4 lg:col-span-3 lg:space-y-6">
            <MembersCard
              members={members}
              expenses={expenses}
              repayments={repayments}
              remainderRule={rule}
              onAdd={addMember}
              onRemove={removeMember}
              onEditExpense={startEdit}
            />
            <div ref={formRef} className="scroll-mt-4">
              <ExpenseForm
                key={editing?.id ?? 'new'}
                members={members}
                editing={editing}
                remainderRule={rule}
                onSave={saveExpense}
                onCancelEdit={() => setEditingId(null)}
              />
            </div>
            <ExpenseList
              expenses={expenses}
              members={members}
              editingId={editingId}
              remainderRule={rule}
              devMode={settings.devMode}
              skippedById={skippedById}
              onEdit={startEdit}
              onDelete={deleteExpense}
            />
          </div>

          {/* 右欄：統計、結算、餘額（桌機固定在視窗上方） */}
          <aside className="space-y-4 lg:col-span-2 lg:space-y-6 lg:self-start lg:sticky lg:top-6">
            <SummaryStats
              totalCents={calc.totalCents}
              expenseCount={expenses.length}
              memberCount={members.length}
              skippedCount={calc.skippedExpenses.length}
            />
            <SettlementCard
              transfers={plan.transfers}
              plan={plan}
              members={members}
              repayments={repayments}
              hasExpenses={hasExpenses}
              copied={copied}
              devMode={settings.devMode}
              skippedExpenses={calc.skippedExpenses}
              onCopy={handleCopy}
              onOpenReport={() => setModal('report')}
              onMarkTransferred={markTransferred}
              onConfirmRepayment={confirmRepayment}
              onUndoRepayment={undoRepayment}
            />
            <BalanceCard balances={calc.balances} hasExpenses={hasExpenses} devMode={settings.devMode} />
          </aside>
        </main>

        <footer className="mt-10 text-center text-xs text-slate-400">
          資料只存在你的瀏覽器（LocalStorage，格式 v2）；舊版 v1 資料不會被覆蓋。換裝置請用「匯入／備份」。
        </footer>
      </div>

      <ReportModal
        open={modal === 'report'}
        onClose={() => setModal(null)}
        title={title}
        members={members}
        expenses={expenses}
        repayments={repayments}
        settings={settings}
        devMode={settings.devMode}
      />
      <ImportModal open={modal === 'import'} onClose={() => setModal(null)} members={members} state={data} onImportCsv={importCsv} onRestore={restoreState} />
      <PendingIssuesModal
        open={modal === 'pending'}
        onClose={() => setModal(null)}
        issues={pendingIssues}
        members={members}
        expenses={expenses}
        skippedExpenses={calc.skippedExpenses}
        warnings={calc.warnings}
        onResolve={resolveIssue}
        onIgnore={ignoreIssue}
        onRestore={restoreIssue}
        onEditExpense={startEdit}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmText={confirm?.confirmText}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />

      {toast && (
        <div className="animate-toast fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
          {toast}
        </div>
      )}
    </div>
  )
}
