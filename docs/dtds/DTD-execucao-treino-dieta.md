---
title: "DTD — Execução de Treino & Dieta"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_ptd: "docs/ptds/PTD-execucao-treino-dieta.md"
source_prd: "docs/prds/execucao-treino-dieta/PRD-execucao-treino-dieta.md"
stakeholders: ["Produto", "Engenharia", "Design", "Conteúdo (exercícios/receitas)"]
---

# DTD — Execução de Treino & Dieta

## 1. Resumo

Este DTD detalha a implementação da capacidade **Execução de Treino & Dieta** (MVP) como módulo do monólito NestJS (`apps/api`) com cliente web React+Vite+Tailwind (`apps/web`) em monorepo Turborepo/Bun. Cobre: treino do dia (sessão, logs por série, timer client-side, finalização/resumo), check-ins de dieta/água, biblioteca de exercícios/receitas, offline básico (PWA + IndexedDB + fila de sync) e emissão de eventos de adesão via outbox em Postgres/Supabase.

**Escopo técnico:** RF-001..RF-010 (RF-003/RF-008 Should), RN-001..RN-004, RNF-001..RNF-006, UC-001..UC-003, OT-001..OT-008 do PTD. Fora: wearables, calorias/macros detalhados, registro livre fora do plano (V1), social, merge avançado de conflitos.

**Resultado esperado:** especificação implementável (schemas, migrations, contratos REST, módulos/arquivos, lógica de idempotência/sync, RLS, testes) sem necessidade de decisões estruturais adicionais para o MVP, com lacunas registradas como Assunção/Questão em aberto.

## 2. Referências e rastreabilidade

- **PTD fonte:** `docs/ptds/PTD-execucao-treino-dieta.md`
- **PRD fonte:** `docs/prds/execucao-treino-dieta/PRD-execucao-treino-dieta.md`
- **Stack:** `docs/stack-decisions.md` (Turborepo+Bun, React/Vite/Tailwind, NestJS, Postgres Supabase, Supabase Storage)
- **Itens cobertos:** OT-001..OT-008; RF-001..RF-010; RN-001..RN-004; RNF-001..RNF-006; UC-001..UC-003.

### Assunções (herdadas + DTD)

- **A-001 (Q&A/Assunção):** Plano vigente (treino/dieta) é consumido via `PlanReadPort`/read model da capacidade `anamnese-planos-ia`. Este módulo não gera/edita plano; usa `planVersionId`, `exerciseRef`, `mealKey` estáveis fornecidos pelo contrato.
- **A-002 (Q&A/Assunção):** Persistência em Postgres. Idempotência por `client_event_id` com unique constraint por escopo (`user_id` + entidade/escopo).
- **A-003 (Q&A/Assunção):** Offline MVP no web (PWA): cache de leitura + fila de mutations em IndexedDB; endpoint bulk-sync; reconciliação last-write-wins por `client_updated_at` (server authoritative em empate).
- **A-004 (Q&A/Assunção):** Sem wearables. Eventos de adesão emitidos em `adherence_events` (outbox) para consumo por `progresso-engajamento-admin`.
- **A-005 (Q&A/Assunção):** Monólito modular NestJS em `apps/api` com módulos `workout-execution`, `diet-execution`, `catalog`, `plan-read`, `adherence-events` (+ módulos comuns `auth`, `entitlements`, `db`, `health`).
- **A-006 (Q&A/Assunção):** ORM **Drizzle** (`drizzle-orm` + `drizzle-kit`) com migrations SQL versionadas em `supabase/migrations/`. Alternativa viável: Prisma (não detalhada; ports isolam acesso).
- **A-007 (Q&A/Assunção):** Auth com Supabase JWT validado no NestJS (JWKS/secret) + RLS por `owner_id = auth.uid()` no Postgres. Service role não exposta ao cliente; backend usa conexão role de serviço apenas para tarefas administrativas não-usuário (MVP: evitar; preferir contexto de usuário quando possível). Guards NestJS reforçam ownership/entitlement.
- **A-008 (Q&A/Assunção):** Testes: Vitest em `apps/web` e `packages/shared`; Jest + Supertest em `apps/api`; e2e web com Playwright (quando infra disponível).
- **A-009 (Assunção):** `localDate` é `YYYY-MM-DD` no timezone do perfil do usuário. Cliente envia `localDate` e `timezone`; API valida formato e, no MVP, confia no `localDate` enviado + validação básica (não futuro distante > +1 dia). Fonte canônica de timezone: perfil (Conta) quando disponível; fallback timezone do cliente.
- **A-010 (Assunção):** Limite free (7 dias de histórico) aplica-se à **leitura de histórico** (`GET /workout-sessions`, consultas por data antiga). Escrita do "hoje" permitida para usuário autenticado com conta ativa; bloqueio por assinatura inválida segue `EntitlementPort` (detalhe em Q-007).
- **A-011 (Assunção):** Substituição de exercício (UC-001) no MVP: seleciona exercício do catálogo com `id` diferente e registra `substituted_exercise_id` no `workout_set_logs`/exercício da sessão; não altera plano vigente.
- **A-012 (Assunção):** "Refeição fora do plano" (CAP-007) fora do MVP. RF-008 permite `substitution_text`/`portion_adjustment` no check-in.
- **A-013 (Assunção):** Conflito LWW: comparar `client_updated_at` (ISO8601). Maior vence; empate usa maior `server_updated_at`/último recebido e registra auditoria.
- **A-014 (Assunção):** Consulta por profissional vinculada a conta/progresso; neste DTD apenas modelagem suporta (`user_id` owner) e endpoints são do próprio aluno. Endpoint de leitura profissional fica para módulo progresso/conta.
- **A-015 (Assunção):** Incremento de água: `deltaMl` inteiro entre 1 e 2000; `total_ml` diário cap 20000ml (validação defensiva).

## 3. Escopo detalhado

### 3.1 Incluído (MVP)
- Schema Postgres + migrations + índices + RLS para sessões de treino, logs de série, resumo imutável, check-ins de refeição, água (total + eventos), catálogo, outbox de adesão, auditoria de sync.
- API REST NestJS `/v1` para treino do dia, sessões, sets (unitário e bulk-sync), finish, histórico, dieta do dia, meal check-ins, water increment, catálogo.
- Contratos/ports: `PlanReadPort`, `EntitlementPort`, `AdherenceEventPublisher`, `ClockPort`, `UserContext`.
- Web: telas Treino do Dia, execução de sessão, timer de descanso, resumo; Dieta do Dia, check-in 1 toque, água; Biblioteca (lista/detalhe); camada de sync offline (IndexedDB + fila + retry).
- Observabilidade mínima (logs estruturados, métricas contadores/latência), erros padronizados.
- Testes unitários/integração/e2e conforme A-008.

