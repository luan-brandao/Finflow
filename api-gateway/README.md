# Finflow — API Gateway

Ponto de entrada único do Finflow: todas as chamadas do frontend chegam aqui, na porta `8081`, e são roteadas para o microsserviço certo. Além de rotear, o gateway concentra as políticas de borda — CORS, rate limiting nas rotas de autenticação e correlation ID para rastrear requisições entre serviços.

---

## Responsabilidades

1. **Ponto único de entrada**: o cliente conhece um endereço só; a topologia interna fica escondida atrás dele.
2. **Roteamento dinâmico**: cada caminho `/api/...` é encaminhado ao serviço dono daquele recurso.
3. **Descoberta e balanceamento**: destinos são nomes lógicos (`lb://FINANCE-SERVICE`) resolvidos pelo Eureka, sem IP nem porta fixos na configuração.
4. **CORS global**: origens permitidas configuráveis por ambiente.
5. **Rate limiting**: login e cadastro limitados por IP, barrando força bruta antes de chegar ao User Service.
6. **Correlation ID**: gera ou reaproveita o `X-Correlation-Id` de cada requisição e propaga para o serviço de destino.

---

## Fluxo de uma requisição

```text
Frontend (http://localhost:3000)
        │  GET /api/transactions
        ▼
┌──────────────┐  CORS · rate limit (auth) · correlation ID
│ API GATEWAY  │  resolve "FINANCE-SERVICE" no Eureka (lb://)
└──────┬───────┘
       ▼
┌──────────────┐
│ FINANCE-SERV │  valida o JWT localmente e executa a regra de negócio
└──────────────┘
```

---

## Rotas

Roteamento declarativo em `application.properties`, tudo sob `/api/` e com destino `lb://` (load balancing via Eureka):

| Rota (`id`) | Caminho | Destino |
| :--- | :--- | :--- |
| `user-service` | `/api/users/**` | `USER-SERVICE` |
| `user-service-auth` | `/api/auth/**` | `USER-SERVICE` |
| `finance-service` | `/api/categories/**` | `FINANCE-SERVICE` |
| `finance-service-transactions` | `/api/transactions/**` | `FINANCE-SERVICE` |
| `finance-service-dashboard` | `/api/dashboard/**` | `FINANCE-SERVICE` |
| `finance-service-cards` | `/api/cards/**` | `FINANCE-SERVICE` |
| `finance-service-monthly-income` | `/api/monthly-income/**` | `FINANCE-SERVICE` |
| `finance-service-goals` | `/api/goals/**` | `FINANCE-SERVICE` |
| `notification-service` | `/api/notifications/**` | `NOTIFICATION-SERVICE` |

`/api/cards/**` cobre também as faturas, que vivem em `/api/cards/{cardId}/invoices`.

---

## Eureka e load balancing (`lb://`)

Nenhum endereço de serviço é fixo na configuração. Ao receber a requisição, o gateway lê o destino da rota (`lb://FINANCE-SERVICE`), consulta o catálogo do Eureka pelas instâncias registradas com aquele nome lógico e encaminha para uma delas com o Spring Cloud LoadBalancer. Subir uma segunda instância de um serviço não exige mudar configuração do gateway.

---

## Segurança: o que o gateway faz e o que não faz

**O gateway não valida JWT.** Ele não decodifica token, não autentica e não autoriza rotas. Quem valida assinatura e expiração é cada microsserviço de negócio, com seu próprio filtro de segurança — assim nenhum serviço confia cegamente no tráfego interno, e chamar um serviço direto (sem passar pelo gateway) não pula a autenticação.

O que o gateway faz na borda:

- **Rate limiting nas rotas de autenticação**: `POST /api/auth/login` e `POST /api/auth/register` aceitam até **10 requisições por IP por minuto** (configurável). Acima disso, responde `429 Too Many Requests` com `Retry-After`, sem deixar a requisição chegar ao User Service. É a defesa contra força bruta de senha e cadastro em massa.
  - *Limitação conhecida*: a contagem é em memória, por instância do gateway. Com uma instância (o deploy planejado) funciona; com várias réplicas, cada uma contaria separado e o próximo passo seria um contador compartilhado (ex.: Redis).
- **CORS**: origens permitidas vêm da variável `CORS_ALLOWED_ORIGINS` (separadas por vírgula; padrão local `http://localhost:3000`). Métodos `GET`, `POST`, `PUT`, `DELETE` e `OPTIONS`, cabeçalhos liberados para o `Authorization` passar, credenciais habilitadas. Origem fora da lista é bloqueada pelo navegador — comportamento esperado, não bug.
- **Correlation ID**: se a requisição traz `X-Correlation-Id`, ele é reaproveitado; senão, o gateway gera um UUID. O ID é injetado na requisição encaminhada, devolvido no cabeçalho da resposta e impresso em toda linha de log do gateway e dos serviços de negócio — dá para seguir uma chamada atravessando o sistema inteiro.

---

## Tecnologias

- **Java 21** e **Spring Boot 4.1.1**
- **Spring Cloud Gateway Server WebMVC** (sobre Tomcat/Servlet, não WebFlux)
- **Spring Cloud Netflix Eureka Client** + LoadBalancer
- **Spring Boot Actuator** (health check)
- **Maven** (wrapper incluído)

---

## Configuração

| Propriedade / variável | Propósito |
| :--- | :--- |
| `server.port=8081` | Porta de entrada do gateway |
| `spring.cloud.gateway.server.webmvc.routes` | Rotas declarativas (caminho → `lb://SERVIÇO`) |
| `eureka.client.service-url.defaultZone` | Endereço do Eureka Server |
| `CORS_ALLOWED_ORIGINS` | Origens CORS permitidas, separadas por vírgula |
| `finflow.rate-limit.auth.max-requests` | Tentativas de auth por IP na janela (padrão `10`) |
| `finflow.rate-limit.auth.window-seconds` | Janela do rate limiting em segundos (padrão `60`) |

Health check em `GET /actuator/health` (apenas `health` e `info` expostos).

---

## Docker

Build em múltiplos estágios: Maven com JDK 21 compila e empacota o `.jar` (sem rodar testes); a imagem final é só a JRE (`eclipse-temurin:21-jre`) com o artefato, expondo a porta `8081`.

---

## Estrutura do projeto

```text
api-gateway/
├── Dockerfile
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/finflow/apigateway/
    │   │   ├── ApiGatewayApplication.java
    │   │   └── config/
    │   │       ├── CorsConfig.java            # CORS global por ambiente
    │   │       ├── AuthRateLimitFilter.java   # Rate limiting de login/cadastro
    │   │       └── CorrelationIdFilter.java   # X-Correlation-Id ponta a ponta
    │   └── resources/
    │       └── application.properties         # Rotas, Eureka, limites
    └── test/                                  # Teste de contexto
```
