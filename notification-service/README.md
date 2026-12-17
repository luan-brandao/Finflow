# Finflow — Notification Service

Microsserviço assíncrono do Finflow: consome os eventos de negócio publicados pelo Finance Service no RabbitMQ, transforma cada um em notificação legível em português, respeita as preferências do usuário e mantém o histórico com retenção automática.

---

## Responsabilidades

1. **Consumo de eventos**: escuta a fila de notificações no RabbitMQ, desacoplado de quem publica.
2. **Filtragem por preferência**: antes de persistir, confere se o usuário quer receber alertas daquela categoria.
3. **Idempotência**: reentrega de mensagem não gera notificação duplicada.
4. **Resiliência**: falha de processamento tem retry com backoff e, persistindo, a mensagem vai para uma dead letter queue em vez de sumir.
5. **Gerenciamento**: endpoints para listar (paginado), contar não lidas, marcar como lida, excluir e editar preferências.
6. **Retenção**: limpeza diária de notificações antigas.

---

## RabbitMQ e comunicação assíncrona

```text
FINANCE-SERVICE ──► exchange topic finflow.finance.exchange
                          │  binding finance.#
                          ▼
                    fila finflow.notifications.queue
                          │
                          ▼
                    NotificationConsumer
                          │  preferência ok? eventId novo?
                          ▼
                    persiste em notifications

falha no consumo ──► retry com backoff (3 tentativas)
                          │  persistiu a falha
                          ▼
                    DLX finflow.dlx ──► finflow.notifications.dlq
```

- **Exchange**: `finflow.finance.exchange` (topic), declarada também aqui para o serviço subir de forma independente.
- **Fila**: `finflow.notifications.queue` (durável), vinculada com o pattern `finance.#` — recebe todos os eventos do Finance Service.
- **Consumidor**: `NotificationConsumer` com `@RabbitListener`, desserializando o evento (`FinanceEvent`) em JSON.
- **Retry**: até 3 tentativas com espera crescente (1s, dobrando, teto de 10s), configurado nas propriedades do listener.
- **Dead letter queue**: esgotadas as tentativas, a mensagem é rejeitada sem requeue e cai na `finflow.notifications.dlq` (via DLX `finflow.dlx`), onde fica guardada para inspeção e reprocessamento manual. O consumidor não engole exceção: se algo falhar, o erro sobe e o mecanismo de retry/DLQ decide o destino — nada some em silêncio.

---

## Eventos consumidos

Cada evento vira uma notificação com categoria, prioridade, título e texto montados a partir do payload:

| Evento (`eventType`) | Categoria | Prioridade | Título |
| :--- | :--- | :--- | :--- |
| `INVOICE_CLOSED` | `FATURAS` | `INFO` | Fatura Fechada |
| `INVOICE_REMINDER_7_DAYS` | `FATURAS` | `WARNING` | Fatura Próxima do Vencimento |
| `INVOICE_REMINDER_DUE_DAY` | `FATURAS` | `WARNING` | Fatura Vence Hoje |
| `INVOICE_OVERDUE` | `FATURAS` | `URGENT` | Fatura Atrasada |
| `GOAL_REACHED` | `METAS` | `SUCCESS` | Meta Atingida! |
| `GOAL_REACHED_EARLY` | `METAS` | `SUCCESS` | Meta Atingida Antes do Prazo! |
| `GOAL_NO_ACTIVITY` | `METAS` | `WARNING` | Meta Sem Aportes |
| `GOAL_DEADLINE_7_DAYS` | `METAS` | `WARNING` | Prazo de Meta Próximo |
| `GOAL_DEADLINE_PASSED` | `METAS` | `WARNING` | Prazo de Meta Encerrado |
| `BUDGET_PERCENT_80` | `ORCAMENTOS` | `WARNING` | Alerta de Orçamento (80%) |
| `BUDGET_PERCENT_100` | `ORCAMENTOS` | `WARNING` | Limite de Orçamento Atingido |
| `BUDGET_EXCEEDED` | `ORCAMENTOS` | `URGENT` | Orçamento Ultrapassado |
| `MONTHLY_SUMMARY_AVAILABLE` | `RESUMO` | `INFO` | Resumo Financeiro Mensal |

O consumidor já sabe tratar `MONTHLY_SUMMARY_AVAILABLE`; a publicação desse evento no Finance Service ainda está desativada.

---

## Preferências de notificação

Preferências por usuário em `user_notification_preferences` (faturas, metas, orçamentos e resumos):

- **Padrão**: sem registro de preferências, tudo ativado — o registro é criado na primeira consulta.
- **Verificação**: antes de persistir, `isCategoryEnabled(userId, category)` decide. Categoria desativada descarta o evento silenciosamente, sem ocupar o histórico.

---

## Idempotência

Mensageria entrega *at-least-once*: a mesma mensagem pode chegar duas vezes, e o usuário não pode receber a mesma notificação duplicada.

- Cada evento carrega um `eventId` único, gerado por quem publica.
- Antes de salvar, o serviço verifica se já existe notificação com aquele `eventId`; se existe, ignora a reentrega.
- Como rede de segurança, a tabela tem constraint única sobre `event_id` (`uq_notifications_event_id`) — mesmo numa corrida entre duas entregas simultâneas, o banco barra a duplicata.

