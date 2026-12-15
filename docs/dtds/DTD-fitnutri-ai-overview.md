---
title: "DTD — FitNutri AI (Overview / Arquitetura Cross-Cutting)"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead (a definir)"
source_ptd: "docs/ptds/PTD-fitnutri-ai-overview.md"
source_prd: "docs/prds/PRD-fitnutri-ai-overview.md"
stakeholders: ["Produto", "Engenharia", "Design", "Marketing/Growth", "Jurídico/LGPD", "Suporte/Operações", "Segurança"]
---

# DTD — FitNutri AI (Overview / Arquitetura Cross-Cutting)

## 1. Resumo

Este DTD detalha a implementação **cross-cutting** (base compartilhada) do FitNutri AI no MVP, conforme PTD overview. Escopo: estrutura do monorepo Turborepo+Bun, esqueleto de `apps/web` (React+Vite+Tailwind) e `apps/api` (NestJS modular), convenções de contrato REST `/api/v1` + OpenAPI, modelo de dados base em PostgreSQL (Supabase) com Prisma + migrations versionadas, autenticação Supabase Auth + RBAC NestJS + RLS Postgres, padrão de jobs/outbox assíncrono no Postgres (IA/webhooks/notifications), tratamento de erros padronizado, observabilidade (pino + métricas + OpenTelemetry) e padrões de segurança/LGPD/auditoria.

**Resultado técnico esperado:** base implementável que permita aos DTDs filhos (conta, planos-IA, execução, billing, engajamento-admin) plugar módulos/rotas/tabelas sem redefinir fundações.

**Fora de escopo (neste DTD):** UI detalhada por tela, prompts/guardrails específicos da IA, regras comerciais finais de gateway, schemas completos de anamnese/plano/conteúdo, integrações wearables/marketplace/teleconsulta, mobile nativo.

## 2. Referências e rastreabilidade

- **PTD fonte:** `docs/ptds/PTD-fitnutri-ai-overview.md` (v0.1)
- **PRD fonte:** `docs/prds/PRD-fitnutri-ai-overview.md` (v0.1)
- **Stack:** `docs/stack-decisions.md` (v0.1)
- **Itens cobertos (PTD):** OT-001..OT-007, §4–§13 (arquitetura, modelo, contratos, NFRs, segurança, observabilidade, rollout, testes).
- **Itens cobertos (PRD):** O1–O4, J1–J5, §4/§4.1 (capacidades/dependências), §5 (arquitetura alto nível), §6 (requisitos globais), §7 (roadmap MVP), §8 R-001..R-005.
- **Pré-respostas Q&A incorporadas:** A-001..A-008 (fornecidas na tarefa).

### 2.1 Assunções e questões em aberto

- **A-001 (Assunção, escopo):** DTD overview é referência cross-cutting; detalhamento exaustivo por capacidade fica nos DTDs filhos.
- **A-002 (Assunção, stack):** Turborepo+Bun, `apps/web` (React+Vite+Tailwind), `apps/api` (NestJS modular), Postgres Supabase, Supabase Storage, TypeScript E2E.
- **A-003 (Assunção, auth):** Supabase Auth (e-mail/senha + Google/Apple) + RBAC NestJS + RLS Postgres (defesa em profundidade). MFA fora do MVP.
- **A-004 (Assunção, API/jobs):** REST JSON `/api/v1` + OpenAPI; jobs/outbox em Postgres no MVP.
- **A-005 (Assunção, ORM):** Prisma como ORM padrão (tipagem forte, migrations versionadas, bom suporte Postgres). Alternativa: Drizzle. Decisão final confirmada no primeiro DTD filho que tocar schema (Q-007 PTD).
- **A-006 (Assunção, integrações):** LLM externo via adapter async (job+status) e billing via adapter+webhooks idempotentes.
- **A-007 (Assunção, codebase):** Sem codebase existente; este DTD propõe estrutura base de monorepo/paths/módulos.
- **A-008 (Assunção, observabilidade):** Logs pino (JSON) + métricas + OpenTelemetry tracing; erro padrão `{ code, message, details, traceId }`.
- **A-009 (Assunção, mobile):** Canal mobile MVP via web responsiva/PWA-first; API canal-agnóstica (PTD A-011).
- **A-010 (Assunção, jobs runtime):** Worker de jobs roda dentro do processo `apps/api` (scheduler NestJS + poll DB) no MVP; sem broker externo. Evolução para worker separado/BullMQ se throughput exigir (PTD A-012, RT-007).
- **A-011 (Assunção, IDs):** IDs primários UUID (`gen_random_uuid()`); datas em `timestamptz` UTC.
- **A-012 (Assunção, paginação):** Cursor-based por padrão (`cursor`, `limit`), ordenação determinística (`created_at`, `id`).
- **Q-001:** Gateway de pagamento definitivo (Stripe/Pagar.me/Mercado Pago) — impacta adapter/assinatura webhook.
- **Q-002:** Provedor LLM e política de retenção/residência de dados — impacta adapter/redaction.
- **Q-003:** ORM final Prisma vs Drizzle (recomendado Prisma).
- **Q-004:** Estratégia mobile (PWA vs wrapper Capacitor/Expo vs nativo).
- **Q-005:** Deploy/CI-CD e stack de observabilidade gerenciada.
- **Q-006:** Faixa etária/menores de 18 (impacta fluxo de consentimento).
- **Q-007:** Política jurídica de reembolso/cancelamento/retenção LGPD.

## 3. Escopo detalhado

### 3.1 Incluído

- Estrutura base do monorepo (Turborepo/Bun) com `apps/web`, `apps/api`, `packages/shared`, `supabase/`.
- Convenções transversais: TypeScript strict, env config, lint/format, scripts de dev/build/test.
- Esqueleto NestJS modular: app bootstrap, config, validation, auth guard, RBAC, exception filter, correlation/trace, health.
- Contrato REST `/api/v1`, envelope de erro, paginação, idempotência, OpenAPI.
- Modelo de dados cross-cutting (Prisma schema + migrations SQL): users/profiles/consents/professional_links, audit_logs, domain_outbox, job_runs, payment_events (mínimo base) e convenções para tabelas filhas.
- Padrão Supabase Auth (JWT) + RBAC NestJS + RLS Postgres (defesa em profundidade).
- Padrão de integrações por adapter: LLM, pagamento, push, e-mail, storage.
- Padrão assíncrono: outbox + jobs no Postgres, polling de status, retries/idempotência.
- Observabilidade: pino logs, métricas, OpenTelemetry tracing, alertas mínimos.
- Plano de rollout/migração/rollback e plano de testes base.

