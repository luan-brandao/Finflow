import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react'
import Layout from '../components/Layout'
import ConfirmModal from '../components/ConfirmModal'
import userService from '../services/userService'
import type { PaginatedUsers, User } from '../types'

const PAGE_SIZE = 10

function formatDate(value?: string) {
  return value ? new Date(value).toLocaleDateString('pt-BR') : '—'
}

export default function AdminUsersPage() {
  const navigate = useNavigate()
  const [paginated, setPaginated] = useState<PaginatedUsers | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkingAdmin, setCheckingAdmin] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')

  const [detailUser, setDetailUser] = useState<User | null>(null)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState('')
  const [editLoading, setEditLoading] = useState(false)
  const [deleteUser, setDeleteUser] = useState<User | null>(null)

  const load = useCallback(async (nextPage: number) => {
    setLoading(true)
    setError('')
    try {
      const data = await userService.getAllUsers(nextPage, PAGE_SIZE)
      setPaginated(data)
      setPage(nextPage)
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível carregar os usuários.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    userService
      .getMe()
      .then((data) => {
        if (data.role === 'ADMIN') {
          setCheckingAdmin(false)
          load(0)
        } else {
          navigate('/dashboard')
        }
      })
      .catch(() => navigate('/login'))
  }, [load, navigate])

  function flash(message: string) {
    setSuccess(message)
    setTimeout(() => setSuccess(''), 4000)
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editUser) return
    setEditError('')
    if (!editName.trim()) {
      setEditError('O nome não pode ficar vazio.')
      return
    }
    setEditLoading(true)
    try {
      await userService.updateUserByAdmin(editUser.id, { name: editName.trim() })
      flash(`Nome de ${editName.trim()} atualizado.`)
      setEditUser(null)
      await load(page)
    } catch (err: any) {
      setEditError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível atualizar o usuário.')
    } finally {
      setEditLoading(false)
    }
  }

  async function handleDelete() {
    if (!deleteUser) return
    await userService.deleteUserByAdmin(deleteUser.id)
    flash(`Usuário ${deleteUser.name} excluído.`)
    setDeleteUser(null)
    await load(page)
  }

  const users = (paginated?.content ?? []).filter(
    (user) =>
      user.name.toLowerCase().includes(search.toLowerCase()) ||
      user.email.toLowerCase().includes(search.toLowerCase()),
  )
  const totalPages = paginated?.totalPages ?? 1

  if (checkingAdmin) {
    return (
      <Layout>
        <div className="app-page flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Usuários</h1>
            <p className="page-subtitle">Contas cadastradas na plataforma.</p>
          </div>
          <span className="badge badge-brand gap-1.5 px-3 py-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Administrador
          </span>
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
              placeholder="Buscar por nome ou e-mail nesta página"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar usuário"
            />
          </div>
        </section>

        <section className="card mt-6 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <p className="empty-state m-6">Nenhum usuário bate com essa busca.</p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 sm:hidden">
                {users.map((user) => (
                  <li key={user.id} className="p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold uppercase text-white">
                        {user.name.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-100">{user.name}</p>
                        <p className="truncate text-sm text-slate-500">{user.email}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span className={`badge ${user.role === 'ADMIN' ? 'badge-brand' : 'badge-neutral'}`}>
                            {user.role === 'ADMIN' ? 'Administrador' : 'Usuário'}
                          </span>
                          <span className="badge badge-neutral">desde {formatDate(user.created)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                      <button type="button" onClick={() => setDetailUser(user)} className="btn-secondary flex-1 px-3 py-2 text-sm">
                        <Eye className="h-4 w-4" /> Detalhes
                      </button>
                      <button type="button" onClick={() => { setEditUser(user); setEditName(user.name); setEditError('') }} className="btn-secondary flex-1 px-3 py-2 text-sm">
                        <Pencil className="h-4 w-4" /> Editar
                      </button>
                      <button type="button" onClick={() => setDeleteUser(user)} className="btn-danger px-3 py-2 text-sm" aria-label={`Excluir ${user.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800">
                      <th className="table-head">Usuário</th>
                      <th className="table-head">Perfil</th>
                      <th className="table-head">Conta criada</th>
                      <th className="table-head w-36 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((user) => (
                      <tr key={user.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="table-cell">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold uppercase text-white">
                              {user.name.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-800 dark:text-slate-100">{user.name}</p>
                              <p className="truncate text-xs text-slate-400">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-cell">
                          <span className={`badge ${user.role === 'ADMIN' ? 'badge-brand' : 'badge-neutral'}`}>
                            {user.role === 'ADMIN' ? 'Administrador' : 'Usuário'}
                          </span>
                        </td>
                        <td className="table-cell text-slate-500">{formatDate(user.created)}</td>
                        <td className="table-cell">
                          <div className="flex justify-end gap-1">
                            <button type="button" onClick={() => setDetailUser(user)} className="icon-button" aria-label={`Detalhes de ${user.name}`}>
                              <Eye className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => { setEditUser(user); setEditName(user.name); setEditError('') }} className="icon-button" aria-label={`Editar ${user.name}`}>
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => setDeleteUser(user)} className="icon-button hover:text-negative-600" aria-label={`Excluir ${user.name}`}>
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
                    <button type="button" disabled={page === 0} onClick={() => load(page - 1)} className="btn-secondary px-3 py-1.5 text-sm">
                      <ChevronLeft className="h-4 w-4" /> Anterior
                    </button>
                    <button type="button" disabled={page >= totalPages - 1} onClick={() => load(page + 1)} className="btn-secondary px-3 py-1.5 text-sm">
                      Próxima <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {detailUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-base font-bold uppercase text-white">
                  {detailUser.name.charAt(0)}
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{detailUser.name}</h2>
                  <p className="text-sm text-slate-500">{detailUser.email}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailUser(null)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Perfil</dt>
                <dd>
                  <span className={`badge ${detailUser.role === 'ADMIN' ? 'badge-brand' : 'badge-neutral'}`}>
                    {detailUser.role === 'ADMIN' ? 'Administrador' : 'Usuário'}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Conta criada</dt>
                <dd className="font-medium text-slate-800 dark:text-slate-100">{formatDate(detailUser.created)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Onboarding</dt>
                <dd className="font-medium text-slate-800 dark:text-slate-100">
                  {detailUser.onboardingCompleted ? 'Concluído' : 'Pendente'}
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setDetailUser(null)} className="btn-primary">Fechar</button>
            </div>
          </div>
        </div>
      )}

      {editUser && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="card w-full max-w-md p-6 sm:p-8">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-semibold text-slate-950 dark:text-white">Editar usuário</h2>
              <button type="button" onClick={() => setEditUser(null)} className="icon-button" aria-label="Fechar">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEdit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="admin-edit-name">Nome</label>
                <input id="admin-edit-name" className="input" maxLength={70} value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
              </div>
              <div>
                <label className="label" htmlFor="admin-edit-email">E-mail</label>
                <input id="admin-edit-email" className="input cursor-not-allowed bg-slate-50 text-slate-400 dark:bg-slate-800/60" value={editUser.email} disabled />
                <p className="mt-1.5 text-xs text-slate-400">E-mail e senha só o próprio usuário altera, na conta dele.</p>
              </div>
              {editError && (
                <div className="flex gap-2.5 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <p>{editError}</p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditUser(null)} className="btn-secondary">Cancelar</button>
                <button type="submit" disabled={editLoading} className="btn-primary">
                  {editLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteUser !== null}
        title="Excluir usuário"
        message={deleteUser ? `A conta de ${deleteUser.name} (${deleteUser.email}) será excluída. Não dá pra desfazer.` : ''}
        confirmText="Excluir"
        cancelText="Cancelar"
        onConfirm={handleDelete}
        onClose={() => setDeleteUser(null)}
      />
    </Layout>
  )
}
