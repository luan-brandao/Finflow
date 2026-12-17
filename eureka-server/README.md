# Finflow — Eureka Server

Servidor de registro e descoberta de serviços (service discovery) do Finflow, baseado no Netflix Eureka. É a lista telefônica do sistema: cada instância se registra ao subir, anuncia endereço e porta, e quem precisa chamar outro serviço pergunta aqui em vez de conhecer IP fixo.

---

## Para que serve

Em containers, endereço e porta de instância mudam a cada restart ou deploy. Sem descoberta, cada serviço precisaria de endereço fixo configurado na mão — e qualquer mudança quebraria o sistema.

Com o Eureka:

- **Registro automático**: user, finance, notification e gateway se registram ao subir e renovam o registro com heartbeat.
- **Comunicação por nome lógico**: o gateway roteia para `lb://FINANCE-SERVICE`; o Eureka resolve para uma instância real.
- **Catálogo vivo**: instância que para de responder sai do catálogo, e o gateway passa a encaminhar só para as que estão de pé. Subir uma segunda instância de um serviço não exige mudar configuração de ninguém.

---

## Fluxo

```text
  USER-SERVICE      FINANCE-SERVICE     NOTIFICATION-SERVICE
       │                   │                       │
       └───────── registram-se (heartbeat) ────────┘
                           ▼
                    ┌──────────────┐
                    │ EUREKA SERVER│  catálogo de instâncias
                    └──────▲───────┘
                           │ consulta o catálogo
                    ┌──────┴───────┐
                    │ API GATEWAY  │  resolve lb:// e balanceia
                    └──────────────┘
```

---

## Serviços registrados

| Nome lógico | Serviço | Porta padrão |
| :--- | :--- | :--- |
| `USER-SERVICE` | Identidade e autenticação | `8080` |
| `FINANCE-SERVICE` | Núcleo financeiro | `8082` |
| `NOTIFICATION-SERVICE` | Notificações por eventos | `8083` |
| `API-GATEWAY` | Entrada única e roteamento | `8081` |

O painel do Eureka, com o catálogo ao vivo, fica em `http://localhost:8761` com o sistema no ar. Health check em `GET /actuator/health`.

---

## Tecnologias

- **Java 21** e **Spring Boot 4.1.1**
- **Spring Cloud Netflix Eureka Server** (Spring Cloud 2025.1.3)
- **Spring Boot Actuator** (health check)
- **Maven** (wrapper incluído)

---

## Configuração

O `application.properties` é enxuto e desliga o comportamento de cliente para o próprio servidor:

```properties
spring.application.name=eureka-server
server.port=8761
eureka.client.register-with-eureka=false
eureka.client.fetch-registry=false
```

- **`server.port=8761`**: porta padrão do Eureka.
- **`register-with-eureka=false`**: o servidor não se registra no próprio catálogo.
- **`fetch-registry=false`**: o servidor não baixa o catálogo de si mesmo.

Os clientes apontam para cá com `eureka.client.service-url.defaultZone=http://eureka-server:8761/eureka` (nome do container na rede do Compose).

**Instância única**: roda um Eureka só, sem replicação entre pares. Para o tamanho atual do projeto é suficiente; em produção com alta disponibilidade, o desenho seria um cluster de Eurekas replicando o catálogo entre si.

---

## Docker

Build em múltiplos estágios: Maven com JDK 21 compila e empacota o `.jar` (sem rodar testes); a imagem final é só a JRE (`eclipse-temurin:21-jre`) com o artefato, expondo a porta `8761`.

No Compose, ele sobe antes dos serviços de negócio, que dependem do catálogo para se registrar. Registro e propagação levam alguns segundos: logo após uma subida do zero, o gateway pode responder `500` até enxergar as instâncias — comportamento esperado do discovery, não erro de código.

---

## Testes

Apenas o teste de sanidade de contexto (`EurekaServerApplicationTests`), garantindo que a aplicação sobe com as dependências básicas. Não há regra de negócio aqui para testar além disso; o comportamento de descoberta é exercitado na prática a cada subida do sistema e pelos testes de integração dos demais serviços.

---

## Estrutura do projeto

```text
eureka-server/
├── Dockerfile
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/finflow/eurekaserver/
    │   │   └── EurekaServerApplication.java    # @EnableEurekaServer
    │   └── resources/
    │       └── application.properties
    └── test/
        └── java/com/finflow/eurekaserver/
            └── EurekaServerApplicationTests.java
```