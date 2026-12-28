import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CalendarClock,
  Check,
  Download,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import Layout from '../../components/Layout'
import ConfirmModal from '../../components/ConfirmModal'
import goalService from '../../services/goalService'
import transactionService from '../../services/transactionService'
import categoryService from '../../services/categoryService'
import type { Category, Goal, Transaction } from '../../types'

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR')
}

function monthsUntil(targetDate: string) {
  const now = new Date()
  const target = new Date(`${targetDate}T00:00:00`)
  const months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth())
  return Math.max(0, months)
}

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [currentAmount, setCurrentAmount] = useState('0')
  const [targetDate, setTargetDate] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [fundGoal, setFundGoal] = useState<Goal | null>(null)
  const [fundAmount, setFundAmount] = useState('')
  const [fundError, setFundError] = useState('')
  const [funding, setFunding] = useState(false)

  const [detailGoal, setDetailGoal] = useState<Goal | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [goalsData, txsData, catsData] = await Promise.all([
        goalService.findAll(true),
        transactionService.findAll(0, 200),
        categoryService.findAll(true),
      ])
      setGoals(goalsData)
      setTransactions(txsData.content)
      setCategories(catsData)
    } catch {
      setError('Não foi possível carregar suas metas.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const activeGoals = goals.filter((goal) => !goal.archived)
  const archivedGoals = goals.filter((goal) => goal.archived)

  const summary = useMemo(() => {
    const visible = goals.filter((goal) => !goal.archived)
    const active = visible.filter((goal) => goal.status !== 'COMPLETED')
    return {
      active: active.length,
      saved: visible.reduce((sum, goal) => sum + goal.currentAmount, 0),
      target: visible.reduce((sum, goal) => sum + goal.targetAmount, 0),
    }
  }, [goals])

  function flash(message: string) {
    setSuccess(message)
    setTimeout(() => setSuccess(''), 4000)
  }

  function openCreate() {
    const nextYear = new Date()
    nextYear.setFullYear(nextYear.getFullYear() + 1)
    setEditingId(null)
    setTitle('')
    setTargetAmount('')
    setCurrentAmount('0')
    setTargetDate(nextYear.toISOString().slice(0, 10))
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(goal: Goal) {
    setEditingId(goal.id)
    setTitle(goal.title)
    setTargetAmount(String(goal.targetAmount))
    setCurrentAmount(String(goal.currentAmount))
    setTargetDate(goal.targetDate)
    setFormError('')
    setFormOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const target = parseFloat(targetAmount.replace(',', '.'))
    const current = parseFloat(currentAmount.replace(',', '.')) || 0
    if (!title.trim() || !targetDate) {
      setFormError('Preencha nome e data alvo.')
      return
    }
    if (Number.isNaN(target) || target <= 0) {
      setFormError('O valor da meta precisa ser maior que zero.')
      return
    }
    if (current < 0) {
      setFormError('O valor já guardado não pode ser negativo.')
      return
    }
    setSubmitting(true)
    try {
      const payload = { title: title.trim(), targetAmount: target, currentAmount: current, targetDate }
      if (editingId) {
        await goalService.update(editingId, payload)
        flash('Meta atualizada.')
      } else {
        await goalService.create(payload)
        flash('Meta criada. Bora guardar.')
      }
      setFormOpen(false)
      await load()
      window.dispatchEvent(new CustomEvent('notification-refresh'))
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar a meta.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleFund(e: React.FormEvent) {
    e.preventDefault()
    if (!fundGoal) return
    setFundError('')
    const amount = parseFloat(fundAmount.replace(',', '.'))
    if (Number.isNaN(amount) || amount <= 0) {
      setFundError('Informe um valor maior que zero.')
      return
    }
    const category =
      categories.find((cat) => !cat.archived && ['metas', 'poupança', 'poupanca', 'investimentos'].includes(cat.name.toLowerCase())) ??
      categories.find((cat) => !cat.archived)
    if (!category) {
      setFundError('Crie uma categoria antes de guardar dinheiro numa meta.')
      return
    }
    setFunding(true)
    try {
      await transactionService.create({
        description: `Aporte · ${fundGoal.title}`,
        amount,
        type: 'INCOME',
        categoryId: category.id,
        date: new Date().toISOString().slice(0, 10),
        goalId: fundGoal.id,
      })
      flash(`${formatCurrency(amount)} guardados em "${fundGoal.title}".`)
      setFundGoal(null)
      setFundAmount('')
      await load()
      window.dispatchEvent(new CustomEvent('notification-refresh'))
    } catch (err: any) {
      setFundError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível guardar esse valor.')
    } finally {
      setFunding(false)
    }
  }

  async function handleFinalize(goal: Goal) {
    setError('')
    try {
      await goalService.update(goal.id, {
        title: goal.title,
        targetAmount: goal.targetAmount,
        currentAmount: goal.currentAmount,
        targetDate: goal.targetDate,
        status: 'COMPLETED',
      })
      flash(`Meta "${goal.title}" concluída. Parabéns.`)
      await load()
      window.dispatchEvent(new CustomEvent('notification-refresh'))
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível concluir a meta.')
    }
  }

  async function handleDelete() {
    if (!deleteId) return
    try {
      await goalService.delete(deleteId)
      flash('Pronto. Se tinha lançamentos ou valor guardado, ela foi arquivada; se nunca foi usada, foi excluída.')
      await load()
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível excluir ou arquivar a meta.')
    } finally {
      setDeleteId(null)
    }
  }

  async function handleRestore(id: string) {
    try {
      await goalService.restore(id)
      flash('Meta restaurada.')
      await load()
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível restaurar a meta.')
    }
  }

  function exportGoalCsv(goal: Goal) {
    const rows = transactions
      .filter((tx) => tx.goalId === goal.id)
      .map((tx) => [formatDate(tx.date), `"${tx.description.replaceAll('"', '""')}"`, tx.type === 'INCOME' ? 'Aporte' : 'Retirada', tx.amount.toFixed(2).replace('.', ',')].join(';'))
    const blob = new Blob([`\uFEFFData;Descrição;Tipo;Valor\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `finflow-meta-${goal.title.toLowerCase().replaceAll(' ', '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const detailTransactions = detailGoal ? transactions.filter((tx) => tx.goalId === detailGoal.id) : []

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Metas</h1>
            <p className="page-subtitle">
              {summary.active} ativa{summary.active === 1 ? '' : 's'} · {formatCurrency(summary.saved)} guardados de {formatCurrency(summary.target)}
            </p>
          </div>
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Nova meta
          </button>
        </div>

        {error && (
          <div className="mb-6 flex gap-3 rounded-xl border border-negative-100 bg-negative-50 p-4 text-sm text-negative-700" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}
        {success && (
          <div className="mb-6 flex gap-3 rounded-xl border border-positive-100 bg-positive-50 p-4 text-sm text-positive-700" role="status">
            <Check className="h-5 w-5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : goals.length === 0 ? (
          <p className="empty-state">Nenhuma meta ainda. Crie a primeira — reserva de emergência é um bom começo.</p>
        ) : (
          <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeGoals.map((goal) => {
              const percent = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount)
              const months = monthsUntil(goal.targetDate)
              const monthlyNeeded = remaining > 0 && months > 0 ? remaining / months : remaining
              const completed = goal.status === 'COMPLETED' || percent >= 100
              const overdue = !completed && months === 0 && remaining > 0
              return (
                <article key={goal.id} className="card card-hover flex flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${completed ? 'bg-positive-50 text-positive-600' : 'bg-brand-50 text-brand-600'}`}>
                      {completed ? <Trophy className="h-5 w-5" /> : <Target className="h-5 w-5" />}
                    </span>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => openEdit(goal)} className="icon-button" aria-label={`Editar ${goal.title}`}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setDeleteId(goal.id)} className="icon-button hover:text-negative-600" aria-label={`Excluir ${goal.title}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <h2 className="mt-4 flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                    {goal.title}
                    {completed && <span className="badge badge-positive">Concluída</span>}
                    {overdue && <span className="badge badge-warning">Prazo vencido</span>}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <CalendarClock className="h-4 w-4 text-slate-400" />
                    Até {formatDate(goal.targetDate)}
                    {!completed && months > 0 ? ` · faltam ${months} ${months === 1 ? 'mês' : 'meses'}` : ''}
                  </p>

                  <div className="mt-5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-semibold text-slate-950 dark:text-white">{formatCurrency(goal.currentAmount)}</span>
                      <span className="text-slate-500">de {formatCurrency(goal.targetAmount)} · {percent}%</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${completed ? 'bg-positive-500' : 'bg-gradient-to-r from-brand-600 to-emerald-500'}`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    {!completed && (
                      <p className="mt-2.5 text-sm text-slate-500">
                        Faltam {formatCurrency(remaining)}
                        {months > 0 ? ` · ${formatCurrency(monthlyNeeded)}/mês pra chegar lá` : ''}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2 pt-6">
                    {!completed && (
                      <button type="button" onClick={() => { setFundGoal(goal); setFundAmount(''); setFundError('') }} className="btn-primary px-3.5 py-2 text-sm">
                        <PiggyBank className="h-4 w-4" />
                        Guardar
                      </button>
                    )}
                    <button type="button" onClick={() => setDetailGoal(goal)} className="btn-secondary px-3.5 py-2 text-sm">
                      Histórico
                    </button>
                    {percent >= 100 && goal.status !== 'COMPLETED' && (
                      <button type="button" onClick={() => handleFinalize(goal)} className="btn-secondary px-3.5 py-2 text-sm">
                        <Trophy className="h-4 w-4" />
                        Concluir
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </section>

          {archivedGoals.length > 0 && (
            <section className="mt-10">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">Metas arquivadas</h2>
              <p className="mt-1 text-sm text-slate-500">
                Os aportes continuam ligados a elas e no histórico, mas elas saem dos totais e não recebem aporte novo.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {archivedGoals.map((goal) => (
                  <article key={goal.id} className="card p-6 opacity-75">
                    <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                      {goal.title}
                      <span className="badge badge-neutral">Arquivada</span>
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatCurrency(goal.currentAmount)} de {formatCurrency(goal.targetAmount)} · até {formatDate(goal.targetDate)}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setDetailGoal(goal)} className="btn-secondary px-3.5 py-2 text-sm">
                        Histórico
                      </button>
                      <button type="button" onClick={() => handleRestore(goal.id)} className="btn-secondary px-3.5 py-2 text-sm">
                        Restaurar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
          </>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{editingId ? 'Editar meta' : 'Nova meta'}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="goal-title">Nome da meta</label>
                <input id="goal-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Reserva de emergência" autoFocus />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="goal-target">Valor alvo (R$)</label>
                  <input id="goal-target" type="number" step="0.01" min="0" className="input" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} placeholder="Ex.: 15000" />
                </div>
                <div>
                  <label className="label" htmlFor="goal-current">Já guardado (R$)</label>
                  <input id="goal-current" type="number" step="0.01" min="0" className="input" value={currentAmount} onChange={(e) => setCurrentAmount(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="goal-date">Data alvo</label>
                <input id="goal-date" type="date" className="input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
              </div>
              {formError && (
                <div className="flex gap-2.5 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <p>{formError}</p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">Cancelar</button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingId ? 'Salvar' : 'Criar meta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {fundGoal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Guardar em "{fundGoal.title}"</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {formatCurrency(fundGoal.currentAmount)} de {formatCurrency(fundGoal.targetAmount)}
                </p>
              </div>
              <button type="button" onClick={() => setFundGoal(null)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleFund} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="fund-amount">Valor (R$)</label>
                <input id="fund-amount" type="number" step="0.01" min="0" className="input" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} placeholder="Ex.: 500" autoFocus />
              </div>
              {fundError && (
                <div className="flex gap-2.5 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <p>{fundError}</p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFundGoal(null)} className="btn-secondary">Cancelar</button>
                <button type="submit" disabled={funding} className="btn-primary">
                  {funding && <Loader2 className="h-4 w-4 animate-spin" />}
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailGoal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{detailGoal.title}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {formatCurrency(detailGoal.currentAmount)} de {formatCurrency(detailGoal.targetAmount)} · até {formatDate(detailGoal.targetDate)}
                </p>
              </div>
              <button type="button" onClick={() => setDetailGoal(null)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            {detailTransactions.length === 0 ? (
              <p className="empty-state mt-6">Nenhum lançamento ligado a essa meta ainda. Guarde um valor pelo botão Guardar e ele aparece aqui.</p>
            ) : (
              <ul className="mt-6 divide-y divide-slate-100 dark:divide-slate-800">
                {detailTransactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-700 dark:text-slate-200">{tx.description}</p>
                      <p className="text-xs text-slate-400">{formatDate(tx.date)}</p>
                    </div>
                    <span className={`font-semibold ${tx.type === 'INCOME' ? 'text-positive-600' : 'text-negative-600'}`}>
                      {tx.type === 'INCOME' ? '+' : '−'} {formatCurrency(tx.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => exportGoalCsv(detailGoal)} disabled={detailTransactions.length === 0} className="btn-secondary">
                <Download className="h-4 w-4" />
                Exportar CSV
              </button>
              <button type="button" onClick={() => setDetailGoal(null)} className="btn-primary">Fechar</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteId !== null}
        title="Excluir ou arquivar meta"
        message="Se houver lançamentos ou valor guardado, a meta será arquivada: os aportes continuam ligados a ela, ela sai dos totais e pode ser restaurada. Se nunca foi usada, será excluída de vez."
        confirmText="Confirmar"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
      />
    </Layout>
  )
}
