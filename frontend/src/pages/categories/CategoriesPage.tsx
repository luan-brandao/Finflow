import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, FolderOpen, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import Layout from '../../components/Layout'
import ConfirmModal from '../../components/ConfirmModal'
import categoryService from '../../services/categoryService'
import transactionService from '../../services/transactionService'
import type { Category } from '../../types'

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [monthSpend, setMonthSpend] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [cats, txs] = await Promise.all([categoryService.findAll(true), transactionService.findAll(0, 200)])
      setCategories(cats)
      const now = new Date()
      const spend: Record<string, number> = {}
      for (const tx of txs.content) {
        const date = new Date(`${tx.date}T00:00:00`)
        if (tx.type === 'EXPENSE' && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth()) {
          spend[tx.categoryId] = (spend[tx.categoryId] ?? 0) + tx.amount
        }
      }
      setMonthSpend(spend)
    } catch {
      setError('Não foi possível carregar as categorias.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(
    () => categories.filter((cat) => !cat.archived && cat.name.toLowerCase().includes(search.toLowerCase())),
    [categories, search],
  )

  const archived = useMemo(
    () => categories.filter((cat) => cat.archived && cat.name.toLowerCase().includes(search.toLowerCase())),
    [categories, search],
  )

  function openCreate() {
    setEditingId(null)
    setName('')
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(category: Category) {
    setEditingId(category.id)
    setName(category.name)
    setFormError('')
    setFormOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    if (!name.trim()) {
      setFormError('Dê um nome para a categoria.')
      return
    }
    setSubmitting(true)
    try {
      if (editingId) {
        await categoryService.update(editingId, name.trim())
        setSuccess('Categoria atualizada.')
      } else {
        await categoryService.create(name.trim())
        setSuccess('Categoria criada.')
      }
      setFormOpen(false)
      await load()
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar a categoria.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!deleteId) return
    try {
      await categoryService.delete(deleteId)
      setSuccess('Pronto. Se tinha lançamentos, ela foi arquivada; se nunca foi usada, foi excluída.')
      await load()
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível excluir a categoria.')
    } finally {
      setDeleteId(null)
    }
  }

  async function handleRestore(id: string) {
    try {
      await categoryService.restore(id)
      setSuccess('Categoria restaurada.')
      await load()
      setTimeout(() => setSuccess(''), 4000)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível restaurar a categoria.')
    }
  }

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Categorias</h1>
            <p className="page-subtitle">Como seus lançamentos se organizam — e quanto cada uma consumiu este mês.</p>
          </div>
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Nova categoria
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

        <section className="card p-4 sm:p-5">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Buscar categoria"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar categoria"
            />
          </div>
        </section>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : filtered.length === 0 && archived.length === 0 ? (
          <p className="empty-state mt-6">
            {categories.length === 0 ? 'Nenhuma categoria ainda. Crie a primeira no botão acima.' : 'Nenhuma categoria bate com essa busca.'}
          </p>
        ) : (
          <>
          <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((category) => (
              <article key={category.id} className="card card-hover p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <FolderOpen className="h-5 w-5" />
                  </span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(category)} className="icon-button" aria-label={`Editar ${category.name}`}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setDeleteId(category.id)} className="icon-button hover:text-negative-600" aria-label={`Excluir ${category.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <h2 className="mt-4 flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                  {category.name}
                  {category.isDefault && <span className="badge badge-neutral">Padrão</span>}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {(monthSpend[category.id] ?? 0) > 0
                    ? `${formatCurrency(monthSpend[category.id])} em despesas este mês`
                    : 'Sem despesas este mês'}
                </p>
              </article>
            ))}
          </section>

          {archived.length > 0 && (
            <section className="mt-10">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">Categorias arquivadas</h2>
              <p className="mt-1 text-sm text-slate-500">
                Continuam nos lançamentos antigos e nos filtros, mas não aparecem em lançamento novo.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map((category) => (
                  <article key={category.id} className="card p-5 opacity-75">
                    <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                      {category.name}
                      <span className="badge badge-neutral">Arquivada</span>
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">Histórico preservado</p>
                    <button type="button" onClick={() => handleRestore(category.id)} className="btn-secondary mt-4">
                      Restaurar
                    </button>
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
              <h2 className="text-lg font-semibold text-slate-950 dark:text-white">
                {editingId ? 'Editar categoria' : 'Nova categoria'}
              </h2>
              <button type="button" onClick={() => setFormOpen(false)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="category-name">Nome</label>
                <input
                  id="category-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Alimentação"
                  autoFocus
                />
              </div>
              {!editingId && categories.some((cat) => cat.archived) && (
                <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <p className="text-sm font-medium text-slate-950 dark:text-white">Categorias arquivadas</p>
                  <p className="mt-1 text-sm text-slate-500">Restaure uma em vez de criar outra com o mesmo nome.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categories.filter((cat) => cat.archived).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className="btn-secondary"
                        onClick={async () => { await handleRestore(cat.id); setFormOpen(false) }}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                  {editingId ? 'Salvar' : 'Criar categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteId !== null}
        title="Excluir ou arquivar categoria"
        message="Se houver lançamentos usando essa categoria, ela será arquivada: some das opções novas, mas continua nos lançamentos antigos e pode ser restaurada. Se nunca foi usada, será excluída de vez."
        confirmText="Confirmar"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteId(null)}
      />
    </Layout>
  )
}
