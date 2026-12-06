# VOLT.FIT — Plataforma de Treinos e Progressão de Carga

Aplicação **Full-Stack mobile-first (PWA)** desenvolvida para organização de treinos de musculação, progressão científica de carga e acompanhamento de evolução física. O sistema substitui anotações manuais e planilhas genéricas por uma plataforma responsiva com **motor de progressão baseado na fórmula de Epley**, **sincronização offline-first**, **controle de acesso baseado em perfis (RBAC)**, **fluxo de aprovação de contas** e **notificações por e-mail configuráveis dinamicamente pela própria interface**.

## Sobre o Projeto

Acompanhar treinos de musculação em blocos de notas ou planilhas costuma gerar perda de histórico de cargas, dificuldade para calcular a próxima progressão de forma segura e falhas de uso em academias com sinal de internet instável.

Este projeto resolve esses problemas oferecendo:

- **Progressão orientada a dados** com motor exclusivo de **1RM (Epley)** considerando **RIR** (*Repetições em Reserva*), arredondamento por incremento real de anilhas (`1`, `2`, `2,5` e `5 kg`) e **teto de segurança de +5%** por sessão.
- **Experiência Offline-First (PWA)** que permite criar fichas, registrar séries e lançar medidas corporais sem conexão, enfileirando as operações em uma fila **FIFO** com reconciliação automática ao reconectar.
- **Governança de acessos (RBAC)** com fluxo completo de solicitação de conta, aprovação ou recusa pelo administrador, ativação/desativação de usuários e central de alertas no aplicativo.
- **Notificações por e-mail sem redeploy**, com templates HTML na identidade visual do sistema e painel administrativo para configurar destinatários e servidor SMTP real (Gmail, Outlook, Brevo) com fallback automático para **Mailpit** em desenvolvimento.
- **Arquitetura containerizada e testada**, com Docker Compose, PostgreSQL com colunas `JSONB`, migrações versionadas com **Flyway**, documentação Swagger/OpenAPI e suíte de testes automatizados.

## Principais Funcionalidades

- **Dashboard Bento (Aba Hoje):** Saudação dinâmica pelo horário, anel circular SVG animado de meta semanal, KPIs de volume acumulado em 7 dias, faixa visual dos últimos 7 dias treinados e cartão com sugestão automática da próxima ficha.
- **Fichas e Gerador Inteligente:** Criação manual de fichas com múltiplos exercícios ou geração automática configurada por objetivo (hipertrofia, força, condicionamento), nível, frequência semanal e restrições articulares (ombro, joelho e lombar).
- **HUD de Treino ao Vivo:** Referência da última sessão executada, marcação de tipos de série (`W` aquecimento, `N` normal, `D` drop-set, `F` falha), barra de progresso de séries, cronômetro total e timer de descanso flutuante (`-15s`, `+15s`, `Pular`).
- **Motor de Progressão (Epley):** Cálculo de 1RM efetivo com RIR, cálculo inverso de carga sugerida, detalhamento expansível da fórmula durante o treino e calculadora independente de zonas de carga (`90%`, `85%`, `80%`, `75%`) na aba Ajustes.
- **Agenda, Evolução e Exportação:** Calendário mensal interativo com expansão das sessões realizadas, gráfico de área SVG de evolução do 1RM Epley, gráfico de volume por sessão, registro de peso corporal e exportação completa em **CSV**.
- **PWA Instalável e Fila Offline (FIFO):** Instalável em Android, iOS e Desktop via `@angular/service-worker` e `manifest.webmanifest`. Operações feitas sem internet ficam salvas localmente e são enviadas na ordem exata assim que a conexão retorna, substituindo IDs temporários (`temp_`) pelos UUIDs reais do banco.
- **Gestão de Acessos e Painel Admin (`ADMIN`):**
  - Aprovação ou recusa de solicitações de conta (com motivo opcional) disparando e-mails automáticos para o solicitante.
  - Criação direta de usuários (`USER` ou `ADMIN`), ativação/desativação de contas e central de alertas com contador em tempo real.
- **Configuração Dinâmica de E-mail / SMTP:** Aba dedicada no Painel Admin persistida no PostgreSQL (`mail_settings`) com presets rápidos (**Gmail**, **Outlook**, **Brevo**, **Mailpit**), suporte a múltiplos destinatários de alerta e botão **Enviar Teste** síncrono.

## Arquitetura e Stack Tecnológica

```mermaid
flowchart LR
    subgraph Client["Front-end (Angular 19 PWA + Nginx)"]
        UI["Standalone Components + Signals<br/>Service Worker | Fila FIFO Offline | JWT Interceptor"]
    end

    subgraph API["Back-end (Java 21 + Spring Boot 3.4.2)"]
        SEC["Spring Security 6 + JWT<br/>RBAC (USER / ADMIN)"]
        CTRL["REST Controllers (/api)"]
        SVC["Services + Motor Epley<br/>EmailService + EmailTemplateService"]
        SEC --> CTRL --> SVC
    end

    subgraph Infra["Infraestrutura (Docker Compose)"]
        DB[("PostgreSQL 16<br/>Flyway Migrations + JSONB")]
        MAIL[("SMTP Dinâmico<br/>Gmail / Brevo / Mailpit")]
    end

    UI <-->|"HTTP/HTTPS · JSON + Bearer JWT"| SEC
    SVC <-->|"Spring Data JPA / Hibernate (validate)"| DB
    SVC -->|"Spring Mail (@Async / Teste)"| MAIL
```

