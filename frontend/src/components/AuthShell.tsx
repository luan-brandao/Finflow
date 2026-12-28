import { Link } from 'react-router-dom'
import { ArrowLeft, Bell, CreditCard, Target } from 'lucide-react'
import Logo from './Logo'
import FlowBackground from './FlowBackground'

interface AuthShellProps {
  side: 'left' | 'right'
  children: React.ReactNode
}

const highlights = [
  { icon: Target, text: 'Metas de poupança com progresso acompanhado aporte a aporte' },
  { icon: CreditCard, text: 'Cartões e faturas com limite e vencimento sob controle' },
  { icon: Bell, text: 'Alertas de orçamento, fatura e meta gerados por eventos' },
]

export default function AuthShell({ side, children }: AuthShellProps) {
  const panelFirst = side === 'left'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-4 font-sans text-slate-600 antialiased sm:p-6 lg:p-10">
      <FlowBackground />
      <div className="relative grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.10)] lg:min-h-[720px] lg:grid-cols-2">
      <section
        className={`relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-600 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 ${
          panelFirst ? 'auth-panel-from-left order-1' : 'auth-panel-from-right order-2'
        }`}
      >
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-emerald-300/20 blur-3xl" />

        <div className="relative">
          <Logo className="h-10 w-10" showText textSize="text-2xl" textColor="text-white" />
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Suas finanças em fluxo, sem planilha.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-indigo-100">
            Receitas, despesas, cartões e metas num lugar só, com alertas quando algo sai do planejado.
          </p>
          <ul className="mt-8 space-y-4">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.text} className="flex items-start gap-3 text-sm leading-relaxed text-indigo-50">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="pt-1.5">{item.text}</span>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="relative text-xs text-indigo-200">
          © {new Date().getFullYear()} Finflow · Controle financeiro pessoal
        </p>
      </section>

      <section
        className={`flex flex-col justify-between p-6 sm:p-10 ${
          panelFirst ? 'auth-form-from-right order-2' : 'auth-form-from-left order-1'
        }`}
      >
        <header className="mx-auto flex w-full max-w-md items-center justify-between">
          <span className="lg:invisible">
            <Logo className="h-8 w-8" showText textSize="text-lg" textColor="text-slate-950" />
          </span>
          <Link
            to="/"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar ao início</span>
          </Link>
        </header>

        <div className="mx-auto w-full max-w-md py-10">{children}</div>

        <footer className="mx-auto flex w-full max-w-md items-center justify-between text-xs text-slate-400">
          <span>Finflow</span>
          <span>Suas finanças em fluxo</span>
        </footer>
      </section>
      </div>
    </div>
  )
}
