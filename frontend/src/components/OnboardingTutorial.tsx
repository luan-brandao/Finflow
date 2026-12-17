import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CreditCard,
  LayoutDashboard,
  Loader2,
  Receipt,
  Wallet,
  X,
} from 'lucide-react'
import monthlyIncomeService from '../services/monthlyIncomeService'
import userService from '../services/userService'

interface OnboardingTutorialProps {
  userId: string
  onComplete: () => void
}

const steps = [
  {
    icon: Wallet,
    title: 'Quanto entra por mês?',
    text: 'Informe sua renda mensal. Ela alimenta o planejamento do dashboard e mostra quanto já está comprometido. Dá pra mudar depois no seu perfil.',
  },
  {
    icon: LayoutDashboard,
    title: 'Seu dashboard',
    text: 'Saldo, receitas, despesas, fluxo mensal e despesas por categoria — com atalhos de período e exportação em PDF.',
  },
  {
    icon: Receipt,
    title: 'Transações',
    text: 'Registre receitas e despesas, ligue a um cartão ou a uma meta, busque, filtre e exporte em CSV.',
  },
  {
    icon: CreditCard,
    title: 'Cartões e metas',
    text: 'Acompanhe limite e faturas dos cartões e guarde dinheiro em metas com prazo e aporte mensal calculado.',
  },
  {
    icon: Bell,
    title: 'Alertas',
    text: 'Fatura vencendo, orçamento estourando, meta atingida: o sino avisa. Você escolhe quais alertas quer no perfil.',
  },
]

export default function OnboardingTutorial({ onComplete }: OnboardingTutorialProps) {
  const [step, setStep] = useState(0)
  const [income, setIncome] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    monthlyIncomeService
      .findCurrentMonthIncome()
      .then((data) => {
        if (data && data.amount > 0) setIncome(String(data.amount))
      })
      .catch(() => undefined)
  }, [])

  async function finish() {
    setLoading(true)
    setError('')
    try {
      await userService.completeOnboarding()
      onComplete()
    } catch {
      setError('Não foi possível concluir agora. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  async function next() {
    setError('')
    if (step === 0 && income) {
      const value = parseFloat(income.replace(',', '.'))
      if (Number.isNaN(value) || value <= 0) {
        setError('Informe um valor válido ou deixe vazio e pule esta etapa.')
        return
      }
      setLoading(true)
      try {
        const now = new Date()
        await monthlyIncomeService.createOrUpdate({ year: now.getFullYear(), month: now.getMonth() + 1, amount: value })
      } catch {
        setError('Não foi possível salvar a renda. Tente de novo.')
        setLoading(false)
        return
      }
      setLoading(false)
    }
    if (step === steps.length - 1) {
      await finish()
    } else {
      setStep(step + 1)
    }
  }

  const current = steps[step]
  const Icon = current.icon

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="card w-full max-w-md p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Icon className="h-5 w-5" />
          </span>
          <button type="button" onClick={finish} disabled={loading} className="icon-button" aria-label="Pular tour">
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="mt-5 text-xl font-bold tracking-tight text-slate-950 dark:text-white">{current.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{current.text}</p>

        {step === 0 && (
          <div className="mt-5">
            <label className="label" htmlFor="onboarding-income">Renda mensal (R$)</label>
            <input
              id="onboarding-income"
              type="number"
              step="0.01"
              min="0"
              className="input"
              value={income}
              onChange={(e) => setIncome(e.target.value)}
              placeholder="Ex.: 7500"
            />
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-negative-100 bg-negative-50 p-3.5 text-sm text-negative-700" role="alert">
            {error}
          </p>
        )}

        <div className="mt-7 flex items-center justify-between">
          <div className="flex gap-1.5" aria-label={`Passo ${step + 1} de ${steps.length}`}>
            {steps.map((item, index) => (
              <span
                key={item.title}
                className={`h-1.5 rounded-full transition-all ${index === step ? 'w-6 bg-brand-600' : 'w-1.5 bg-slate-200 dark:bg-slate-700'}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} disabled={loading} className="btn-secondary px-3.5 py-2 text-sm">
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </button>
            )}
            <button type="button" onClick={next} disabled={loading} className="btn-primary px-4 py-2 text-sm">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {step === steps.length - 1 ? 'Começar' : step === 0 && !income ? 'Pular' : 'Continuar'}
              {step < steps.length - 1 && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
