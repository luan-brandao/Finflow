import { Link } from 'react-router-dom'
import { ArrowRight, Bell, CreditCard, Target } from 'lucide-react'
import Logo from '../components/Logo'
import FlowBackground from '../components/FlowBackground'

const features = [
  {
    icon: Target,
    title: 'Metas de poupança',
    text: 'Acompanhe o progresso aporte a aporte e receba um alerta ao atingir o objetivo.',
  },
  {
    icon: CreditCard,
    title: 'Cartões e faturas',
    text: 'Limite, vencimento e pagamento sob controle, sem surpresa no fechamento.',
  },
  {
    icon: Bell,
    title: 'Alertas inteligentes',
    text: 'Orçamento estourando, fatura vencendo, meta parada: o Finflow avisa antes.',
  },
]

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-600">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Logo className="h-8 w-8" showText textSize="text-lg" textColor="text-slate-950" />
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-500 md:flex">
            <Link to="/sobre" className="transition-colors hover:text-slate-950">
              Sobre o projeto
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-950">
              Entrar
            </Link>
            <Link to="/register" className="btn-primary px-4 py-2 text-sm">
              Criar conta
            </Link>
          </div>
        </div>
      </header>

      <main className="relative flex-1 overflow-hidden">
        <FlowBackground />
        <section className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-16 text-center sm:pt-24">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-slate-950 sm:text-6xl">
            Suas finanças em fluxo, sem planilha.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-500">
            Receitas, despesas, cartões e metas num lugar só — com alertas quando algo sai do planejado.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/register" className="btn-primary group w-full px-7 py-3.5 text-base sm:w-auto">
              <span>Começar gratuitamente</span>
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link to="/login" className="btn-secondary w-full px-7 py-3.5 text-base sm:w-auto">
              Acessar minha conta
            </Link>
          </div>
        </section>

        <section className="relative mx-auto w-full max-w-6xl px-6 pb-20">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-600 p-6 shadow-[0_24px_60px_rgba(79,70,229,0.25)] sm:p-10">
            <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-emerald-300/20 blur-3xl" />

            <div className="relative grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Saldo do mês</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">R$ 4.280</p>
                <p className="mt-2 text-sm font-medium text-positive-600">+12% vs. mês anterior</p>
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Reserva de emergência</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">68%</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-brand-600 to-emerald-500" />
                </div>
                <p className="mt-2 text-sm text-slate-500">R$ 10.200 de R$ 15.000</p>
              </div>
              <div className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Próxima fatura</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">R$ 1.940</p>
                <p className="mt-2 text-sm text-slate-500">Vence em 6 dias · limite ok</p>
              </div>
            </div>
          </div>
        </section>

        <section className="relative mx-auto grid w-full max-w-6xl gap-4 px-6 pb-24 sm:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <article key={feature.title} className="card card-hover p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-base font-semibold text-slate-950">{feature.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{feature.text}</p>
              </article>
            )
          })}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <Logo className="h-6 w-6" showText textSize="text-sm" textColor="text-slate-950" />
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} Finflow · Controle financeiro pessoal</p>
        </div>
      </footer>
    </div>
  )
}
