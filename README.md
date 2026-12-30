# Finflow — Controle Financeiro Pessoal

[![CI](https://github.com/luan-brandao/Finflow/actions/workflows/ci.yml/badge.svg)](https://github.com/luan-brandao/Finflow/actions/workflows/ci.yml)

**[▶ Acessar a demo ao vivo](https://finflow-app.tail1b14da.ts.net)** — entre com `demo@finflow.dev` / `demo1234` ou crie sua conta.

Sistema de controle financeiro pessoal construído em microsserviços Java 21/Spring Boot com frontend React + TypeScript. Permite registrar receitas e despesas, organizar categorias e orçamentos, acompanhar cartões de crédito e faturas, definir metas de poupança e receber notificações geradas a partir de eventos financeiros.

Este é um projeto de portfólio: o domínio é simples de propósito, para a complexidade ficar onde interessa — arquitetura distribuída, segurança, mensageria, testes e entrega contínua. As decisões e os trade-offs estão explicados em [Decisões de arquitetura](#decisões-de-arquitetura).

## Rodando localmente

Pré-requisitos: **Git** e **Docker** (com Docker Compose). Nada mais — nem Java, nem Node.

```bash
git clone https://github.com/luan-brandao/Finflow.git
cd Finflow
cp .env.example .env
docker compose up --build
```

Antes de subir, edite o `.env` e preencha os valores locais: gere a chave JWT com `openssl rand -base64 32` e defina as senhas do PostgreSQL e do RabbitMQ. O `.env` contém segredos e nunca é commitado; sem ele, o Compose falha na hora nomeando a variável que falta.

Com tudo no ar, abra **http://localhost:3000** e entre com a conta demo, que já vem com dados de exemplo do mês atual:

| E-mail | Senha |
| --- | --- |
| `demo@finflow.dev` | `demo1234` |

A conta demo é semeada na subida quando `DEMO_SEED_ENABLED=true` (padrão no Compose local). Para desativar, defina `DEMO_SEED_ENABLED=false` no `.env`.

Para desenvolver o frontend com hot reload, rode `cd frontend && npm install && npm run dev` (Node 22+) em vez do serviço `frontend` do Compose.

## Produção

O modo produção usa um arquivo de override por cima do Compose principal:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Nesse modo:

- Só frontend (`127.0.0.1:3000`) e API gateway (`127.0.0.1:8081`) escutam na máquina. Bancos, RabbitMQ, Eureka e os serviços internos não publicam porta; quem expõe para a internet é um proxy reverso com HTTPS na frente do frontend, que repassa `/api` para o gateway na rede interna.
- Os serviços Java rodam com o perfil `prod`: logs dos frameworks em `WARN`, Swagger desligado, Actuator expondo apenas `health` sem detalhes e respostas de erro sem mensagem interna.
- Cada container tem limite de memória e rotação de log (3 arquivos de 10 MB).

Variáveis obrigatórias no `.env` do servidor (veja `.env.example`): `JWT_SECRET`, `POSTGRES_PASSWORD`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD` e `CORS_ALLOWED_ORIGINS` com o domínio público do site. `VITE_API_URL` fica vazia: o frontend chama a API na mesma origem e o Nginx repassa para o gateway, sem CORS entre domínios. Só defina `VITE_API_URL` se a API morar em outro endereço; o valor é embutido no build, então trocar exige rebuild.

A conta demo (`demo@finflow.dev`) nasce ligada via `DEMO_SEED_ENABLED` e o cadastro público fica aberto, com rate limit no login e no cadastro. Não há conta admin semeada: para criar a sua, cadastre-se normalmente e promova o usuário a `ADMIN` pelo acesso interno ao banco do servidor, sem publicar a porta do PostgreSQL.

### Self-host com Tailscale Funnel

A demo pública roda na máquina do autor, sem custo de hospedagem: o Compose de produção sobe localmente e o [Tailscale Funnel](https://tailscale.com/kb/1223/funnel) expõe o frontend com HTTPS em um endereço `*.ts.net`, sem abrir porta no roteador e sem mostrar o IP de casa. O rate limit de login e cadastro usa o IP real do visitante via `X-Forwarded-For`, aceito apenas quando a chamada vem da rede interna.

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
sudo tailscale funnel --bg 3000
```

Com `CORS_ALLOWED_ORIGINS` apontando para o endereço público e os containers com `restart: unless-stopped`, o site volta sozinho depois de reiniciar a máquina.

### Backup e restauração

```bash
./scripts/backup.sh
./scripts/restore.sh <timestamp>
```

O backup despeja os três bancos (`finflow_users`, `finflow_finance`, `finflow_notifications`) em `backups/` com data e hora, e apaga arquivos com mais de 14 dias. A restauração pede confirmação e sobrescreve os dados atuais dos três bancos. Exemplo de agendamento diário no cron do servidor:

```cron
0 3 * * * cd /opt/finflow && ./scripts/backup.sh >> backups/backup.log 2>&1
```

Para atualizar: `git pull` e o mesmo comando de subida com `--build`. Os volumes dos bancos são preservados.

## Arquitetura

```mermaid
flowchart LR
    FE[Frontend<br/>React + TypeScript<br/>:3000] --> GW[API Gateway<br/>:8081]
    GW --> US[User Service<br/>:8080]
    GW --> FS[Finance Service<br/>:8082]
    GW --> NS[Notification Service<br/>:8083]
    FS -- eventos --> MQ[(RabbitMQ)]
    MQ --> NS
    US --> DB1[(PostgreSQL<br/>usuários)]
    FS --> DB2[(PostgreSQL<br/>finanças)]
    NS --> DB3[(PostgreSQL<br/>notificações)]
    GW -. descobre serviços .-> EU[Eureka Server<br/>:8761]
```

| Serviço | Responsabilidade |
| --- | --- |
| [API Gateway](./api-gateway/README.md) | Ponto de entrada único: roteamento via Eureka, CORS, rate limiting nas rotas de autenticação e correlation ID |
| [User Service](./user-service/README.md) | Identidade e autenticação: cadastro, login, JWT, BCrypt, perfis `USER`/`ADMIN` |
| [Finance Service](./finance-service/README.md) | Núcleo financeiro: transações, categorias, orçamentos, cartões, faturas, metas e dashboard |
| [Notification Service](./notification-service/README.md) | Consome eventos do RabbitMQ e gera notificações conforme as preferências do usuário |
| [Eureka Server](./eureka-server/README.md) | Service discovery: registro e localização das instâncias |
| Frontend | Interface React servida por Nginx no Compose (build Vite em estágio separado) |

A comunicação síncrona passa pelo gateway, que resolve o nome lógico do serviço (`lb://FINANCE-SERVICE`) pelo Eureka. A comunicação entre serviços de negócio é assíncrona: quando algo relevante acontece — meta atingida, fatura vencendo, orçamento estourado — o Finance Service publica um evento numa exchange topic do RabbitMQ e o Notification Service consome e persiste o alerta.

Cada serviço de negócio tem seu próprio banco PostgreSQL. No Compose local são dois containers: um para usuários e outro hospedando os bancos de finanças e notificações, separados — nenhum serviço acessa a tabela do outro.

## Documentação das APIs

Cada serviço de negócio expõe sua documentação OpenAPI com Swagger UI. Com o sistema no ar:

| Serviço | Swagger UI |
| --- | --- |
| User Service | http://localhost:8080/swagger-ui.html |
| Finance Service | http://localhost:8082/swagger-ui.html |
| Notification Service | http://localhost:8083/swagger-ui.html |

Para chamar endpoints protegidos pela interface, faça login, copie o token e use o botão **Authorize** com o esquema bearer.

Todos os serviços também expõem `GET /actuator/health` (apenas `health` em produção, sem detalhes internos), que é o endpoint consultado por monitoramento e orquestradores para saber se o serviço está de pé.

## Decisões de arquitetura

**Por que microsserviços num sistema de finanças pessoais?**
Para um produto real, eu não começaria assim: um monolito modular seria mais simples de operar, mais barato e suficiente por muito tempo. A escolha aqui foi deliberada como exercício de arquitetura distribuída — praticar service discovery, comunicação assíncrona, isolamento de dados e os problemas que vêm junto, num domínio que eu domino. Saber quando *não* usar microsserviços faz parte do aprendizado.

**Banco de dados por serviço.**
Cada serviço tem seu próprio banco PostgreSQL e ninguém acessa a tabela do outro. O custo é não ter JOIN entre contextos nem transação distribuída; o ganho é autonomia para evoluir schema e escalar cada parte separadamente. A consistência entre serviços é eventual, via eventos.

**Eventos idempotentes, com retry e DLQ.**
Cada evento publicado carrega um `eventId` único, e o Notification Service persiste esse ID com constraint de unicidade: se o RabbitMQ reentregar a mesma mensagem — o que acontece em qualquer sistema real — o consumo duplicado é detectado e ignorado, em vez de gerar notificação repetida. Se o processamento falhar, o consumidor tenta de novo com espera crescente (backoff) e, persistindo a falha, a mensagem vai para uma dead letter queue (`finflow.notifications.dlq`) em vez de sumir — fica guardada para inspeção e reprocessamento.

**JWT validado em cada serviço.**
O gateway apenas roteia; quem valida a assinatura e a expiração do token é cada serviço, com a mesma chave compartilhada via variável de ambiente. Assim, nenhum serviço confia cegamente no tráfego interno. Além disso, os endpoints nunca confiam só no ID da URL: toda operação confere se o recurso pertence ao usuário do token, o que evita acesso cruzado entre contas (IDOR).

**Conta endurecida.**
O e-mail da conta é imutável, e trocar a senha exige a senha atual — um token vazado ou um computador desbloqueado não vira tomada definitiva da conta. Ao trocar a senha, os tokens antigos são revogados no User Service por uma versão de token embutida no JWT. Limitação conhecida: Finance e Notification ainda aceitam um token antigo até ele expirar (no máximo 1 hora), porque não têm acesso à tabela de usuários; propagar a revogação por evento é o próximo passo natural. As rotas de login e cadastro também têm rate limiting por IP no gateway (10 requisições por minuto), respondendo `429` acima disso.

**Logs rastreáveis entre serviços.**
O gateway gera um correlation ID por requisição (`X-Correlation-Id`), propaga para o serviço de destino e devolve na resposta. Gateway e serviços de negócio imprimem esse ID em toda linha de log, então dá para seguir uma requisição atravessando o sistema inteiro — e quem reporta um problema pode citar o ID da resposta.

**Segredos fora do repositório.**
Nenhuma senha ou chave real vive no código. Tudo vem de variáveis de ambiente, o Compose falha rápido se alguma estiver faltando, e o repositório traz apenas um `.env.example` com valores fictícios óbvios.

**Conta demo atrás de flag.**
Os dados de demonstração são semeados por código, só quando `DEMO_SEED_ENABLED=true`, com datas calculadas na subida — o dashboard demo sempre mostra o mês atual. Nada de dado fictício em migration, que existiria em qualquer ambiente para sempre.

**Listagens paginadas onde crescem.**
Transações e notificações, que crescem sem limite, respondem paginadas (`?page=0&size=20`, com metadados de página). Categorias, cartões e metas são naturalmente poucos por usuário e continuam em lista simples — paginar tudo seria complexidade sem benefício.

## Testes e CI

O backend tem cerca de 100 testes: unitários com Mockito para as regras de negócio e de integração com **Testcontainers**, que sobem PostgreSQL e RabbitMQ reais em Docker durante a execução — sem mock de banco onde o comportamento do banco importa.

A [CI no GitHub Actions](https://github.com/luan-brandao/Finflow/actions) roda a cada push na `main` e em todo pull request: os cinco serviços Java em paralelo (`./mvnw -B verify`, incluindo os testes com Testcontainers) e o frontend (`npm ci`, lint e build).

## Stack

- **Backend:** Java 21, Spring Boot 4.1.1, Spring Security + JWT (JJWT), Spring Cloud Gateway, Netflix Eureka, Springdoc OpenAPI, Actuator, MapStruct, Lombok
- **Dados e mensageria:** PostgreSQL 16, Flyway, RabbitMQ 3
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router
- **Infraestrutura:** Docker e Docker Compose, Nginx, GitHub Actions

## Estrutura do repositório

```text
Finflow/
├── api-gateway/            # Gateway de roteamento, CORS e rate limiting
├── eureka-server/          # Service discovery
├── user-service/           # Identidade e autenticação
├── finance-service/        # Núcleo financeiro
├── notification-service/   # Notificações orientadas a eventos
├── frontend/               # React + TypeScript (Dockerfile + Nginx)
├── docker-compose.yml      # Sobe o sistema inteiro
├── docker-compose.prod.yml # Override de produção: portas internas fechadas e limites
├── scripts/                # Backup e restauração dos bancos
└── .env.example            # Modelo das variáveis de ambiente
```

## Próximos passos

- Login com Google (OAuth 2.0), recuperação de senha e verificação por e-mail
- Propagar a revogação de tokens para Finance e Notification

## Licença

Distribuído sob a licença [MIT](./LICENSE).
