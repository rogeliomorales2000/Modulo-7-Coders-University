---
title: "DTD — Progresso, Engajamento & Admin"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_ptd: "docs/ptds/PTD-progresso-engajamento-admin.md"
source_prd: "docs/prds/progresso-engajamento-admin/PRD-progresso-engajamento-admin.md"
stakeholders: ["Produto", "Engenharia", "Design", "Operações/Suporte", "Conteúdo", "Growth"]
---

# DTD — Progresso, Engajamento & Admin

## 1. Resumo

Este DTD detalha a implementação do MVP da capacidade **Progresso, Engajamento & Admin** do FitNutri AI, conforme o PTD fonte. O escopo cobre: (1) dashboard de progresso do aluno (7/30 dias) baseado em eventos de execução e agregados diários, (2) registro/histórico de peso e medidas, (3) preferências e dispatch de notificações push (FCM, feature-flag), (4) painel admin web para consulta/bloqueio de usuários, visão de assinaturas, métricas operacionais básicas e CRUD/publicação de catálogo (exercícios/receitas), (5) auditoria obrigatória de ações admin.

Implementação na stack padrão: Turborepo (Bun) com `apps/web` (React + Vite + Tailwind) e `apps/api` (NestJS + TypeScript). PostgreSQL (Supabase) como fonte de verdade; Supabase Auth (JWT) + RBAC no NestJS; RLS como defesa em profundidade; Supabase Storage para mídia de catálogo. ORM recomendado: **Drizzle** com migrations SQL versionadas (A-007/A-008 do Q&A). Eventos/analytics em Postgres (fatos + agregados) no MVP (A-005). Push via FCM com fila/tabela de dispatch e feature-flag (A-009). Sem BI externo e sem near-real-time no MVP.

**Resultado técnico esperado:** endpoints agregados p95 < 2s (RNF-001), dispatch push idempotente/best-effort (RNF-002), RBAC + auditoria transacional para ações críticas (RNF-003/RF-008/RN-003) e minimização de dados sensíveis no admin (RNF-004/LGPD).

## 2. Referências e rastreabilidade

- **PTD fonte:** `docs/ptds/PTD-progresso-engajamento-admin.md`
- **PRD fonte:** `docs/prds/progresso-engajamento-admin/PRD-progresso-engajamento-admin.md`
- **Stack:** `docs/stack-decisions.md`
- **PRDs dependentes (dados):** conta-acesso-perfis (users/roles/status), execucao-treino-dieta (execution events/check-ins), assinatura-monetizacao (subscription status) (A-004).
- **Itens cobertos (PTD):** OT-001..OT-006; RF-001..RF-008; RNF-001..RNF-005; RN-001..RN-003; UC-001..UC-003.
- **Pré-preenchido (Q&A):** A-001..A-009 (ver seção 3.3).

### Assunções

- **A-001 (Assunção, Q&A):** Métricas baseadas em eventos/check-ins de execução (treino/dieta), dados de plano e assinatura; agregação batch simples + consultas indexadas. Near-real-time não obrigatório no MVP.
- **A-002 (Assunção, Q&A):** Admin com RBAC (`admin`/`support`) no NestJS; acesso a dados sensíveis auditado e minimizado (LGPD).
- **A-003 (Assunção, Q&A):** Dashboards no web app (React) consumindo endpoints agregados NestJS; sem BI externo no MVP.
- **A-004 (Assunção, Q&A):** Dependências de dados: `conta-acesso-perfis`, `execucao-treino-dieta`, `assinatura-monetizacao`.
- **A-005 (Assunção, Q&A):** Modelo de eventos/analytics em PostgreSQL (tabelas de fatos/agregados) no MVP.
- **A-006 (Assunção, Q&A):** Turborepo `apps/web` + `apps/api` + `packages/shared`; módulos NestJS `progress`, `engagement`, `admin`, `audit`, `catalog` (neste DTD também `common/auth` compartilhado).
- **A-007 (Assunção, Q&A):** ORM recomendado Drizzle + migrations SQL. Supabase Auth JWT + RLS.
- **A-008 (Assunção, Q&A):** Testes Vitest/Jest + Supertest.
- **A-009 (Assunção, Q&A):** Push via FCM (feature-flag) com fila/tabela de dispatch.
- **A-010 (Assunção):** `execution_events` é gravado pelo domínio de execução no mesmo Postgres; este domínio consome por leitura/agregação. Contrato mínimo na seção 6.2.
- **A-011 (Assunção):** "Falhas de IA/pagamento" (RF-007) lidas de `ops_event_counters`/tabelas de domínio quando existirem; se ausentes, endpoint retorna `null` + `missingSources[]` (não bloqueia MVP).
- **A-012 (Assunção):** Quiet hours padrão 22:00–07:00 no timezone do usuário; configurável em `notification_preferences`.
- **A-013 (Assunção):** Catálogo: leitura autenticada para domínios internos; escrita restrita a `admin`.
- **A-014 (Assunção):** Soft-delete/despublicação para catálogo; sem delete físico se referenciado.
- **A-015 (Assunção):** `support` = leitura operacional (usuários/assinaturas/métricas/audit leitura opcional restrita); `admin` = mutações (bloqueio, catálogo, publicação). Confirmar com Produto/Ops (Q-003 PTD).
- **A-016 (Assunção):** Faixa de validação de peso 20–400 kg; cintura/quadril 30–250 cm; valores decimais positivos.
- **A-017 (Assunção):** Retenção inicial: audit logs 5 anos; `notification_deliveries` 90 dias; medidas/eventos/agregados enquanto conta ativa; anonimização/exclusão final a definir com jurídico (Q-007 PTD).
- **A-018 (Assunção):** Alerta de falha push quando taxa de falha > 10% por 15 min ou > 50 falhas absolutas (ajustável).
- **A-019 (Assunção):** Scheduler roda dentro de `apps/api` (Nest `@nestjs/schedule`) no MVP; protegido por lock distribuído simples em tabela `job_locks` para evitar execução duplicada em múltiplas réplicas.
- **A-020 (Assunção):** Identidade de usuário = `auth.users.id` (UUID, claim `sub` do JWT Supabase). Papéis vêm de `public.user_roles` (domínio conta) ou claim customizada; fallback para lookup em DB.

## 3. Escopo detalhado

### 3.1 Incluído (MVP)

- Schemas Postgres + migrations SQL (Drizzle) para: `body_measurements`, `notification_preferences`, `device_tokens`, `notification_deliveries`, `exercises`, `recipes`, `admin_audit_logs`, `user_progress_daily`, `user_progress_summary`, `ops_metrics_daily`, `job_locks` (e views/índices). (RF-001..RF-008)
- Leitura/consumo de `execution_events` (fonte domínio execução) e contrato mínimo. (A-004, A-010, RN-001)
- Endpoints REST NestJS para dashboard, medidas, preferências, device tokens, admin users/subscriptions/metrics/audit, catálogo CRUD/publish. (RF-001..RF-008)
- Módulos NestJS: `progress`, `engagement`, `admin`, `catalog`, `audit` + `common` (auth/rbac/audit decorator). (A-006)
- Jobs batch: agregação de progresso diária + agregação de métricas operacionais + dispatch de notificações elegíveis. (A-001, A-005, A-009)
- Integração FCM via Firebase Admin SDK, protegida por feature flag `push_notifications_v1`. (A-009)
- RBAC (`student/admin/support`) + auditoria append-only para ações críticas. (A-002, RN-003, RF-008)
- RLS policies para tabelas de dados do aluno (defesa em profundidade). (A-007)
- Telas React: Dashboard Progresso, Medidas (registro + histórico), Preferências de Notificação, Admin (Usuários, Assinaturas, Métricas, Catálogo Exercícios/Receitas, Auditoria).
- Testes unitários/integrados/contrato (Vitest/Jest + Supertest) e instrumentação básica.