### 3.2 Excluído / adiado

- Implementação funcional completa dos módulos de negócio (apenas contratos/esqueletos base).
- Schemas detalhados de `anamnese_responses.answers_json`, `plans.content_structured`, catálogo de exercícios/receitas, métricas de progresso (DTDs filhos).
- Prompt engineering, avaliação de qualidade do LLM, moderação avançada.
- UI visual final/design system completo (apenas fundação Tailwind/app shell).
- Fila externa, microserviços, multi-região.
- Automação completa de DSR LGPD (export/delete) — definir fluxo técnico mínimo e backlog operacional.

## 4. Visão de implementação

### 4.1 Componentes/módulos impactados

| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo (propostos) |
|---|---|---|---|
| Monorepo raiz | novo | Orquestração workspaces/scripts/cache | `package.json`, `turbo.json`, `bun.lockb`, `tsconfig.base.json`, `.env.example` |
| `apps/web` | novo | SPA React+Vite, auth client, consumo API, telas base | `apps/web/src/*`, `vite.config.ts`, `tailwind.config.ts` |
| `apps/api` | novo | API NestJS modular, guards, contratos, jobs | `apps/api/src/*`, `nest-cli.json` |
| `packages/shared` | novo | Tipos/DTOs/enums/schemas/erros/utilitários compartilhados | `packages/shared/src/*` |
| `packages/config` (opcional) | novo | Presets tsconfig/eslint/tailwind | `packages/config/*` |
| `supabase/` | novo | Migrations SQL, seeds, config local | `supabase/migrations/*`, `supabase/seed/*`, `supabase/config.toml` |
| Prisma | novo | Schema, client, migrations workflow | `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/*` |
| CI (definição) | novo | lint/typecheck/test/build/migrate check | `.github/workflows/ci.yml` (ou equivalente; Q-005) |

### 4.2 Estrutura de diretórios proposta

```text
/
  apps/
    web/
      src/
        app/ (router/providers)
        components/
        features/
          auth/
          plans/
          execution/
          billing/
          progress/
        lib/ (api-client, env, supabase-client)
        styles/
      index.html
      vite.config.ts
      tailwind.config.ts
    api/
      src/
        main.ts
        app.module.ts
        core/
          config/
          health/
          logger/
          observability/
          http/ (filters, interceptors, pipes)
          security/ (auth, rbac, rls-context)
          persistence/ (prisma)
          jobs/
          outbox/
        modules/
          accounts/
          plans-ai/
          execution/
          billing/
          engagement-admin/
        common/ (decorators, dto, errors, pagination, idempotency)
      prisma/
        schema.prisma
        migrations/
      test/
  packages/
    shared/
      src/
        contracts/ (dto/enums)
        schemas/ (zod)
        errors/
        constants/
  supabase/
    migrations/
    seed/
  docs/
    prds/ ptds/ dtds/ stack-decisions.md
  turbo.json
  package.json
  tsconfig.base.json
```

### 4.3 Diagrama de sequência/fluxo detalhado (base cross-cutting)

```mermaid
sequenceDiagram
  autonumber
  participant C as Web (React)
  participant S as Supabase Auth
  participant A as API NestJS (/api/v1)
  participant G as Guard/RBAC
  participant M as Módulo de Domínio
  participant P as Postgres (Prisma+RLS)
  participant O as Outbox/Job Table
  participant W as Worker interno
  participant X as Adapter Externo (LLM/Payment/Push)

  C->>S: Login (email/senha ou OAuth)
  S-->>C: session + access_token (JWT)
  C->>A: Request + Authorization: Bearer JWT + X-Request-Id
  A->>G: Valida JWT (JWKS) + carrega AuthContext
  G->>M: Executa handler (RBAC por role/scope)
  M->>P: Read/Write transacional
  alt operação assíncrona
    M->>O: cria job/outbox (status=queued)
    M-->>C: 202 Accepted {jobId,status}
    W->>P: poll jobs queued (SKIP LOCKED)
    W->>X: chamada adapter (timeout/retry)
    X-->>W: resultado/erro
    W->>P: atualiza job + persiste resultado + outbox
  else operação síncrona
    M-->>C: 200/201 resposta JSON
  end
``` 

### 4.4 Bootstrap e composição (NestJS)

