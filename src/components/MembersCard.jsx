import { useState } from 'react'
import { Pencil, UserPlus, Users, X } from 'lucide-react'
import { Avatar, Card, CardHeader, ConfirmDialog, EmptyState } from './ui.jsx'
import { btnPrimary, inputCls } from './styles.js'
import { getColor } from '../utils/colors.js'
import { formatMoney } from '../utils/money.js'
import { analyzeMemberRemoval } from '../utils/settle.js'

/** 移除成員的影響摘要：幾筆付款、幾筆分攤、總金額多少、幾筆還款。 */
function ImpactSummary({ info }) {
  return (
    <ul className="space-y-1 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
      <li>
        付款：<b>{info.paidCount}</b> 筆，共墊付 <b>{formatMoney(info.paidCents)}</b>
      </li>
      <li>
        分攤：<b>{info.joinedCount}</b> 筆，涉及消費總額 <b>{formatMoney(info.joinedTotalCents)}</b>，其中他分攤{' '}
        <b>{formatMoney(info.ownShareCents)}</b>
      </li>
      <li>
        還款紀錄：<b>{info.repaymentCount}</b> 筆，共 <b>{formatMoney(info.repaymentCents)}</b>
      </li>
    </ul>
  )
}

export default function MembersCard({ members, expenses, repayments, remainderRule, onAdd, onRemove, onEditExpense }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [removal, setRemoval] = useState(null) // { member, info }

  const submit = (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('請輸入成員名稱')
    if (members.some((m) => m.name === trimmed)) return setError('已經有同名的成員了')
    onAdd(trimmed)
    setName('')
    setError('')
  }

  const requestRemove = (member) => {
    const info = analyzeMemberRemoval(member.id, members, expenses, repayments, remainderRule)
    if (!info.hasRelations) return onRemove(member) // 完全沒有關聯，直接移除
    setRemoval({ member, info })
  }

  const close = () => setRemoval(null)
  const info = removal?.info
  const blocked = info && !info.canRemove

  return (
    <Card>
      <CardHeader icon={Users} title="成員" subtitle={`共 ${members.length} 人`} />
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={name}
          maxLength={20}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
          placeholder="輸入姓名，按 Enter 新增"
          className={`min-w-0 flex-1 ${inputCls}`}
          aria-label="成員名稱"
        />
        <button type="submit" className={`${btnPrimary}`}>
          <UserPlus className="h-4 w-4" />
          <span className="hidden sm:inline">新增</span>
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-rose-600 dark:text-rose-300">{error}</p>}

      <div className="mt-4">
        {members.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="還沒有成員"
            description="先加入一起出遊或聚餐的朋友吧！至少需要 2 位才能開始分帳。"
          />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {members.map((m) => (
              <li key={m.id} className={`group flex items-center gap-2 rounded-full py-1 pl-1 pr-2 ring-1 ${getColor(m.color).soft}`}>
                <Avatar member={m} size="sm" />
                <span className="text-sm font-medium">{m.name}</span>
                <button
                  onClick={() => requestRemove(m)}
                  className="rounded-full p-0.5 opacity-60 transition hover:bg-white hover:text-rose-600 hover:opacity-100 dark:hover:bg-slate-900"
                  aria-label={`移除 ${m.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(removal)}
        title={blocked ? `暫時無法移除 ${removal?.member.name}` : `移除 ${removal?.member.name}？`}
        confirmText="確認移除"
        cancelText={blocked ? '我知道了' : '取消'}
        hideConfirm={blocked}
        onConfirm={() => {
          onRemove(removal.member)
          close()
        }}
        onCancel={close}
      >
        {info && (
          <div className="space-y-3">
            <ImpactSummary info={info} />
            {blocked ? (
              <>
                <p className="font-medium text-rose-600 dark:text-rose-300">為避免整筆帳消失或結算失衡，請先處理以下事項：</p>
                <ul className="space-y-2">
                  {info.blockers.map((b) => (
                    <li key={b.type} className="rounded-xl border border-rose-100 p-3 dark:border-rose-900/60">
                      <p>{b.message}</p>
                      {b.expenses.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {b.expenses.slice(0, 5).map((e) => (
                            <li key={e.id} className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate">・{e.title}</span>
                              <button
                                onClick={() => {
                                  close()
                                  onEditExpense(e)
                                }}
                                className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-teal-700 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-teal-900/30"
                              >
                                <Pencil className="h-3 w-3" />
                                編輯
                              </button>
                            </li>
                          ))}
                          {b.expenses.length > 5 && <li className="text-xs text-slate-400">…另有 {b.expenses.length - 5} 筆</li>}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                他不是任何消費的付款人，也沒有還款紀錄。移除後，這 {info.joinedCount} 筆消費會改由其餘成員重新平分
                （各筆消費的總額不變，其他人合計多分攤約 {formatMoney(info.ownShareCents)}）。確定要移除嗎？
              </p>
            )}
          </div>
        )}
      </ConfirmDialog>
    </Card>
  )
}