### 3.2 Excluído / adiado
- Geração/edição de plano (anamnese-planos-ia).
- Wearables, Apple Health/Google Fit.
- Registro livre de alimento fora do plano (V1).
- Resolução de conflito CRDT/merge por campo.
- Edição de histórico por profissional/admin.
- Broker externo (SQS/Kafka/BullMQ) — outbox Postgres no MVP.
- Push notifications (engajamento).

## 4. Visão de implementação

### 4.1 Componentes/módulos impactados

| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo |
|---|---|---|---|
| `apps/api` bootstrap/config | alterar/criar | Config env, validação, CORS, pipes, filtros | `apps/api/src/main.ts`, `src/app.module.ts`, `src/config/*.ts` |
| `apps/api/src/modules/auth` | criar | Validação JWT Supabase, `CurrentUser` decorator, guard | `supabase-jwt.strategy.ts`, `auth.guard.ts`, `current-user.decorator.ts` |
| `apps/api/src/modules/entitlements` | criar | Enforcement assinatura/histórico | `entitlements.module.ts`, `entitlements.service.ts`, `entitlements.guard.ts` |
| `apps/api/src/modules/plan-read` | criar | Port + adapter para plano vigente (MVP: HTTP/internal provider stub) | `plan-read.port.ts`, `plan-read.adapter.ts`, `dto/*.ts` |
| `apps/api/src/modules/workout-execution` | criar | Sessão, set logs, finish, resumo, today | `workout.controller.ts`, `workout.service.ts`, `workout.repository.ts`, `dto/*.ts` |
| `apps/api/src/modules/diet-execution` | criar | Dieta do dia, meal check-in, water | `diet.controller.ts`, `diet.service.ts`, `diet.repository.ts`, `dto/*.ts` |
| `apps/api/src/modules/catalog` | criar | Exercícios/receitas leitura | `catalog.controller.ts`, `catalog.service.ts`, `catalog.repository.ts` |
| `apps/api/src/modules/adherence-events` | criar | Outbox publish/query | `adherence-events.service.ts`, `adherence-events.repository.ts` |
| `apps/api/src/modules/db` | criar | Drizzle client, schema, transações | `db.module.ts`, `drizzle.provider.ts`, `schema/*.ts` |
| `apps/api/src/common` | criar | Erros, filtros, interceptors, paginação, clock | `filters/http-exception.filter.ts`, `interceptors/logging.interceptor.ts`, `utils/clock.ts` |
| `packages/shared` | criar/alterar | Schemas Zod, tipos DTO, enums, constantes | `packages/shared/src/contracts/execution/*.ts`, `src/enums/*.ts` |
| `apps/web/src/features/workout` | criar | Treino do dia, execução, timer, resumo | `pages/WorkoutTodayPage.tsx`, `components/*`, `hooks/*`, `api.ts` |
| `apps/web/src/features/diet` | criar | Dieta do dia, check-in, água | `pages/DietTodayPage.tsx`, `components/*`, `api.ts` |
| `apps/web/src/features/catalog` | criar | Lista/detalhe exercício/receita | `pages/*`, `components/*` |
| `apps/web/src/lib/offline` | criar | IndexedDB, fila, sync client | `db.ts`, `sync-queue.ts`, `sync-client.ts`, `useSyncStatus.ts` |
| `apps/web/src/lib/api` | criar | HTTP client com auth token, retry | `client.ts`, `errors.ts` |
| `supabase/migrations` | criar | SQL migrations + RLS policies | `YYYYMMDDHHMMSS_create_execution_tables.sql`, `..._execution_rls.sql` |
| `supabase/seed` | criar | Seed catálogo mínimo | `seed/catalog_exercises_recipes.sql` (opcional) |

### 4.2 Diagrama de sequência — registrar série (offline-aware)

```mermaid
sequenceDiagram
  autonumber
  participant U as Usuário (Web)
  participant UI as React UI
  participant IDB as IndexedDB (fila/cache)
  participant API as NestJS WorkoutController
  participant SVC as WorkoutService
  participant DB as Postgres/Supabase

  U->>UI: Marca série concluída (reps/carga)
  UI->>UI: gera clientEventId + clientUpdatedAt
  UI->>IDB: salva set local + enfileira mutation (pending)
  UI-->>U: UI otimista atualizada
  UI->>API: PUT /v1/workout-sessions/:id/sets/:setLogId (Bearer JWT)
  API->>SVC: validate JWT + ownership + entitlement
  SVC->>DB: tx: select existing by client_event_id
  alt duplicado
    DB-->>SVC: registro existente
    SVC-->>API: 200 applied/duplicate
  else novo ou LWW
    SVC->>DB: upsert workout_set_logs (unique scope)
    SVC->>DB: insert sync_audit_logs (applied|conflict_lww)
    DB-->>SVC: row
    SVC-->>API: 200 applied
  end
  API-->>UI: payload + serverUpdatedAt
  UI->>IDB: marca mutation synced / remove da fila
```

### 4.3 Diagrama de sequência — finalizar sessão

```mermaid
sequenceDiagram
  autonumber
  participant UI as Web
  participant API as NestJS
  participant SVC as WorkoutService
  participant DB as Postgres

  UI->>API: POST /v1/workout-sessions/:id/finish {status, endedAt, clientEventId}
  API->>SVC: authorize owner
  SVC->>DB: BEGIN
  SVC->>DB: SELECT session FOR UPDATE
  alt já finalizada com mesmo clientEventId
    DB-->>SVC: summary existente
    SVC-->>API: 200 resumo idempotente
  else primeira finalização
    SVC->>DB: UPDATE workout_sessions status/ended_at/duration
    SVC->>DB: INSERT workout_session_summaries (immutable)
    SVC->>DB: INSERT adherence_events (workout.session.completed)
    SVC->>DB: COMMIT
    SVC-->>API: 201/200 resumo
  else finalizada com payload divergente
    SVC->>DB: INSERT workout_session_corrections / event corrected (RN-002)
    SVC->>DB: COMMIT
    SVC-->>API: 200 resumo original + correctionRecorded=true
  end
```

## 5. Modelagem de dados detalhada

### 5.1 Schemas / estruturas

> Tipos Postgres. UUIDs gerados por `gen_random_uuid()` (`pgcrypto`). Timestamps `timestamptz` em UTC. `local_date` date (dia lógico do usuário).