---

## Segurança e isolamento de dados

- **Autenticação stateless**: `JwtAuthenticationFilter` valida assinatura e expiração do JWT e extrai o UUID do usuário. O gateway não valida token; cada serviço valida o seu.
- **Proteção contra IDOR**: marcar como lida e excluir buscam por ID **e** dono ao mesmo tempo:

  ```java
  Optional<Notification> findByIdAndUserId(UUID id, UUID userId);
  ```

  Adivinhar o UUID de uma notificação alheia não dá acesso a ela.

---

## Modelo de dados

Banco PostgreSQL próprio, schema via Flyway (`V1__create_notifications_tables.sql`), Hibernate em `validate`:

1. **`notifications`**: histórico de alertas, com constraint única de `event_id` e índices por usuário (`idx_notifications_user_id`) e por lida/não lida (`idx_notifications_is_read`).
2. **`user_notification_preferences`**: flags por categoria, uma linha por usuário (`uq_user_notification_preferences_user_id`).

---

## Endpoints

Documentação interativa completa no Swagger UI: `http://localhost:8083/swagger-ui.html` (botão **Authorize** com o token bearer). Health check em `GET /actuator/health`. Todas as rotas abaixo exigem JWT.

- `GET /api/notifications?page=0&size=20` — histórico **paginado** do usuário, criação decrescente, com metadados de página
- `GET /api/notifications/unread/count` — total de não lidas
- `PUT /api/notifications/{id}/read` — marca uma como lida
- `PUT /api/notifications/read-all` — marca todas como lidas
- `DELETE /api/notifications/{id}` — exclui do histórico
- `GET /api/notifications/preferences` — preferências do usuário
- `PUT /api/notifications/preferences` — atualiza as flags por categoria

---

## Retenção (`NotificationRetentionScheduler`)

Limpeza diária às **2h** (`cron = "0 0 2 * * *"`):

- Lidas com mais de **5 dias** são excluídas.
- Não lidas com mais de **20 dias** são excluídas.

---

## Estrutura do projeto

```text
notification-service/
├── Dockerfile
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/finflow/notificationservice/
    │   │   ├── config/             # RabbitMQ (fila, DLQ), OpenAPI, correlation ID
    │   │   ├── consumer/           # NotificationConsumer (@RabbitListener)
    │   │   ├── controller/         # APIs REST
    │   │   ├── dto/                # Eventos de entrada e respostas
    │   │   ├── exception/          # Tratamento global de erros
    │   │   ├── mapper/             # MapStruct
    │   │   ├── model/              # Notification e preferências
    │   │   ├── repository/         # Consultas isoladas por usuário
    │   │   ├── scheduler/          # Retenção
    │   │   ├── security/           # Filtro JWT
    │   │   └── service/            # Preferências e notificações
    │   └── resources/
    │       ├── application.properties
    │       ├── application-test.properties
    │       └── db/migration/       # Flyway
    └── test/
        └── java/com/finflow/notificationservice/
            ├── consumer/           # Testes do consumidor
            ├── integration/        # PostgreSQL + RabbitMQ via Testcontainers
            ├── scheduler/          # Testes da retenção
            └── service/            # Testes de preferências
```

---

## Configuração

Segredos vêm de variáveis de ambiente; nenhum valor real vive no repositório, e o Compose falha na subida nomeando a variável que faltar. O perfil de teste usa uma chave JWT obviamente fictícia, só para o contexto subir.

| Variável | Propriedade | Propósito |
| :--- | :--- | :--- |
| `JWT_SECRET` | `jwt.secret` | Chave em Base64 para validar o JWT |
| `SPRING_DATASOURCE_URL` | `spring.datasource.url` | JDBC do PostgreSQL de notificações |
| `SPRING_DATASOURCE_USERNAME` | `spring.datasource.username` | Usuário do banco |
| `SPRING_DATASOURCE_PASSWORD` | `spring.datasource.password` | Senha do banco |
| `SPRING_RABBITMQ_HOST` | `spring.rabbitmq.host` | Broker de mensagens |
| `SPRING_RABBITMQ_PORT` | `spring.rabbitmq.port` | Porta do broker (`5672`) |
| `RABBITMQ_USER` / `RABBITMQ_PASSWORD` | `spring.rabbitmq.username/password` | Credenciais do broker |
| — | `server.port` | Porta HTTP do serviço (`8083`) |
| — | `spring.rabbitmq.listener.simple.retry.*` | Retry do consumidor (3 tentativas, backoff) |

Logs incluem o correlation ID da requisição HTTP (`X-Correlation-Id`, gerado no gateway) em toda linha.

---

## Docker

Build em múltiplos estágios: Maven com JDK 21 compila e empacota o `.jar` (sem rodar testes); a imagem final é só a JRE (`eclipse-temurin:21-jre`) com o artefato, expondo a porta `8083`.

---

## Testes

- **Unitários**: preferências e notificações (`NotificationServiceTest`), consumidor (`NotificationConsumerTest`) e retenção (`NotificationRetentionSchedulerTest`).
- **Integração com Testcontainers** (`NotificationIntegrationTest`): PostgreSQL e RabbitMQ reais em Docker, cobrindo recebimento assíncrono, persistência e idempotência.

A suíte roda na CI a cada push na `main` e em todo pull request.