- `main.ts`: cria app NestJS, habilita `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), helmet, CORS (origens por env), prefixo global `api/v1`, Swagger `/api/docs` (não exposto publicamente em prod sem auth/flag, Q-005).
- `AppModule`: importa `ConfigModule` (global), `LoggerModule`, `PrismaModule`, `HealthModule`, `AuthModule`, `JobsModule`, `OutboxModule`, módulos de domínio.
- Interceptors globais: `RequestContextInterceptor` (correlation/trace), `LoggingInterceptor` (latência), `TimeoutInterceptor` (default 15s, exceto rotas async/job status).
- Filter global: `AllExceptionsFilter` mapeia erros para envelope padrão.
- Versionamento: URI `/api/v1` (fixo MVP). Breaking => `/api/v2`.

## 5. Modelagem de dados detalhada

### 5.1 Schemas / estruturas (cross-cutting)

> Convenções: `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`, `updated_at timestamptz` (trigger/app), soft-delete apenas onde necessário (`deleted_at`) — padrão MVP é status + auditoria. Tabelas com dados de usuário incluem `user_id` e RLS.

#### `users` (accounts)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID interno |
| auth_provider | text | sim | 'supabase' | enum lógico | Provedor auth |
| auth_user_id | uuid/text | sim | - | UNIQUE | `sub` do Supabase Auth |
| email | citext/text | sim | - | UNIQUE, lowercase | E-mail |
| status | text | sim | 'active' | `active|blocked|deleted_pending` | Estado conta |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `profiles` (accounts)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | FK users.id, INDEX | Dono |
| role | text | sim | 'student' | `student|personal|nutritionist|admin` | Papel |
| display_name | text | não | null | len<=120 | Nome exibido |
| birth_year | int | não | null | 1900..current | Idade/validação Q-006 |
| locale | text | sim | 'pt-BR' |  | Localização |
| created_at/updated_at | timestamptz | sim | now() |  |  |

Constraint recomendada: `UNIQUE(user_id, role)` (permite multi-papel futuro) ou `UNIQUE(user_id)` se MVP simplificar; **A-013 (Assunção):** MVP usa um papel principal por perfil com possibilidade de expansão por tabela de roles (Q em aberto no DTD de contas).

#### `consents` (accounts/LGPD)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | FK users, INDEX | Titular |
| consent_type | text | sim | - | ex: `health_data_processing`, `terms`, `privacy` | Tipo |
| version | text | sim | - |  | Versão do termo |
| granted_at | timestamptz | sim | now() |  | Aceite |
| revoked_at | timestamptz | não | null |  | Revogação |
| source | text | sim | 'web' | `web|mobile|admin` | Origem |
| metadata | jsonb | não | '{}' | mín., sem PII sensível | IP hash/user-agent hash opcional |

#### `professional_links` (accounts)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| student_user_id | uuid | sim | - | FK users, INDEX | Aluno |
| professional_user_id | uuid | sim | - | FK users, INDEX | Profissional |
| role_scope | text | sim | - | `personal|nutritionist` | Escopo |
| status | text | sim | 'pending' | `pending|active|revoked|expired` | Estado |
| invite_token_hash | text | não | null | UNIQUE quando ativo | Token convite (hash) |
| expires_at | timestamptz | não | null |  | Expiração |
| created_at/updated_at | timestamptz | sim | now() |  |  |

#### `job_runs` (cross-cutting async)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | jobId |
| type | text | sim | - | ex: `plan.generate`, `billing.webhook.process` | Tipo |
| status | text | sim | 'queued' | `queued|running|succeeded|failed|dead` | Estado |
| actor_user_id | uuid | não | null | FK users | Quem originou |
| entity_type | text | não | null |  | Agregado relacionado |
| entity_id | uuid | não | null |  | ID agregado |
| idempotency_key | text | não | null | UNIQUE(type,idempotency_key) quando não nulo | Dedup |
| payload | jsonb | sim | '{}' | mínimo necessário | Input (sem segredos) |
| result | jsonb | não | null |  | Output resumido |
| error_code | text | não | null |  | Código estável |
| error_message_safe | text | não | null | sem PII/segredo | Mensagem segura |
| attempts | int | sim | 0 | >=0 | Tentativas |
| max_attempts | int | sim | 3 |  | Limite |
| next_run_at | timestamptz | sim | now() | INDEX | Agendamento/retry |
| started_at/finished_at | timestamptz | não | null |  |  |
| trace_id | text | não | null |  | Correlação observabilidade |
| created_at/updated_at | timestamptz | sim | now() |  |  |

#### `domain_outbox` (cross-cutting)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| event_type | text | sim | - | ex: `plan.generated` | Tipo |
| aggregate_type | text | sim | - |  |  |
| aggregate_id | uuid | sim | - | INDEX |  |
| payload | jsonb | sim | '{}' | mínimo, sem dados sensíveis desnecessários | Evento |
| status | text | sim | 'pending' | `pending|processing|published|failed` |  |
| attempts | int | sim | 0 |  |  |
| next_attempt_at | timestamptz | sim | now() | INDEX |  |
| published_at | timestamptz | não | null |  |  |
| trace_id | text | não | null |  |  |
| created_at | timestamptz | sim | now() |  |  |

#### `payment_events` (billing, base de idempotência)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| provider | text | sim | - | ex: `stripe`,`pagarme` | Gateway |
| provider_event_id | text | sim | - | UNIQUE(provider,provider_event_id) | Idempotência |
| event_type | text | sim | - |  |  |
| signature_valid | boolean | sim | false |  | Validação assinatura |
| payload_hash | text | não | null |  | Integridade |
| processing_status | text | sim | 'received' | `received|processed|ignored|failed` |  |
| received_at | timestamptz | sim | now() |  |  |
| processed_at | timestamptz | não | null |  |  |
| error_code | text | não | null |  |  |

#### `audit_logs` (cross-cutting/compliance)
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| actor_user_id | uuid | não | null | FK users | null=sistema |
| action | text | sim | - | ex: `consent.granted`, `plan.generated` | Ação |
| entity_type | text | sim | - |  |  |
| entity_id | uuid/text | não | null |  |  |
| severity | text | sim | 'info' | `info|warn|critical` |  |
| metadata | jsonb | sim | '{}' | **mínimo, sem PII/saúde/pagamento sensível** | Contexto |
| ip_hash | text | não | null | hash |  |
| user_agent_hash | text | não | null | hash |  |
| trace_id | text | não | null |  |  |
| created_at | timestamptz | sim | now() | INDEX |  |

### 5.2 Índices, constraints e relacionamentos

- `users(auth_user_id)` UNIQUE; `users(email)` UNIQUE.
- `profiles(user_id, role)` INDEX; constraint de unicidade conforme A-013.
- `consents(user_id, consent_type, version, granted_at desc)` INDEX para consulta do consentimento ativo.
- `professional_links(student_user_id, status)`, `professional_links(professional_user_id, status)` INDEX.
- `job_runs(status, next_run_at)` INDEX (poller); `job_runs(type, idempotency_key)` UNIQUE parcial.
- `domain_outbox(status, next_attempt_at)` INDEX.
- `payment_events(provider, provider_event_id)` UNIQUE (idempotência forte).
- `audit_logs(entity_type, entity_id, created_at desc)` INDEX.
- FKs para `users` nas tabelas de ownership; outbox/audit usam referência lógica para não acoplar cross-módulo.

### 5.3 Prisma (schema base proposto)

```prisma
// apps/api/prisma/schema.prisma (trecho base)
generator client { provider = "prisma-client-js" }
datasource db { provider = "postgresql"; url = env("DATABASE_URL"); directUrl = env("DIRECT_URL") }

enum UserStatus { active blocked deleted_pending }
enum UserRole { student personal nutritionist admin }
enum JobStatus { queued running succeeded failed dead }
enum OutboxStatus { pending processing published failed }