#### `workout_sessions`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID sessão |
| user_id | uuid | sim | - | índice, RLS owner | Dono |
| plan_version_id | uuid | sim | - | índice | Versão do plano (contrato externo) |
| local_date | date | sim | - | índice composto | Dia lógico |
| status | text | sim | `in_progress` | check in (`in_progress`,`completed`,`partial`,`abandoned`) | Estado |
| started_at | timestamptz | sim | now() | - | Início |
| ended_at | timestamptz | não | null | - | Fim |
| duration_seconds | int | não | null | >=0 | Duração calculada |
| active_plan_snapshot | jsonb | não | null | - | Snapshot mínimo do plano do dia (opcional, para resiliência; Assunção) |
| created_at | timestamptz | sim | now() | - | Criação |
| updated_at | timestamptz | sim | now() | - | Atualização |

#### `workout_set_logs`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID log |
| session_id | uuid | sim | - | FK workout_sessions(id) ON DELETE CASCADE | Sessão |
| user_id | uuid | sim | - | índice, RLS | Dono (denormalizado para RLS/índice) |
| exercise_ref | text | sim | - | - | Ref estável do exercício no plano/contrato |
| exercise_id | uuid | não | null | FK exercises(id) SET NULL | Exercício catálogo (se resolvido) |
| set_index | int | sim | - | >=0 | Índice da série |
| target_reps | int | não | null | >=0 | Meta reps |
| target_load | numeric(6,2) | não | null | >=0 | Meta carga |
| actual_reps | int | não | null | >=0 | Reps realizadas |
| actual_load | numeric(6,2) | não | null | >=0 | Carga realizada |
| completed | boolean | sim | false | - | Série concluída |
| substituted_exercise_id | uuid | não | null | FK exercises(id) | Substituição (A-011) |
| notes | text | não | null | max 500 (app) | Nota curta |
| client_event_id | uuid | sim | - | unique por escopo | Idempotência |
| client_updated_at | timestamptz | sim | - | - | LWW |
| server_updated_at | timestamptz | sim | now() | - | Auditoria |
| created_at | timestamptz | sim | now() | - | Criação |

#### `workout_session_summaries`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID resumo |
| session_id | uuid | sim | - | UNIQUE, FK workout_sessions | 1:1 |
| user_id | uuid | sim | - | índice, RLS | Dono |
| total_exercises | int | sim | 0 | >=0 | Total |
| completed_exercises | int | sim | 0 | >=0 | Concluídos |
| total_sets | int | sim | 0 | >=0 | Total séries |
| completed_sets | int | sim | 0 | >=0 | Séries concluídas |
| duration_seconds | int | não | null | >=0 | Duração |
| status | text | sim | - | completed/partial/abandoned | Status final |
| generated_at | timestamptz | sim | now() | - | Geração |
| immutable | boolean | sim | true | must be true | Imutabilidade lógica |

#### `meal_checkins`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| user_id | uuid | sim | - | RLS/índice | Dono |
| plan_version_id | uuid | sim | - | índice | Plano vigente |
| local_date | date | sim | - | índice composto | Dia |
| meal_key | text | sim | - | ex: `breakfast` | Chave estável da refeição |
| status | text | sim | `pending` | check (`pending`,`done`,`partial`,`skipped`) | Estado |
| substitution_text | text | não | null | max 300 | Substituição simples |
| portion_adjustment | text | não | null | check (`small`,`normal`,`large`,`extra`) | Ajuste porção |
| client_event_id | uuid | sim | - | unique por escopo | Idempotência |
| client_updated_at | timestamptz | sim | - | - | LWW |
| server_updated_at | timestamptz | sim | now() | - | Auditoria |
| created_at | timestamptz | sim | now() | - | Criação |

#### `water_logs` (agregado diário)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| user_id | uuid | sim | - | RLS | Dono |
| local_date | date | sim | - | unique (user_id, local_date) | Dia |
| total_ml | int | sim | 0 | >=0, <=20000 | Total |
| goal_ml | int | sim | 2000 | >0 | Meta snapshot |
| updated_at | timestamptz | sim | now() | - | Atualização |

#### `water_log_events` (idempotência de incrementos)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| user_id | uuid | sim | - | RLS | Dono |
| local_date | date | sim | - | índice | Dia |
| delta_ml | int | sim | - | 1..2000 | Incremento |
| client_event_id | uuid | sim | - | UNIQUE (user_id, client_event_id) | Idempotência |
| created_at | timestamptz | sim | now() | - | Criação |

#### `exercises` (catálogo)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| slug | text | não | null | unique | Slug estável |
| name | text | sim | - | - | Nome |
| muscle_group | text | sim | - | índice | Grupo muscular |
| instructions | text | não | null | - | Instruções |
| media_url | text | não | null | URL | Mídia |
| media_type | text | não | null | `image`,`gif`,`video` | Tipo |
| tags | text[] | não | '{}' | GIN opcional | Tags |
| active | boolean | sim | true | índice | Ativo |
| created_at/updated_at | timestamptz | sim | now() | - | Auditoria |

#### `recipes` (catálogo)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| slug | text | não | null | unique | Slug |
| name | text | sim | - | - | Nome |
| meal_type | text | não | null | índice | Tipo refeição |
| items | jsonb | sim | '[]' | - | Itens/porções orientativas |
| instructions | text | não | null | - | Preparo |
| media_url | text | não | null | - | Mídia |
| tags | text[] | não | '{}' | - | Tags |
| active | boolean | sim | true | - | Ativo |
| created_at/updated_at | timestamptz | sim | now() | - | Auditoria |

#### `adherence_events` (outbox)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID evento |
| user_id | uuid | sim | - | índice | Dono |
| event_type | text | sim | - | índice | Tipo |
| local_date | date | não | null | índice | Dia de referência |
| payload | jsonb | sim | '{}' | - | Dados evento |
| source_entity | text | sim | - | - | Entidade origem |
| source_id | uuid | não | null | índice | ID origem |
| dedupe_key | text | não | null | unique nullable | Idempotência outbox |
| created_at | timestamptz | sim | now() | - | Criação |
| consumed_at | timestamptz | não | null | - | Consumo downstream |

#### `sync_audit_logs`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID |
| user_id | uuid | sim | - | índice | Dono |
| entity_type | text | sim | - | - | `workout_set_log`/`meal_checkin`/`water_log` |
| entity_id | uuid | não | null | - | Registro afetado |
| client_event_id | uuid | sim | - | índice | Evento cliente |
| resolution | text | sim | - | `applied`,`duplicate`,`conflict_lww`,`rejected` | Resultado |
| details | jsonb | não | '{}' | - | Diff/metadados |
| created_at | timestamptz | sim | now() | - | Criação |

### 5.2 Índices, constraints e relacionamentos

