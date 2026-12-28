import { useEffect, useState } from 'react'
import { AlertCircle, Bell, Check, Coins, Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import Layout from '../../components/Layout'
import userService from '../../services/userService'
import monthlyIncomeService from '../../services/monthlyIncomeService'
import notificationService from '../../services/notificationService'
import type { User } from '../../types'

const monthNames = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

function Feedback({ error, success }: { error: string; success: string }) {
  if (error) {
    return (
      <div className="flex gap-2.5 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p>{error}</p>
      </div>
    )
  }
  if (success) {
    return (
      <div className="flex gap-2.5 rounded-xl border border-positive-100 bg-positive-50 p-3.5 text-sm text-positive-700" role="status">
        <Check className="h-5 w-5 shrink-0" />
        <p>{success}</p>
      </div>
    )
  }
  return null
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [editingProfile, setEditingProfile] = useState(false)
  const [name, setName] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState('')
  const [nameSuccess, setNameSuccess] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  const [incomeAmount, setIncomeAmount] = useState('')
  const [incomeYear, setIncomeYear] = useState(new Date().getFullYear())
  const [incomeMonth, setIncomeMonth] = useState(new Date().getMonth() + 1)
  const [savingIncome, setSavingIncome] = useState(false)
  const [incomeError, setIncomeError] = useState('')
  const [incomeSuccess, setIncomeSuccess] = useState('')

  const [preferences, setPreferences] = useState({
    receiveInvoices: true,
    receiveGoals: true,
    receiveBudgets: true,
    receiveSummary: true,
  })
  const [preferencesError, setPreferencesError] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const data = await userService.getMe()
        setProfile(data)
        setName(data.name)
        try {
          const income = await monthlyIncomeService.findCurrentMonthIncome()
          setIncomeAmount(String(income.amount))
          setIncomeYear(income.year)
          setIncomeMonth(income.month)
        } catch {
          setIncomeAmount('')
        }
        try {
          const prefs = await notificationService.getPreferences()
          setPreferences({
            receiveInvoices: prefs.receiveInvoices,
            receiveGoals: prefs.receiveGoals,
            receiveBudgets: prefs.receiveBudgets,
            receiveSummary: prefs.receiveSummary,
          })
        } catch (e) {
          console.error('Erro ao buscar preferências de notificações:', e)
        }
      } catch {
        setLoadError('Não foi possível carregar seu perfil. Tente recarregar a página.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault()
    setNameError('')
    setNameSuccess('')
    if (!name.trim()) {
      setNameError('O nome não pode ficar vazio.')
      return
    }
    setSavingName(true)
    try {
      const updated = await userService.updateMe({ name: name.trim() })
      setProfile(updated)
      setName(updated.name)
      setNameSuccess('Nome atualizado.')
    } catch (err: any) {
      setNameError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar o nome.')
    } finally {
      setSavingName(false)
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')
    if (!currentPassword) {
      setPasswordError('Informe sua senha atual.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('A nova senha precisa ter pelo menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('A confirmação não bate com a nova senha.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('A nova senha precisa ser diferente da atual.')
      return
    }
    setSavingPassword(true)
    try {
      await userService.updateMe({ name: profile?.name ?? name, currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSuccess('Senha alterada. Outros dispositivos precisarão entrar de novo.')
    } catch (err: any) {
      const message = err.response?.data?.message || err.response?.data?.error
      setPasswordError(message === 'Senha atual incorreta' ? 'Senha atual incorreta. Confira e tente de novo.' : message || 'Não foi possível alterar a senha.')
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleSaveIncome(e: React.FormEvent) {
    e.preventDefault()
    setIncomeError('')
    setIncomeSuccess('')
    const value = parseFloat(incomeAmount.replace(',', '.'))
    if (Number.isNaN(value) || value < 0) {
      setIncomeError('Informe um valor de renda válido.')
      return
    }
    setSavingIncome(true)
    try {
      await monthlyIncomeService.createOrUpdate({ year: incomeYear, month: incomeMonth, amount: value })
      setIncomeSuccess(`Renda de ${monthNames[incomeMonth - 1]} atualizada para ${formatCurrency(value)}.`)
    } catch (err: any) {
      setIncomeError(err.response?.data?.message || err.response?.data?.error || 'Não foi possível salvar a renda.')
    } finally {
      setSavingIncome(false)
    }
  }

  async function handlePreference(field: keyof typeof preferences, value: boolean) {
    const updated = { ...preferences, [field]: value }
    setPreferences(updated)
    setPreferencesError('')
    try {
      await notificationService.updatePreferences(updated)
    } catch {
      setPreferences(preferences)
      setPreferencesError('Não foi possível salvar a preferência. Tente de novo.')
    }
  }

  const preferenceItems: { field: keyof typeof preferences; title: string; text: string }[] = [
    { field: 'receiveInvoices', title: 'Faturas', text: 'Fechamento, vencimento próximo e fatura atrasada.' },
    { field: 'receiveGoals', title: 'Metas', text: 'Meta atingida, prazo chegando e meta sem movimentação.' },
    { field: 'receiveBudgets', title: 'Orçamentos', text: 'Quando uma categoria chega perto ou passa do limite.' },
    { field: 'receiveSummary', title: 'Resumo mensal', text: 'Aviso quando o resumo do mês fica disponível.' },
  ]

  return (
    <Layout>
      <div className="app-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Minha conta</h1>
            <p className="page-subtitle">Seus dados, sua senha, sua renda e seus alertas.</p>
          </div>
        </div>

        {loading && !profile ? (
          <div className="flex items-center justify-center py-24 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : loadError ? (
          <Feedback error={loadError} success="" />
        ) : profile ? (
          <div className="mx-auto max-w-3xl space-y-6">
            <section className="card flex items-center gap-5 p-6">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-xl font-bold uppercase text-white">
                {profile.name.charAt(0)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-bold text-slate-950 dark:text-white">{profile.name}</h2>
                  <span className="badge badge-brand">{profile.role === 'ADMIN' ? 'Administrador' : 'Usuário'}</span>
                </div>
                <p className="mt-0.5 truncate text-sm text-slate-500">{profile.email}</p>
                {profile.created && (
                  <p className="mt-1 text-xs text-slate-400">
                    Conta criada em {new Date(profile.created).toLocaleDateString('pt-BR')}
                  </p>
                )}
              </div>
              {!editingProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setName(profile.name)
                    setNameError('')
                    setNameSuccess('')
                    setPasswordError('')
                    setPasswordSuccess('')
                    setEditingProfile(true)
                  }}
                  className="btn-secondary ml-auto shrink-0"
                >
                  Editar perfil
                </button>
              )}
            </section>

            {editingProfile && (
              <>
            <section className="card p-6 sm:p-8">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">Dados pessoais</h2>
              <form onSubmit={handleSaveName} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="profile-name">Nome</label>
                  <input id="profile-name" className="input" maxLength={70} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="profile-email">E-mail</label>
                  <input id="profile-email" className="input cursor-not-allowed bg-slate-50 text-slate-400 dark:bg-slate-800/60" value={profile.email} disabled />
                  <p className="mt-1.5 text-xs text-slate-400">O e-mail da conta não pode ser alterado.</p>
                </div>
                <Feedback error={nameError} success={nameSuccess} />
                <div className="flex justify-end">
                  <button type="submit" disabled={savingName || name.trim() === profile.name} className="btn-primary">
                    {savingName && <Loader2 className="h-4 w-4 animate-spin" />}
                    Salvar nome
                  </button>
                </div>
              </form>
            </section>

            <section className="card p-6 sm:p-8">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                <Lock className="h-4.5 w-4.5 text-slate-400" />
                Senha
              </h2>
              <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
                <div>
                  <label className="label" htmlFor="current-password">Senha atual</label>
                  <input
                    id="current-password"
                    type={showPasswords ? 'text' : 'password'}
                    className={`input ${passwordError.includes('atual') ? 'border-negative-500 focus:border-negative-500 focus:ring-negative-500/15' : ''}`}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="new-password">Nova senha</label>
                    <input
                      id="new-password"
                      type={showPasswords ? 'text' : 'password'}
                      className="input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Mínimo de 8 caracteres"
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="confirm-password">Confirmar nova senha</label>
                    <input
                      id="confirm-password"
                      type={showPasswords ? 'text' : 'password'}
                      className="input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((show) => !show)}
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-950 dark:hover:text-white"
                >
                  {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {showPasswords ? 'Esconder senhas' : 'Mostrar senhas'}
                </button>
                <Feedback error={passwordError} success={passwordSuccess} />
                <div className="flex justify-end">
                  <button type="submit" disabled={savingPassword} className="btn-primary">
                    {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                    Alterar senha
                  </button>
                </div>
              </form>
            </section>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEditingProfile(false)
                  setCurrentPassword('')
                  setNewPassword('')
                  setConfirmPassword('')
                }}
                className="btn-ghost"
              >
                Fechar edição
              </button>
            </div>
              </>
            )}

            <section className="card p-6 sm:p-8">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                <Coins className="h-4.5 w-4.5 text-slate-400" />
                Renda mensal
              </h2>
              <p className="mt-1 text-sm text-slate-500">Usada no dashboard para mostrar quanto da renda já está comprometido.</p>
              <form onSubmit={handleSaveIncome} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="label" htmlFor="income-month">Mês</label>
                    <select id="income-month" className="input" value={incomeMonth} onChange={(e) => setIncomeMonth(Number(e.target.value))}>
                      {monthNames.map((month, index) => (
                        <option key={month} value={index + 1}>{month}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="income-year">Ano</label>
                    <input id="income-year" type="number" min="1900" max="2100" className="input" value={incomeYear} onChange={(e) => setIncomeYear(Number(e.target.value))} />
                  </div>
                  <div>
                    <label className="label" htmlFor="income-amount">Valor (R$)</label>
                    <input id="income-amount" type="number" step="0.01" min="0" className="input" value={incomeAmount} onChange={(e) => setIncomeAmount(e.target.value)} placeholder="Ex.: 7500" />
                  </div>
                </div>
                <Feedback error={incomeError} success={incomeSuccess} />
                <div className="flex justify-end">
                  <button type="submit" disabled={savingIncome} className="btn-primary">
                    {savingIncome && <Loader2 className="h-4 w-4 animate-spin" />}
                    Salvar renda
                  </button>
                </div>
              </form>
            </section>

            <section className="card p-6 sm:p-8">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-950 dark:text-white">
                <Bell className="h-4.5 w-4.5 text-slate-400" />
                Notificações
              </h2>
              <div className="mt-5 space-y-3">
                {preferenceItems.map((item) => (
                  <div key={item.field} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{item.text}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences[item.field]}
                      aria-label={item.title}
                      onClick={() => handlePreference(item.field, !preferences[item.field])}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${preferences[item.field] ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                    >
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${preferences[item.field] ? 'left-[22px]' : 'left-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
              {preferencesError && (
                <div className="mt-4">
                  <Feedback error={preferencesError} success="" />
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </Layout>
  )
}