model User {
  id           String     @id @default(uuid()) @db.Uuid
  authProvider String     @default("supabase") @map("auth_provider")
  authUserId   String     @unique @map("auth_user_id")
  email        String     @unique
  status       UserStatus @default(active)
  createdAt    DateTime   @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt    DateTime   @updatedAt @map("updated_at") @db.Timestamptz(6)
  profiles     Profile[]
  consents     Consent[]
  @@map("users")
}
```

> DTDs filhos estendem o schema com entidades de domínio (`anamnese_responses`, `plans`, `workout_sessions`, `meal_checkins`, `subscriptions`, `entitlements`, `progress_snapshots`, etc.), mantendo convenções aqui definidas.

### 5.4 Migração de dados

| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_init_extensions` | Extensões base (`pgcrypto`/`uuid-ossp` conforme Supabase, `citext` opcional) | `CREATE EXTENSION IF NOT EXISTS ...` | drop apenas em dev; em prod não reverter extensão compartilhada | baixo |
| `0002_core_identity` | users/profiles/consents/professional_links | cria tabelas/FKs/índices | `DROP TABLE` em dev; prod via migração compensatória | médio (base auth) |
| `0003_async_outbox_jobs` | job_runs/domain_outbox | cria tabelas/índices de poll | compensatória | baixo |
| `0004_billing_audit_base` | payment_events/audit_logs | cria tabelas/índices | compensatória | médio (compliance) |
| `0005_rls_policies_base` | habilita RLS e policies | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`; cria policies | `DISABLE`/drop policy compensatória | alto se errado (acesso) |

**Estratégia:** expand/contract. Nenhuma migration destrutiva automática em prod. Mudanças breaking: adicionar novo campo/tabela -> backfill -> switch app -> remover antigo em release posterior.

## 6. Contratos de interface detalhados

### 6.1 Convenções globais de API

- Base: `/api/v1`
- Auth: `Authorization: Bearer <supabase_jwt>` (exceto webhooks públicos assinados e health público).
- Request IDs: cliente pode enviar `X-Request-Id`; API propaga/gera `traceId`/`correlationId`.
- Content-Type: `application/json; charset=utf-8`.
- Datas: ISO 8601 UTC.
- Paginação: `?limit=20&cursor=<opaque>`; resposta `{ items:[], nextCursor: string|null }`.
- Idempotência: `Idempotency-Key` (header) para POSTs sensíveis (check-ins, geração, checkout). Repetição com mesmo key+mesmo actor+mesmo payload retorna resultado original.
- Rate limit (MVP): por IP/usuário em endpoints sensíveis (login proxy se houver, geração de plano, webhooks internos). Valores finais em config (Ajustável).

#### Envelope de erro padrão (A-008)

```json
{
  "code": "PLAN_GENERATION_FAILED",
  "message": "Não foi possível gerar o plano no momento.",
  "details": {"jobId": "uuid", "reason": "LLM_TIMEOUT"},
  "traceId": "01J..."
}
```

Regras: `message` segura para usuário; `details` sem segredos/PII desnecessária; `traceId` sempre presente.

#### Erros comuns
| HTTP | code | Condição | Retry? |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | DTO/schema inválido | não (corrigir payload) |
| 401 | `UNAUTHENTICATED` | JWT ausente/inválido/expirado | não (reautenticar) |
| 403 | `FORBIDDEN` | Role/escopo insuficiente | não |
| 404 | `NOT_FOUND` | Recurso não existe/fora do escopo | não |
| 409 | `CONFLICT` / `PLAN_VERSION_CONFLICT` | Conflito de versão/idempotência payload diferente | não (recarregar) |
| 412 | `CONSENT_REQUIRED` | Consentimento LGPD ausente | não (coletar consentimento) |
| 402/403 | `ENTITLEMENT_REQUIRED` | Limite/plano não permite | não (upgrade) |
| 422 | `RISK_FLAG_REQUIRES_ATTENTION` | Flag de risco de saúde requer fluxo seguro | não (fluxo específico) |
| 429 | `RATE_LIMITED` | Limite de requisições | sim (backoff) |
| 500 | `INTERNAL_ERROR` | Erro inesperado | sim (limitado) |
| 503 | `DEPENDENCY_UNAVAILABLE` | Dependência externa indisponível | sim |

### 6.2 Endpoints base (cross-cutting / esqueleto)

#### `GET /api/v1/health/live`
- **Auth:** público
- **Response 200:** `{ "status":"ok" }`

#### `GET /api/v1/health/ready`
- **Auth:** público interno (ou protegido por token de infra)
- **Response 200:** `{ "status":"ok","checks":{"db":"up"} }`
- **Erro 503:** `{ "code":"DEPENDENCY_UNAVAILABLE", ... }`

#### `GET /api/v1/me`
- **Objetivo:** retorna contexto do usuário autenticado.
- **Auth:** Bearer JWT.
- **Response 200:**
```json
{ "userId":"uuid","email":"user@example.com","roles":["student"],"consents":{"health_data_processing":true} }
```

#### `POST /api/v1/me/consents`
- **Auth:** Bearer JWT.
- **Request:**
```json
{ "consentType":"health_data_processing","version":"2026-12-15","granted":true, "source":"web" }
```
- **Response 201:** registro de consentimento.
- **Erros:** 400 validação, 401.

#### `GET /api/v1/jobs/:jobId`
- **Objetivo:** polling de jobs assíncronos (geração IA, etc.).
- **Auth:** dono do job ou admin.
- **Response 200:**
```json
{ "jobId":"uuid","type":"plan.generate","status":"running","attempts":1,"result":null,"error":null,"traceId":"..." }
```
- **Response 404:** job inexistente/fora do escopo.

#### `POST /api/v1/billing/webhooks/:provider`
- **Objetivo:** receber webhook de gateway.
- **Auth:** assinatura do provedor (não JWT de usuário).
- **Request:** payload bruto + headers de assinatura.
- **Comportamento:** validar assinatura -> persistir `payment_events` (idempotente por `provider_event_id`) -> enfileirar/ processar atualização de assinatura/entitlement.
- **Response 200:** `{ "received": true }` (ack rápido; processamento interno assíncrono quando aplicável).
- **Erros:** 400 assinatura inválida (`INVALID_WEBHOOK_SIGNATURE`), 409/200 idempotente já processado.

### 6.3 Endpoints de domínio (contrato de referência para DTDs filhos)

Os DTDs filhos devem detalhar request/response completos, mas seguir estes contratos base:

| Domínio | Endpoint base | Observação |
|---|---|---|
| Accounts | `/me/profile`, `/professional-links/*` | RBAC + RLS; convite por token hash |
| Plans-AI | `/anamnese/{type}`, `/plans/generate`, `/plans/jobs/{id}`, `/plans/current` | geração async; plano versionado |
| Execution | `/execution/workouts/checkins`, `/execution/meals/checkins`, `/execution/history` | `Idempotency-Key` obrigatório |
| Billing | `/billing/checkout`, `/billing/entitlements`, `/billing/subscription` | entitlement como fonte de decisão |
| Engagement/Admin | `/progress/summary`, `/admin/*` | admin RBAC estrito + auditoria |

### 6.4 Eventos/mensagens (outbox)

#### Envelope de evento (payload JSON)
```json
{
  "eventId": "uuid",
  "eventType": "plan.generated",
  "occurredAt": "2026-12-15T12:00:00Z",
  "aggregateType": "plan",
  "aggregateId": "uuid",
  "actorUserId": "uuid|null",
  "traceId": "...",
  "schemaVersion": 1,
  "data": { "userId":"uuid", "planVersion": 3, "planType":"workout" }
}
```

#### Catálogo mínimo
| Evento | Produtor | Consumidor | Dados mínimos | Garantia |
|---|---|---|---|---|
| `user.consented` | accounts | audit/engagement | userId, consentType, version | at-least-once |
| `plan.generation_requested` | plans-ai | worker IA | jobId, userId, type | at-least-once |
| `plan.generated` | plans-ai | engagement/audit | planId, version, userId, type | at-least-once |
| `plan.generation_failed` | plans-ai/worker | observability/suporte | jobId, errorCode | at-least-once |
| `workout.checked_in` | execution | engagement | userId, date, planVersionId | at-least-once |
| `meal.checked_in` | execution | engagement | userId, date, slot | at-least-once |
| `subscription.updated` | billing | entitlement/admin/audit | userId, status, planCode, providerEventId | at-least-once + idempotente |
| `professional.linked` | accounts | audit | studentId, professionalId, scope | at-least-once |

**Dedup consumidor:** tabela `outbox_consumptions` (opcional no MVP) ou idempotência natural por chave de negócio (ex.: snapshot por período/usuário). DTDs filhos definem chave de dedup por consumidor.

### 6.5 Interfaces internas (assinaturas TypeScript)

```ts
// Auth
type AuthContext = { userId: string; authUserId: string; email: string; roles: Role[]; traceId: string; };

// Entitlement
interface EntitlementService {
  check(userId: string, featureKey: string, quantity?: number): Promise<{ allowed: boolean; reason?: string; limit?: number; current?: number }>;
}

// Plans
interface PlanProvider {
  getCurrentPlan(userId: string, type: 'workout'|'nutrition'): Promise<PlanSummary | null>;
  getPlanVersion(planVersionId: string): Promise<PlanVersion | null>;
}

// AI adapter
interface AiPlannerPort {
  generatePlan(input: GeneratePlanInput, ctx: { traceId: string; timeoutMs: number }): Promise<StructuredPlanResult>;
}

// Payment adapter
interface PaymentGatewayPort {
  createCheckout(input: CheckoutInput): Promise<{ checkoutUrl: string; providerSessionId: string }>;
  verifyAndParseWebhook(req: RawWebhookRequest): Promise<ParsedWebhookEvent>;
}

// Audit
interface AuditWriter {
  record(entry: { actorUserId?: string; action: string; entityType: string; entityId?: string; metadata?: Record<string, unknown>; traceId?: string; severity?: 'info'|'warn'|'critical' }): Promise<void>;
}

// Jobs
interface JobQueue {
  enqueue(type: string, payload: unknown, opts?: { idempotencyKey?: string; actorUserId?: string; runAt?: Date; traceId?: string }): Promise<{ jobId: string; status: 'queued'|'succeeded' }>;
}
```

Local sugerido: contratos em `packages/shared/src/contracts` (tipos puros) e interfaces de porta em `apps/api/src/modules/*/ports` ou `core/ports`.

## 7. Lógica detalhada e algoritmos

### 7.1 Middleware de request context e erro

- **Entrada:** HTTP request.
- **Saída:** response normal ou envelope de erro padrão.
- **Passos:**
```text
1. Ler/gerar requestId (X-Request-Id) e traceId (OTel span ou fallback).
2. Iniciar span HTTP (method, route, status_code).
3. Executar handler.
4. Em sucesso: log info (route,status,durationMs,traceId).
5. Em erro:
   5.1 Se erro de domínio conhecido -> mapear para HTTP/code/message/details seguros.
   5.2 Se erro de validação -> 400 VALIDATION_ERROR com details por campo.
   5.3 Se erro desconhecido -> 500 INTERNAL_ERROR, log error com stack, sem stack no response.