### Tecnologias Utilizadas

| Camada | Tecnologias |
| ----- | ----- |
| **Back-end** | Java 21, Spring Boot 3.4.2, Spring Security 6, Spring Data JPA, Flyway, JJWT 0.12.6, Spring Mail, SpringDoc OpenAPI 2.8.5 (Swagger), Lombok |
| **Front-end** | Angular 19 (Standalone Components, Signals & View Transitions), TypeScript, Angular PWA (`@angular/service-worker`), Nginx 1.27 |
| **Banco & E-mail** | PostgreSQL 16 (colunas `JSONB` + Flyway), H2 (testes), Mailpit (SMTP local) / SMTP Externo configurável |
| **Qualidade & Infra** | JUnit 5, Mockito, AssertJ, Spring MockMvc, Docker & Docker Compose, Maven |

## Diferenciais de Segurança e Engenharia

- **Controle de Acesso (RBAC + Ownership):** Separação estrita entre rotas públicas (`/api/auth/**`), rotas de atleta (`/api/workouts/**`) e rotas administrativas (`/api/admin/**`), garantindo isolamento total dos treinos, fichas e métricas por usuário autenticado.
- **Autenticação JWT Stateless:** Senhas protegidas com `BCrypt`, emissão e validação de tokens via `JJWT 0.12.6` e bloqueio de contas inativas ou pendentes de aprovação diretamente no fluxo de autenticação.
- **Schema Versionado e Persistência Híbrida (Flyway + JSONB):** Evolução do banco controlada por migrações **Flyway** (`V1__init_schema.sql`) com Hibernate em modo `ddl-auto: validate`, combinando tabelas relacionais (usuários, solicitações, alertas e SMTP) com colunas `JSONB` para listas flexíveis de exercícios e séries.
- **Resiliência Offline-First:** Fila FIFO por usuário em `localStorage` com tratamento de erros transitórios de rede e mapeamento automático de `tempId → UUID` (ex.: criar uma ficha offline e registrar um treino nessa mesma ficha antes de reconectar).
- **Segurança no Envio de E-mails:** Escape de entradas dinâmicas com `HtmlUtils.htmlEscape` nos templates HTML, senha SMTP ocultada nas respostas da API (`@JsonIgnore` + indicador booleano `hasPassword`), envios não bloqueantes com `@Async` e fallback automático para Mailpit quando o SMTP real estiver desativado.
- **Documentação Interativa:** Swagger UI configurado com esquema `bearerAuth` e `persist-authorization: true`, permitindo testar todos os endpoints autenticados diretamente pelo navegador.

## Estrutura do Repositório

```text
.
├── docs/
│   └── images/                          # Capturas de tela para o README
├── docker-compose.yml                   # Orquestração: PostgreSQL 16, Mailpit, API e Angular/Nginx
├── voltfit-api/                         # Back-end Java 21 + Spring Boot 3.4.2
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/voltfit/api/
│       │   │   ├── config/              # SecurityConfig, JwtService, JwtAuthenticationFilter, OpenApiConfig, DataSeeder
│       │   │   ├── controller/          # AuthController, AdminController, WorkoutController
│       │   │   ├── domain/
│       │   │   │   ├── entity/          # User, AccountRequest, AppNotification, MailSettings, Routine, WorkoutSession, BodyMetric
│       │   │   │   └── enums/           # Role, RequestStatus, SetType
│       │   │   ├── dto/                 # AuthDtos, AdminDtos, WorkoutDtos (Records + Bean Validation)
│       │   │   ├── repository/          # 7 repositórios Spring Data JPA
│       │   │   └── service/             # AuthService, AdminService, WorkoutService, EmailService, EmailTemplateService
│       │   └── resources/
│       │       ├── application.yml
│       │       └── db/migration/        # V1__init_schema.sql (Flyway: JSONB + mail_settings + índices)
│       └── test/
│           ├── java/com/voltfit/api/    # Suíte de testes unitários e integração (22 testes)
│           └── resources/
│               └── application-test.yml
└── voltfit-web/                         # Front-end Angular 19 (PWA)
    ├── Dockerfile
    ├── nginx.conf                       # Proxy /api/, fallback SPA e anti-cache do Service Worker
    ├── ngsw-config.json
    ├── package.json
    ├── public/
    │   ├── manifest.webmanifest
    │   └── icons/                       # icon-192x192.png e icon-512x512.png
    └── src/app/
        ├── core/                        # Auth, Guards, JWT Interceptor, Models e Services (Offline FIFO)
        └── features/
            ├── auth/                    # Login e solicitação de conta
            ├── admin/                   # Painel Admin (Pedidos, +Novo, Contas, Alertas, E-mail/SMTP)
            └── shell/                   # AppShell PWA + Hoje, Agenda, Treinos, Evolução e Ajustes
```

