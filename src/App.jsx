import { useEffect, useMemo, useRef, useState } from 'react'
import ActivityHeader from './components/ActivityHeader.jsx'
import MembersCard from './components/MembersCard.jsx'
import ExpenseForm from './components/ExpenseForm.jsx'
import ExpenseList from './components/ExpenseList.jsx'
import SummaryStats from './components/SummaryStats.jsx'
import BalanceCard from './components/BalanceCard.jsx'
import SettlementCard from './components/SettlementCard.jsx'
import { ConfirmDialog } from './components/ui.jsx'
import { useLocalStorage } from './hooks/useLocalStorage.js'
import { pickColorIndex } from './utils/colors.js'
import { toCents } from './utils/money.js'
import { computeBalances, minimizeTransfers } from './utils/settle.js'
import { buildSummaryText } from './utils/summaryText.js'
import { copyText } from './utils/clipboard.js'

const STORAGE_KEY = 'split-helper:v1'
const INITIAL_STATE = { title: '我的揪團活動', members: [], expenses: [] }

const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export default function App() {
  const [data, setData] = useLocalStorage(STORAGE_KEY, INITIAL_STATE)
  const { title, members, expenses } = data

  const [editingId, setEditingId] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [copied, setCopied] = useState(false)
  const [toast, setToast] = useState('')
  const formRef = useRef(null)

  const editing = expenses.find((e) => e.id === editingId) ?? null

  const balances = useMemo(() => computeBalances(members, expenses), [members, expenses])
  const transfers = useMemo(
    () => minimizeTransfers(balances.map((b) => ({ id: b.member.id, amount: b.net }))),
    [balances],
  )
  const totalCents = useMemo(() => expenses.reduce((s, e) => s + toCents(e.amount), 0), [expenses])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(t)
  }, [toast])

  // ---- 成員 ----
  const addMember = (name) =>
    setData((d) => ({ ...d, members: [...d.members, { id: uid(), name, color: pickColorIndex(d.members) }] }))

  const removeMember = (member) => {
    const paidCount = expenses.filter((e) => e.payerId === member.id).length
    const joinedCount = expenses.filter((e) => e.participantIds.includes(member.id)).length

    const doRemove = () => {
      setData((d) => ({
        ...d,
        members: d.members.filter((m) => m.id !== member.id),
        expenses: d.expenses
          .filter((e) => e.payerId !== member.id)
          .map((e) => ({ ...e, participantIds: e.participantIds.filter((id) => id !== member.id) }))
          .filter((e) => e.participantIds.length > 0),
      }))
      if (editing?.payerId === member.id) setEditingId(null)
      setConfirm(null)
    }

    if (paidCount === 0 && joinedCount === 0) return doRemove()

    const lines = [`「${member.name}」已參與 ${joinedCount} 筆消費的分攤。`]
    if (paidCount > 0) lines.push(`由他付款的 ${paidCount} 筆消費也會一併刪除。`)
    lines.push('其餘消費會改由剩下的成員分攤。')
    setConfirm({ title: `移除 ${member.name}？`, message: lines.join('\n'), confirmText: '移除', onConfirm: doRemove })
  }

  // ---- 消費 ----
  const saveExpense = (payload) => {
    if (editing) {
      setData((d) => ({ ...d, expenses: d.expenses.map((e) => (e.id === editing.id ? { ...e, ...payload } : e)) }))
      setEditingId(null)
      setToast('已更新消費紀錄')
    } else {
      setData((d) => ({ ...d, expenses: [...d.expenses, { id: uid(), createdAt: Date.now(), ...payload }] }))
      setToast('已新增消費')
    }
  }

  const startEdit = (expense) => {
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

  // ---- 複製 ----
  const handleCopy = async () => {
    try {
      await copyText(buildSummaryText({ title, members, expenses, transfers }))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setToast('複製失敗，請確認瀏覽器權限')
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <ActivityHeader title={title} onChange={(t) => setData((d) => ({ ...d, title: t }))} />

        <main className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 lg:grid-cols-5 lg:gap-6">
          {/* 左欄：成員、表單、紀錄 */}
          <div className="space-y-4 lg:col-span-3 lg:space-y-6">
            <MembersCard members={members} onAdd={addMember} onRemove={removeMember} />
            <div ref={formRef} className="scroll-mt-4">
              <ExpenseForm
                key={editing?.id ?? 'new'}
                members={members}
                editing={editing}
                onSave={saveExpense}
                onCancelEdit={() => setEditingId(null)}
              />
            </div>
            <ExpenseList
              expenses={expenses}
              members={members}
              editingId={editingId}
              onEdit={startEdit}
              onDelete={deleteExpense}
            />
          </div>

          {/* 右欄：統計、結算（桌機版固定在畫面上） */}
          <aside className="space-y-4 lg:col-span-2 lg:space-y-6 lg:self-start lg:sticky lg:top-6">
            <SummaryStats totalCents={totalCents} expenseCount={expenses.length} memberCount={members.length} />
            <SettlementCard
              transfers={transfers}
              members={members}
              hasExpenses={expenses.length > 0}
              copied={copied}
              onCopy={handleCopy}
            />
            <BalanceCard balances={balances} hasExpenses={expenses.length > 0} />
          </aside>
        </main>

        <footer className="mt-10 text-center text-xs text-slate-400">資料僅儲存在你的瀏覽器（LocalStorage）中</footer>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmText={confirm?.confirmText}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />

      {toast && (
        <div className="animate-toast fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
