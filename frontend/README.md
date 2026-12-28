# Finflow — Frontend

Interface web do Finflow, sistema de controle financeiro pessoal. Consome a API pelo gateway (`api-gateway`) e cobre dashboard, lançamentos, categorias, cartões e faturas, metas, perfil e administração de usuários.

## Stack

- React 19 + TypeScript
- Vite 8 (build e servidor de desenvolvimento)
- Tailwind CSS 4 (design system próprio em `src/index.css`)
- React Router 7, com code-splitting por rota (`React.lazy`)
- Axios para as chamadas à API
- Lucide para ícones
- Vitest + Testing Library + jsdom nos testes
- Oxlint no lint

## Como rodar

### Pelo Docker Compose (recomendado)

Na raiz do repositório, com o `.env` configurado a partir do `.env.example`:

```bash
docker compose up -d --build frontend
```

A interface sobe em `http://localhost:3000`, servida por Nginx, e conversa com o gateway em `http://localhost:8081`.

### Em desenvolvimento

Requer Node.js 22+. Instale as dependências do workspace na raiz do repositório e suba o Vite:

```bash
npm ci
cd frontend
npm run dev
```

O Vite mostra o endereço local no terminal. Nesse modo, o backend precisa estar no ar (por exemplo, pelo Compose) para as telas carregarem dados.

## Variável de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8081` | Endereço base da API (gateway). É lida em tempo de build, não em tempo de execução. |

No Compose, ela entra como build arg do Dockerfile. Em desenvolvimento, pode ser definida num arquivo `.env.local` dentro de `frontend/`.

## Telas

| Rota | Tela |
|---|---|
| `/` | Página inicial |
| `/sobre` | Sobre o projeto |
| `/login` e `/register` | Entrada e cadastro, em cartão deslizante |
| `/dashboard` | Fluxo mensal, despesas por categoria, filtros, planejamento do mês e relatório de impressão |
| `/transactions` | Lançamentos com busca, filtros, paginação local e exportação CSV |
| `/categories` | Categorias com gasto do mês, incluindo arquivadas |
| `/cards` | Cartões, limite usado e faturas (fechar e pagar), incluindo arquivados |
| `/goals` | Metas com progresso, aporte virando lançamento e histórico em CSV, incluindo arquivadas |
| `/profile` | Perfil, troca de senha, renda mensal e preferências de notificação |
| `/admin/users` | Administração de usuários (somente `ADMIN`) |

## Comportamentos que vale conhecer

- **Arquivamento em vez de exclusão:** categoria, cartão e meta com histórico são arquivados, não apagados. Somem das opções de lançamento novo, continuam nos lançamentos antigos e nos filtros marcados como arquivados, e podem ser restaurados na própria tela. Exclusão de verdade só acontece se nunca foram usados.
- **Aporte em meta é um lançamento:** guardar dinheiro numa meta cria uma transação ligada a ela, então aparece no histórico da meta e em Lançamentos. Apagar o aporte diminui a meta.
- **Fatura fechada trava os lançamentos:** lançamento de fatura fechada ou paga não pode ser criado, editado nem apagado naquele período; o backend recusa e a tela mostra o erro.
- **Tema claro e escuro**, menu responsivo e tour de boas-vindas para contas novas.
- A identidade visual parte do logo do projeto: gradiente índigo (`#4F46E5`) para verde-esmeralda (`#10B981`), com fundo neutro e cor só pontuando ação, positivo e alerta.

## Estrutura

```text
frontend/
├── Dockerfile          # build multi-stage: Node 22 + Nginx
├── nginx.conf          # fallback de SPA
└── src/
    ├── components/     # layout, modal de confirmação, gráficos do dashboard
    ├── pages/          # uma pasta por tela (auth, dashboard, transactions, ...)
    ├── routes/         # definição das rotas
    ├── services/       # chamadas à API por recurso
    ├── test/           # testes com Vitest
    └── types/          # tipos compartilhados
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento do Vite |
| `npm run build` | Checagem de tipos (`tsc -b`) e build de produção |
| `npm run preview` | Serve o build de produção localmente |
| `npm run lint` | Oxlint |
| `npm run test` | Testes com Vitest |

Os testes cobrem o modal de confirmação, os gráficos do dashboard e o tour de boas-vindas, e rodam na CI junto com lint e build.

## Docker

O `Dockerfile` usa a raiz do repositório como contexto de build, porque o `package-lock.json` do workspace npm fica lá. A imagem final é Nginx servindo os arquivos estáticos, com fallback para `index.html` nas rotas da SPA.