## Como Executar Localmente

### Pré-requisitos

- **Docker** e **Docker Compose**
- *Opcional (para execução/testes locais fora do Docker):* **Java 21+**, **Maven 3.9+** e **Node.js 22+**

### 1. Clone o repositório

```bash
git clone https://github.com/adrianRaulDev/volt-fit.git
cd volt-fit
```

### 2. Suba toda a stack com Docker Compose

```bash
docker compose up --build -d
```

> Na inicialização, o **Flyway** aplica automaticamente a migration `V1__init_schema.sql` (criando todas as tabelas, índices e `mail_settings`), o Hibernate valida o schema (`ddl-auto: validate`) e o `DataSeeder` cria as contas padrão de demonstração.

### 3. Acesse a aplicação

| Serviço | URL | Credenciais Padrão (`dev`) |
| ----- | ----- | ----- |
| **Aplicação Web (PWA)** | `http://localhost:4200` | Admin: `admin@voltfit.app` / `admin123`<br/>Atleta: `atleta@voltfit.app` / `123456` |
| **Documentação API (Swagger)** | `http://localhost:8080/swagger-ui.html` | Use o token JWT no botão **Authorize** |
| **Mailpit (SMTP Local)** | `http://localhost:8025` | Captura e-mails locais quando SMTP real está desativado |
| **PostgreSQL 16** | `localhost:5432` | Banco `voltfit` (`voltfit` / `voltfit_secret`) |

> **Dica:** Para receber e enviar e-mails reais (ex.: Gmail com Senha de App), acesse **Painel Admin → E-mail**, informe o destinatário e os dados SMTP e valide diretamente pelo botão **Enviar Teste**.

## Testes Automatizados

O back-end conta com **22 testes automatizados** distribuídos em **2 classes** (`RbacIntegrationTest` e `WorkoutServiceEpleyTest`, usando JUnit 5, Mockito, AssertJ e Spring MockMvc com banco **H2** em memória), cobrindo autenticação JWT, RBAC, fluxo completo de solicitação/aprovação com disparo de e-mail, fórmula de Epley com RIR, arredondamento por incremento e teto de segurança de +5% — executáveis **sem necessidade de Docker**:

```bash
cd voltfit-api
mvn test
```

## Principais Endpoints da API (`/api`)

| Módulo | Método | Endpoint | Acesso |
| ----- | ----- | ----- | ----- |
| **Auth** | `POST` | `/api/auth/login` · `/api/auth/request-account` | Público |
| **Admin (Pedidos)** | `GET` / `POST` | `/api/admin/requests` · `/requests/{id}/approve` · `/requests/{id}/reject` | `ADMIN` |
| **Admin (Contas)** | `GET` / `POST` / `PATCH` | `/api/admin/users` · `/api/admin/users/{id}/toggle-active` | `ADMIN` |
| **Admin (Alertas)** | `GET` / `PATCH` | `/api/admin/notifications` · `/api/admin/notifications/read-all` | `ADMIN` |
| **E-mail / SMTP** | `GET` / `PUT` / `POST` | `/api/admin/mail-settings` · `/api/admin/mail-settings/test` | `ADMIN` |
| **Treinos (Fichas)** | `GET` / `POST` / `DELETE` | `/api/workouts/routines` · `/api/workouts/routines/{id}` | `USER`, `ADMIN` |
| **Treinos (Sessões)** | `GET` / `POST` | `/api/workouts/sessions` | `USER`, `ADMIN` |
| **Motor Epley** | `POST` | `/api/workouts/progression/epley` | `USER`, `ADMIN` |
| **Métricas & Metas** | `GET` / `POST` / `PATCH` | `/api/workouts/metrics` · `/api/workouts/weekly-goal` | `USER`, `ADMIN` |
| **Exportação** | `GET` | `/api/workouts/export/csv` | `USER`, `ADMIN` |

## Configuração para Produção

Em ambiente produtivo, forneça obrigatoriamente as variáveis de ambiente abaixo no serviço da API:

| Variável | Descrição |
| ----- | ----- |
| `DB_URL`, `DB_USER`, `DB_PASS` | Conexão JDBC e credenciais do PostgreSQL |
| `JWT_SECRET` | Chave secreta forte em Base64 (mínimo 256 bits) |
| `FRONTEND_URL` | Origem permitida no CORS e URL base dos botões nos e-mails (ex.: `https://voltfit.seudominio.com`) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Fallback SMTP padrão (também configurável dinamicamente pelo Painel Admin) |

## Capturas de Tela

| Dashboard Bento (Hoje) | HUD de Treino ao Vivo & Epley |
| :---: | :---: |
| ![Dashboard Hoje](docs/images/hoje.png) | ![Treino ao Vivo](docs/images/treino-ativo.png) |

| Evolução (1RM & Volume) | Painel Admin & Configuração SMTP |
| :---: | :---: |
| ![Evolução 1RM](docs/images/evolucao.png) | ![Painel Admin](docs/images/admin-email.png) |

## Autor

Desenvolvido por **[Adrian Raul](https://github.com/adrianRaulDev)**