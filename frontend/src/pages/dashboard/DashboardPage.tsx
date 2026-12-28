import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  CreditCard,
  Loader2,
  Printer,
  Receipt,
  SlidersHorizontal,
  PiggyBank,
  Wallet,
  X,
} from 'lucide-react'
import Layout from '../../components/Layout'
import MonthlyFlowChart from '../../components/dashboard/MonthlyFlowChart'
import CategoryBars from '../../components/dashboard/CategoryBars'
import dashboardService from '../../services/dashboardService'
import userService from '../../services/userService'
import cardService from '../../services/cardService'
import categoryService from '../../services/categoryService'
import goalService from '../../services/goalService'
import type { Card, Category, DashboardResponse, Goal, User } from '../../types'

type PeriodPreset = 'month' | '3m' | '6m' | 'year' | 'all' | 'custom'

const presets: { id: PeriodPreset; label: string }[] = [
  { id: 'month', label: 'Este mês' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: 'year', label: 'Este ano' },
  { id: 'all', label: 'Tudo' },
]

function toISODate(date: Date) {
  return date.toISOString().slice(0, 10)
}

function presetRange(preset: PeriodPreset): { start?: string; end?: string } {
  const now = new Date()
  const end = toISODate(now)
  if (preset === 'month') return { start: toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), end }
  if (preset === '3m') return { start: toISODate(new Date(now.getFullYear(), now.getMonth() - 2, 1)), end }
  if (preset === '6m') return { start: toISODate(new Date(now.getFullYear(), now.getMonth() - 5, 1)), end }
  if (preset === 'year') return { start: toISODate(new Date(now.getFullYear(), 0, 1)), end }
  return {}
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR')
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [profile, setProfile] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [preset, setPreset] = useState<PeriodPreset>('6m')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [cardId, setCardId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [type, setType] = useState('')
  const [goalId, setGoalId] = useState('')
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const [cards, setCards] = useState<Card[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const savedInGoals = goals.filter((goal) => !goal.archived).reduce((sum, goal) => sum + goal.currentAmount, 0)

  const range = useMemo(() => {
    if (preset === 'custom') {
      return startDate && endDate ? { start: startDate, end: endDate } : {}
    }
    return presetRange(preset)
  }, [preset, startDate, endDate])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [dashData, profData] = await Promise.all([
        dashboardService.getDashboard(range.start, range.end, cardId || undefined, categoryId || undefined, type || undefined, goalId || undefined),
        profile ? Promise.resolve(profile) : userService.getMe(),
      ])
      setDashboard(dashData)
      setProfile(profData)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Erro ao carregar dados do painel.')
    } finally {
      setLoading(false)
    }
    // profile entra só na primeira carga
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, cardId, categoryId, type, goalId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    cardService.findAll(true).then(setCards).catch(console.error)
    categoryService.findAll(true).then(setCategories).catch(console.error)
    goalService.findAll(true).then(setGoals).catch(console.error)
  }, [])

  const activeChips: { label: string; clear: () => void }[] = []
  if (cardId) activeChips.push({ label: `Cartão: ${cards.find((c) => c.id === cardId)?.name ?? ''}`, clear: () => setCardId('') })
  if (categoryId) activeChips.push({ label: `Categoria: ${categories.find((c) => c.id === categoryId)?.name ?? ''}`, clear: () => setCategoryId('') })
  if (type) activeChips.push({ label: type === 'INCOME' ? 'Só receitas' : 'Só despesas', clear: () => setType('') })
  if (goalId) activeChips.push({ label: `Meta: ${goals.find((g) => g.id === goalId)?.title ?? ''}`, clear: () => setGoalId('') })
  if (preset === 'custom' && startDate && endDate) {
    activeChips.push({ label: `${formatDate(startDate)} a ${formatDate(endDate)}`, clear: () => setPreset('6m') })
  }

  const periodLabel =
    preset === 'custom' && startDate && endDate
      ? `${formatDate(startDate)} a ${formatDate(endDate)}`
      : presets.find((p) => p.id === preset)?.label ?? 'Período personalizado'

  const monthlyIncome = dashboard?.monthlyIncome ?? 0
  const committed = monthlyIncome > 0 && dashboard ? Math.min(100, Math.round((dashboard.totalExpense / monthlyIncome) * 100)) : 0
  const available = dashboard ? monthlyIncome + dashboard.totalIncome - dashboard.totalExpense : 0

  const kpis = dashboard
    ? [
        { label: 'Saldo do período', value: dashboard.balance, icon: Wallet, tone: dashboard.balance >= 0 ? 'text-brand-600 bg-brand-50' : 'text-negative-600 bg-negative-50' },
        { label: 'Receitas', value: dashboard.totalIncome, icon: ArrowUpRight, tone: 'text-positive-600 bg-positive-50' },
        { label: 'Despesas', value: dashboard.totalExpense, icon: ArrowDownRight, tone: 'text-negative-600 bg-negative-50' },
        { label: 'Lançamentos', value: null, icon: Receipt, tone: 'text-slate-600 bg-slate-100' },
        { label: 'Guardado em metas', value: savedInGoals, icon: PiggyBank, tone: 'text-brand-600 bg-brand-50' },
      ]
    : []

  return (
    <Layout>
      <div className="app-page print:hidden">
        <div className="page-header">
          <div>
            <h1 className="page-title">Olá, {profile?.name?.split(' ')[0] ?? 'bem-vindo'}</h1>
            <p className="page-subtitle">Resumo das suas finanças · {periodLabel}</p>
          </div>
          <button type="button" onClick={() => window.print()} className="btn-secondary no-print">
            <Printer className="h-4 w-4" />
            Exportar PDF
          </button>
        </div>

        <section className="card no-print p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarRange className="h-4 w-4 text-slate-400" />
            {presets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreset(item.id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  preset === item.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAdvancedOpen((open) => !open)}
              className="ml-auto flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filtros
              {activeChips.length > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
                  {activeChips.length}
                </span>
              )}
            </button>
          </div>

          {activeChips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {activeChips.map((chip) => (
                <span key={chip.label} className="badge badge-brand gap-1.5 py-1 pl-2.5 pr-1.5">
                  {chip.label}
                  <button type="button" onClick={chip.clear} aria-label={`Remover filtro ${chip.label}`} className="rounded-full p-0.5 hover:bg-brand-100">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {advancedOpen && (
            <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="label" htmlFor="filter-start">Data inicial</label>
                <input id="filter-start" type="date" className="input" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPreset('custom') }} />
              </div>
              <div>
                <label className="label" htmlFor="filter-end">Data final</label>
                <input id="filter-end" type="date" className="input" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPreset('custom') }} />
              </div>
              <div>
                <label className="label" htmlFor="filter-type">Tipo</label>
                <select id="filter-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="">Receitas e despesas</option>
                  <option value="INCOME">Só receitas</option>
                  <option value="EXPENSE">Só despesas</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="filter-card">Cartão</label>
                <select id="filter-card" className="input" value={cardId} onChange={(e) => setCardId(e.target.value)}>
                  <option value="">Todos os cartões</option>
                  {cards.map((card) => (
                    <option key={card.id} value={card.id}>{card.name}{card.archived ? " (arquivado)" : ""}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="filter-category">Categoria</label>
                <select id="filter-category" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Todas as categorias</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}{category.archived ? " (arquivada)" : ""}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="filter-goal">Meta</label>
                <select id="filter-goal" className="input" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                  <option value="">Todas as metas</option>
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>{goal.title}{goal.archived ? " (arquivada)" : ""}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {error && (
          <div className="mt-6 flex gap-3 rounded-xl border border-negative-100 bg-negative-50 p-4 text-sm text-negative-700" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {loading && !dashboard ? (
          <div className="flex items-center justify-center py-24 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : dashboard ? (
          <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
            <section id="tour-stats" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {kpis.map((kpi) => {
                const Icon = kpi.icon
                return (
                  <article key={kpi.label} className="card p-5">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.tone}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                      {kpi.value === null ? dashboard.transactionCount : formatCurrency(kpi.value)}
                    </p>
                  </article>
                )
              })}
            </section>

            <section className="mt-6 grid gap-4 lg:grid-cols-5">
              <article id="tour-budget" className="card p-6 lg:col-span-2">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Planejamento do mês</h2>
                {monthlyIncome > 0 ? (
                  <>
                    <div className="mt-5 space-y-3 text-sm">
                      <div className="flex justify-between"><span className="text-slate-500">Renda mensal</span><span className="font-semibold text-slate-950 dark:text-white">{formatCurrency(monthlyIncome)}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Despesas do período</span><span className="font-semibold text-negative-600">− {formatCurrency(dashboard.totalExpense)}</span></div>
                      <div className="flex justify-between border-t border-slate-100 pt-3 dark:border-slate-800"><span className="text-slate-500">Disponível</span><span className="font-semibold text-slate-950 dark:text-white">{formatCurrency(available)}</span></div>
                    </div>
                    <div className="mt-5">
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>Renda comprometida</span>
                        <span className="font-semibold">{committed}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className={`h-full rounded-full ${committed >= 90 ? 'bg-negative-500' : committed >= 70 ? 'bg-warning-500' : 'bg-positive-500'}`} style={{ width: `${committed}%` }} />
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="empty-state mt-5">Cadastre sua renda mensal para acompanhar quanto dela já está comprometido.</p>
                )}
              </article>

              <article id="tour-cards" className="card p-6 lg:col-span-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Cartões de crédito</h2>
                {dashboard.cardsSummary && dashboard.cardsSummary.length > 0 ? (
                  <ul className="mt-5 space-y-5">
                    {dashboard.cardsSummary.map((card) => {
                      const percent = card.limit > 0 ? Math.min(100, Math.round((card.used / card.limit) * 100)) : 0
                      return (
                        <li key={card.id}>
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                              <CreditCard className="h-4 w-4 text-slate-400" />
                              {card.name}
                              <span className="text-xs text-slate-400">vence dia {card.dueDay}</span>
                            </span>
                            <span className="text-slate-500">{formatCurrency(card.used)} de {formatCurrency(card.limit)}</span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className={`h-full rounded-full ${percent >= 90 ? 'bg-negative-500' : 'bg-brand-600'}`} style={{ width: `${percent}%` }} />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="empty-state mt-5">Nenhum cartão cadastrado ainda.</p>
                )}
              </article>
            </section>

            <section className="mt-6 grid gap-4 lg:grid-cols-5">
              <article className="card p-6 lg:col-span-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Fluxo mensal</h2>
                <p className="mb-5 mt-1 text-sm text-slate-500">Receitas, despesas e saldo mês a mês.</p>
                <MonthlyFlowChart data={dashboard.monthlySummary} />
              </article>
              <article className="card p-6 lg:col-span-2">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Despesas por categoria</h2>
                <p className="mb-5 mt-1 text-sm text-slate-500">Onde o dinheiro está indo no período.</p>
                <CategoryBars data={dashboard.expenseByCategory} />
              </article>
            </section>

            <section className="mt-6 grid gap-4 lg:grid-cols-2">
              <article className="card p-6">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Maiores despesas</h2>
                {dashboard.topExpenses.length === 0 ? (
                  <p className="empty-state mt-5">Nenhuma despesa no período.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {dashboard.topExpenses.map((expense) => (
                      <li key={expense.transactionId} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-slate-700 dark:text-slate-200">{expense.description}</p>
                          <p className="text-xs text-slate-400">{expense.categoryName} · {formatDate(expense.date)}</p>
                        </div>
                        <span className="font-semibold text-negative-600">− {formatCurrency(expense.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
              <article className="card p-6">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Últimos lançamentos</h2>
                {dashboard.recentTransactions.length === 0 ? (
                  <p className="empty-state mt-5">Nenhum lançamento no período.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {dashboard.recentTransactions.map((tx) => (
                      <li key={tx.transactionId} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-medium text-slate-700 dark:text-slate-200">{tx.description}</p>
                          <p className="text-xs text-slate-400">{tx.categoryName} · {formatDate(tx.date)}</p>
                        </div>
                        <span className={`font-semibold ${tx.type === 'INCOME' ? 'text-positive-600' : 'text-negative-600'}`}>
                          {tx.type === 'INCOME' ? '+' : '−'} {formatCurrency(tx.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </section>
          </div>
        ) : null}
      </div>

      {dashboard && (
        <div className="hidden bg-white p-10 text-slate-800 print:block">
          <div className="border-b-2 border-slate-900 pb-4">
            <h1 className="text-2xl font-bold text-slate-950">Finflow · Relatório financeiro</h1>
            <p className="mt-1 text-sm text-slate-500">
              {profile?.name} · Período: {periodLabel}
              {activeChips.length > 0 ? ` · Filtros: ${activeChips.map((c) => c.label).join(', ')}` : ''}
            </p>
            <p className="text-xs text-slate-400">Gerado em {new Date().toLocaleString('pt-BR')}</p>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-4">
            {[
              ['Saldo do período', formatCurrency(dashboard.balance)],
              ['Receitas', formatCurrency(dashboard.totalIncome)],
              ['Despesas', formatCurrency(dashboard.totalExpense)],
              ['Lançamentos', String(dashboard.transactionCount)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
                <p className="mt-1 text-lg font-bold text-slate-950">{value}</p>
              </div>
            ))}
          </div>

          <h2 className="mt-8 text-base font-bold text-slate-950">Fluxo mensal</h2>
          <div className="mt-3 rounded-xl border border-slate-200 p-4">
            <MonthlyFlowChart data={dashboard.monthlySummary} />
          </div>

          <h2 className="mt-8 text-base font-bold text-slate-950">Despesas por categoria</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="py-2">Categoria</th>
                <th className="py-2 text-right">Total</th>
                <th className="py-2 text-right">Participação</th>
              </tr>
            </thead>
            <tbody>
              {[...dashboard.expenseByCategory].sort((a, b) => b.total - a.total).map((category) => (
                <tr key={category.categoryId} className="border-b border-slate-100">
                  <td className="py-2">{category.categoryName}</td>
                  <td className="py-2 text-right">{formatCurrency(category.total)}</td>
                  <td className="py-2 text-right">
                    {dashboard.totalExpense > 0 ? `${((category.total / dashboard.totalExpense) * 100).toFixed(1)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="mt-8 text-base font-bold text-slate-950">Maiores despesas</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-left text-xs uppercase tracking-wide text-slate-400">
                <th className="py-2">Descrição</th>
                <th className="py-2">Categoria</th>
                <th className="py-2">Data</th>
                <th className="py-2 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.topExpenses.map((expense) => (
                <tr key={expense.transactionId} className="border-b border-slate-100">
                  <td className="py-2">{expense.description}</td>
                  <td className="py-2">{expense.categoryName}</td>
                  <td className="py-2">{formatDate(expense.date)}</td>
                  <td className="py-2 text-right">{formatCurrency(expense.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-10 border-t border-slate-200 pt-3 text-xs text-slate-400">
            Finflow · Controle financeiro pessoal
          </p>
        </div>
      )}
    </Layout>
  )
}