6. Retornar {code,message,details,traceId}.
```
- **Invariantes:** sem segredo/PII em logs/details; `traceId` sempre presente.

### 7.2 Autenticação + RBAC + contexto RLS

- **Entrada:** Bearer JWT Supabase.
- **Passos:**
```text
1. Extrair token do header Authorization.
2. Validar JWT (assinatura/JWKS, issuer, audience, expiração) via config Supabase.
3. Extrair authUserId=sub e email.
4. Buscar/criar usuário local (upsert por auth_user_id) em transação leve.
5. Carregar roles/perfis ativos.
6. Montar AuthContext e anexar em request.
7. RBAC guard verifica decorator @Roles(...) / @Scopes(...).
8. Para queries sensíveis, executar no contexto DB com claims para RLS:
   - SET LOCAL ROLE/claims conforme estratégia (ver 7.2.1) ou usar client Supabase com JWT do usuário.
9. Se falhar validação -> 401; se sem permissão -> 403.
```
- **7.2.1 Estratégia RLS (A-003, detalhe):** API usa Prisma com connection string de serviço para operações administrativas específicas; para dados de usuário final, aplicar dupla proteção: (a) filtro explícito por `user_id` no código + RBAC; (b) RLS ativa no banco para acesso direto via Supabase/anon/authenticated. **Assunção A-014:** MVP pode adotar "service role no backend + enforcement no NestJS + RLS como barreira para acesso PostgREST/Supabase client". DTDs filhos que usarem PostgREST direto devem depender de RLS. Decisão final (RLS via JWT no Postgres connection vs service role) registrada como Q-008 técnica.
- **Concorrência:** upsert de usuário por `auth_user_id` idempotente.

### 7.3 Job assíncrono (padrão LLM/outbox)

- **Entrada:** comando de domínio (ex.: gerar plano).
- **Saída:** `202 { jobId, status }`.
- **Passos (enqueue):**
```text
1. Validar auth + consentimento + entitlement (se aplicável).
2. Calcular idempotency key (header ou hash de input canônico).
3. Em transação:
   3.1 Buscar job existente por (type,idempotency_key) ativo/recente.
   3.2 Se existir com mesmo payload -> retornar job existente.
   3.3 Se existir com payload diferente -> 409 CONFLICT.
   3.4 Inserir job_runs status=queued, next_run_at=now, trace_id.
   3.5 Inserir audit_logs/domain_outbox quando necessário.