### 3.2 Excluído / adiado

- BI externo, data warehouse, ETL/streaming. (A-003, NOT-001)
- Near-real-time/streaming de eventos. (A-001, NOT-003)
- Gamificação, comunidade/feed. (NOT-002)
- WhatsApp/canais além de push (e e-mail transacional fora deste domínio). (NOT-004)
- Edição admin de dados de saúde do aluno. (NOT-005)
- Fila externa (BullMQ/SQS) — adiar para V1 se volume exigir (RT-006).
- App mobile nativo; DTD assume consumo dos endpoints por web/mobile existente.

## 4. Visão de implementação

### 4.1 Componentes/módulos impactados

| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo (Turborepo) |
|---|---|---|---|
| `packages/shared` | novo/alterado | Tipos/DTOs/schemas Zod compartilhados (enums, payloads, contratos) | `packages/shared/src/contracts/{progress,engagement,admin,catalog,audit}.ts`, `packages/shared/src/index.ts` |
| `apps/api` bootstrap | alterado | Registro de módulos, pipes de validação, filtros de erro, ScheduleModule | `apps/api/src/app.module.ts`, `apps/api/src/main.ts` |
| `apps/api/common` | novo | Auth JWT guard, RBAC decorator/guard, request-context (userId/role), paginação, erros | `apps/api/src/common/{auth,rbac,http,db,observability}/**` |
| `ProgressModule` | novo | Dashboard, medidas, leitura de agregados | `apps/api/src/modules/progress/{progress.module,controller,service,repository,dto}.ts` |
| `EngagementModule` | novo | Preferências, devices, dispatch push, FCM adapter | `apps/api/src/modules/engagement/{engagement.module,controller,service,repository,dto,fcm.provider,dispatch.job}.ts` |
| `AdminModule` | novo | Consulta usuários/assinaturas, bloqueio/desbloqueio, métricas overview | `apps/api/src/modules/admin/{admin.module,controller,service,repository,dto}.ts` |
| `CatalogModule` | novo | CRUD/publicação exercícios/receitas | `apps/api/src/modules/catalog/{catalog.module,controller,service,repository,dto}.ts` |
| `AuditModule` | novo | Escrita/consulta audit log | `apps/api/src/modules/audit/{audit.module,service,repository,controller,dto}.ts` |
| `Aggregation jobs` | novo | Cron de agregação progresso e métricas operacionais | `apps/api/src/modules/progress/aggregation.job.ts`, `apps/api/src/modules/admin/ops-metrics.job.ts` |
| DB migrations/Drizzle | novo | Schema, índices, RLS SQL, migrations | `apps/api/drizzle.config.ts`, `apps/api/src/db/{schema,index,client}.ts`, `supabase/migrations/*.sql` (ou `apps/api/drizzle/migrations/*.sql` conforme convenção) |
| `apps/web` | novo/alterado | Rotas/telas aluno e admin, clients API, guards de rota | `apps/web/src/{pages,features,components,lib/api,lib/auth}/**` |
| Supabase Storage | config | Bucket de mídia de catálogo | bucket `catalog-media` (políticas de leitura pública autenticada/escrita admin) |

### 4.2 Diagrama de sequência/fluxo detalhado

```mermaid
sequenceDiagram
  autonumber
  participant U as Web/App (Aluno)
  participant API as NestJS API
  participant DB as PostgreSQL (Supabase)
  participant JOB as Cron/Scheduler
  participant FCM as FCM (Firebase)

  %% Dashboard
  U->>API: GET /v1/me/progress/dashboard?period=30d (JWT)
  API->>API: JwtAuthGuard + Roles(student)
  API->>DB: SELECT user_progress_summary + daily series (user_id, period)
  DB-->>API: agregados
  alt agregado stale/ausente
    API->>DB: SELECT COUNT/SUM FROM execution_events (fallback indexado)
    DB-->>API: contagens
  end
  API-->>U: 200 { frequencyWeekly, streakDays, checkins, sessionsCompleted, series, lastUpdatedAt, empty }

  %% Medida
  U->>API: POST /v1/me/measurements {weightKg,...}
  API->>DB: INSERT body_measurements
  DB-->>API: row
  API-->>U: 201 measurement

  %% Push dispatch
  JOB->>DB: SELECT due notification_preferences + active device_tokens + NOT EXISTS delivery(idempotency_key)
  DB-->>JOB: alvos elegíveis
  loop por alvo
    JOB->>DB: INSERT notification_deliveries (status=pending, idempotency_key unique)
    JOB->>FCM: send(token, payload)
    alt sucesso
      FCM-->>JOB: messageId
      JOB->>DB: UPDATE delivery status=sent, provider_message_id
    else erro terminal
      FCM-->>JOB: invalid token
      JOB->>DB: UPDATE delivery status=failed; UPDATE device_tokens active=false
    else erro transitório
      FCM-->>JOB: 5xx/timeout
      JOB->>DB: UPDATE delivery status=retry_pending, error_code
    end
  end
```

```mermaid
sequenceDiagram
  autonumber
  participant ADM as Web Admin
  participant API as NestJS API
  participant DB as PostgreSQL

  ADM->>API: POST /v1/admin/users/:id/block {reason} (JWT admin)
  API->>API: JwtAuthGuard + Roles(admin)
  API->>DB: BEGIN
  API->>DB: UPDATE user_account_status SET status='blocked'...
  API->>DB: INSERT admin_audit_logs (actor, action, target, before, after)
  alt audit insert falha
    API->>DB: ROLLBACK
    API-->>ADM: 500 AUDIT_REQUIRED
  else ok
    API->>DB: COMMIT
    API-->>ADM: 200 {status, auditId}
  end
``` 

## 5. Modelagem de dados detalhada

### 5.1 Schemas / estruturas

Convenções: tabelas `snake_case`, PK `id uuid default gen_random_uuid()` (ou `uuid_generate_v4()` conforme extensão Supabase), timestamps `timestamptz default now()`. Todas as tabelas do domínio em schema `public` (MVP). Colunas sensíveis minimizadas; sem PII desnecessária em logs.

#### `execution_events` (fonte domínio execução — leitura/contrato)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID do evento (dedupe) |
| user_id | uuid | sim | - | FK lógica users.id, idx | Dono |
| event_type | text | sim | - | enum/check: `workout_checkin`,`meal_checkin`,`session_completed`,`water_checkin` | Tipo |
| event_date | date | sim | - | idx com user_id | Data lógica do evento (timezone usuário resolvida na origem; A-010) |
| occurred_at | timestamptz | sim | now() |  | Momento real |
| source_id | uuid/text | não | null |  | ID da sessão/refeição/plano origem |
| metadata | jsonb | não | '{}' |  | Dados não sensíveis (ex.: duration_min) |
| created_at | timestamptz | sim | now() |  | Ingestão |

*Ownership:* domínio execução (A-010). Este DTD assume existência/leitura; se ausente, criar tabela com mesmo contrato na migration de base e marcar dependência D-001.

#### `user_progress_daily`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | UNIQUE(user_id,date) | Usuário |
| date | date | sim | - |  | Dia agregado |
| checkins_count | int | sim | 0 | >=0 | Total check-ins |
| workouts_completed | int | sim | 0 | >=0 | Treinos concluídos |
| meals_completed | int | sim | 0 | >=0 | Refeições concluídas |
| water_count | int | sim | 0 | >=0 | Check-ins de água |
| active_minutes | int | não | null | >=0 | Opcional |
| source_last_event_at | timestamptz | não | null |  | Rastreio de rebuild |
| updated_at | timestamptz | sim | now() |  |  |

