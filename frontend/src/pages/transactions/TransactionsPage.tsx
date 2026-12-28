import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import Layout from '../../components/Layout'
import ConfirmModal from '../../components/ConfirmModal'
import transactionService from '../../services/transactionService'
import categoryService from '../../services/categoryService'
import cardService from '../../services/cardService'
import goalService from '../../services/goalService'
import type { Card, Category, Goal, Transaction, TransactionType } from '../../types'

const PAGE_SIZE = 10

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR')
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [cards, setCards] = useState<Card[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'ALL' | TransactionType>('ALL')
  const [filterCategory, setFilterCategory] = useState('ALL')
  const [filterCard, setFilterCard] = useState('ALL')
  const [filterGoal, setFilterGoal] = useState('ALL')
  const [page, setPage] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [type, setType] = useState<TransactionType>('EXPENSE')
  const [categoryId, setCategoryId] = useState('')
  const [cardId, setCardId] = useState('')
  const [goalId, setGoalId] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [txs, cats, cardsData, goalsData] = await Promise.all([
        transactionService.findAll(0, 200),
        categoryService.findAll(true),
        cardService.findAll(true),
        goalService.findAll(true),
      ])
      setTransactions(txs.content)
      setCategories(cats)
      setCards(cardsData)
      setGoals(goalsData)
    } catch {
      setError('Não foi possível carregar os lançamentos. Confira se o sistema está no ar.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setPage(0)
  }, [search, filterType, filterCategory, filterCard, filterGoal])

  const filtered = useMemo(
    () =>
      transactions.filter((tx) => {
        if (filterType !== 'ALL' && tx.type !== filterType) return false
        if (filterCategory !== 'ALL' && tx.categoryId !== filterCategory) return false
        if (filterCard !== 'ALL' && tx.cardId !== filterCard) return false
        if (filterGoal !== 'ALL' && tx.goalId !== filterGoal) return false
        if (search && !tx.description.toLowerCase().includes(search.toLowerCase())) return false
        return true
      }),
    [transactions, search, filterType, filterCategory, filterCard, filterGoal],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageItems = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const filteredIncome = filtered.filter((tx) => tx.type === 'INCOME').reduce((sum, tx) => sum + tx.amount, 0)
  const filteredExpense = filtered.filter((tx) => tx.type === 'EXPENSE').reduce((sum, tx) => sum + tx.amount, 0)

  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Sem categoria'
  const cardName = (id?: string) => cards.find((c) => c.id === id)?.name
  const goalName = (id?: string) => goals.find((g) => g.id === id)?.title

  function openCreate() {
    setEditingId(null)
    setDescription('')
    setAmount('')
    setType('EXPENSE')
    setCategoryId(categories[0]?.id ?? '')
    setCardId('')
    setGoalId('')
    setDate(new Date().toISOString().slice(0, 10))
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(tx: Transaction) {
    setEditingId(tx.id)
    setDescription(tx.description)
    setAmount(String(tx.amount))
    setType(tx.type)
    setCategoryId(tx.categoryId)
    setCardId(tx.cardId ?? '')
    setGoalId(tx.goalId ?? '')
    setDate(tx.date)
    setFormError('')
    setFormOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const numericAmount = parseFloat(amount.replace(',', '.'))
    if (!description.trim() || !categoryId || !date) {
      setFormError('Preencha descrição, categoria e data.')
      return
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('O valor precisa ser maior que zero.')
      return
    }
    if (type === 'EXPENSE' && cardId) {
      const card = cards.find((c) => c.id === cardId)
      if (card) {
        let used = card.used
        const original = transactions.find((tx) => tx.id === editingId)
        if (original?.cardId === cardId && original.type === 'EXPENSE') used = Math.max(0, used - original.amount)
        const available = card.limit - used
        if (numericAmount > available) {
          setFormError(`Passa do limite disponível do cartão (${formatCurrency(available)}).`)
          return
        }
      }
    }
    if (type === 'EXPENSE' && goalId) {
      const goal = goals.find((g) => g.id === goalId)
      if (goal) {
        let balance = goal.currentAmount
        const original = transactions.find((tx) => tx.id === editingId)
        if (original?.goalId === goalId) {
          balance = original.type === 'INCOME' ? balance - original.amount : balance + original.amount
        }
        if (numericAmount > balance) {
          setFormError(`A meta "${goal.title}" tem ${formatCurrency(balance)} disponíveis.`)
          return
        }
      }
    }
    setSubmitting(true)
    try {
      const payload = {
        description: description.trim(),
        amount: numericAmount,
        type,
        categoryId,
        date,
        cardId: type === 'EXPENSE' && cardId ? cardId : undefined,
        goalId: goalId || undefined,
      }
      if (editingId) {
        await transactionService.update(editingId, payload)
        setSuccess('Lançamento atualizado.')
      } else {
        await transactionService.create(payload)
        setSuccess('Lançamento registrado.')
      }
      setFormOpen(false)
      await load()
      window.dispatchEvent(new CustomEvent('notification-refresh'))
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar o lançamento.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteId) return
    await transactionService.delete(deleteId)
    setDeleteId(null)
    setSuccess('Lançamento excluído.')
    await load()
    window.dispatchEvent(new CustomEvent('notification-refresh'))
    setTimeout(() => setSuccess(''), 4000)
  }

  const deleteTx = transactions.find((tx) => tx.id === deleteId) ?? null
  const deleteMessage = (() => {
    if (!deleteTx) return 'Esse lançamento sai do seu histórico e dos totais. Não dá pra desfazer.'
    let message = `Excluir "${deleteTx.description}" (${formatCurrency(deleteTx.amount)})? Sai do histórico e dos totais e não dá pra desfazer.`
    if (deleteTx.goalId) {
      message += deleteTx.type === 'INCOME'
        ? ` Como é um aporte, a meta diminui ${formatCurrency(deleteTx.amount)}.`
        : ` Como é uma retirada, a meta aumenta ${formatCurrency(deleteTx.amount)}.`
    }
    if (deleteTx.cardId) {
      message += ` A fatura aberta do cartão diminui ${formatCurrency(deleteTx.amount)} e o limite usado cai junto. Se a fatura desse mês já estiver fechada ou paga, a exclusão é recusada.`
    }
    return message
  })()

  function exportCsv() {
    const header = 'Data;Descrição;Tipo;Categoria;Cartão;Meta;Valor'
    const rows = filtered.map((tx) =>
      [
        formatDate(tx.date),
        `"${tx.description.replaceAll('"', '""')}"`,
        tx.type === 'INCOME' ? 'Receita' : 'Despesa',
        categoryName(tx.categoryId),
        cardName(tx.cardId) ?? '',
        goalName(tx.goalId) ?? '',
        tx.amount.toFixed(2).replace('.', ','),
      ].join(';'),
    )
    const blob = new Blob([`\uFEFF${header}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'finflow-lancamentos.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const hasFilters = search || filterType !== 'ALL' || filterCategory !== 'ALL' || filterCard !== 'ALL' || filterGoal !== 'ALL'

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Transações</h1>
            <p className="page-subtitle">Tudo que entrou e saiu, num lugar só.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="btn-secondary">
              <Download className="h-4 w-4" />
              Exportar CSV
            </button>
            <button type="button" onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" />
              Novo lançamento
            </button>
          </div>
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

        <section className="card p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="relative xl:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="input pl-9"
                placeholder="Buscar por descrição"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar por descrição"
              />
            </div>
            <select className="input" value={filterType} onChange={(e) => setFilterType(e.target.value as 'ALL' | TransactionType)} aria-label="Filtrar por tipo">
              <option value="ALL">Receitas e despesas</option>
              <option value="INCOME">Só receitas</option>
              <option value="EXPENSE">Só despesas</option>
            </select>
            <select className="input" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} aria-label="Filtrar por categoria">
              <option value="ALL">Todas as categorias</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}{category.archived ? " (arquivada)" : ""}</option>
              ))}
            </select>
            <select className="input" value={filterCard} onChange={(e) => setFilterCard(e.target.value)} aria-label="Filtrar por cartão">
              <option value="ALL">Todos os cartões</option>
              {cards.map((card) => (
                <option key={card.id} value={card.id}>{card.name}{card.archived ? " (arquivado)" : ""}</option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select className="input w-auto" value={filterGoal} onChange={(e) => setFilterGoal(e.target.value)} aria-label="Filtrar por meta">
              <option value="ALL">Todas as metas</option>
              {goals.map((goal) => (
                <option key={goal.id} value={goal.id}>{goal.title}{goal.archived ? " (arquivada)" : ""}</option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setFilterType('ALL')
                  setFilterCategory('ALL')
                  setFilterCard('ALL')
                  setFilterGoal('ALL')
                }}
                className="btn-ghost text-sm"
              >
                <X className="h-4 w-4" />
                Limpar filtros
              </button>
            )}
            <p className="ml-auto text-sm text-slate-500">
              {filtered.length} lançamento{filtered.length === 1 ? '' : 's'} ·{' '}
              <span className="font-medium text-positive-600">+ {formatCurrency(filteredIncome)}</span> ·{' '}
              <span className="font-medium text-negative-600">− {formatCurrency(filteredExpense)}</span>
            </p>
          </div>
        </section>

        <section className="card mt-6 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="empty-state m-6">
              {transactions.length === 0
                ? 'Nenhum lançamento ainda. Registre o primeiro no botão acima.'
                : 'Nada bate com esses filtros. Tente limpar algum deles.'}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <th className="table-head">Descrição</th>
                      <th className="table-head">Categoria</th>
                      <th className="table-head">Data</th>
                      <th className="table-head text-right">Valor</th>
                      <th className="table-head w-24 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pageItems.map((tx) => (
                      <tr key={tx.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="table-cell">
                          <p className="font-medium text-slate-800 dark:text-slate-100">{tx.description}</p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {cardName(tx.cardId) && <span className="badge badge-neutral">{cardName(tx.cardId)}</span>}
                            {goalName(tx.goalId) && <span className="badge badge-brand">{goalName(tx.goalId)}</span>}
                          </div>
                        </td>
                        <td className="table-cell">
                          <span className={`badge ${tx.type === 'INCOME' ? 'badge-positive' : 'badge-neutral'}`}>
                            {categoryName(tx.categoryId)}
                          </span>
                        </td>
                        <td className="table-cell text-slate-500">{formatDate(tx.date)}</td>
                        <td className={`table-cell text-right font-semibold ${tx.type === 'INCOME' ? 'text-positive-600' : 'text-negative-600'}`}>
                          {tx.type === 'INCOME' ? '+' : '−'} {formatCurrency(tx.amount)}
                        </td>
                        <td className="table-cell">
                          <div className="flex justify-end gap-1">
                            <button type="button" onClick={() => openEdit(tx)} className="icon-button" aria-label={`Editar ${tx.description}`}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setDeleteId(tx.id)} className="icon-button hover:text-negative-600" aria-label={`Excluir ${tx.description}`}>
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <p className="text-sm text-slate-500">Página {page + 1} de {totalPages}</p>
                  <div className="flex gap-2">
                    <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-secondary px-3 py-1.5 text-sm">
                      <ChevronLeft className="h-4 w-4" />
                      Anterior
                    </button>
                    <button type="button" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="btn-secondary px-3 py-1.5 text-sm">
                      Próxima
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
                {editingId ? 'Editar lançamento' : 'Novo lançamento'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(['EXPENSE', 'INCOME'] as TransactionType[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setType(option)}
                    className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                      type === option
                        ? 'bg-white text-slate-950 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {option === 'EXPENSE' ? 'Despesa' : 'Receita'}
                  </button>
                ))}
              </div>
              <div>
                <label className="label" htmlFor="tx-description">Descrição</label>
                <input id="tx-description" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: Mercado da semana" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="tx-amount">Valor (R$)</label>
                  <input id="tx-amount" type="number" step="0.01" min="0" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
                </div>
                <div>
                  <label className="label" htmlFor="tx-date">Data</label>
                  <input id="tx-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="tx-category">Categoria</label>
                <select id="tx-category" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  {categories.filter((category) => !category.archived || category.id === categoryId).map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </div>
              {type === 'EXPENSE' && (
                <div>
                  <label className="label" htmlFor="tx-card">Cartão (opcional)</label>
                  <select id="tx-card" className="input" value={cardId} onChange={(e) => setCardId(e.target.value)}>
                    <option value="">Sem cartão</option>
                    {cards.filter((card) => !card.archived || card.id === cardId).map((card) => (
                      <option key={card.id} value={card.id}>{card.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="label" htmlFor="tx-goal">Meta (opcional)</label>
                <select id="tx-goal" className="input" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  <option value="">Sem meta</option>
                  {goals.filter((goal) => !goal.archived || goal.id === goalId).map((goal) => (
                    <option key={goal.id} value={goal.id}>{goal.title}</option>
                  ))}
                </select>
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
                  {editingId ? 'Salvar alterações' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteId !== null}
        title="Excluir lançamento"
        message={deleteMessage}
        confirmText="Excluir"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
      />
    </Layout>
  )
}
