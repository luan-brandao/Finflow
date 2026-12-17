# Finflow — Finance Service

Núcleo financeiro do Finflow: transações, categorias e orçamentos, cartões de crédito e faturas, metas de poupança, renda mensal de referência e o dashboard consolidado. Também é quem publica os eventos de negócio que viram notificações.

---

## Responsabilidades

1. **Transações**: registro, edição e exclusão de receitas e despesas categorizadas.
2. **Cartões e faturas**: limites, limite utilizado, pagamentos antecipados, fechamento e pagamento de faturas.
3. **Metas de poupança**: progresso via aportes vinculados, com eventos ao atingir o objetivo.
4. **Orçamentos por categoria**: limites mensais de gasto e alertas ao se aproximar ou estourar o teto.
5. **Dashboard**: consolidação de receitas, despesas, saldo, valor disponível e comprometimento de renda no período.
6. **Schedulers**: varredura diária de faturas e prazos de metas, disparando eventos.
7. **Conta demo**: com `DEMO_SEED_ENABLED=true`, semeia categorias, cartão, renda, metas e transações de exemplo com datas do mês atual, de forma idempotente.

---

## Principais funcionalidades

### Categorias

- Categorias globais do sistema (`userId = null`) e categorias próprias do usuário.
- Unicidade de nome dentro do escopo de cada usuário.

### Transações

- Tipos `INCOME` (receita) e `EXPENSE` (despesa), valores em `BigDecimal`.
- Vínculos opcionais: categoria (obrigatória), cartão de crédito (despesa no crédito) e meta (aporte de poupança).
- Listagem **paginada** (`?page=0&size=20`, ordenada por data decrescente), com metadados de página na resposta.
- Criar, editar ou excluir uma transação ajusta os efeitos colaterais: limite do cartão e saldo da meta são recalculados.

### Metas (Goals)

- Aporte (`INCOME` vinculado à meta) soma em `currentAmount`; excluir o aporte subtrai.
- Ao atingir ou passar `targetAmount`, publica evento de conquista (`GOAL_REACHED` ou `GOAL_REACHED_EARLY`).
- Resgates e exclusões que deixariam o saldo negativo são recusados.

### Cartões de crédito e faturas

- Despesa no cartão consome limite; pagamento de fatura e pagamento antecipado liberam.
- Faturas mensais com estados `OPEN`, `CLOSED` e `PAID`, dia de vencimento próprio por cartão.

### Dashboard

Calculado na hora, a partir das transações do período:

- Totais de receitas e despesas e saldo do período.
- **Renda mensal de referência** (`MonthlyIncome`): valor esperado do mês, base das projeções.
- **Valor disponível**: renda mensal + receitas do período − despesas do período.
- **Comprometimento de renda**: percentual das despesas sobre a renda mensal.
- **Isolamento de poupança**: transações vinculadas a metas (`goalId != null`) ficam fora dos cálculos gerais do dashboard. O dinheiro guardado para uma meta não infla o saldo livre nem distorce as despesas do dia a dia; ele aparece só no escopo da meta.

---

## Regras de negócio

- **Propriedade (ownership)**: transação, categoria própria, cartão, fatura e meta pertencem a um `userId`. Toda leitura ou escrita confere o dono antes de executar.
- **Alertas de fatura** (scheduler diário): 7 dias antes do vencimento (`INVOICE_REMINDER_7_DAYS`), no dia (`INVOICE_REMINDER_DUE_DAY`) e vencida sem pagamento (`INVOICE_OVERDUE`, marcando a fatura como atrasada).
- **Alertas de meta**: prazo faltando 7 dias (`GOAL_DEADLINE_7_DAYS`), prazo encerrado sem atingir (`GOAL_DEADLINE_PASSED`), mês sem aportes (`GOAL_NO_ACTIVITY`) e conquista (`GOAL_REACHED`/`GOAL_REACHED_EARLY`).
- **Alertas de orçamento**: ao cruzar 80% e 100% do teto da categoria (`BUDGET_PERCENT_80`, `BUDGET_PERCENT_100`, `BUDGET_EXCEEDED`).
- Flags de controle (`reachedNotified`, `deadlineNotified`, `overdueNotified`) evitam disparar o mesmo alerta duas vezes.

---

## Segurança e isolamento de dados

Stateless, integrado ao Spring Security:

1. **JWT validado no serviço**: o filtro lê `Authorization: Bearer <JWT>`, valida assinatura e expiração com a chave compartilhada (variável de ambiente) e coloca o UUID do usuário no `SecurityContextHolder`. O gateway não valida token; cada serviço valida o seu.
2. **Propriedade conferida em cada operação**: o ID da URL nunca é suficiente.

   ```java
   Goal goal = goalRepository.findById(id)
           .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
   if (!goal.getUserId().equals(authenticatedUserId)) {
       throw new AccessDeniedException("Você não tem acesso a esta meta.");
   }
   ```

   Isso fecha o acesso cruzado entre contas (IDOR): adivinhar o UUID de um cartão ou meta alheio não dá acesso a ele.
3. O ID do usuário autenticado é obtido por um componente único (`AuthenticatedUserProvider`), em vez de cada service repetir a leitura do contexto de segurança.

---

## Modelo de dados

```text
  ┌──────────────┐          ┌──────────────┐          ┌──────────────┐
  │   Category   │◄─────────┤ Transaction  ├─────────►│     Card     │
  └──────────────┘          └──────┬───────┘          └──────┬───────┘
                                   │                         │
                                   ▼                         ▼
                            ┌──────────────┐          ┌──────────────┐
                            │     Goal     │          │ CardInvoice  │
                            └──────────────┘          └──────────────┘
```

- **Category**: `userId` nulo nas globais; `name` até 50 caracteres.
- **Transaction**: `description`, `amount` (`BigDecimal`, 2 casas), `type`, `date`, vínculos opcionais `cardId` e `goalId`.
- **Goal**: `title`, `targetAmount`, `currentAmount`, `targetDate`, `status` (`ACTIVE`/`COMPLETED`) e flags de alerta.
- **Card**: `creditLimit`, `dueDay`, limite utilizado e valor antecipado.
- **CardInvoice**: `year`, `month`, `amount`, `dueDate`, estado (`OPEN`/`CLOSED`/`PAID`).
- **CategoryBudget**: teto mensal de gasto por categoria.
- **MonthlyIncome**: renda de referência por mês/ano.

### Migrations (Flyway)

Schema versionado em SQL, Hibernate em `validate`.

- `V1` categorias · `V2` transações · `V3` renda mensal e cartões · `V4` metas · `V5` faturas
- `V6` dia de vencimento no cartão · `V7` pagamento antecipado · `V8` flag de fatura atrasada notificada
- `V9` flags de notificação de metas · `V10` orçamentos por categoria · `V11` status da meta

---

## Endpoints

Documentação interativa completa no Swagger UI: `http://localhost:8082/swagger-ui.html` (botão **Authorize** com o token bearer). Health check em `GET /actuator/health`. Todas as rotas abaixo exigem JWT.

### Categorias (`/api/categories`)

- `POST /api/categories` — cria categoria própria
- `GET /api/categories` — globais + próprias
- `GET /api/categories/{id}` · `PUT /api/categories/{id}` · `DELETE /api/categories/{id}`

### Transações (`/api/transactions`)

- `POST /api/transactions` — registra (ajusta cartão/meta se vinculada)
- `GET /api/transactions?page=0&size=20` — listagem paginada, data decrescente
- `GET /api/transactions/{id}` · `PUT /api/transactions/{id}` · `DELETE /api/transactions/{id}` (reverte efeitos em cartão/meta)

### Metas (`/api/goals`)

- `POST /api/goals` · `GET /api/goals` · `GET /api/goals/{id}` · `PUT /api/goals/{id}` · `DELETE /api/goals/{id}`

### Cartões (`/api/cards`)

- `POST /api/cards` · `GET /api/cards` · `GET /api/cards/{id}` · `PUT /api/cards/{id}` · `DELETE /api/cards/{id}`
- `POST /api/cards/{id}/pay-advance` — pagamento antecipado, libera limite

### Faturas (`/api/cards/{cardId}/invoices`)

- `GET /api/cards/{cardId}/invoices` — faturas do cartão
- `POST /api/cards/{cardId}/invoices/close` — fecha a fatura do ciclo
- `POST /api/cards/{cardId}/invoices/{invoiceId}/pay` — paga a fatura e libera o limite

### Renda mensal (`/api/monthly-income`)

- `PUT /api/monthly-income` — define a renda de referência do mês
- `GET /api/monthly-income` · `GET /api/monthly-income/{year}/{month}` · `GET /api/monthly-income/history`
- `DELETE /api/monthly-income/{year}/{month}`