#### `user_progress_summary`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| user_id | uuid | sim | - | PK, FK lógica users | Usuário |
| weekly_frequency | int | sim | 0 | >=0 | Dias ativos últimos 7 dias |
| streak_days | int | sim | 0 | >=0 | Sequência atual de dias com atividade |
| last_activity_date | date | não | null |  | Última atividade |
| checkins_7d | int | sim | 0 | >=0 |  |
| checkins_30d | int | sim | 0 | >=0 |  |
| sessions_completed_7d | int | sim | 0 | >=0 |  |
| sessions_completed_30d | int | sim | 0 | >=0 |  |
| last_calculated_at | timestamptz | sim | now() |  | Freshness |
| updated_at | timestamptz | sim | now() |  |  |

#### `body_measurements`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | idx | Dono |
| measured_at | date | sim | - | <= current_date | Data da medida |
| weight_kg | numeric(5,2) | sim | - | 20.00-400.00 | Peso |
| waist_cm | numeric(5,2) | não | null | 30.00-250.00 | Cintura |
| hip_cm | numeric(5,2) | não | null | 30.00-250.00 | Quadril |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

*LGPD:* dado corporal/saúde (Alta). Não expor em endpoints admin.

#### `notification_preferences`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| user_id | uuid | sim | - | PK | Dono |
| workout_enabled | boolean | sim | true |  |  |
| meal_enabled | boolean | sim | true |  |  |
| water_enabled | boolean | sim | false |  |  |
| workout_times | jsonb | sim | '["08:00"]' | array HH:mm |  |
| meal_times | jsonb | sim | '["12:00","19:00"]' | array HH:mm |  |
| water_times | jsonb | sim | '["10:00","15:00"]' | array HH:mm |  |
| timezone | text | sim | 'America/Sao_Paulo' | IANA tz |  |
| quiet_hours_start | time | sim | '22:00' |  | A-012 |
| quiet_hours_end | time | sim | '07:00' |  | A-012 |
| push_opt_in | boolean | sim | false |  | RN-002 |
| updated_at | timestamptz | sim | now() |  |  |

#### `device_tokens`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | idx | Dono |
| platform | text | sim | - | check: `ios`,`android`,`web` |  |
| token_hash | text | sim | - | UNIQUE(token_hash) | SHA-256 do token (não armazenar plaintext; A-017/segurança) |
| token_encrypted | text | não | null |  | Opcional: envelope criptografado se necessário para reenvio; default null no MVP (A-021) |
| push_permission | boolean | sim | true |  |  |
| active | boolean | sim | true |  |  |
| last_seen_at | timestamptz | sim | now() |  |  |
| created_at | timestamptz | sim | now() |  |  |

**A-021 (Assunção):** MVP armazena `token_hash` para dedupe e não reenvia por token bruto; o token bruto é recebido no registro e usado apenas para validar/atualizar. Se envio exigir token bruto persistido, armazenar `token_encrypted` com chave de app (AES-GCM) e restringir acesso ao serviço. (Questão em aberto Q-009.)

#### `notification_deliveries`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim | - | idx |  |
| device_token_id | uuid | não | null | FK device_tokens.id |  |
| type | text | sim | - | `workout`,`meal`,`water` |  |
| scheduled_slot | timestamptz | sim | - |  | Slot calculado |
| idempotency_key | text | sim | - | UNIQUE | `user:{id}:type:{type}:slot:{yyyy-mm-ddThh:mmZ}` |
| status | text | sim | `pending` | `pending`,`sent`,`failed`,`skipped_opt_out`,`skipped_permission`,`retry_pending` |  |
| provider_message_id | text | não | null |  |  |
| error_code | text | não | null |  |  |
| attempts | int | sim | 0 | >=0 |  |
| sent_at | timestamptz | não | null |  |  |
| created_at | timestamptz | sim | now() |  |  |

#### `exercises`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| name | text | sim | - | min 2 |  |
| muscle_group | text | sim | - |  | ex.: chest/back/legs/... |
| equipment | text | não | null |  |  |
| instructions | text | sim | - |  |  |
| media_url | text | não | null | URL/storage path |  |
| tags | jsonb | sim | '[]' | array string |  |
| status | text | sim | 'draft' | `draft`,`published`,`archived` |  |
| created_by | uuid | sim | - |  | actor |
| updated_by | uuid | sim | - |  | actor |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `recipes`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| name | text | sim | - |  |  |
| meal_type | text | sim | - | `breakfast`,`lunch`,`dinner`,`snack` |  |
| ingredients | jsonb | sim | '[]' | array {name,quantity,unit} |  |
| portion | text | sim | - |  |  |
| restrictions_tags | jsonb | sim | '[]' | array | ex.: lactose_free |
| status | text | sim | 'draft' | `draft`,`published`,`archived` |  |
| created_by | uuid | sim | - |  |  |
| updated_by | uuid | sim | - |  |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `admin_audit_logs` (append-only)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| actor_user_id | uuid | sim | - | idx |  |
| actor_role | text | sim | - | `admin`,`support` |  |
| action | text | sim | - | ex.: `user.block`,`catalog.exercise.publish` |  |
| target_type | text | sim | - | `user`,`exercise`,`recipe`,`subscription` |  |
| target_id | text | sim | - |  |  |
| before | jsonb | não | null | resumo, sem PII desnecessária |  |
| after | jsonb | não | null | resumo |  |
| request_id | text | não | null |  | correlação |
| ip_hash | text | não | null | hash (minimização) |  |
| user_agent | text | não | null | truncado |  |
| created_at | timestamptz | sim | now() |  | imutável |

#### `ops_metrics_daily`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| metric_date | date | sim | - | PK |  |
| mau | int | não | null |  | pode ser null se fonte ausente |
| new_signups | int | não | null |  |  |
| conversions | int | não | null |  |  |
| active_checkins_avg | numeric(10,2) | não | null |  |  |
| ai_failures | int | não | null |  | A-011 |
| payment_failures | int | não | null |  | A-011 |
| push_opt_in_rate | numeric(5,2) | não | null | 0-100 |  |
| missing_sources | jsonb | sim | '[]' |  | A-011 |
| calculated_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `user_account_status` (domínio conta — leitura/espelho mínimo)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| user_id | uuid | sim | - | PK |  |
| status | text | sim | 'active' | `active`,`blocked` |  |
| blocked_reason | text | não | null |  |  |
| blocked_at | timestamptz | não | null |  |  |
| updated_by | uuid | não | null |  | admin |

*Ownership:* conta-acesso-perfis (A-004). Reutilizar se existir; caso contrário criar tabela mínima e registrar dependência.

#### `job_locks` (operacional)

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| name | text | sim | - | PK | ex.: `aggregate_progress_daily` |
| locked_until | timestamptz | sim | - |  |  |
| locked_by | text | não | null |  | instance id |
| updated_at | timestamptz | sim | now() |  |  |

### 5.2 Índices, constraints e relacionamentos