- `workout_sessions`: UNIQUE `(user_id, local_date, plan_version_id)` (uma sessão por plano/dia; Assunção). INDEX `(user_id, local_date desc)`. INDEX `(plan_version_id)`.
- `workout_set_logs`: UNIQUE `(user_id, session_id, exercise_ref, set_index, client_event_id)`; UNIQUE `(user_id, client_event_id)` para dedupe forte por usuário (Assunção; se o mesmo evento for reusado indevidamente, retorna duplicate). INDEX `(session_id)`, INDEX `(user_id, local_date via join não necessário; usar session_id)`.
- `workout_session_summaries`: UNIQUE `(session_id)`.
- `meal_checkins`: UNIQUE `(user_id, local_date, meal_key)` (estado atual por refeição); UNIQUE `(user_id, client_event_id)`. INDEX `(user_id, local_date)`.
- `water_logs`: UNIQUE `(user_id, local_date)`.
- `water_log_events`: UNIQUE `(user_id, client_event_id)`.
- `adherence_events`: UNIQUE `(dedupe_key)` where not null; INDEX `(user_id, created_at desc)`, INDEX `(consumed_at)`.
- `sync_audit_logs`: INDEX `(user_id, created_at desc)`, INDEX `(client_event_id)`.
- `exercises`: INDEX `(active, muscle_group)`, GIN opcional em `tags`.
- `recipes`: INDEX `(active, meal_type)`.

**Relacionamentos:** `workout_set_logs.session_id -> workout_sessions.id`; `workout_session_summaries.session_id -> workout_sessions.id`; catálogos referenciados por FK opcional. `user_id` referencia auth user (Supabase `auth.users.id`) logicamente; FK explícita pode ser usada se esquema permitir (**Questão em aberto Q-011** sobre permissão de FK para `auth.users` em migration Supabase).

### 5.3 Migração de dados

| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_enable_extensions.sql` | Habilita `pgcrypto` (se necessário) | `CREATE EXTENSION IF NOT EXISTS pgcrypto;` | sem rollback destrutivo | baixo |
| `0002_create_execution_enums_or_checks.sql` | Checks/enums para status | cria tabelas com CHECKs (preferir CHECK no MVP para simplicidade Drizzle) | drop constraints | baixo |
| `0003_create_workout_tables.sql` | `workout_sessions`, `workout_set_logs`, `workout_session_summaries` | CREATE TABLE/INDEX/FK | DROP TABLE em dev; em prod expand/contract | médio |
| `0004_create_diet_tables.sql` | `meal_checkins`, `water_logs`, `water_log_events` | CREATE TABLE/INDEX | idem | médio |
| `0005_create_catalog_tables.sql` | `exercises`, `recipes` | CREATE TABLE/INDEX | idem | baixo |
| `0006_create_adherence_outbox_sync_audit.sql` | `adherence_events`, `sync_audit_logs` | CREATE TABLE/INDEX | idem | baixo |
| `0007_apply_execution_rls_policies.sql` | RLS/Policies por `owner_id` | ENABLE RLS + policies | DISABLE/DROP POLICY | alto (acesso) |
| `0008_seed_catalog_minimal.sql` (opcional) | seed catálogo MVP | INSERTs idempotentes | DELETE por slug | baixo |

**Compatibilidade:** migrations aditivas. Não alterar tipo de colunas existentes sem expand/contract. Backfill não necessário (feature nova).

## 6. Contratos de interface detalhados

### 6.1 APIs/endpoints

Base: `/v1`. Content-Type `application/json`. Auth: `Authorization: Bearer <JWT>` (Supabase). `user_id` sempre derivado do JWT, nunca do body.

**Envelope de erro padrão:**
```json
{
  "code": "NO_ACTIVE_PLAN",
  "message": "Nenhum plano ativo encontrado para a data.",
  "details": {"localDate": "2026-12-15"},
  "traceId": "..."
}
```

#### `GET /v1/workouts/today`
- **Objetivo:** retornar treino do dia (plano + sessão atual + progresso). RF-001, RN-003.
- **Auth:** usuário autenticado + entitlement execução.
- **Query:** `localDate` (obrigatório, `YYYY-MM-DD`), `timezone?` (IANA).
- **Response 200:**
```json
{
  "localDate": "2026-12-15",
  "planVersionId": "uuid",
  "workout": {
    "name": "Treino A",
    "exercises": [
      {
        "exerciseRef": "plan-item-1",
        "exerciseId": "uuid",
        "name": "Supino reto",
        "muscleGroup": "chest",
        "instructions": "...",
        "mediaUrl": "https://...",
        "sets": [{"setIndex": 0, "targetReps": 10, "targetLoad": 40}]
      }
    ]
  },
  "session": {
    "id": "uuid",
    "status": "in_progress",
    "startedAt": "...",
    "setLogs": [{"id":"uuid","exerciseRef":"plan-item-1","setIndex":0,"actualReps":10,"actualLoad":40,"completed":true}]
  },
  "progress": {"completedSets": 1, "totalSets": 12}
}
```
- **Erros:**
| Código/erro | Condição | HTTP | Retry? |
|---|---|---:|---|
| `NO_ACTIVE_PLAN` | plano de treino ausente | 404 | não |
| `SUBSCRIPTION_REQUIRED` | sem acesso | 403 | não |
| `VALIDATION_ERROR` | localDate inválido | 400 | não |

#### `POST /v1/workout-sessions`
- **Objetivo:** criar/retomar sessão do dia. RF-002.
- **Request:**
```json
{ "planVersionId": "uuid", "localDate": "2026-12-15", "clientEventId": "uuid", "startedAt": "2026-12-15T10:00:00Z" }
```
- **Response 200/201:** sessão (idempotente por `user_id+client_event_id` ou sessão existente por dia/plano).
- **Erros:** `VALIDATION_ERROR` 400, `NO_ACTIVE_PLAN` 404, `FORBIDDEN_NOT_OWNER` 403.

#### `PATCH /v1/workout-sessions/:id`
- **Objetivo:** atualizar status/metadados não finais (ex.: pausar/retomar timestamps). RF-002.
- **Request:** `{ "status": "in_progress", "clientUpdatedAt": "..." }` (campos permitidos restritos).
- **Erros:** `SESSION_IMMUTABLE` 409 se já concluída e alteração inválida.

#### `PUT /v1/workout-sessions/:id/sets/:setLogId`
- **Objetivo:** upsert de log de série (autosave). RF-002, A-002.
- **Request:**
```json
{
  "exerciseRef": "plan-item-1",
  "exerciseId": "uuid",
  "setIndex": 0,
  "targetReps": 10,
  "targetLoad": 40.0,
  "actualReps": 10,
  "actualLoad": 42.5,
  "completed": true,
  "substitutedExerciseId": null,
  "notes": null,
  "clientEventId": "uuid",
  "clientUpdatedAt": "2026-12-15T10:05:00Z"
}
```
- **Response 200:**
```json
{ "id":"uuid","applied":true,"resolution":"applied","serverUpdatedAt":"..." }
```
- **Erros:** `FORBIDDEN_NOT_OWNER` 403, `VALIDATION_ERROR` 400, `SESSION_NOT_FOUND` 404.

#### `POST /v1/workout-sessions/:id/sets/bulk-sync`
- **Objetivo:** sync offline em lote. RNF-003, A-003.
- **Request:**
```json
{ "items": [ { "setLogId":"uuid", "exerciseRef":"...", "setIndex":0, "actualReps":10, "actualLoad":40, "completed":true, "clientEventId":"uuid", "clientUpdatedAt":"..." } ] }
```
- **Response 200:**
```json
{ "results": [ { "clientEventId":"uuid", "status":"applied", "entityId":"uuid", "serverUpdatedAt":"..." } ], "summary": {"applied":1,"duplicate":0,"conflictLww":0,"rejected":0} }
```
- **Regra:** processa item a item em transação por item (ou batch com savepoint); falha de um não bloqueia os demais (Assunção).

#### `POST /v1/workout-sessions/:id/finish`
- **Objetivo:** finalizar/abandonar sessão. RF-004, RN-002.
- **Request:** `{ "status":"completed|partial|abandoned", "endedAt":"...", "clientEventId":"uuid" }`
- **Response 200:**
```json
{
  "sessionId":"uuid",
  "status":"completed",
  "summary": {"totalExercises":8,"completedExercises":7,"totalSets":24,"completedSets":20,"durationSeconds":3120},
  "correctionRecorded": false
}
```
- **Erros:** `SESSION_NOT_FOUND` 404, `FORBIDDEN_NOT_OWNER` 403.

#### `GET /v1/workout-sessions?from=&to=&limit=&cursor=`
- **Objetivo:** histórico. RF-010, A-008.
- **Response 200:** `{ "items":[...], "nextCursor":null, "historyLimitApplied":true, "limitDays":7 }`
- **Regra:** para free, `from` efetivo = `max(from, today-localDate-limitDays+1)`; server retorna `historyLimitApplied`.

#### `GET /v1/diet/today?localDate=YYYY-MM-DD`
- **Objetivo:** refeições do plano + check-ins + água. RF-005, RF-007.
- **Response 200:**
```json
{
  "localDate":"2026-12-15",
  "planVersionId":"uuid",
  "meals":[{"mealKey":"breakfast","title":"Café","items":[{"name":"Ovo","portion":"2 un"}],"checkin":{"status":"done","substitutionText":null}}],
  "water":{"totalMl":750,"goalMl":2500}
}
```

#### `PUT /v1/meal-checkins/:mealKey`
- **Objetivo:** upsert check-in refeição. RF-006, RF-008.
- **Request:**
```json
{ "planVersionId":"uuid","localDate":"2026-12-15","status":"done","substitutionText":null,"portionAdjustment":"normal","clientEventId":"uuid","clientUpdatedAt":"..." }
```
- **Response 200:** `{ "mealKey":"breakfast","status":"done","resolution":"applied","serverUpdatedAt":"..." }`
- **Erros:** `EDIT_WINDOW_CLOSED` 422 se `localDate` != dia atual do usuário (Assunção A-009).

#### `POST /v1/water-logs/increment`
- **Objetivo:** incremento idempotente de água. RF-007.
- **Request:** `{ "localDate":"2026-12-15","deltaMl":250,"clientEventId":"uuid" }`
- **Response 200:** `{ "localDate":"2026-12-15","totalMl":1000,"goalMl":2500,"applied":true }`
- **Erros:** `VALIDATION_ERROR` 400 (delta fora de 1..2000).

#### `GET /v1/catalog/exercises` / `GET /v1/catalog/exercises/:id`
- **Objetivo:** biblioteca exercícios. RF-009.
- **Query:** `query?`, `muscleGroup?`, `page=1`, `pageSize=20`.
- **Response 200:** `{ "items":[...], "page":1, "pageSize":20, "total":120 }`.

#### `GET /v1/catalog/recipes` / `GET /v1/catalog/recipes/:id`
- Mesma forma, filtro `mealType`.

### 6.2 Eventos/mensagens (outbox)

#### `adherence_events` (payloads)

| event_type | Quando | Payload mínimo | dedupe_key |
|---|---|---|---|
| `workout.session.started` | primeira criação sessão | `{sessionId,planVersionId,localDate,startedAt}` | `workout.started:{sessionId}` |
| `workout.session.completed` | finish completed | `{sessionId,planVersionId,localDate,durationSeconds,completedExercises,completedSets}` | `workout.completed:{sessionId}` |
| `workout.session.corrected` | correção após finalização | `{sessionId,localDate,reason,correctedAt}` | `workout.corrected:{sessionId}:{clientEventId}` |
| `diet.meal.checked` | upsert meal check-in | `{localDate,mealKey,status,planVersionId}` | `meal.checked:{userId}:{localDate}:{mealKey}:{clientEventId}` |
| `diet.water.logged` | incremento água aplicado | `{localDate,deltaMl,totalMl}` | `water.logged:{userId}:{clientEventId}` |

- **Produtor:** módulos workout/diet no mesmo TX do write.
- **Consumidor:** `progresso-engajamento-admin` (fora deste DTD) via polling por `consumed_at is null`.
- **Garantia:** at-least-once; consumidor deve deduplicar por `id`/`dedupe_key`.
- **Ordenação:** por `created_at` (best effort).

### 6.3 Interfaces internas (assinaturas)

```ts
// apps/api/src/modules/plan-read/plan-read.port.ts
export interface PlanReadPort {
  getWorkoutForDate(input: { userId: string; localDate: string; timezone?: string }): Promise<WorkoutPlanDayDto | null>;
  getDietForDate(input: { userId: string; localDate: string; timezone?: string }): Promise<DietPlanDayDto | null>;
}

// apps/api/src/modules/entitlements/entitlements.port.ts
export interface EntitlementPort {
  getExecutionAccess(userId: string): Promise<{
    canExecute: boolean;
    historyDaysLimit: number | null; // null = ilimitado
    reason?: 'NO_SUBSCRIPTION' | 'INACTIVE' | 'OK_FREE';
  }>;
}

// apps/api/src/modules/adherence-events/adherence-events.port.ts
export interface AdherenceEventPublisher {
  publish(event: NewAdherenceEvent, tx?: DbTx): Promise<void>;
}

