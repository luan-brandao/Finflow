# Finflow — User Service

Microsserviço de identidade do Finflow: cadastro de contas, autenticação, emissão de tokens JWT, perfis de acesso (`USER`/`ADMIN`) e estado de onboarding. É o único serviço que conhece senhas — os demais só validam o token.

---

## Responsabilidades

1. **Gerenciamento de contas**: registro de novos usuários e manutenção dos dados cadastrais.
2. **Autenticação**: login com e-mail e senha (hash BCrypt) e emissão de JWT assinado, stateless, com expiração de 1 hora.
3. **Controle de acesso**: perfis `USER` e `ADMIN` restringindo rotas e operações.
4. **Onboarding**: registro de conclusão do guia de boas-vindas (`onboardingCompleted`) para o frontend personalizar o primeiro acesso.
5. **Conta demo**: quando `DEMO_SEED_ENABLED=true`, semeia na subida a conta pública de demonstração (`demo@finflow.dev`), de forma idempotente.

---

## Principais funcionalidades

- **Registro de usuários**: cadastro público com senha em hash BCrypt e validação de e-mail e nome.
- **Autenticação JWT**: token com subject (UUID do usuário), claim `role` e claim `tv` (versão do token, usada na revogação).
- **Perfil próprio (`/me`)**: buscar, atualizar e excluir a própria conta, sempre a partir do ID do token — nunca de um ID enviado pelo cliente.
- **E-mail imutável e senha protegida**: o e-mail não pode ser alterado; atualizar o perfil exige a senha atual, e a nova senha é um campo separado e opcional.
- **Revogação de tokens**: trocar a senha incrementa a versão do token no banco e invalida os tokens antigos neste serviço (ver limitação abaixo).
- **Administração**: listagem paginada de usuários, busca por ID, edição de nome e exclusão, restritos a `ADMIN`. Admin não altera e-mail nem senha de ninguém.

---

## Tecnologias

- **Java 21** e **Spring Boot 4.1.1**
- **Spring Security + BCrypt** para proteção de endpoints e hash de senhas
- **Spring Data JPA/Hibernate** e **PostgreSQL 16**
- **Flyway** para migrations versionadas
- **JJWT 0.12.6** para assinatura e validação dos tokens
- **Springdoc OpenAPI** (Swagger UI) e **Spring Boot Actuator** (health check)
- **MapStruct 1.5.5.Final** para mapeamento DTO ↔ entidade em tempo de compilação
- **Lombok 1.18.42**
- **Spring Cloud Netflix Eureka Client** para registro e descoberta
- **Maven** (wrapper incluído)

---

## Estrutura de pastas

```text
user-service/
├── Dockerfile
├── pom.xml
└── src/
    ├── main/
    │   ├── java/com/finflow/userservice/
    │   │   ├── UserServiceApplication.java    # Inicialização Spring Boot
    │   │   ├── config/                        # Segurança, OpenAPI, correlation ID, seed demo
    │   │   ├── controller/                    # Controladores REST
    │   │   ├── exception/                     # Tratamento global de erros
    │   │   ├── mapper/                        # Mapeamentos MapStruct
    │   │   ├── model/                         # Entidade User e enum Role
    │   │   ├── repository/                    # Spring Data JPA
    │   │   ├── security/                      # Filtro JWT
    │   │   ├── service/                       # Regras de negócio e tokens
    │   │   └── dto/                           # DTOs de entrada e saída
    │   └── resources/
    │       ├── application.properties
    │       ├── application-test.properties
    │       └── db/migration/                  # Migrations Flyway
    └── test/
        └── java/com/finflow/userservice/      # Unitários e integração (Testcontainers)
```

---

## Autenticação e segurança

A autenticação é **stateless**: o serviço não mantém sessões em memória.

```text
[Cliente] -> credenciais -> [AuthController] -> [JwtService] -> JWT assinado
[Cliente] -> Authorization: Bearer <JWT> -> [JwtAuthenticationFilter] -> SecurityContext
```

1. **Geração do token**: após conferir e-mail e senha contra o hash BCrypt, o `JwtService` emite o token com:
   - **Subject**: UUID do usuário
   - **Claims**: `role` (`USER`/`ADMIN`) e `tv` (versão atual do token)
   - **Assinatura**: HMAC-SHA256 (`HS256`) com chave simétrica vinda de variável de ambiente
   - **Expiração**: 1 hora
2. **Validação por filtro**: em cada rota protegida, o `JwtAuthenticationFilter` valida assinatura e expiração, confere se a claim `tv` bate com a versão gravada no banco e injeta a autenticação no `SecurityContextHolder`. Token de versão antiga é recusado com `401`.
3. **Isolamento de dados**: endpoints do próprio usuário leem o ID do token (`Authentication.getName()`), nunca de parâmetro — um usuário não acessa nem altera dados de outro UUID.
4. **Rate limiting**: login e cadastro são limitados por IP no API Gateway (10 requisições/minuto, `429` acima disso), antes de a requisição chegar aqui.

**Limitação conhecida da revogação**: a conferência de `tv` acontece neste serviço, que tem a tabela de usuários. Finance e Notification validam apenas assinatura e expiração, então um token antigo continua aceito neles até expirar (no máximo 1 hora). Propagar a revogação por evento é o próximo passo natural.

---

## Modelo de dados

Entidade `User` (tabela `users`):