### Dashboard (`/api/dashboard`)

- `GET /api/dashboard?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` — consolidado do período: receitas, despesas, saldo, valor disponível, comprometimento, principais despesas e cartões.

---

## Eventos publicados (RabbitMQ)

Este serviço é o **produtor** dos eventos de negócio. Publica na exchange topic `finflow.finance.exchange`, com routing keys concretas por tipo de evento; quem consome é o Notification Service, com binding `finance.#`.

Cada evento carrega um `eventId` único — é o que permite ao consumidor detectar reentrega e ignorar duplicado (idempotência).

| Eventos | Routing key | Origem |
| :--- | :--- | :--- |
| `INVOICE_CLOSED` | `finance.invoice.closed` | Fechamento de fatura |
| `INVOICE_REMINDER_7_DAYS`, `INVOICE_REMINDER_DUE_DAY` | `finance.invoice.reminder` | Scheduler diário |
| `INVOICE_OVERDUE` | `finance.invoice.overdue` | Scheduler diário |
| `GOAL_REACHED`, `GOAL_REACHED_EARLY` | `finance.goal.reached` / `finance.goal.reached.early` | Aporte que completa a meta |
| `GOAL_DEADLINE_7_DAYS` | `finance.goal.deadline.reminder` | Scheduler |
| `GOAL_DEADLINE_PASSED` | `finance.goal.deadline.passed` | Scheduler |
| `GOAL_NO_ACTIVITY` | `finance.goal.no_activity` | Scheduler (dia 25) |
| `BUDGET_PERCENT_80`, `BUDGET_PERCENT_100`, `BUDGET_EXCEEDED` | `finance.budget.threshold` | Lançamento que cruza o teto |

Se a publicação falhar, o erro é registrado em log com o `eventId`. Do lado do consumidor há retry com backoff e dead letter queue — mensagem que falha de vez não some, fica guardada para inspeção.

---

## Schedulers (`FinanceScheduler`)

Rotina diária às **1h** (`cron = "0 0 1 * * *"`):

1. Fechamento de ciclos de fatura e lembretes de vencimento (7 dias, dia, atraso).
2. Varredura de prazos de metas (7 dias e prazo encerrado).
3. No dia 25, metas ativas sem nenhum aporte no mês (`GOAL_NO_ACTIVITY`).

---

## Configuração

Segredos vêm de variáveis de ambiente; nenhum valor real vive no repositório, e o Compose falha na subida nomeando a variável que faltar.

| Variável | Propriedade | Propósito |
| :--- | :--- | :--- |
| `JWT_SECRET` | `jwt.secret` | Chave em Base64 para validar o JWT |
| `SPRING_DATASOURCE_URL` | `spring.datasource.url` | JDBC do PostgreSQL de finanças |
| `SPRING_DATASOURCE_USERNAME` | `spring.datasource.username` | Usuário do banco |
| `SPRING_DATASOURCE_PASSWORD` | `spring.datasource.password` | Senha do banco |
| `SPRING_RABBITMQ_HOST` / `SPRING_RABBITMQ_PORT` | `spring.rabbitmq.*` | Broker de eventos |
| `DEMO_SEED_ENABLED` | `finflow.demo.seed.enabled` | Liga os dados demo semeados |
| — | `server.port` | Porta HTTP do serviço (`8082`) |

Logs incluem o correlation ID da requisição (`X-Correlation-Id`, gerado no gateway) em toda linha.

---

## Docker

Build em múltiplos estágios: Maven com JDK 21 compila e empacota o `.jar` (sem rodar testes); a imagem final é só a JRE (`eclipse-temurin:21-jre`) com o artefato, expondo a porta `8082`.

---

## Testes

- **Unitários** (Mockito): `CardServiceTest`, `CardInvoiceServiceTest`, `DashboardServiceTest`, `TransactionServiceTest`, `GoalServiceTest` e demais services.
- **Integração com Testcontainers** (PostgreSQL real em Docker):
  - `FinanceRepositoryIntegrationTest`: consultas e constraints no banco real.
  - `FinanceServiceIntegrationTest`: regras integradas de cartões e metas com persistência real.
  - `FinanceControllerIntegrationTest`: HTTP via MockMvc com JWT contra o banco real.

A suíte roda na CI a cada push na `main` e em todo pull request.