4. Retornar 202.
```
- **Passos (worker poll):**
```text
1. A cada N segundos, buscar até K jobs queued com next_run_at <= now.
2. Marcar como running com UPDATE ... WHERE status='queued' (claim atômico) / FOR UPDATE SKIP LOCKED.
3. Executar handler por type com timeout.
4. Sucesso: status=succeeded, result, finished_at; emitir outbox.
5. Falha transitória: attempts++, status=queued/failed conforme max_attempts, next_run_at=backoff.
6. Falha permanente: status=dead/failed, error_code seguro, alerta métrica.
```
- **Backoff:** exponencial com jitter (ex.: 5s, 20s, 60s; max 3 tentativas; configurável).
- **Idempotência:** por `idempotency_key` no enqueue e por `jobId` no processamento (handler deve ser idempotente por entidade alvo).

### 7.4 Webhook de pagamento idempotente

- **Entrada:** request HTTP com payload bruto e headers de assinatura.
- **Passos:**
```text
1. Ler payload raw (necessário para validar assinatura).
2. Adapter.verifyAndParseWebhook -> valida assinatura; se inválida: 400 INVALID_WEBHOOK_SIGNATURE.
3. Extrair provider_event_id, event_type, object refs.
4. Em transação:
   4.1 INSERT payment_events(provider, provider_event_id, ...) ON CONFLICT DO NOTHING.
   4.2 Se conflito (já existe) -> retornar 200 {received:true,deduped:true}.
   4.3 Aplicar mudança de estado de assinatura/entitlement de forma idempotente por estado.
   4.4 Registrar audit_log e outbox subscription.updated.