- `execution_events`: INDEX `(user_id, event_date DESC)`, INDEX `(user_id, event_type, event_date)`, UNIQUE opcional `(id)` já PK; considerar UNIQUE `(user_id, event_type, source_id, event_date)` se fonte puder duplicar (A-010). 
- `user_progress_daily`: UNIQUE `(user_id, date)`, INDEX `(date)`.
- `user_progress_summary`: PK `(user_id)`.
- `body_measurements`: INDEX `(user_id, measured_at DESC)`.
- `notification_preferences`: PK `(user_id)`.
- `device_tokens`: UNIQUE `(token_hash)`, INDEX `(user_id, active)`.
- `notification_deliveries`: UNIQUE `(idempotency_key)`, INDEX `(status, scheduled_slot)`, INDEX `(user_id, created_at DESC)`.
- `exercises/recipes`: INDEX `(status, updated_at DESC)`, GIN opcional em tags jsonb (V1). 
- `admin_audit_logs`: INDEX `(created_at DESC)`, INDEX `(actor_user_id, created_at DESC)`, INDEX `(target_type, target_id)`. Sem UPDATE/DELETE por policy/app.
- `ops_metrics_daily`: PK `(metric_date)`.
- FKs lógicas para `auth.users(id)` onde suportado; em Supabase usar `references auth.users(id)` ou validar por app (confirmar em DDL real). Relações de domínio externo tratadas como soft-dependency (A-004).

### 5.3 Migração de dados

| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_progress_engagement_admin_base` | Cria enums/checks, tabelas catálogo, medidas, prefs, device_tokens, deliveries, audit, ops_metrics_daily, job_locks | `CREATE TABLE ...` + índices + triggers `updated_at` | `DROP TABLE` (somente ambientes sem dados) | Baixo em ambiente novo |
| `0002_progress_aggregates` | Cria `user_progress_daily`, `user_progress_summary` | `CREATE TABLE ...` | drop | Baixo |
| `0003_execution_events_contract` | Cria `execution_events` se não existir (compat) + índices | `CREATE TABLE IF NOT EXISTS` | não dropar se domínio execução usar | Médio (ownership) |
| `0004_rls_policies` | Habilita RLS e policies para tabelas do aluno | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY; CREATE POLICY ...` | `DROP POLICY`/disable | Médio (pode bloquear acesso) |
| `0005_backfill_progress_aggregates` | Backfill idempotente a partir de `execution_events` | script/job `rebuildDaily` por intervalo | rebuild novamente | Médio (volume) |

Estratégia: migrations versionadas (Drizzle SQL) aplicadas por ambiente. Expand/contract: adicionar colunas nullable/default; nunca renomear campo usado sem janela de compatibilidade. Backfill executado após deploy da API com job manual/admin endpoint interno protegido.

## 6. Contratos de interface detalhados

### 6.1 APIs/endpoints

Convenções: base `/v1`. Auth: `Authorization: Bearer <supabase_jwt>`. Content-Type JSON. Erros padrão:

```json
{ "error": { "code": "STRING_CODE", "message": "Humano", "details": [], "requestId": "..." } }
```

Paginação: `page` (1-based, default 1), `limit` (default 20, max 100). Resposta paginada: `{ "items": [], "page": 1, "limit": 20, "total": 0 }`.

#### `GET /v1/me/progress/dashboard?period=7d|30d`
- **Objetivo:** Retornar métricas de progresso do aluno autenticado. (RF-001, OT-001)
- **Auth/permissão:** `student` (dono; `user_id` do token).
- **Request:** query `period` enum `7d|30d` (default `7d`).
- **Response 200:**
```json
{
  "period": "30d",
  "timezone": "America/Sao_Paulo",
  "empty": false,
  "lastUpdatedAt": "2026-12-15T02:05:00Z",
  "metrics": {
    "frequencyWeekly": 4,
    "streakDays": 6,
    "checkins": 18,
    "sessionsCompleted": 9
  },
  "series": [
    { "date": "2026-12-01", "checkins": 2, "workoutsCompleted": 1, "mealsCompleted": 1 }
  ]
}
```
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 400 `INVALID_PERIOD` | period fora de 7d/30d | details.field=period | não |
| 401 `UNAUTHORIZED` | JWT ausente/inválido | - | não |
| 500 `INTERNAL_ERROR` | falha DB | requestId | sim |

#### `GET /v1/me/measurements?from=&to=&page=&limit=`
- **Objetivo:** Listar histórico de medidas. (RF-002)
- **Auth:** `student` (dono).
- **Request:** `from`,`to` (YYYY-MM-DD, opcionais), paginação.
- **Response 200:**
```json
{ "items": [ { "id":"uuid","measuredAt":"2026-12-10","weightKg":82.5,"waistCm":90,"hipCm":102,"createdAt":"..." } ], "page":1, "limit":20, "total":1 }
```
- **Erros:** 400 `INVALID_DATE_RANGE`, 401.

#### `POST /v1/me/measurements`
- **Objetivo:** Registrar peso/medidas. (RF-002)
- **Auth:** `student`.
- **Request:**
```json
{ "measuredAt": "2026-12-15", "weightKg": 82.5, "waistCm": 90.0, "hipCm": 102.0 }
```
- **Response 201:** objeto criado.
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 400 `VALIDATION_ERROR` | faixa inválida, data futura, campo ausente | details por campo | não |
| 401 | sem auth |  | não |

#### `GET /v1/me/notification-preferences`
- **Objetivo:** Obter preferências. (RF-003)
- **Auth:** `student`.
- **Response 200:**
```json
{ "workoutEnabled":true,"mealEnabled":true,"waterEnabled":false,"workoutTimes":["08:00"],"mealTimes":["12:00","19:00"],"waterTimes":["10:00"],"timezone":"America/Sao_Paulo","quietHoursStart":"22:00","quietHoursEnd":"07:00","pushOptIn":true }
```

#### `PUT /v1/me/notification-preferences`
- **Objetivo:** Atualizar preferências. (RF-003, RN-002)
- **Auth:** `student`.
- **Request:** mesmo shape (campos parciais permitidos; semântica PATCH-like via PUT com merge definido — **A-022 Assunção**: PUT aceita payload completo; campos omitidos mantêm valor atual).
- **Response 200:** preferências salvas.
- **Erros:** 400 `INVALID_SCHEDULE` (HH:mm inválido, timezone inválida, array vazio quando enabled=true sem opt-out explícito).

#### `POST /v1/me/devices`
- **Objetivo:** Registrar/atualizar device token. (RF-003)
- **Auth:** `student`.
- **Request:**
```json
{ "platform": "android", "token": "<fcm_token>", "pushPermission": true }
```
- **Response 200:** `{ "id": "uuid", "registered": true }` (token não é ecoado).
- **Erros:** 400 `VALIDATION_ERROR`, 401.

#### `GET /v1/admin/users?query=&page=&limit=`
- **Objetivo:** Buscar usuários. (RF-004)
- **Auth/permissão:** `admin` ou `support`.
- **Request:** `query` (email/id parcial; min 2 chars para email).
- **Response 200:**
```json
{ "items":[{ "id":"uuid","emailMasked":"j***@e***.com","accountStatus":"active","subscriptionStatus":"active","createdAt":"..." }], "page":1,"limit":20,"total":1 }
```
- **Erros:** 400 `INVALID_QUERY`, 401, 403 `FORBIDDEN_ROLE`.

#### `GET /v1/admin/users/:id`
- **Objetivo:** Detalhe operacional mínimo. (RF-004)
- **Auth:** `admin`/`support`.
- **Response 200:** `{ "id","emailMasked","accountStatus","subscriptionStatus","planName","lastLoginAt","createdAt" }` (sem medidas/peso). 

#### `POST /v1/admin/users/:id/block`
- **Objetivo:** Bloquear usuário. (RF-004, RF-008, RN-003)
- **Auth:** `admin` somente (A-015).
- **Request:** `{ "reason": "fraude confirmada" }` (reason opcional, max 500).
- **Response 200:** `{ "userId":"uuid","status":"blocked","auditId":"uuid" }`
- **Erros:** 403 `FORBIDDEN_ROLE`, 404 `USER_NOT_FOUND`, 409 `ALREADY_BLOCKED`, 500 `AUDIT_REQUIRED`.