| Propriedade | Tipo Java | Coluna | Detalhes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `id` (PK) | Gerado pela aplicação (`@PrePersist`) |
| `name` | `String` | `name` | Nome de exibição |
| `email` | `String` | `email` (unique) | Imutável após o cadastro |
| `password` | `String` | `password` | Hash BCrypt, nunca exposto nas respostas |
| `role` | `Role` | `role` | `USER` ou `ADMIN` |
| `onboardingCompleted` | `boolean` | `onboarding_completed` | Começa `false` |
| `tokenVersion` | `int` | `token_version` | Incrementado a cada troca de senha |
| `created` | `LocalDateTime` | `created` | `@CreationTimestamp` |
| `updated` | `LocalDateTime` | `updated` | `@UpdateTimestamp` |

### Migrations (Flyway)

Schema versionado em SQL, com Hibernate em `ddl-auto=validate` — o banco precisa bater com a entidade, nada é criado por mágica.

- **`V1__create_users_table.sql`**: tabela `users`, PK em UUID, constraint única de e-mail (`uk_users_email`) e check de role (`chk_users_role`).
- **`V2__add_onboarding_completed_to_users.sql`**: coluna `onboarding_completed`, padrão `FALSE`.
- **`V3__add_token_version_to_users.sql`**: coluna `token_version`, padrão `0`, para revogação de tokens.

---

## Endpoints

Documentação interativa completa no Swagger UI: `http://localhost:8080/swagger-ui.html` (botão **Authorize** com o token bearer para chamar rotas protegidas). Health check em `GET /actuator/health`.

### Autenticação (`/api/auth`)

**Criar conta** — `POST /api/auth/register` (público)

```json
{
  "name": "Luan Brandão",
  "email": "luan@finflow.com",
  "password": "senha_segura_aqui"
}
```

Resposta: `201 Created` com os dados do usuário, sem a senha.

**Login** — `POST /api/auth/login` (público)

```json
{
  "email": "luan@finflow.com",
  "password": "senha_segura_aqui"
}
```

Resposta: `200 OK` com `{ "token": "<JWT>", "type": "Bearer" }`.

### Usuários (`/api/users`, requer JWT)

- `GET /api/users/me` — dados do usuário autenticado.
- `PUT /api/users/me` — atualiza nome e, opcionalmente, a senha. Exige a senha atual; o e-mail não é alterável e nem faz parte do DTO:

  ```json
  {
    "name": "Luan Brandão",
    "currentPassword": "senha_atual",
    "newPassword": "nova_senha_opcional"
  }
  ```

  Senha atual incorreta responde `401`. Ao trocar a senha, os tokens antigos são revogados neste serviço.
- `PUT /api/users/me/onboarding` — marca o onboarding como concluído e retorna o perfil.
- `DELETE /api/users/me` — exclui a própria conta (`204 No Content`).
- `GET /api/users` — lista paginada de usuários (somente `ADMIN`; aceita `?page=0&size=10&sort=name`).
- `GET /api/users/{id}`, `PUT /api/users/{id}` (somente nome) e `DELETE /api/users/{id}` — administração (somente `ADMIN`).

---

## Configuração

Segredos vêm de variáveis de ambiente — nenhum valor real vive no repositório, e o Docker Compose falha na subida nomeando a variável que faltar.

| Variável | Propriedade | Propósito |
| :--- | :--- | :--- |
| `JWT_SECRET` | `jwt.secret` | Chave simétrica em Base64 para assinar/validar o JWT |
| `SPRING_DATASOURCE_URL` | `spring.datasource.url` | JDBC do PostgreSQL de usuários |
| `SPRING_DATASOURCE_USERNAME` | `spring.datasource.username` | Usuário do banco |
| `SPRING_DATASOURCE_PASSWORD` | `spring.datasource.password` | Senha do banco |
| `DEMO_SEED_ENABLED` | `finflow.demo.seed.enabled` | Liga a conta demo semeada (padrão `false` fora do Compose local) |
| — | `server.port` | Porta HTTP do serviço (`8080`) |
| — | `spring.jpa.hibernate.ddl-auto` | `validate`: schema é responsabilidade do Flyway |

O perfil de teste usa uma chave JWT obviamente fictícia, só para os testes subirem o contexto.

Logs incluem o correlation ID da requisição (`X-Correlation-Id`, gerado no gateway) em toda linha, para rastrear a chamada entre serviços.

---

## Integrações

- **Eureka Server**: o serviço se registra no catálogo (`eureka.client.service-url.defaultZone`) para ser descoberto pelo gateway pelo nome lógico.
- **API Gateway**: roteia `/api/auth/**` e `/api/users/**` para cá e aplica CORS, rate limiting e correlation ID. O gateway **não** valida JWT — quem valida é este serviço, em cada requisição.
- **PostgreSQL**: banco próprio de usuários; nenhum outro serviço acessa essas tabelas.

---

## Docker

Build em múltiplos estágios: Maven com JDK 21 compila e empacota o `.jar` (sem rodar testes), e a imagem final é só a JRE (`eclipse-temurin:21-jre`) com o artefato, expondo a porta `8080`.

---

## Testes

- **Unitários** (`UserServiceTest`): regras de negócio com mocks Mockito — registro duplicado, login, atualização com senha atual certa/errada, revogação por versão de token, onboarding.
- **Integração com Testcontainers** (PostgreSQL real em Docker):
  - `UserControllerIntegrationTest`: HTTP via MockMvc contra o Spring Security real — JWT, roles, onboarding, e-mail imutável.
  - `UserServiceIntegrationTest`: regras persistindo no banco real.
  - `UserRepositoryIntegrationTest`: consultas do repositório contra o banco real.

A suíte roda na CI a cada push na `main` e em todo pull request.