// apps/api/src/common/clock.ts
export interface ClockPort { now(): Date; }
```

**Pré/pós-condições:**
- `PlanReadPort` retorna `null` quando não há plano vigente (serviço converte para `NO_ACTIVE_PLAN`).
- `publish` deve ser chamada dentro da mesma transação do write de domínio quando consistência for requerida.
- Repositórios recebem `userId` explícito e nunca confiam em ID vindo do payload.

## 7. Lógica detalhada e algoritmos

### 7.1 Upsert idempotente de set log (RF-002, A-002/A-003)

- **Entrada:** `userId`, `sessionId`, `setLogId?`, payload com `clientEventId`, `clientUpdatedAt`.
- **Saída:** `{ entity, resolution }`.
- **Passos (pseudocódigo):**
```text
1. Validar payload (tipos, ranges, localDate/sessionId coerentes).
2. BEGIN TX
3. session = SELECT * FROM workout_sessions WHERE id=:sessionId AND user_id=:userId FOR UPDATE
4. if not found -> NOT_FOUND
5. if session.status in ('completed','partial','abandoned') and payload is not correction-allowed -> reject SESSION_IMMUTABLE
6. existing = SELECT * FROM workout_set_logs WHERE user_id=:userId AND client_event_id=:clientEventId
7. if existing exists:
     insert sync_audit_logs(...,'duplicate'...)
     return existing, 'duplicate'
8. current = SELECT * FROM workout_set_logs WHERE session_id=:sessionId AND exercise_ref=:exerciseRef AND set_index=:setIndex
9. if current exists and current.client_updated_at > payload.clientUpdatedAt:
     insert sync_audit_logs(...,'conflict_lww', details={kept:'server'})
     return current, 'conflict_lww'
10. upsert row by (session_id, exercise_ref, set_index) with new values + client_event_id/client_updated_at/server_updated_at=now()
11. insert sync_audit_logs(...,'applied' or 'conflict_lww' when replaced older)
12. COMMIT
13. return row
```
- **Invariantes:** um log por `(session, exercise_ref, set_index)`; `user_id` do row == sessão.
- **Idempotência:** duplicate por `client_event_id`; retries seguros.
- **Concorrência:** `FOR UPDATE` na sessão; unique constraints como rede de segurança.

### 7.2 Finalização de sessão (RF-004, RN-002)

- **Entrada:** `userId`, `sessionId`, `status final`, `endedAt`, `clientEventId`.
- **Saída:** resumo.
```text
1. BEGIN TX
2. session = SELECT ... FOR UPDATE
3. if not found/owner mismatch -> error
4. if session.status is final:
     summary = SELECT summary WHERE session_id=:id
     if request.clientEventId == last_finish_event (armazenado em audit/evento) -> return summary (idempotente)
     else insert adherence_event/session_correction audit; return summary + correctionRecorded=true
5. compute duration_seconds = max(0, endedAt-startedAt)
6. compute aggregates from workout_set_logs
7. UPDATE workout_sessions SET status=:status, ended_at=:endedAt, duration_seconds=:duration
8. INSERT workout_session_summaries (...) ON CONFLICT (session_id) DO NOTHING
9. INSERT adherence_events workout.session.completed (dedupe_key)
10. COMMIT
11. return summary
```
- **Invariante RN-002:** resumo não é sobrescrito; correções geram evento/auditoria.

### 7.3 Check-in de refeição (RF-006, RF-008)

```text
1. Validar status enum e localDate.
2. Resolver dia atual do usuário (profile timezone; fallback A-009). Se localDate != today -> EDIT_WINDOW_CLOSED (422).
3. BEGIN TX
4. existingByClientEvent = find by (user_id, client_event_id) -> return duplicate
5. current = find by (user_id, local_date, meal_key)
6. if current and current.client_updated_at > payload.clientUpdatedAt -> conflict_lww keep current
7. upsert meal_checkins by (user_id, local_date, meal_key)
8. insert sync_audit + adherence_event diet.meal.checked (dedupe_key includes clientEventId)
9. COMMIT
```

### 7.4 Incremento de água idempotente (RF-007)

```text
1. Validar deltaMl 1..2000.
2. BEGIN TX
3. insert water_log_events(user_id,local_date,delta_ml,client_event_id)
   ON CONFLICT (user_id,client_event_id) DO NOTHING RETURNING id
4. if no row returned:
     total = select water_logs total -> return {applied:false,total}
5. upsert water_logs (user_id,local_date) total_ml = least(water_logs.total_ml + delta_ml, 20000), goal_ml=coalesce(existing, default 2000)
6. insert adherence_event diet.water.logged
7. COMMIT
```

### 7.5 Sync offline bulk (A-003)

- **Entrada:** lista de mutations ordenada por `clientUpdatedAt` ascendente.
- **Processamento:** para cada item, chamar handler específico (`set_log.upsert`, `meal_checkin.upsert`, `water.increment`) com isolamento por item.
- **Resposta:** status por item (`applied|duplicate|conflict_lww|rejected`) para cliente limpar fila.
- **Regra:** nunca falhar lote inteiro por erro de validação de item individual; retornar `rejected` com código.

## 8. Tratamento de erros, edge cases e estados

| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| JWT ausente/inválido | guard Supabase JWT | 401 | warn `auth.invalid_token` | `UNAUTHORIZED` |
| Usuário acessa sessão de outro | query por `user_id` + RLS | 403/404 | warn `authz.owner_mismatch` | `FORBIDDEN_NOT_OWNER` |
| Sem plano vigente | `PlanReadPort` null | 404/409 | info `plan.not_found` | `NO_ACTIVE_PLAN` |
| Duplicidade de client_event_id | unique/conflict select | retorna resultado existente | counter `sync.duplicate` | 200 duplicate |
| Conflito LWW | `client_updated_at` menor | mantém server, audita | counter `sync.conflict_lww` | 200 conflict_lww |
| Sessão já finalizada | status final | idempotente ou correction | info `workout.finish_idempotent` | 200/409 conforme caso |
| Check-in fora do dia | localDate != hoje usuário | 422 | info `diet.edit_window_closed` | `EDIT_WINDOW_CLOSED` |
| Delta água inválido | dto validation | 400 | none | `VALIDATION_ERROR` |
| Assinatura bloqueada | EntitlementPort | 403 | info `entitlement.blocked` | `SUBSCRIPTION_REQUIRED` |
| Histórico acima do limite free | range query | filtra/retorna metadado | info `history.limit_applied` | 200 c/ `historyLimitApplied` |
| Bulk item inválido | validação por item | item `rejected` | warn `sync.item_rejected` | por-item |
| DB indisponível | exceção DB | 503 | error `db.unavailable` | `SERVICE_UNAVAILABLE` |
| Payload JSON inválido | pipe/body parser | 400 | debug | `BAD_REQUEST` |

**Estados `workout_sessions`:** `in_progress -> completed|partial|abandoned` (terminal). Transições finais são idempotentes; terminal -> in_progress proibido.

## 9. Segurança e privacidade (implementação)

- **AutN:** Supabase JWT validado por JWKS (`SUPABASE_URL`/`SUPABASE_JWKS_URL`) no NestJS `AuthGuard`. Extrair `sub` como `userId`.
- **AuthZ:** `OwnershipGuard` garante `resource.user_id === currentUser.id`; `EntitlementGuard` aplica regra de acesso/histórico.
- **RLS (Supabase):** habilitar em todas tabelas de domínio com `user_id`. Policies:
  - `SELECT/INSERT/UPDATE/DELETE` usando `auth.uid() = user_id`.
  - `exercises`/`recipes`: leitura pública autenticada (ou anon conforme produto) apenas itens `active=true`; escrita restrita a role de serviço/admin (MVP fora; via migration seed/manual). **Assunção A-016**.
- **Validação/sanitização:** DTOs com `class-validator` (Nest) + schemas Zod em `packages/shared` para contratos; limites de tamanho (`notes` 500, `substitution_text` 300).
- **Dados sensíveis:** dados de saúde/adesão tratados como sensíveis; não logar payload completo; mascarar/omitir campos.
- **Auditoria:** `sync_audit_logs`, `adherence_events`, imutabilidade de resumo (RN-002).
- **Segredos:** `.env` por app; chaves: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_JWKS_URL`/`SUPABASE_JWT_SECRET`, `DATABASE_URL`. `SUPABASE_SERVICE_ROLE_KEY` somente backend se estritamente necessário e nunca no web.
- **LGPD:** minimização; retenção física vs. visibilidade (Q-003); exclusão por conta delegada à capacidade Conta (futuro).