#### `POST /v1/admin/users/:id/unblock`
- **Objetivo:** Desbloquear. (RF-004, RF-008)
- **Auth:** `admin`.
- **Request:** `{ "reason": "revisado" }`.
- **Response 200:** `{ "userId","status":"active","auditId" }`.

#### `GET /v1/admin/catalog/exercises?query=&status=&page=&limit=`
- **Objetivo:** Listar exercícios. (RF-005)
- **Auth:** `admin`/`support` (leitura).
- **Response 200:** lista paginada.

#### `POST /v1/admin/catalog/exercises`
- **Objetivo:** Criar exercício. (RF-005, RF-008)
- **Auth:** `admin`.
- **Request:**
```json
{ "name":"Supino reto","muscleGroup":"chest","equipment":"barbell","instructions":"...","mediaUrl":"https://...","tags":["push"],"status":"draft" }
```
- **Response 201:** recurso criado (inclui `id`).

#### `PUT /v1/admin/catalog/exercises/:id`
- **Objetivo:** Atualizar exercício. (RF-005, RF-008)
- **Auth:** `admin`.
- **Request:** campos editáveis.
- **Response 200:** recurso atualizado.

#### `POST /v1/admin/catalog/exercises/:id/publish`
- **Objetivo:** Publicar. (RF-005, RF-008, RN-003)
- **Auth:** `admin`.
- **Response 200:** `{ "id","status":"published","auditId" }`.
- **Erros:** 400 `CATALOG_INVALID_STATE` (campos mínimos ausentes), 404.

#### `POST /v1/admin/catalog/exercises/:id/unpublish`
- **Objetivo:** Despublicar. (RF-005)
- **Auth:** `admin`.
- **Response 200:** `{ "id","status":"archived","auditId" }`.

#### `GET/POST/PUT/publish/unpublish /v1/admin/catalog/recipes...`
- **Objetivo:** CRUD/publicação de receitas. (RF-006, RF-008)
- **Auth:** leitura `admin|support`; mutação `admin`.
- **Request (POST):**
```json
{ "name":"Omelete","mealType":"breakfast","ingredients":[{"name":"ovo","quantity":2,"unit":"un"}],"portion":"1 porção","restrictionsTags":["gluten_free"],"status":"draft" }
```
- **Responses/erros:** análogos a exercises.

#### `GET /v1/admin/subscriptions?query=&status=&page=&limit=`
- **Objetivo:** Visão operacional de assinaturas. (RF-007, D-002)
- **Auth:** `admin|support`.
- **Response 200:** `{ "items":[{ "subscriptionId","userId","emailMasked","status","plan","currentPeriodEnd","updatedAt"}], ... }`
- **Nota:** dados vêm de tabela/view do domínio assinatura (A-004). Se indisponível, retornar 503 `DEPENDENCY_UNAVAILABLE` com flag (não mockar).

#### `GET /v1/admin/metrics/overview?from=&to=`
- **Objetivo:** Métricas operacionais básicas. (RF-007)
- **Auth:** `admin|support`.
- **Request:** período (default últimos 30 dias).
- **Response 200:**
```json
{ "from":"2026-11-16","to":"2026-12-15","lastUpdatedAt":"2026-12-15T02:10:00Z","stale":false,"metrics":{ "mau":1200,"newSignups":300,"conversions":85,"activeCheckinsAvg":4.2,"aiFailures":3,"paymentFailures":7,"pushOptInRate":52.3 }, "missingSources":[] }
```

#### `GET /v1/admin/audit-logs?actor=&action=&targetType=&targetId=&from=&to=&page=&limit=`
- **Objetivo:** Consultar trilha. (RF-008)
- **Auth:** `admin` (A-015; support apenas se confirmado — default negar).
- **Response 200:** itens paginados com `before/after` resumidos.

### 6.2 Eventos/mensagens (se aplicável)

#### `execution_events` (tabela/contrato lógico)
- **Schema/payload mínimo:** `{ id, user_id, event_type, event_date, occurred_at, source_id?, metadata? }`.
- **Produtor/consumidor:** produtor = domínio Execução Treino & Dieta; consumidor = `ProgressModule` (leitura) e `AggregationService`.
- **Idempotência/dedup:** dedupe por `id` (PK). Agregação deve ser idempotente por (`user_id`,`date`) via upsert. Contagem distinta por `event_id` quando reprocessando.
- **Ordenação/garantias:** at-least-once na origem; eventos fora de ordem aceitos se `event_date` presente; rebuild corrige.

#### `notification dispatch` (tabela `notification_deliveries` como fila)
- **Schema/payload:** `{ id, user_id, device_token_id, type, scheduled_slot, idempotency_key, status }`.
- **Produtor/consumidor:** produtor = `NotificationDispatchJob`; consumidor = `NotificationDispatchService`/FCM provider.
- **Idempotência/dedup:** UNIQUE `idempotency_key`; insert com `ON CONFLICT DO NOTHING`.
- **Ordenação/garantias:** best-effort; sem ordenação global; por usuário/slot.
- **Retenção:** 90 dias (A-017).

#### `admin.action.performed` (lógico, persistido como audit log)
- **Payload:** `{ actorUserId, actorRole, action, targetType, targetId, before, after, requestId, createdAt }`.
- **Produtor/consumidor:** Admin/Catalog services; consumidor = AuditModule/DB.
- **Idempotência:** `id` UUID por ação; gravação na mesma transação da ação crítica.
- **Garantia:** se gravação falhar, ação falha (RN-003).

### 6.3 Interfaces internas (assinaturas)

- `ProgressQueryService.getDashboard(userId: string, period: '7d'|'30d', tz: string): Promise<DashboardDto>` — lê summary/daily; fallback para eventos; retorna `empty=true` quando sem dados.
- `ProgressAggregationService.rebuildUserRange(userId: string, from: Date, to: Date): Promise<void>` — idempotente; upsert por dia.
- `ProgressAggregationService.rebuildDaily(date: Date): Promise<{users:number}>` — varre usuários com eventos na data.
- `MeasurementService.create(userId, dto): Promise<MeasurementDto>` — valida faixa/data; insere.
- `MeasurementService.list(userId, filter): Promise<Page<MeasurementDto>>`.
- `NotificationPreferenceService.getOrCreate(userId): Promise<PreferenceDto>`.
- `NotificationPreferenceService.upsert(userId, dto): Promise<PreferenceDto>` — valida HH:mm/timezone/quiet hours.
- `DeviceTokenService.register(userId, dto): Promise<{id:string}>` — hash token; upsert por `token_hash`; ativa.
- `NotificationDispatchService.dispatchDue(now: Date): Promise<DispatchReport>` — calcula slots elegíveis, respeita opt-in/permission/quiet hours, cria delivery (idempotent), envia FCM, atualiza status.
- `FcmProvider.send(input:{token:string,type:string,slot:string}): Promise<{providerMessageId:string}>` — adapter isolado; feature flag.
- `AdminUserService.search(query,page,limit): Promise<Page<AdminUserDto>>` — máscara PII.
- `AdminUserService.block(actor, userId, reason?): Promise<{auditId:string}>` — transação + audit; RBAC admin.
- `CatalogService.createExercise(actor,dto) / update / publish / unpublish` — valida; em mutação chama `AuditLogService.record`.
- `AuditLogService.record(tx, entry): Promise<{id:string}>` — append-only; falha propaga.
- `AuditLogQueryService.list(filters): Promise<Page<AuditLogDto>>`.
- `OpsMetricsService.getOverview(from,to): Promise<OpsMetricsDto>` — lê `ops_metrics_daily`; marca `stale` se `lastUpdatedAt` > 26h.