5. Retornar 200.
```
- **Invariantes:** nunca aplicar efeito duas vezes; ack rápido após persistência do evento.

### 7.5 Consentimento LGPD (gate)

- **Entrada:** tentativa de criar anamnese/gerar plano.
- **Passos:**
```text
1. Consultar consentimento ativo (consent_type='health_data_processing', revoked_at is null, versão aceita).
2. Se ausente -> 412 CONSENT_REQUIRED com details {consentType, requiredVersion}.
3. Se presente -> prosseguir e registrar referência de consentimento no audit/metadata mínima.
```

### 7.6 Flags de risco (saúde) — enforcement base

- **Entrada:** anamnese/solicitação de geração.
- **Passos:**
```text
1. Validar schema (campos obrigatórios, ranges).
2. Avaliar regras determinísticas de risco (idade fora de faixa permitida, gravidez, cardiopatia, dor torácica, lesão grave etc. — lista final no DTD plans-ai).
3. Se risco bloqueante (definido por política): retornar 422 RISK_FLAG_REQUIRES_ATTENTION com orientação segura.
4. Se risco de alerta: permitir geração apenas com disclaimer reforçado e flag auditada.
5. Nunca emitir diagnóstico/prescrição; prompt/pos-processador deve reforçar linguagem informativa.
```
- **Observação:** catálogo de flags e ação (block/warn) é detalhado no DTD `anamnese-planos-ia`.

## 8. Tratamento de erros, edge cases e estados

| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| JWT inválido/expirado | falha validação token | negar request | warn `auth_failed_total` | 401 `UNAUTHENTICATED` |
| Sem permissão/role | guard RBAC | negar | warn `authorization_denied_total` | 403 `FORBIDDEN` |
| Acesso cross-user | filtro/RLS retorna vazio/nega | tratar como not found/forbidden conforme endpoint | warn + audit | 404/403 |
| DTO inválido | ValidationPipe/Zod | retornar campos inválidos | info | 400 `VALIDATION_ERROR` |
| Sem consentimento LGPD | consulta consent ativo | bloquear anamnese/geração | info + audit | 412 `CONSENT_REQUIRED` |
| Entitlement insuficiente | billing.check | bloquear ação premium | info | 402/403 `ENTITLEMENT_REQUIRED` |
| Job IA timeout/falha | timeout/exception adapter | job failed/dead, msg segura | error `plan_generation_failures_total` | job `PLAN_GENERATION_FAILED` |
| Webhook duplicado | unique provider_event_id | ack idempotente sem reprocessar | info `webhook_dedup_total` | 200 |
| Webhook assinatura inválida | verify signature | rejeitar | warn crítico | 400 `INVALID_WEBHOOK_SIGNATURE` |
| Idempotency-Key repetida payload igual | lookup key | retorna resultado original | info | 200/201 original |
| Idempotency-Key repetida payload diferente | hash diferente | conflito | warn | 409 `IDEMPOTENCY_CONFLICT` |
| DB indisponível | prisma/health | 503 ready, 500 req | error + alerta | 503/500 |
| Provider externo indisponível | timeout/5xx | retry/backoff ou erro controlado | error + métrica | 503 `DEPENDENCY_UNAVAILABLE` |

### 8.1 Estados

**Job (`job_runs.status`):** `queued -> running -> succeeded`; `running -> queued` (retry); `running/queued -> failed|dead` (esgotou tentativas ou erro permanente).

**Outbox:** `pending -> processing -> published`; `processing -> pending|failed` (retry).

**Assinatura (referência, detalhar em billing):** `trialing|active|past_due|canceled|expired` (mapeamento por gateway no DTD billing).

## 9. Segurança e privacidade (implementação)

- **Autenticação:** Supabase Auth JWT validado por JWKS (`SUPABASE_URL`, `SUPABASE_JWT_AUD/ISS`); sem login próprio no MVP.
- **Autorização:** decorators `@Public()`, `@Roles(UserRole.ADMIN)`, `@CurrentUser()`; guard global com exceção explícita para rotas públicas.
- **RLS:** habilitar em todas tabelas com `user_id`/relacionamento de usuário. Policies base:
  - `users/profiles/consents`: `auth.uid() = auth_user_id` (ou join por mapeamento) para select/update próprio.
  - `professional_links`: aluno dono ou profissional vinculado ativo.
  - `audit_logs/payment_events/job_runs`: sem acesso direto por usuário final (somente backend/admin controlado).
- **Validação/sanitização:** ValidationPipe + schemas Zod/DTO; limites de tamanho de payload (body limit, ex.: 1MB default, menor para JSON simples).
- **Dados sensíveis:** anamnese/plano/saúde classificados como sensíveis; não logar payloads; mascarar e-mail em logs quando possível.
- **Segredos:** `.env` por ambiente; nunca commitar; chaves Supabase `anon` no web, `service_role` apenas no backend seguro; segredo webhook por provider.
- **Auditoria:** registrar consentimento, geração/ajuste plano, vínculo profissional, mudanças de assinatura, ações admin, leitura/exportação sensível quando aplicável.
- **Transporte/repouso:** HTTPS obrigatório; Supabase at-rest encryption; Storage buckets privados.
- **Headers de segurança:** helmet no NestJS; CORS restrito a origens conhecidas.

## 10. Observabilidade (implementação)

### 10.1 Logs (pino JSON)

Campos mínimos por log: `timestamp`, `level`, `msg`, `service` (`fitnutri-api`/`fitnutri-web`), `env`, `module`, `traceId`, `requestId`, `userId` (quando autenticado, pseudonimizado se necessário), `method`, `route`, `statusCode`, `durationMs`, `errorCode`.

Eventos obrigatórios: request completed, auth failure, entitlement denied, consent missing, job enqueued/started/succeeded/failed, webhook received/deduped/failed, migration/startup.

### 10.2 Métricas

| Métrica | Tipo | Labels | Uso |
|---|---|---|---|
| `http_requests_total` | counter | method,route,status_code | tráfego/erros |
| `http_request_duration_ms` | histogram | method,route | p95 API |
| `plan_generation_duration_seconds` | histogram | type,status | meta <=30s p95 |
| `plan_generation_failures_total` | counter | type,error_code | alerta IA |
| `job_runs_total` | counter | type,status | saúde de jobs |
| `job_queue_lag_seconds` | gauge | type | backlog |
| `webhook_processed_total` | counter | provider,status | billing confiabilidade |
| `webhook_dedup_total` | counter | provider | idempotência |
| `auth_failures_total` | counter | reason | segurança |

### 10.3 Traces/spans (OpenTelemetry)

- Instrumentar HTTP server NestJS, Prisma/DB, fetch/axios para LLM/gateway/push.
- Propagar `traceparent` quando suportado; sempre correlacionar com `traceId` no envelope de erro.
- Spans nomeados: `http.request`, `db.query`, `job.run`, `llm.generate_plan`, `billing.webhook.process`, `storage.signed_url`.

### 10.4 Alertas mínimos

| Alerta | Condição | Severidade | Ação |
|---|---|---|---|
| API error rate alta | 5xx > 2% por 5 min | alta | investigar deploy/logs |
| Latência API p95 | > 2s por 10 min | média | verificar DB/externos |
| Falha geração IA | `plan_generation_failures_total` sobe | alta | verificar provedor LLM/quotas |
| Webhook pagamento falhando | falhas > 0 contínuas por 5 min | crítica | replay/validar assinatura/gateway |
| Job backlog | lag > 60s | média | escalar worker/rever timeout |
| Health ready down | /health/ready falha | crítica | rollback/infra |

## 11. Performance e capacidade

- **Metas:** geração IA p95 <= 30s (async, feedback imediato); telas principais p95 < 2s; disponibilidade 99,5% (PTD §8).
- **Estratégias:** índices por `user_id+created_at`, paginação cursor, payloads resumidos em listagens, projeção seletiva Prisma (`select`), cache HTTP privado para catálogos estáticos, signed URLs para mídia.
- **Limites:** body JSON 1MB; rate limit em `plans/generate` e login-related endpoints; timeout HTTP padrão 15s; timeout LLM configurável (ex.: 20s por tentativa, total job <= 30s alvo).
- **Concorrência:** claim de job atômico (`FOR UPDATE SKIP LOCKED`/update condicional); unique constraints para idempotência.
- **Capacidade MVP (Assunção):** baixa escala inicial (centenas a poucos milhares de usuários), monólito single-instance escalável horizontalmente após mover poller para líder/lock.

## 12. Plano de mudanças (arquivos/módulos)

> Codebase não inicializado (A-007). Plano abaixo é a criação base proposta.

| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF (PTD/PRD) |
|---|---|---|---|
| criar | `package.json`, `turbo.json`, `tsconfig.base.json` | monorepo Turborepo+Bun, scripts `dev/build/lint/test/typecheck` | OT-001 |
| criar | `apps/web/*` | React+Vite+Tailwind app shell, router, client API, Supabase auth client | OT-001, J1 |
| criar | `apps/api/src/main.ts`, `app.module.ts` | bootstrap NestJS, prefixo `/api/v1`, pipes/filters/interceptors | OT-001/006 |
| criar | `apps/api/src/core/config/*` | validação env (zod/nest config), config por módulo | §9 Segurança |
| criar | `apps/api/src/core/security/*` | `SupabaseJwtStrategy/Guard`, `RolesGuard`, `CurrentUser`, `Public` | OT-003, PRD §6 |
| criar | `apps/api/src/core/http/*` | exception filter, correlation interceptor, response/error mapping | A-008 |
| criar | `apps/api/src/core/persistence/prisma/*` | PrismaModule/Service, shutdown hooks | A-005, OT-004 |
| criar | `apps/api/src/core/jobs/*` | job_runs repository, worker scheduler, handlers registry | A-004/A-006, RT-007 |
| criar | `apps/api/src/core/outbox/*` | outbox publisher/processor | OT-005 |
| criar | `apps/api/src/modules/*` | esqueletos `accounts`, `plans-ai`, `execution`, `billing`, `engagement-admin` | OT-002, §4 |
| criar | `packages/shared/src/*` | enums, DTOs, schemas, error codes, pagination | OT-001/002 |
| criar | `apps/api/prisma/schema.prisma` | schema base cross-cutting | OT-004 |
| criar | `supabase/migrations/0001..0005*.sql` | extensões, tabelas base, RLS policies | OT-004, §9 LGPD |
| criar | `supabase/seed/*` | seeds dev/stage mínimos | §5.3 |
| criar | `.github/workflows/ci.yml` | lint/typecheck/test/build/prisma validate | §13 |
| criar | `.env.example` | variáveis de ambiente documentadas | §9 |

## 13. Plano de testes

### 13.1 Unitários

| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| Error mapper | envelope A-008 | exceção domínio/unknown | `{code,message,details,traceId}` correto; sem stack no body |
| RBAC guard | OT-003 | user sem role admin em `/admin` | 403 `FORBIDDEN` |
| Consent gate | PRD §6/LGPD | request sem consent ativo | 412 `CONSENT_REQUIRED` |
| Entitlement check | PRD §4.1 | limite excedido | `ENTITLEMENT_REQUIRED` |
| Idempotency service | RT-006 | mesma key/payload; payload diferente | mesmo resultado; 409 conflito |
| Job backoff | R-004 | falha transitória | `next_run_at` incrementado, attempts++ |
| Webhook signature verifier | R-005 | assinatura inválida | rejeita com `INVALID_WEBHOOK_SIGNATURE` |

### 13.2 Integração/contrato

| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| Auth + /me | API + Supabase JWT mock/JWKS | JWT válido | 200 com AuthContext |
| RLS/ownership | API + Postgres | usuário A acessa recurso B | 403/404; sem leak |
| Prisma migration | Prisma + Postgres | aplicar migrations limpas | schema criado; constraints ativas |
| Job lifecycle | API + DB + worker | enfileirar job IA mockado | queued->running->succeeded; polling retorna status |
| Webhook idempotente | API + DB | mesmo provider_event_id 2x | 1 efeito; 2º ack dedup |
| Outbox publish | DB + worker | evento pendente | published com attempts/trace |

### 13.3 E2E / aceite técnico

- [ ] Usuário sem consentimento não grava anamnese (412).
- [ ] Usuário não acessa dados de outro usuário (RBAC/RLS).
- [ ] Webhook duplicado não duplica entitlement.
- [ ] Falha de LLM não corrompe plano vigente.
- [ ] Geração de plano cria job e expõe status observável.
- [ ] Check-in duplicado com mesma Idempotency-Key não cria duplicata.
- [ ] Erro de API retorna envelope `{code,message,details,traceId}`.

## 14. Rollout, migração e rollback

- **Pré-requisitos:** projetos Supabase (dev/stage/prod), variáveis de ambiente, JWKS Supabase configurado, secrets de gateway/LLM.
- **Passos de deploy:**
  1. Rodar CI (lint/typecheck/test/build/prisma validate).
  2. Aplicar migrations em staging (`prisma migrate deploy` ou SQL versionado aprovado).
  3. Executar smoke tests (health, auth, job, webhook sandbox).
  4. Deploy API e Web.
  5. Habilitar feature flags por capacidade.
- **Feature flags/config:** `FEATURE_PLANS_AI`, `FEATURE_BILLING`, `FEATURE_PUSH`, `JOBS_POLLING_ENABLED`, `LLM_PROVIDER`.
- **Backfill/migração:** não há dados legados (greenfield). Futuro: backfill via job idempotente.
- **Critério de sucesso pós-deploy:** `/health/ready` ok, erros 5xx < 1%, jobs processando, webhook sandbox ok, login + /me ok.
- **Rollback:** rollback de app para versão anterior; migrations forward-only com compensação; desabilitar flags de integração (LLM/push/billing) em incidente.

## 15. Riscos e mitigação

| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Acoplamento entre módulos no monólito | Médio | Média | boundaries por pasta/módulo, contratos shared, revisão de imports |
| RT-002 | Instabilidade/latência LLM | Alto | Média | async job, timeout, retry limitado, erro seguro, métricas |
| RT-003 | Recomendação insegura de saúde | Alto | Média | gate de consentimento, flags de risco, disclaimer, auditoria, revisão profissional |
| RT-004 | RLS mal configurada causa vazamento ou bloqueio | Alto | Média | RLS por padrão deny, testes de acesso, revisão migrations |
| RT-005 | Webhook duplicado/fora de ordem | Alto | Média | unique provider_event_id, transação, máquina de estado idempotente |
| RT-006 | Polling DB insuficiente em escala | Médio | Baixa | índices, SKIP LOCKED, limites, evolução para queue dedicada |
| RT-007 | Lock-in Supabase | Médio | Baixa/Média | SQL padrão Postgres, adapters, migrations portáveis |
| RT-008 | Ambiguidade de decisão mobile/gateway/LLM | Médio | Alta | interfaces/adapters, questões em aberto explícitas |

## 16. Questões em aberto

- **Q-001:** ORM final Prisma vs Drizzle (recomendado Prisma).
- **Q-002:** RLS com JWT de usuário na conexão vs service-role + enforcement no API (definir padrão oficial).
- **Q-003:** Gateway de pagamento definitivo e formato de webhook/assinatura.
- **Q-004:** Provedor LLM, região/retencão de dados e contrato de DPA/LGPD.
- **Q-005:** Plataforma de deploy/CI-CD (Vercel/Fly/Render/etc.) e ferramenta de observabilidade.
- **Q-006:** Estratégia mobile MVP (PWA only vs wrapper) e impacto em push.
- **Q-007:** Política de retenção/exclusão LGPD e SLA de atendimento ao titular.
- **Q-008:** Catálogo de flags de risco bloqueantes vs alerta (responsável técnico/jurídico).
- **Q-009:** Estratégia de multi-role por usuário (um perfil vs múltiplos roles) no modelo final.

## 17. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (DTD Expert) | Criação inicial do DTD cross-cutting a partir do PTD overview, PRD overview e stack-decisions |