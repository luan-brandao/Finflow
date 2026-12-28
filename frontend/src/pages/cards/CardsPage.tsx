import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Check, CreditCard, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import Layout from '../../components/Layout'
import ConfirmModal from '../../components/ConfirmModal'
import cardService from '../../services/cardService'
import type { Card, CardInvoice } from '../../types'

const monthNames = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function invoiceStatus(invoice: CardInvoice) {
  if (invoice.status === 'PAID') return { label: 'Paga', className: 'badge-positive' }
  if (invoice.status === 'CLOSED') return { label: 'Fechada', className: 'badge-warning' }
  return { label: 'Aberta', className: 'badge-brand' }
}

export default function CardsPage() {
  const [cards, setCards] = useState<Card[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [invoices, setInvoices] = useState<CardInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [invoicesLoading, setInvoicesLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [limit, setLimit] = useState('')
  const [dueDay, setDueDay] = useState('10')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [actingInvoice, setActingInvoice] = useState<string | null>(null)

  const selected = cards.find((card) => card.id === selectedId) ?? null
  const activeCards = cards.filter((card) => !card.archived)
  const archivedCards = cards.filter((card) => card.archived)

  const loadInvoices = useCallback(async (cardId: string) => {
    setInvoicesLoading(true)
    try {
      setInvoices(await cardService.getInvoices(cardId))
    } catch {
      setInvoices([])
    } finally {
      setInvoicesLoading(false)
    }
  }, [])

  const load = useCallback(async (keepSelected?: string | null) => {
    setLoading(true)
    setError('')
    try {
      const data = await cardService.findAll(true)
      setCards(data)
      const nextId = keepSelected && data.some((card) => card.id === keepSelected) ? keepSelected : data.find((card) => !card.archived)?.id ?? data[0]?.id ?? null
      setSelectedId(nextId)
      if (nextId) await loadInvoices(nextId)
      else setInvoices([])
    } catch {
      setError('Não foi possível carregar seus cartões.')
    } finally {
      setLoading(false)
    }
  }, [loadInvoices])

  useEffect(() => {
    load()
  }, [load])

  async function selectCard(cardId: string) {
    setSelectedId(cardId)
    await loadInvoices(cardId)
  }

  function openCreate() {
    setEditingId(null)
    setName('')
    setLimit('')
    setDueDay('10')
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(card: Card) {
    setEditingId(card.id)
    setName(card.name)
    setLimit(String(card.limit))
    setDueDay(String(card.dueDay))
    setFormError('')
    setFormOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    const numericLimit = parseFloat(limit.replace(',', '.'))
    const numericDueDay = parseInt(dueDay, 10)
    if (!name.trim()) {
      setFormError('Dê um nome para o cartão.')
      return
    }
    if (Number.isNaN(numericLimit) || numericLimit <= 0) {
      setFormError('Informe um limite válido, maior que zero.')
      return
    }
    if (Number.isNaN(numericDueDay) || numericDueDay < 1 || numericDueDay > 31) {
      setFormError('O dia de vencimento precisa estar entre 1 e 31.')
      return
    }
    setSubmitting(true)
    try {
      if (editingId) {
        await cardService.update(editingId, { name: name.trim(), creditLimit: numericLimit, dueDay: numericDueDay })
        setSuccess('Cartão atualizado.')
      } else {
        await cardService.create({ name: name.trim(), creditLimit: numericLimit, dueDay: numericDueDay })
        setSuccess('Cartão cadastrado.')
      }
      setFormOpen(false)
      await load(editingId ?? selectedId)
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar o cartão.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteId) return
    try {
      await cardService.delete(deleteId)
      setSuccess('Pronto. Se tinha histórico, ele foi arquivado; se nunca foi usado, foi excluído.')
      await load(selectedId === deleteId ? null : selectedId)
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível excluir ou arquivar o cartão.')
    } finally {
      setDeleteId(null)
    }
  }

  async function handleRestore(id: string) {
    try {
      await cardService.restore(id)
      setSuccess('Cartão restaurado.')
      await load(id)
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível restaurar o cartão.')
    }
  }

  async function handleCloseInvoice(invoice: CardInvoice) {
    setActingInvoice(`close-${invoice.year}-${invoice.month}`)
    setError('')
    setSuccess('')
    try {
      await cardService.closeInvoice(invoice.cardId, invoice.year, invoice.month)
      setSuccess(`Fatura de ${monthNames[invoice.month - 1]} fechada.`)
      await load(selectedId)
      window.dispatchEvent(new CustomEvent('notification-refresh'))
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível fechar a fatura.')
    } finally {
      setActingInvoice(null)
    }
  }

  async function handlePayInvoice(invoice: CardInvoice) {
    if (!invoice.id) return
    setActingInvoice(invoice.id)
    setError('')
    setSuccess('')
    try {
      await cardService.payInvoice(invoice.cardId, invoice.id)
      setSuccess(`Fatura de ${monthNames[invoice.month - 1]} paga. Limite restabelecido.`)
      await load(selectedId)
      window.dispatchEvent(new CustomEvent('notification-refresh'))
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível pagar a fatura.')
    } finally {
      setActingInvoice(null)
    }
  }

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Cartões</h1>
            <p className="page-subtitle">Limite, uso e faturas dos seus cartões de crédito.</p>
          </div>
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Novo cartão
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
        ) : cards.length === 0 ? (
          <p className="empty-state">Nenhum cartão cadastrado ainda. Cadastre o primeiro no botão acima.</p>
        ) : (
          <>
            <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {activeCards.map((card) => {
                const percent = card.limit > 0 ? Math.min(100, Math.round((card.used / card.limit) * 100)) : 0
                const available = Math.max(0, card.limit - card.used)
                const isSelected = card.id === selectedId
                return (
                  <article
                    key={card.id}
                    onClick={() => selectCard(card.id)}
                    className={`relative cursor-pointer overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-600 p-6 text-white shadow-[0_16px_40px_rgba(79,70,229,0.22)] transition-transform hover:-translate-y-0.5 ${
                      isSelected ? 'ring-2 ring-brand-600 ring-offset-2 dark:ring-offset-slate-950' : ''
                    }`}
                  >
                    <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
                    <div className="relative flex items-start justify-between">
                      <CreditCard className="h-7 w-7 text-white/90" />
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => openEdit(card)} className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white" aria-label={`Editar ${card.name}`}>
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteId(card.id)} className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white" aria-label={`Excluir ${card.name}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <h2 className="relative mt-8 text-lg font-semibold">{card.name}</h2>
                    <p className="relative text-sm text-indigo-100">Vence dia {card.dueDay}</p>
                    <div className="relative mt-6">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="text-indigo-100">Usado</span>
                        <span className="font-semibold">{formatCurrency(card.used)} de {formatCurrency(card.limit)}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
                        <div className={`h-full rounded-full ${percent >= 90 ? 'bg-rose-300' : 'bg-white'}`} style={{ width: `${percent}%` }} />
                      </div>
                      <p className="mt-2 text-sm text-indigo-100">
                        {formatCurrency(available)} disponíveis · {percent}% do limite
                      </p>
                    </div>
                  </article>
                )
              })}
            </section>

            {archivedCards.length > 0 && (
              <section className="mt-10">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">Cartões arquivados</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Continuam nos lançamentos antigos e nos filtros, mas não aparecem em lançamento novo. As faturas antigas seguem consultáveis.
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {archivedCards.map((card) => (
                    <article key={card.id} className="card p-5 opacity-75">
                      <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                        {card.name}
                        <span className="badge badge-neutral">Arquivado</span>
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">Vence dia {card.dueDay} · histórico preservado</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => selectCard(card.id)} className="btn-secondary">
                          Ver faturas
                        </button>
                        <button type="button" onClick={() => handleRestore(card.id)} className="btn-secondary">
                          Restaurar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {selected && (
              <section className="card mt-6 overflow-hidden">
                <div className="border-b border-slate-100 p-6 dark:border-slate-800">
                  <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                    Faturas · {selected.name}
                    {selected.archived && <span className="badge badge-neutral">Arquivado</span>}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">Feche a fatura do mês e registre o pagamento quando fizer.</p>
                </div>
                {invoicesLoading ? (
                  <div className="flex items-center justify-center py-14 text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : invoices.length === 0 ? (
                  <p className="empty-state m-6">Nenhuma fatura por aqui ainda. Despesas no cartão geram a fatura do mês.</p>
                ) : (
                  <>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 sm:hidden">
                    {[...invoices]
                      .sort((a, b) => b.year - a.year || b.month - a.month)
                      .map((invoice) => {
                        const status = invoiceStatus(invoice)
                        const acting = actingInvoice !== null && (actingInvoice === invoice.id || actingInvoice === `close-${invoice.year}-${invoice.month}`)
                        return (
                          <li key={`m-${invoice.year}-${invoice.month}`} className="p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-medium text-slate-800 dark:text-slate-100">{monthNames[invoice.month - 1]} de {invoice.year}</p>
                                <p className="mt-0.5 text-xs text-slate-400">Vence {invoice.dueDate ? new Date(`${invoice.dueDate}T00:00:00`).toLocaleDateString('pt-BR') : `dia ${selected.dueDay}`}</p>
                              </div>
                              <span className={`badge ${status.className}`}>{status.label}</span>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-3">
                              <span className="text-lg font-semibold text-slate-950 dark:text-white">{formatCurrency(invoice.amount)}</span>
                              {invoice.status === 'OPEN' && (
                                <button type="button" disabled={acting} onClick={() => handleCloseInvoice(invoice)} className="btn-secondary px-3 py-1.5 text-sm">
                                  {acting && <Loader2 className="h-4 w-4 animate-spin" />}
                                  Fechar fatura
                                </button>
                              )}
                              {invoice.status === 'CLOSED' && invoice.id && (
                                <button type="button" disabled={acting} onClick={() => handlePayInvoice(invoice)} className="btn-primary px-3 py-1.5 text-sm">
                                  {acting && <Loader2 className="h-4 w-4 animate-spin" />}
                                  Pagar
                                </button>
                              )}
                            </div>
                          </li>
                        )
                      })}
                  </ul>
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[640px] text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800">
                          <th className="table-head">Competência</th>
                          <th className="table-head">Vencimento</th>
                          <th className="table-head">Status</th>
                          <th className="table-head text-right">Valor</th>
                          <th className="table-head w-40 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {[...invoices]
                          .sort((a, b) => b.year - a.year || b.month - a.month)
                          .map((invoice) => {
                            const status = invoiceStatus(invoice)
                            const acting = actingInvoice !== null && (actingInvoice === invoice.id || actingInvoice === `close-${invoice.year}-${invoice.month}`)
                            return (
                              <tr key={`${invoice.year}-${invoice.month}`} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                                <td className="table-cell font-medium text-slate-800 dark:text-slate-100">
                                  {monthNames[invoice.month - 1]} de {invoice.year}
                                </td>
                                <td className="table-cell text-slate-500">
                                  {invoice.dueDate ? new Date(`${invoice.dueDate}T00:00:00`).toLocaleDateString('pt-BR') : `dia ${selected.dueDay}`}
                                </td>
                                <td className="table-cell">
                                  <span className={`badge ${status.className}`}>{status.label}</span>
                                </td>
                                <td className="table-cell text-right font-semibold text-slate-950 dark:text-white">
                                  {formatCurrency(invoice.amount)}
                                </td>
                                <td className="table-cell">
                                  <div className="flex justify-end">
                                    {invoice.status === 'OPEN' && (
                                      <button type="button" disabled={acting} onClick={() => handleCloseInvoice(invoice)} className="btn-secondary px-3 py-1.5 text-sm">
                                        {acting && <Loader2 className="h-4 w-4 animate-spin" />}
                                        Fechar fatura
                                      </button>
                                    )}
                                    {invoice.status === 'CLOSED' && invoice.id && (
                                      <button type="button" disabled={acting} onClick={() => handlePayInvoice(invoice)} className="btn-primary px-3 py-1.5 text-sm">
                                        {acting && <Loader2 className="h-4 w-4 animate-spin" />}
                                        Pagar
                                      </button>
                                    )}
                                    {invoice.status === 'PAID' && <span className="text-sm text-slate-400">—</span>}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
                {editingId ? 'Editar cartão' : 'Novo cartão'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="card-name">Nome do cartão</label>
                <input id="card-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nubank" autoFocus />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="card-limit">Limite (R$)</label>
                  <input id="card-limit" type="number" step="0.01" min="0" className="input" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Ex.: 8000" />
                </div>
                <div>
                  <label className="label" htmlFor="card-due-day">Dia de vencimento</label>
                  <input id="card-due-day" type="number" min="1" max="31" className="input" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
                </div>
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
                  {editingId ? 'Salvar' : 'Cadastrar cartão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteId !== null}
        title="Excluir ou arquivar cartão"
        message="Se houver fatura aberta com valor ou fechada sem pagar, ele não sai da lista até resolver. Com histórico resolvido, o cartão é arquivado e as faturas antigas continuam consultáveis. Se nunca foi usado, é excluído de vez."
        confirmText="Confirmar"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
      />
    </Layout>
  )
}