## 7. Lógica detalhada e algoritmos

### 7.1 Dashboard (RF-001, RN-001, OT-001)

- **Entrada:** `userId`, `period` (`7d|30d`), `timezone` (preferências do usuário; default `America/Sao_Paulo`).
- **Saída:** `DashboardDto`.
- **Passos (pseudocódigo):**
```text
1. validar period in {7d,30d} senão 400 INVALID_PERIOD
2. rangeEnd = today(timezone); rangeStart = rangeEnd - (periodDays-1)
3. summary = repo.getSummary(userId)
4. series = repo.getDailySeries(userId, rangeStart, rangeEnd)
5. if summary ausente OR summary.last_calculated_at < startOfTodayUTC:
     facts = repo.countEventsByType(userId, rangeStart, rangeEnd)  // fallback indexado
     metrics = computeMetrics(facts, series)
     lastUpdatedAt = now()
     stale=false (calculado on-read)
   else:
     metrics = mapSummary(summary, period)
     lastUpdatedAt = summary.last_calculated_at
6. if no events and no measurements context: empty=true, métricas zeradas
7. return DashboardDto
```
- **Invariantes/validações:** métricas nunca negativas; contagem baseada apenas em `execution_events`/agregados derivados (RN-001).
- **Idempotência/concorrência:** leitura pura; fallback não escreve.

### 7.2 Agregação diária (A-001, A-005, OT-006)

- **Entrada:** `date` (dia alvo) ou range.
- **Saída:** upserts em `user_progress_daily` e `user_progress_summary`.
- **Passos:**
```text
1. adquirir job_lock('aggregate_progress_daily', ttl=15min); se não adquirir, sair
2. users = distinct user_id from execution_events where event_date = date
3. para cada user (batch 500):
   counts = SELECT count(*) filter by event_type ...
   upsert user_progress_daily(user_id,date,counts,updated_at=now())
   recompute summary (janela 30 dias): streak, weekly_frequency, sessions_7d/30d, checkins_7d/30d
   upsert user_progress_summary(...)
4. registrar métricas/log (duration, users, errors)
5. liberar lock
```
- **Idempotência:** upsert por chave natural; rebuild produz mesmo resultado para mesmos fatos.
- **Concorrência:** `job_locks` evita dupla execução; batches transacionais por usuário.

### 7.3 Streak (RF-001)

- **Entrada:** dias com atividade (dates) até hoje.
- **Saída:** `streakDays`.
- **Passos:**
```text
1. obter set de datas com (checkins_count > 0) nos últimos 365 dias (limite)
2. cursor = today
3. if cursor não ativo: cursor = yesterday (tolerar dia corrente sem check-in ainda)
4. streak=0; while cursor in activeDates: streak++; cursor = cursor-1
5. return streak
```
- **Edge case:** timezone muda streak boundary; usar timezone do usuário (A-012/A-022).

### 7.4 Registro de medidas (RF-002)

- **Entrada:** `userId`, `measuredAt`, `weightKg`, `waistCm?`, `hipCm?`.
- **Saída:** measurement criado.
- **Passos:**
```text
1. validar measuredAt <= today
2. validar weightKg em [20,400]; opcionais em [30,250]
3. INSERT body_measurements (...)
4. retornar row
```
- **Idempotência/concorrência:** não idempotente por padrão (múltiplas medidas no dia permitidas como entradas distintas; A-023). Se produto quiser 1 por dia, adicionar UNIQUE `(user_id, measured_at)` em V1.

### 7.5 Dispatch de notificações (RF-003, RN-002, A-009)

- **Entrada:** `now`.
- **Saída:** relatório `{scanned,sent,skipped,failed}`.
- **Passos:**
```text
1. if featureFlag push_notifications_v1 == off: return skipped_all
2. adquirir job_lock('dispatch_notifications', ttl=5min)
3. candidates = prefs where push_opt_in=true AND has enabled type
4. para cada candidate:
   localNow = now in timezone
   if inQuietHours(localNow, quietHours): continue
   dueTypes = types whose configured HH:mm matches current 5-min slot
   for each dueType:
     devices = active device_tokens with push_permission=true
     if none: record delivery skipped_permission (idempotent) continue
     for each device:
       slot = truncateTo5Min(localNow)
       key = `user:${u}:type:${t}:slot:${slotIso}`
       insert delivery pending ON CONFLICT DO NOTHING -> if conflict continue
       try send FCM(token) -> update sent
       catch terminal(token invalid) -> update failed, deactivate device
       catch transient -> update retry_pending, attempts++
5. retry retry_pending with attempts < 3 and age < 30min (backoff 5/15 min)
6. liberar lock
```
- **Invariantes:** nunca enviar se `push_opt_in=false` (RN-002). Nunca duplicar por slot (UNIQUE key). 
- **Concorrência:** lock + unique key.

### 7.6 Ação admin com auditoria (RF-004/5/6/8, RN-003)

- **Entrada:** `actor`, `action`, `target`, `mutation`.
- **Saída:** resultado + `auditId`.
- **Passos:**
```text
1. validar RBAC
2. BEGIN TRANSACTION
3. before = select current state (mínimo)
4. apply mutation
5. auditId = insert admin_audit_logs(actor,action,target,before,after,requestId)
6. COMMIT
7. return {result,auditId}
```
- **Falha:** qualquer erro em 3-5 => ROLLBACK; retornar 500 `AUDIT_REQUIRED` quando falha for na auditoria, ou erro específico da mutação.
- **Idempotência:** bloquear usuário já bloqueado => 409 (ou idempotente 200 com mesmo estado; **A-024 Assunção**: usar 409 para clareza operacional).

## 8. Tratamento de erros, edge cases e estados

| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| Sem dados de progresso | sem summary/daily/events | 200 com métricas zeradas, `empty=true` | counter `dashboard_empty_total` | - |
| `period` inválido | validação DTO | rejeitar | warn | 400 `INVALID_PERIOD` |
| Medida inválida/futura | DTO/service | rejeitar | warn | 400 `VALIDATION_ERROR` |
| Push opt-out | `push_opt_in=false` | não enviar; registrar skip | `push_skipped_total{reason=opt_out}` | - |
| Permissão SO negada | `push_permission=false`/sem device | skip | `push_skipped_total{reason=permission}` | - |
| Token FCM inválido | erro provider `registration-token-not-registered` | marcar device inativo, delivery failed | `push_failed_total{reason=invalid_token}` | - |
| Falha transitória FCM | timeout/5xx | retry_pending até 3 tentativas | `push_retry_total` | - |
| Job duplicado | lock não adquirido | sair silenciosamente | info `job_skipped_lock` | - |
| Evento duplicado | unique/conflict | ignorar na contagem/rebuild | counter `event_dedup_total` | - |
| Admin sem permissão | RBAC guard | negar | audit de acesso negado opcional (A-025) | 403 `FORBIDDEN_ROLE` |
| Falha ao gravar audit | insert erro | rollback mutação | `audit_write_failure_total` + alerta | 500 `AUDIT_REQUIRED` |
| Usuário inexistente (admin) | query vazia | 404 | warn | 404 `USER_NOT_FOUND` |
| Bloqueio repetido | status já blocked | 409 | info | 409 `ALREADY_BLOCKED` |
| Catálogo item referenciado para delete físico | tentativa delete | recusar; usar unpublish | warn | 409 `CATALOG_IN_USE` |
| Dependência assinatura indisponível | timeout/erro integração | 503 para endpoint de assinaturas/métrica parcial | error + metric | 503 `DEPENDENCY_UNAVAILABLE` |
| Job agregação falhou | exceção | retry próximo ciclo; `stale=true` | `aggregation_job_failures_total` | - |