## 10. Observabilidade (implementação)

- **Logs estruturados (JSON):** `timestamp, level, msg, traceId, requestId, userId, route, method, statusCode, durationMs, module, code`.
  - Eventos: `workout.session.created`, `workout.set.upserted`, `workout.session.finished`, `diet.meal.upserted`, `diet.water.incremented`, `sync.bulk.processed`, `authz.denied`.
- **Métricas:** `http_request_duration_ms` (histogram, labels route/method/status), `workout_sessions_started_total`, `workout_sessions_completed_total`, `meal_checkins_total{status}`, `water_increment_total`, `sync_duplicates_total`, `sync_conflicts_lww_total`, `sync_rejected_total`.
- **Traces:** OpenTelemetry HTTP server span + DB span (Assunção; se não configurado, manter traceId via middleware).
- **Alertas:** p95 `GET /v1/workouts/today` > 2s 5min; 5xx > 1% 5min; `sync_rejected_total` spike; falha de migração/healthcheck.

## 11. Performance e capacidade

- **Metas:** `/workouts/today` e `/diet/today` p95 < 2s; writes p95 < 500ms (exclui rede cliente).
- **Estratégias:** 1-2 queries por endpoint today (plano + estado); índices por `(user_id, local_date)`; payload enxuto; paginação cursor/limit no histórico; bulk-sync limitado (ex.: 100 itens/request).
- **Cache:** cliente cacheia resposta `today`; servidor pode usar cache in-memory curto por `userId+localDate` (opcional, Assunção) invalidado em writes.
- **Limites:** `pageSize` max 50; `bulk-sync.items` max 100; body size 1MB.
- **Timeouts/retries:** DB statement timeout 5s; cliente retry com backoff exponencial (1s,2s,4s,max 30s) apenas para erros de rede/5xx.

## 12. Plano de mudanças (arquivos/módulos)

| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF |
|---|---|---|---|
| criar | `supabase/migrations/0001_enable_extensions.sql` | extensão pgcrypto | base |
| criar | `supabase/migrations/0003_create_workout_tables.sql` | tabelas/índices treino | RF-001..004, RN-002 |
| criar | `supabase/migrations/0004_create_diet_tables.sql` | tabelas dieta/água | RF-005..008 |
| criar | `supabase/migrations/0005_create_catalog_tables.sql` | exercícios/receitas | RF-009 |
| criar | `supabase/migrations/0006_create_adherence_outbox_sync_audit.sql` | outbox/auditoria | OT-007, A-003 |
| criar | `supabase/migrations/0007_apply_execution_rls_policies.sql` | RLS owner | RN-001, RNF-006 |
| criar | `apps/api/src/modules/db/*` | Drizzle provider + schema TS | base |
| criar | `apps/api/src/modules/auth/*` | JWT guard/decorator | RN-001 |
| criar | `apps/api/src/modules/entitlements/*` | entitlement guard/service | RF-010, RN-004 |
| criar | `apps/api/src/modules/plan-read/*` | port + adapter | RN-003, A-001 |
| criar | `apps/api/src/modules/workout-execution/*` | controller/service/repo/DTO | RF-001..004 |
| criar | `apps/api/src/modules/diet-execution/*` | controller/service/repo/DTO | RF-005..008 |
| criar | `apps/api/src/modules/catalog/*` | controller/service/repo | RF-009 |
| criar | `apps/api/src/modules/adherence-events/*` | outbox publisher | OT-007 |
| criar | `packages/shared/src/contracts/execution/*` | Zod schemas/enums/DTOs | RF-001..010 |
| criar | `apps/web/src/lib/api/client.ts` | fetch wrapper + auth | base |
| criar | `apps/web/src/lib/offline/*` | IndexedDB + sync queue/client | RNF-003 |
| criar | `apps/web/src/features/workout/*` | UI treino + timer | RF-001..004, RF-003 |
| criar | `apps/web/src/features/diet/*` | UI dieta + água | RF-005..008 |
| criar | `apps/web/src/features/catalog/*` | UI biblioteca | RF-009 |
| criar | `apps/web/src/app/routes/*` | rotas/guards de navegação | UX |
| alterar | `apps/api/src/app.module.ts` | registrar módulos | base |
| alterar | `apps/web/src/main.tsx`/router | registrar rotas/PWA | RNF-003 |

## 13. Plano de testes

### 13.1 Unitários

| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| `workout.finish.calculatesSummary` | RF-004 | sessão com 3 sets (2 completos) | resumo com contagens corretas |
| `workout.finish.idempotent` | RN-002 | finish repetido mesmo clientEventId | mesmo resumo, sem duplicar |
| `workout.finish.correction` | RN-002 | finish repetido payload diferente | summary original + correction registrada |
| `setLog.upsert.duplicate` | A-002 | mesmo clientEventId | `duplicate`, sem novo row |
| `setLog.upsert.lww` | A-003 | clientUpdatedAt antigo | mantém server, `conflict_lww` |
| `water.increment.duplicate` | RF-007/A-002 | mesmo clientEventId | total não incrementa |
| `water.increment.cap` | A-015 | delta 5000 | rejeita validação |
| `mealCheckin.editWindow` | RF-006 | localDate ontem | `EDIT_WINDOW_CLOSED` |
| `entitlement.historyLimit.free` | RF-010/RN-004 | free, range 30 dias | from cortado para 7 dias |

### 13.2 Integração/contrato

| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| `GET /workouts/today no plan` | API+DB+PlanReadPort mock | adapter retorna null | 404 `NO_ACTIVE_PLAN` |
| `PUT set log idempotent` | API+Postgres | 2 requests mesmo clientEventId | 1 row, 2 respostas 200 |
| `POST finish creates summary+event` | API+Postgres | finalizar sessão | summary + adherence_event criados na mesma tx |
| `PUT meal-checkin upsert` | API+Postgres | marcar done e depois partial mesmo dia | 1 row atualizada |
| `POST water increment` | API+Postgres | 2 increments diferentes | total soma; retry não duplica |
| `GET history free limit` | API+Postgres+Entitlement | free pede 30 dias | `historyLimitApplied=true` |
| `RLS/ownership` | API+Postgres | user B acessa session user A | 403/nenhum dado |
| `bulk-sync mixed` | API+Postgres | lote com novo+duplicado+inválido | resumo por item correto |

### 13.3 E2E / aceite técnico

- [ ] UC-001: usuário abre treino do dia, registra séries, finaliza e vê resumo.
- [ ] UC-002: usuário marca refeição em 1 toque e registra água +250ml.
- [ ] UC-003: usuário busca exercício e abre detalhe.
- [ ] Offline: interromper rede, registrar série, recarregar app, reconectar, confirmar sync (sem duplicidade).
- [ ] Assinatura free: histórico > 7 dias bloqueado/limitado.
- [ ] Segurança: token de usuário A não acessa dados de B.

## 14. Rollout, migração e rollback

- **Pré-requisitos:** Supabase project com Postgres/Storage; envs configurados; migrations aplicadas; catálogo seed mínimo.
- **Passos de deploy:**
  1. Aplicar migrations SQL em ambiente (staging -> prod) em janela segura.
  2. Deploy `apps/api` (NestJS) com endpoints `/v1`.
  3. Deploy `apps/web` (Vite build) com feature flags desligadas.
  4. Ativar flags para beta interno: `execution.workout.enabled`, `execution.diet.enabled`.
  5. Ativar `execution.offline_sync.enabled` após smoke tests.
- **Feature flag/config:** env/config simples (`EXECUTION_WORKOUT_ENABLED=true` etc.) no MVP; provider de flags pode evoluir.
- **Backfill/migração:** não há dados legados. Seed catálogo via SQL idempotente.
- **Critério de sucesso pós-deploy:** taxa 5xx < 1%, p95 today < 2s, eventos de adesão sendo gerados, zero duplicidade em retries monitorada.
- **Rollback:** desabilitar flags; rollback deploy web/api; manter migrations aditivas (não remover colunas). Em incidente grave, suspender writes por flag e investigar via `sync_audit_logs`.

## 15. Riscos e mitigação

| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Contrato PlanReadPort indefinido (D-001) | Alto | Alta | Interface + DTO mínimo versionado; adapter mock/stub; contrato congelado antes de integrar |
| RT-002 | Conflito multi-dispositivo com LWW | Médio | Média | `client_updated_at`, auditoria, UX "sincronizado"; evoluir para merge por campo se necessário |
| RT-003 | Autosave gera excesso de writes | Médio | Média | debounce 800ms no cliente, bulk-sync, índices, rate limit suave |
| RT-004 | Divergência de timezone/"hoje" | Médio | Média | `localDate` explícito + timezone perfil; validação de janela de edição |
| RT-005 | Bypass RLS via service role | Alto | Baixa | não usar service role em fluxos de usuário; RLS + guards + testes cross-user |
| RT-006 | Catálogo incompleto | Médio | Média | seed curado MVP + CRUD admin futuro; placeholders de mídia |
| RT-007 | Outbox sem consumidor em tempo real | Baixo | Média | polling no módulo progresso; dedupe_key/idempotência |
| RT-008 | Divergência ORM (Drizzle vs Prisma) | Médio | Baixa | repositories isolam ORM; migrations SQL são fonte de verdade |
| RT-009 | IndexedDB/quota/compatibilidade browser | Médio | Baixa | fallback para memória + warning; sync ao reconectar; PWA test matrix |

## 16. Questões em aberto

- **Q-001 (PRD):** Catálogo inicial: quantos exercícios/receitas no lançamento?
- **Q-002 (PRD):** Offline completo ou apenas autosave local? (MVP assume fila + sync básico por A-003; confirmar expectativa de UX.)
- **Q-003:** Retenção LGPD: "limite 7 dias" significa ocultar ou apagar dados físicos? política de exclusão/anonimização.
- **Q-004 (Stack):** Confirmar Drizzle como ORM padrão (recomendado aqui) ou padronizar outro; definir convenção de migrations (drizzle-kit + SQL no Supabase).
- **Q-005 (Stack):** Modelo final de papéis/vínculo profissional-aluno e onde reside (Conta/Progresso); impacto em RLS para leitura por profissional.
- **Q-006:** Contrato real do read model de plano (campos, IDs estáveis de `exerciseRef`/`mealKey`, versão, timezone).
- **Q-007:** Semântica exata de "assinatura válida" e do limite free (bloqueia só histórico ou também execução após período?).
- **Q-008:** Fonte canônica de timezone (perfil Conta) e regra para mudança de timezone.
- **Q-009:** Endpoint de adesão para profissional será neste módulo ou em `progresso-engajamento-admin`?
- **Q-010:** Storage de mídia: bucket público com CDN ou signed URLs; política de cache/expiração.
- **Q-011:** FK para `auth.users` em Supabase migrations é permitida no ambiente alvo? (se não, manter `user_id uuid` sem FK cross-schema).
- **Q-012:** Estratégia de deploy/CI (Vercel/Fly/Render) e pipeline de migrations automatizadas.

## 17. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (gerado a partir do PTD/PRD/stack/Q&A) | Criação inicial do DTD com detalhamento implementável para MVP |
