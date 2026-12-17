import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  Compass,
  Database,
  GitBranch,
  Landmark,
  MessageSquare,
  Shield,
  UserRound,
} from 'lucide-react'
import Logo from '../components/Logo'
import FlowBackground from '../components/FlowBackground'

const services = [
  {
    icon: UserRound,
    name: 'user-service',
    title: 'Contas e autenticação',
    text: 'Cadastro, login com JWT, perfis de acesso e onboarding. E-mail imutável, troca de senha só com a senha atual e tokens antigos revogados ao trocar a senha.',
  },
  {
    icon: Landmark,
    name: 'finance-service',
    title: 'Núcleo financeiro',
    text: 'Transações, categorias com orçamento, cartões e faturas, renda mensal e metas de poupança. Publica eventos quando algo importante acontece.',
  },
  {
    icon: Bell,
    name: 'notification-service',
    title: 'Notificações',
    text: 'Consome os eventos do finance-service e gera alertas respeitando as preferências de cada usuário, com retry e fila de mensagens mortas se algo falhar.',
  },
]

const infrastructure = [
  {
    icon: Shield,
    title: 'API Gateway',
    text: 'Ponto único de entrada: roteamento, CORS configurável, limite de tentativas nas rotas de login e cadastro e um ID de correlação que atravessa todos os serviços nos logs.',
  },
  {
    icon: Compass,
    title: 'Eureka',
    text: 'Registro dinâmico dos serviços. O gateway encontra cada microsserviço pelo nome, sem endereço fixo no código.',
  },
  {
    icon: MessageSquare,
    title: 'RabbitMQ',
    text: 'Eventos assíncronos entre finance e notification, com identificador único por evento para nunca gerar notificação duplicada.',
  },
  {
    icon: Database,
    title: 'PostgreSQL + Flyway',
    text: 'Um banco por serviço, com migrations versionadas. Nenhum serviço lê a tabela do vizinho: a conversa é por API ou evento.',
  },
]

const decisions = [
  {
    title: 'Microsserviços foram escolha de aprendizado',
    text: 'Para um produto real deste tamanho, eu começaria com um monolito modular. Aqui a ideia era praticar arquitetura distribuída de verdade: descoberta de serviços, eventos, consistência eventual e os custos disso.',
  },
  {
    title: 'JWT validado em cada serviço',
    text: 'O gateway não valida token. Cada serviço confere a assinatura e garante que o usuário só acessa os próprios dados, mesmo alterando o ID na URL.',
  },
  {
    title: 'Segredos fora do repositório',
    text: 'Chaves e senhas vivem em variáveis de ambiente. Sem o arquivo de ambiente, o sistema nem sobe — falha rápida e com a variável faltante nomeada.',
  },
]

const stack = [
  'Java 21',
  'Spring Boot',
  'React',
  'TypeScript',
  'PostgreSQL',
  'RabbitMQ',
  'Docker',
  'GitHub Actions',
]

export default function SobrePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-600">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/">
            <Logo className="h-8 w-8" showText textSize="text-lg" textColor="text-slate-950" />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-500 md:flex">
            <Link to="/" className="transition-colors hover:text-slate-950">
              Início
            </Link>
            <span className="font-semibold text-brand-700">Sobre o projeto</span>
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
        <div className="relative mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
          <Link
            to="/"
            className="group inline-flex items-center gap-2 text-sm font-medium text-brand-700 transition-colors hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
            <span>Voltar para o início</span>
          </Link>

          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl">
            Um domínio simples, com engenharia séria.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-slate-500">
            O Finflow é um sistema de finanças pessoais construído como microsserviços Java e Spring Boot,
            com frontend em React. O domínio é conhecido de propósito: o foco do projeto é a arquitetura
            por trás dele.
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {stack.map((item) => (
              <span key={item} className="badge badge-neutral">
                {item}
              </span>
            ))}
          </div>

          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Os três serviços de negócio</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {services.map((service) => {
                const Icon = service.icon
                return (
                  <article key={service.name} className="card card-hover p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wide text-brand-700">
                      {service.name}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-950">{service.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">{service.text}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="mt-14">
            <h2 className="text-2xl font-bold tracking-tight text-slate-950">Infraestrutura</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {infrastructure.map((item) => {
                const Icon = item.icon
                return (
                  <article key={item.title} className="card card-hover p-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <h3 className="text-base font-semibold text-slate-950">{item.title}</h3>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-500">{item.text}</p>
                  </article>
                )
              })}
            </div>
          </section>

          <section className="mt-14 overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-600 p-6 text-white shadow-[0_24px_60px_rgba(79,70,229,0.25)] sm:p-10">
            <h2 className="text-2xl font-bold tracking-tight">Decisões que eu defendo numa entrevista</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {decisions.map((decision) => (
                <article key={decision.title}>
                  <h3 className="text-base font-semibold">{decision.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-indigo-100">{decision.text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="card mt-14 flex flex-col items-center justify-between gap-5 p-6 sm:flex-row sm:p-8">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                LB
              </span>
              <div>
                <p className="text-base font-semibold text-slate-950">Luan Brandão</p>
                <p className="text-sm text-slate-500">Desenvolvedor do Finflow</p>
              </div>
            </div>
            <a
              href="https://github.com/luan-brandao/Finflow"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary w-full sm:w-auto"
            >
              <GitBranch className="h-4 w-4" />
              <span>Ver o código no GitHub</span>
            </a>
          </section>
        </div>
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