**A-025 (Assunção):** tentativas 403 em rotas admin são logadas em log estruturado (sem PII sensível), não em `admin_audit_logs` de negócio.

## 9. Segurança e privacidade (implementação)

- **AutN/AuthZ:** `JwtAuthGuard` valida JWT Supabase (JWKS/secret conforme config). `RolesGuard` lê papel de `user_roles` (DB) com cache curto em memória (60s) ou claim; **A-020**. Matriz: `student` acessa `/v1/me/*` apenas próprio `sub`; `support` lê `/v1/admin/users|subscriptions|metrics` e `/v1/admin/catalog/*` GET; `admin` lê tudo admin + mutações + `/v1/admin/audit-logs`.
- **Validação/sanitização:** `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`). DTOs com class-validator/zod (compartilhar schemas em `packages/shared` quando útil). Limites de tamanho (reason 500 chars, instructions 5000 chars, paginação max 100).
- **Proteção de dados sensíveis/PII:** medidas corporais só em `/v1/me/*`. Admin DTOs excluem campos de saúde. E-mail mascarado (`j***@domain.com`). Logs sem payload corporal; `before/after` de audit com campos permitidos (status/ids/campos catálogo). Token push não exposto.
- **RLS (defesa em profundidade, A-007):** habilitar RLS em `body_measurements`, `notification_preferences`, `device_tokens`, `user_progress_daily`, `user_progress_summary`. Policies: `select/insert/update` onde `auth.uid() = user_id`. Tabelas admin/catalog/audit: sem acesso direto por anon/authenticated; acesso via service role/controlado no backend. (Detalhe fino em migration SQL.)
- **Auditoria:** `admin_audit_logs` append-only; trigger DB para bloquear UPDATE/DELETE (A-026 Assunção). Ações auditadas: block/unblock, create/update/publish/unpublish exercise/recipe, alterações futuras sensíveis.
- **Segredos/configuração:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (somente API), `SUPABASE_JWT_SECRET/JWKS`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `PUSH_NOTIFICATIONS_V1_ENABLED`. Nunca no bundle web.
- **Rate limit:** aplicar throttling em rotas admin e mutações (ex.: 60 req/min por ator; login é domínio conta).

## 10. Observabilidade (implementação)

- **Logs estruturados (JSON):** campos `timestamp,level,service,module,requestId,userId,actorId,role,action,targetType,targetId,durationMs,result,errorCode`. Não logar body de medidas/token.
- **Métricas:** `http_request_duration_ms{route,method,status}`; `dashboard_query_duration_ms{period}`; `aggregation_job_duration_ms{job}`; `aggregation_job_last_success_timestamp{job}`; `aggregation_job_failures_total{job}`; `push_sent_total{type,status}`; `push_retry_total{type}`; `push_skipped_total{reason}`; `push_opt_in_rate` (gauge diária); `audit_log_write_failures_total`; `admin_action_total{action,result}`.
- **Traces/spans:** spans HTTP NestJS, DB queries críticas (dashboard/agregação), job runs, chamada FCM.
- **Alertas:** job agregação falha 2 ciclos consecutivos (severidade alta); `dashboard_query_duration_ms` p95 > 2000ms por 15min (média); `audit_log_write_failures_total` > 0 (crítica); taxa falha push > 10%/15min (média) (A-018).

## 11. Performance e capacidade

- **Metas:** dashboard p95 < 2s (RNF-001); listagens admin < 2s p95; jobs diários concluem em janela noturna.
- **Estratégias:** leitura por `user_progress_summary` (1 row) + série `user_progress_daily` (7/30 rows); índices `(user_id,date)`; fallback indexado limitado a range; paginação obrigatória; payloads enxutos; sem N+1 (queries agregadas).
- **Cache:** sem cache externo no MVP (Q-008). Opcional cache in-memory por processo de 30s para summary (A-027 Assunção, desligado por padrão).
- **Limites/timeouts:** timeout DB 5s; timeout FCM 10s; batch agregação 500 usuários; retries push máx 3; paginação max 100.
- **Capacidade inicial:** suportar dezenas de milhares de usuários com agregados; se > 100k usuários ativos/dia, mover job para worker dedicado (V1).

## 12. Plano de mudanças (arquivos/módulos)

| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF |
|---|---|---|---|
| criar | `packages/shared/src/contracts/progress.ts` | DTOs/tipos dashboard/medidas | RF-001,2 |
| criar | `packages/shared/src/contracts/engagement.ts` | DTOs preferências/device | RF-003 |
| criar | `packages/shared/src/contracts/admin.ts` | DTOs admin users/metrics | RF-004,7 |
| criar | `packages/shared/src/contracts/catalog.ts` | DTOs exercise/recipe | RF-005,6 |
| criar | `packages/shared/src/contracts/audit.ts` | DTOs audit | RF-008 |
| criar | `apps/api/src/common/auth/*` | JwtAuthGuard, CurrentUser decorator, Supabase JWT verifier | RNF-003 |
| criar | `apps/api/src/common/rbac/*` | Roles decorator/guard | RNF-003,A-002 |
| criar | `apps/api/src/common/http/*` | filtros erro, pagination, request-id | RNF-005 |
| criar | `apps/api/src/db/schema/*.ts` | Drizzle schemas/tabelas | RF-001..8 |
| criar | `apps/api/src/db/migrations/*.sql` | migrations + índices + RLS | RF-001..8,A-007 |
| criar | `apps/api/src/modules/progress/*` | controller/service/repo/aggregation job | RF-001,2,OT-001,6 |
| criar | `apps/api/src/modules/engagement/*` | controller/service/repo/fcm provider/dispatch job | RF-003,RN-002,OT-002 |
| criar | `apps/api/src/modules/admin/*` | controller/service/repo/ops-metrics job | RF-004,7,OT-004 |
| criar | `apps/api/src/modules/catalog/*` | controller/service/repo | RF-005,6,OT-003 |
| criar | `apps/api/src/modules/audit/*` | service/repo/controller | RF-008,RN-003 |
| alterar | `apps/api/src/app.module.ts` | importar módulos, ScheduleModule, ConfigModule | todos |
| alterar | `apps/api/src/main.ts` | ValidationPipe, CORS, helmet, prefix `/v1` | RNF-003 |
| criar | `apps/web/src/features/progress/*` | dashboard + gráfico + empty state | RF-001,UC-001 |
| criar | `apps/web/src/features/measurements/*` | form + histórico | RF-002 |
| criar | `apps/web/src/features/notifications/*` | preferências + permissão push | RF-003,UC-002 |
| criar | `apps/web/src/features/admin/{users,catalog,subscriptions,metrics,audit}/*` | telas admin | RF-004..8,UC-003 |
| criar | `apps/web/src/lib/api/*.ts` | clients tipados | todos |
| criar | `apps/web/src/lib/auth/guards.tsx` | guards de rota por papel | RNF-003 |
| criar | `supabase/migrations/*` | SQL versionado (se convenção Supabase) | A-007 |

## 13. Plano de testes

### 13.1 Unitários

| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| `computeStreak` dias consecutivos | RF-001 | datas [D-2,D-1,D] | streak=3 |
| `computeStreak` gap | RF-001 | [D-3,D-1] | streak=1 |
| `validatePeriod` inválido | RF-001 | `90d` | INVALID_PERIOD |
| `validateMeasurement` peso fora faixa | RF-002 | weightKg=10 | VALIDATION_ERROR |
| `validateMeasurement` data futura | RF-002 | measuredAt amanhã | VALIDATION_ERROR |
| `isQuietHours` atravessa meia-noite | RF-003,A-012 | 23:00 em 22:00-07:00 | true |
| `buildIdempotencyKey` determinístico | RN-002 | user/type/slot | mesma key |
| `canDispatch` opt-out | RN-002 | push_opt_in=false | false/skipped |
| `RolesGuard` support bloqueia mutação | RNF-003,A-015 | role=support POST block | FORBIDDEN_ROLE |
| máscara de e-mail | RNF-004 | `joao@exemplo.com` | `j***@e***.com` |

### 13.2 Integração/contrato

| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| Dashboard 7/30d com eventos | API+DB | seed execution_events | métricas corretas, series por dia |
| Dashboard vazio | API+DB | usuário sem eventos | 200 empty=true zeros |
| POST measurement + GET list | API+DB | criar medida válida | 201 e item na lista |
| PUT preferences | API+DB | horários válidos | 200 persistido |
| Dispatch idempotente | API+DB+FCM mock | rodar job 2x mesmo slot | 1 delivery sent, sem duplicata |
| Dispatch opt-out | API+DB+FCM mock | push_opt_in=false | 0 chamadas FCM, skipped |
| Admin search mascara PII | API+DB | support busca | sem email completo, sem medidas |
| Block requer admin | API+DB | support chama block | 403 |
| Block cria audit | API+DB | admin bloqueia | status blocked + audit row |
| Audit failure rollback | API+DB | forçar erro audit | usuário não bloqueado, 500 AUDIT_REQUIRED |
| Catalog publish | API+DB | admin publica exercício válido | status published + audit |
| Catalog publish inválido | API+DB | sem campos mínimos | 400 CATALOG_INVALID_STATE |
| Metrics overview | API+DB | ops_metrics_daily seeded | 200 lastUpdatedAt + métricas |
| RLS aluno | DB | user A consulta B | 0 rows/erro policy |

### 13.3 E2E / aceite técnico

- [ ] RF-001: aluno vê dashboard 7/30d e estado vazio com CTA.
- [ ] RF-002: aluno registra peso/medidas e vê histórico.
- [ ] RF-003: aluno configura horários; opt-out impede envio; opt-in elegível gera delivery único.
- [ ] RF-004: admin/support consulta usuário; admin bloqueia/desbloqueia; support não bloqueia.
- [ ] RF-005/006: admin cria/edita/publica/despublica exercício e receita.
- [ ] RF-007: admin vê métricas operacionais com `lastUpdatedAt`.
- [ ] RF-008: ações críticas geram audit consultável.
- [ ] RNF-001: p95 dashboard < 2s em dataset representativo (k6/autocannon).
- [ ] RNF-003: rotas admin negam sem papel adequado.

## 14. Rollout, migração e rollback

- **Pré-requisitos:** domínios conta/assinatura/execução com IDs estáveis (A-004); Supabase project/envs; secrets Firebase (para push); feature flags configuradas.
- **Passos de deploy:**
  1. Aplicar migrations `0001..0004` em staging/prod.
  2. Deploy `apps/api` (com flags off).
  3. Rodar backfill/rebuild agregados (`0005`/job manual) em janela controlada.
  4. Deploy `apps/web`.
  5. Habilitar `progress_dashboard_v1` para grupo interno.
  6. Habilitar `admin_panel_v1`/`admin_catalog_v1` para admins.
  7. Habilitar `push_notifications_v1` após validar FCM e opt-in.
- **Feature flags/config:** `progress_dashboard_v1`, `push_notifications_v1`, `admin_panel_v1`, `admin_catalog_v1`, `PUSH_NOTIFICATIONS_V1_ENABLED`.
- **Backfill/migração:** rebuild idempotente por range de datas; executar por lote; monitorar duração.
- **Critério de sucesso pós-deploy:** endpoints 2xx > 99%; p95 dashboard < 2s; job agregação com sucesso em 2 ciclos; sem `audit_write_failure`; push testado em staging com device real.
- **Rollback:** desabilitar flag (primeira ação). Reverter deploy API/Web para versão anterior. Migrations forward-only seguras (colunas/tabelas novas); rollback lógico de agregados via rebuild. Não dropar tabelas em rollback padrão.

## 15. Riscos e mitigação

| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Contrato de `execution_events` indefinido (D-001) | Alto | Alta | Contrato mínimo seção 6.2; tabela compatível IF NOT EXISTS; adapter; versionar event_type. |
| RT-002 | Agregação batch gera dado stale | Médio | Média | Aceito MVP (A-001); `lastUpdatedAt`/`stale`; rebuild manual; V1 incremental. |
| RT-003 | Push excessivo causa opt-out (PRD R-001) | Médio | Média | Opt-in granular, quiet hours (A-012), limite por tipo/slot, métricas opt-out. |
| RT-004 | Ação admin incorreta (PRD R-003) | Alto | Baixa | RBAC, confirmação UI, audit transacional, soft-delete. |
| RT-005 | Métricas inconsistentes/duplicidade (PRD R-002) | Médio | Média | Eventos imutáveis, dedupe por id/key, upsert idempotente, rebuild. |
| RT-006 | Sem fila externa limita escala push | Médio | Média | Tabela dispatch + lock no MVP; abstrair provider/queue para BullMQ/SQS V1. |
| RT-007 | Dependência domínios conta/assinatura/execução ausente | Alto | Média | Contratos/IDs estáveis; views/adapters; mocks dev; 503 explícito. |
| RT-008 | Exposição de dados sensíveis no admin | Alto | Baixa | DTOs mínimos, mascaramento, sem endpoints de saúde, testes de contrato, revisão LGPD. |
| RT-009 | Token push armazenado de forma inadequada | Médio | Média | Hash para dedupe; avaliar criptografia se envio exigir token bruto (Q-009/A-021). |
| RT-010 | RLS mal configurada bloqueia ou expõe dados | Alto | Média | Testes de policy em staging; backend usa service role apenas para casos controlados; revisão dupla. |

## 16. Questões em aberto

- **Q-001 (herdada PTD/PRD):** Ferramenta de analytics de produto (Amplitude/Mixpanel/GA4 etc.). *Impacto:* instrumentação client-side. *Recomendação:* manter interno em Postgres no MVP.
- **Q-002 (herdada):** Política final de frequência/quiet hours. *Assunção atual:* 22:00–07:00 local (A-012).
- **Q-003 (herdada):** Perfil `support` separado do `admin` completo? *Assunção atual:* sim (A-015).
- **Q-004 (herdada):** ORM final (Drizzle vs Prisma) e padrão de migrations no Supabase. *Assunção:* Drizzle + SQL migrations (A-007).
- **Q-005 (herdada):** Supabase Auth + RLS direto vs JWT no NestJS com service role. *Assunção:* JWT no NestJS + RLS defesa em profundidade (A-007).
- **Q-006 (herdada):** Onde `execution_events` será persistido/publicado pelo domínio execução? (A-010).
- **Q-007 (herdada):** Retenção/anonimização LGPD para medidas e logs. (A-017).
- **Q-008 (herdada):** Cache para dashboard em pico. *Default:* sem cache no MVP.
- **Q-009 (técnica):** Dispatch FCM requer token bruto persistido? Se sim, usar `token_encrypted` com KMS/env key e política de acesso restrita; se não, revisar modelo de registro/dispositivo.
- **Q-010 (técnica):** Origem do papel (`user_roles` tabela vs claim JWT). Necessário contrato do domínio conta-acesso-perfis.
- **Q-011 (técnica):** Definição canônica de timezone do usuário (perfil vs device). *Assunção:* timezone em `notification_preferences`, default `America/Sao_Paulo`.

## 17. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (subagente DTD Expert) | Criação inicial do DTD a partir do PTD/PRD, stack padrão e assunções Q&A A-001..A-009 |
