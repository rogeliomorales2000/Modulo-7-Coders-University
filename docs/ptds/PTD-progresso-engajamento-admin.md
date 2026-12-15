---
title: "PTD — Progresso, Engajamento & Admin"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_prd: "docs/prds/progresso-engajamento-admin/PRD-progresso-engajamento-admin.md"
stakeholders: ["Produto", "Engenharia", "Design", "Operações/Suporte", "Conteúdo", "Growth"]
---

# PTD — Progresso, Engajamento & Admin

## 1. Resumo técnico

Este PTD define o desenho técnico do MVP da capacidade **Progresso, Engajamento & Admin** do FitNutri AI. A solução consolida eventos de execução (treino/dieta), dados de plano e assinatura em métricas de progresso para o aluno, habilita notificações push configuráveis e entrega um painel administrativo web para operação (usuários, catálogo, assinaturas, métricas básicas) com RBAC e auditoria.

A implementação segue a stack padrão do projeto (Turborepo + Bun + React/Vite/Tailwind no front, NestJS no back, PostgreSQL/Supabase para DB/Storage/Auth). O MVP usa **modelo analítico simples em PostgreSQL** (tabelas de fatos/eventos e agregados) com **agregação batch** (cron) e consultas indexadas — sem near-real-time obrigatório e sem BI externo. O admin é protegido por RBAC (`admin`/`support`) no NestJS, com trilha de auditoria e minimização de acesso a dados sensíveis (LGPD).

**Escopo técnico MVP (este PTD):** dashboard de progresso, registro de peso/medidas, preferências/notificações push, admin (consulta/bloqueio de usuários, CRUD catálogo exercícios/receitas, visão de assinaturas e métricas operacionais básicas), auditoria admin. Fora: BI/data warehouse, gamificação avançada, comunidade, WhatsApp.

## 2. Contexto e referências

- **PRD fonte:** `docs/prds/progresso-engajamento-admin/PRD-progresso-engajamento-admin.md`
- **Stack padrão:** `docs/stack-decisions.md`
- **PRDs dependentes (fontes de dados):** `conta-acesso-perfis` (usuários/papéis), `execucao-treino-dieta` (eventos/check-ins/sessões), `assinatura-monetizacao` (status de assinatura). (A-004)
- **Requisitos relacionados:** RF-001..RF-008; RNF-001..RNF-005; RN-001..RN-003; UC-001..UC-003.
- **Restrições/decisões pré-existentes:**
  - Stack fixa: Turborepo/Bun, React+Vite+Tailwind, NestJS, PostgreSQL (Supabase), Supabase Storage.
  - Admin web (desktop) suficiente no MVP (PRD 8.3).
  - Métricas calculadas por eventos de execução (PRD 8.3, RN-001).
  - Sem BI externo no MVP (A-003).

### Pressupostos técnicos (Assunções)

- **A-001 (Assunção, do Q&A):** Métricas baseadas em eventos/check-ins de execução (treino/dieta), dados de plano e assinatura; agregação batch simples + consultas indexadas. Near-real-time não é obrigatório no MVP.
- **A-002 (Assunção, do Q&A):** Admin com RBAC (`admin`/`support`) no NestJS; acesso a dados sensíveis auditado e minimizado (LGPD).
- **A-003 (Assunção, do Q&A):** Dashboards no web app (React) consumindo endpoints agregados NestJS; sem BI externo no MVP.
- **A-004 (Assunção, do Q&A):** Dependências de dados: `conta-acesso-perfis`, `execucao-treino-dieta`, `assinatura-monetizacao`.
- **A-005 (Assunção, do Q&A):** Modelo de eventos/analytics em PostgreSQL (tabelas de fatos/agregados) no MVP.
- **A-006 (Assunção):** Monorepo com apps `apps/web` e `apps/api` (NestJS modular). Módulos deste domínio vivem em `apps/api/src/modules/{progress,engagement,admin,audit}`.
- **A-007 (Assunção):** Autenticação via Supabase Auth (JWT). O NestJS valida JWT e aplica RBAC por guards/decorators; identidade de usuário usa `sub` do Supabase como `user_id` (UUID). RLS no Postgres usada como defesa em profundidade para dados do aluno; acesso admin passa por serviço backend com papel privilegiado controlado.
- **A-008 (Assunção):** ORM/query layer será Drizzle (tipagem leve, compatível com Supabase Postgres). Alternativa: Prisma. Decisão final a confirmar no DTD.
- **A-009 (Assunção):** Push mobile via FCM/APNs usando Firebase Admin SDK no backend; tokens de dispositivo registrados pelo app mobile/web. No MVP, envio por job agendado (cron) respeitando preferências/opt-in.
- **A-010 (Assunção):** Eventos de execução são gravados pelo domínio de execução em tabela `execution_events` (ou equivalente) no mesmo Postgres; este domínio consome por leitura/agregação. Contrato de evento mínimo definido na seção 6.2.
- **A-011 (Assunção):** "Métricas operacionais básicas" (RF-007) calculadas por agregação SQL diária sobre tabelas existentes (users, subscriptions, execution events, ai/payment failure logs quando disponíveis). Sem ferramenta de analytics externa no MVP; eventos de produto podem ser espelhados futuramente (Q-001).
- **A-012 (Assunção):** Quiet hours padrão 22:00–07:00 no fuso do usuário (configurável futuramente); política final em aberto (Q-002).
- **A-013 (Assunção):** Catálogo (exercícios/receitas) é de leitura pública autenticada para consumo pelos planos; escrita restrita a `admin`.
- **A-014 (Assunção):** Soft-delete/despublicação para itens de catálogo; não remover fisicamente itens referenciados por planos.

## 3. Objetivos técnicos e não-objetivos

### 3.1 Objetivos técnicos
- **OT-001 (RF-001, RF-002, RNF-001):** Expor consultas de dashboard de progresso e histórico de medidas com p95 < 2s, usando agregados pré-calculados e índices.
- **OT-002 (RF-003, RN-001, RN-002, RNF-002):** Implementar preferências de notificação e pipeline de agendamento/envio push com opt-in, idempotência e observabilidade de entrega.
- **OT-003 (RF-004, RF-005, RF-006, RF-008, RN-003, RNF-003):** Implementar painel admin com RBAC (`admin`/`support`), CRUD de catálogo, consulta/bloqueio de usuários e auditoria obrigatória de ações críticas.
- **OT-004 (RF-007, RNF-005):** Disponibilizar métricas operacionais básicas com atualização diária e eventos/métricas técnicas rastreáveis.
- **OT-005 (RNF-003, RNF-004):** Garantir minimização de dados, controle de acesso, trilha de auditoria e proteção de dados em trânsito/repouso.
- **OT-006 (A-001, A-005):** Definir modelo de fatos/agregados em Postgres para suportar cálculo consistente de progresso.

### 3.2 Não-objetivos
- **NOT-001:** BI avançado, data warehouse, ETL externo ou ferramenta de analytics dedicada no MVP (A-003, PRD NO1).
- **NOT-002:** Gamificação complexa (ligas/ranking), comunidade/feed social (PRD NO2/NO3).
- **NOT-003:** Processamento near-real-time/streaming de eventos no MVP (A-001).
- **NOT-004:** Canal WhatsApp ou notificações transacionais complexas além de push/e-mail transacional já existente.
- **NOT-005:** Edição de dados de saúde do aluno por admin sem necessidade/auditoria (proibido por regra de permissão).

## 4. Arquitetura da solução

### 4.1 Visão geral

Abordagem: **monólito modular NestJS** (`apps/api`) + **SPA React** (`apps/web`) no monorepo Turborepo. Comunicação síncrona via REST/JSON para UI; processamento assíncrono leve via **scheduler/cron** no NestJS para agregação de métricas e disparo de notificações (sem fila externa no MVP). PostgreSQL (Supabase) é a fonte de verdade para dados transacionais, fatos de execução e agregados.

Justificativa: escopo MVP, time/produto em estágio inicial e dependência de consistência simples favorecem monólito modular. Batch diário + consultas indexadas atendem RNF-001/A-001 com menor complexidade operacional. Fila/worker dedicado pode ser introduzido em V1 se volume de push/eventos crescer (trade-off registrado).

### 4.2 Diagrama (alto nível)

```mermaid
flowchart LR
  subgraph Clients[Clientes]
    W[Web App React/Vite\nAluno + Admin]
    M[App Mobile\nAluno]
  end

  subgraph API[apps/api - NestJS]
    AG[Auth/RBAC Guards]
    PM[Progress Module]
    EM[Engagement/Notifications Module]
    AM[Admin Module]
    CM[Catalog Module]
    ADM[Audit Module]
    JOB[Scheduler/Cron Jobs]
  end

  subgraph Data[Supabase]
    PG[(PostgreSQL\nfatos + agregados + catálogo + prefs + audit)]
    ST[(Supabase Storage\nmídia catálogo)]
    AUTH[Supabase Auth\nJWT]
  end

  subgraph Ext[Externos]
    FCM[FCM/APNs\nFirebase Admin SDK]
  end

  W -->|REST/JWT| AG
  M -->|REST/JWT| AG
  AG --> PM
  AG --> EM
  AG --> AM
  AG --> CM
  PM --> PG
  EM --> PG
  AM --> PG
  CM --> PG
  CM --> ST
  ADM --> PG
  JOB --> PG
  JOB --> EM
  EM --> FCM
  AG -. valida token .-> AUTH
```

### 4.3 Componentes e responsabilidades

| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados |
|---|---|---|---|
| Web App (Aluno) | Telas de progresso, registro de medidas, configuração de notificações | React + Vite + Tailwind | RF-001, RF-002, RF-003, RNF-001 |
| Web App (Admin) | Painel desktop para usuários, catálogo, assinaturas, métricas, auditoria | React + Vite + Tailwind | RF-004..RF-008 |
| API Gateway/Controllers (NestJS) | Endpoints REST, validação de input, paginação/filtros | NestJS | RF-001..RF-008 |
| Auth/RBAC Guard | Validação JWT Supabase, papéis `student/admin/support`, mínimo privilégio | NestJS Guards + Supabase Auth | RNF-003, RNF-004, A-002 |
| Progress Module | Dashboard, séries históricas, registro de peso/medidas | NestJS + PostgreSQL | RF-001, RF-002, RN-001 |
| Engagement Module | Preferências de push, registro de device token, agendamento/dispatch | NestJS + FCM/APNs | RF-003, RN-002 |
| Admin Module | Consulta usuários/assinaturas, bloqueio/desbloqueio, visão operacional | NestJS + PostgreSQL | RF-004, RF-007 |
| Catalog Module | CRUD/publicação de exercícios e receitas | NestJS + PostgreSQL + Supabase Storage | RF-005, RF-006, RN-003 |
| Audit Module | Registro e consulta de trilha de ações admin | NestJS + PostgreSQL | RF-008, RN-003, RNF-004 |
| Aggregation Scheduler | Jobs batch para agregados diários/métricas operacionais | NestJS Schedule (cron) | RF-001, RF-007, A-001, A-005 |
| PostgreSQL (Supabase) | Persistência transacional, fatos, agregados, auditoria | Postgres/Supabase | RF-001..RF-008, RNF-001 |
| Supabase Storage | Mídia de catálogo (imagens/vídeos/gifs) | Supabase Storage | RF-005, RF-006 |

### 4.4 Fluxos principais

#### Fluxo 1 — Visualizar dashboard (RF-001, UC-001)
1. Aluno autenticado acessa aba Progresso no web/app.
2. Front chama `GET /v1/me/progress/dashboard?period=7d|30d`.
3. API valida JWT e escopo (`user_id` = dono). 
4. Progress Module lê agregados (`user_progress_daily`/`user_progress_summary`) e medidas recentes; fallback para contagem indexada sobre `execution_events` se agregado do dia estiver pendente.
5. API retorna métricas (frequência semanal, streak, check-ins, sessões concluídas) e metadados do período.
6. Sem dados: API retorna payload vazio estruturado; front exibe estado vazio com CTA para iniciar plano.

#### Fluxo 2 — Registrar peso/medidas (RF-002)
1. Aluno envia `POST /v1/me/measurements`.
2. API valida campos (peso obrigatório positivo, cintura/quadril opcionais, data).
3. Registro é persistido em `body_measurements` (append-only por data/entrada).
4. API retorna item criado; front atualiza gráfico (consulta `GET /v1/me/measurements?from=&to=`).

#### Fluxo 3 — Configurar e enviar notificações (RF-003, RN-002)
1. Aluno consulta/atualiza `PUT /v1/me/notification-preferences` (treino/refeição/água, horários, ativo).
2. App registra device token em `POST /v1/me/devices`.
3. Scheduler roda a cada N minutos, seleciona preferências ativas com horário elegível (janela de tolerância + timezone + quiet hours A-012).
4. Para cada alvo, cria `notification_deliveries` com chave de idempotência (`user_id+type+scheduled_slot+date`).
5. Engagement Module envia via FCM/APNs; grava status (`sent`, `failed`, `skipped_opt_out`).
6. Falhas transitórias: retry limitado com backoff; falha final marcada e metrificada (RNF-002).

#### Fluxo 4 — Gestão admin de catálogo (RF-005, RF-006, RN-003, UC-003)
1. Admin autenticado acessa painel Catálogo.
2. Cria/edita exercício ou receita via `POST/PUT /v1/admin/catalog/exercises|recipes`.
3. API valida RBAC (`admin`), payload e referências de mídia.
4. Catalog Module persiste e registra `admin_audit_logs` (ator, ação, alvo, before/after resumido).
5. Item publicado fica disponível para leitura pelos domínios de plano/execução.

#### Fluxo 5 — Consulta usuário/bloqueio e auditoria (RF-004, RF-008, RN-003)
1. Admin/support busca usuário (`GET /v1/admin/users?query=`).
2. API retorna visão mínima: identificação, status conta, status assinatura (A-002/A-004).
3. Ação de bloqueio/desbloqueio (`POST /v1/admin/users/:id/block|unblock`) exige papel `admin` (support: sem permissão, Assunção A-015).
4. API executa transação: atualiza status + grava audit log.
5. Admin consulta trilha em `GET /v1/admin/audit-logs`.

#### Fluxo 6 — Agregação batch (RF-001, RF-007, A-001)
1. Cron diário (e.g. 02:00 UTC) processa eventos do dia anterior.
2. Job calcula métricas por usuário/período: check-ins, sessões concluídas, frequência semanal, streak.
3. Upsert em `user_progress_daily` e `user_progress_summary`.
4. Job de métricas operacionais calcula MAU/cadastros/conversão/check-ins/falhas e grava em `ops_metrics_daily`.

## 5. Modelo de dados

### 5.1 Entidades e campos

| Entidade | Campos principais | Tipo/observações | Sensibilidade (LGPD) |
|---|---|---|---|
| `execution_events` (fonte, domínio execução) | `id` (uuid), `user_id`, `event_type` (workout_checkin/meal_checkin/session_completed/water_checkin), `event_date`, `source_id`, `metadata` (jsonb), `created_at` | Fato imutável; base de RN-001. Escrita pelo domínio de execução (A-004/A-010). | Média (dados de uso/saúde comportamental) |
| `user_progress_daily` | `id`, `user_id`, `date`, `checkins_count`, `workouts_completed`, `meals_completed`, `water_count`, `active_minutes` (opt), `updated_at` | Agregado diário por usuário; unique (`user_id`,`date`). | Média |
| `user_progress_summary` | `user_id` (pk), `period_key` (current), `weekly_frequency`, `streak_days`, `last_activity_date`, `sessions_completed_7d`, `sessions_completed_30d`, `updated_at` | Snapshot para leitura rápida do dashboard. | Média |
| `body_measurements` | `id`, `user_id`, `measured_at`, `weight_kg` (numeric), `waist_cm` (numeric null), `hip_cm` (numeric null), `notes` (null, restrito), `created_at` | Histórico corporal; validação de faixa razoável. | Alta (dado corporal/saúde) |
| `notification_preferences` | `user_id` (pk), `workout_enabled`, `meal_enabled`, `water_enabled`, `workout_times` (jsonb), `meal_times` (jsonb), `water_times` (jsonb), `timezone`, `quiet_hours_start/end`, `push_opt_in`, `updated_at` | Preferências por usuário. | Baixa/Média |
| `device_tokens` | `id`, `user_id`, `platform` (ios/android/web), `token` (hash/armazenamento seguro), `push_permission`, `last_seen_at`, `active` | 1:N por usuário; invalidar tokens mortos. | Média (identificador de dispositivo) |
| `notification_deliveries` | `id`, `user_id`, `device_token_id`, `type`, `scheduled_slot`, `idempotency_key` (unique), `status`, `provider_message_id`, `error_code`, `sent_at`, `created_at` | Log de entrega best-effort. | Baixa/Média |
| `exercises` | `id`, `name`, `muscle_group`, `equipment`, `instructions`, `media_url`, `tags` (array/jsonb), `status` (draft/published/archived), `created_by`, `updated_by`, `created_at`, `updated_at` | Catálogo admin. | Baixa |
| `recipes` | `id`, `name`, `meal_type`, `ingredients` (jsonb), `portion`, `restrictions_tags` (array/jsonb), `status`, `created_by`, `updated_by`, `created_at`, `updated_at` | Catálogo admin. | Baixa |
| `admin_audit_logs` | `id`, `actor_user_id`, `actor_role`, `action`, `target_type`, `target_id`, `before` (jsonb resumido), `after` (jsonb resumido), `ip`/`user_agent` (opt), `created_at` | Imutável (append-only). | Média (pode conter metadados operacionais) |
| `ops_metrics_daily` | `id`, `metric_date`, `mau`, `new_signups`, `conversions`, `active_checkins_avg`, `ai_failures`, `payment_failures`, `push_opt_in_rate`, `created_at` | Agregado operacional diário. | Baixa (agregado) |
| `user_account_status` (fonte/espelho, domínio conta) | `user_id`, `status` (active/blocked), `blocked_reason`, `blocked_at`, `updated_by` | Se já existir no domínio conta, reutilizar; caso contrário criar visão mínima (A-004). | Média |

Observação: entidades de `users` e `subscriptions` são de domínio externo (A-004); PTD assume leitura por FK/view/serviço interno.

### 5.2 Relacionamentos

- `users (externo) 1:N execution_events`
- `users 1:N body_measurements`
- `users 1:N user_progress_daily`
- `users 1:1 user_progress_summary`
- `users 1:1 notification_preferences`
- `users 1:N device_tokens`
- `users/device_tokens 1:N notification_deliveries`
- `users (admin) 1:N admin_audit_logs` (como ator)
- `exercises/recipes` referenciados por planos (domínio externo) por ID; não exclusão física (A-014).

### 5.3 Migrações / compatibilidade

- **Estratégia de migração:** migrations versionadas no monorepo (`supabase/migrations` ou ferramenta definida no DTD, ex.: Drizzle migrations), aplicadas por ambiente (dev/stage/prod).
- **Ordem:** criar tabelas de catálogo/audit/prefs/medidas → tabelas de fatos/agregados → índices → views/materializações se necessárias.
- **Backward compatibility:** campos novos nullable/default; agregados podem ser recalculados (rebuild idempotente). Não alterar semântica de `execution_events` sem versionamento de `event_type`/payload.
- **Backfill:** job de backfill para popular `user_progress_daily/summary` a partir de eventos históricos existentes.

## 6. Contratos e interfaces

### 6.1 APIs / endpoints (se aplicável)

| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | RF |
|---|---|---|---|---|---|
| GET | `/v1/me/progress/dashboard?period=7d\|30d` | query `period` | `{period, frequencyWeekly, streakDays, checkins, sessionsCompleted, series[]}` | Aluno (JWT) | RF-001 |
| GET | `/v1/me/measurements?from=&to=` | intervalo | lista paginada/ordenada de medidas | Aluno | RF-002 |
| POST | `/v1/me/measurements` | `{measuredAt, weightKg, waistCm?, hipCm?}` | medida criada | Aluno | RF-002 |
| GET | `/v1/me/notification-preferences` | - | preferências atuais | Aluno | RF-003 |
| PUT | `/v1/me/notification-preferences` | horários/toggles/timezone | preferências salvas | Aluno | RF-003 |
| POST | `/v1/me/devices` | `{platform, token, pushPermission}` | device registrado | Aluno | RF-003 |
| GET | `/v1/admin/users?query=&page=&limit=` | busca por e-mail/id | lista mínima (id, email mascarado, status conta, status assinatura) | Admin/Support | RF-004 |
| GET | `/v1/admin/users/:id` | - | detalhe operacional mínimo | Admin/Support | RF-004 |
| POST | `/v1/admin/users/:id/block` | `{reason?}` | status atualizado + auditId | Admin | RF-004, RF-008 |
| POST | `/v1/admin/users/:id/unblock` | `{reason?}` | status atualizado + auditId | Admin | RF-004, RF-008 |
| GET | `/v1/admin/catalog/exercises` | filtros/paginação | lista | Admin/Support(read) | RF-005 |
| POST | `/v1/admin/catalog/exercises` | campos do exercício | criado | Admin | RF-005, RF-008 |
| PUT | `/v1/admin/catalog/exercises/:id` | campos | atualizado | Admin | RF-005, RF-008 |
| POST | `/v1/admin/catalog/exercises/:id/publish` | - | status publicado | Admin | RF-005, RF-008 |
| POST | `/v1/admin/catalog/exercises/:id/unpublish` | - | status despublicado | Admin | RF-005, RF-008 |
| GET/POST/PUT/publish/unpublish | `/v1/admin/catalog/recipes...` | análogo a exercícios | análogo | Admin / Support(read) | RF-006, RF-008 |
| GET | `/v1/admin/subscriptions?query=&status=` | filtros | visão operacional de assinaturas | Admin/Support | RF-007, D-002 |
| GET | `/v1/admin/metrics/overview?from=&to=` | período | MAU, novos cadastros, conversão, check-ins, falhas IA/pagamento | Admin/Support | RF-007 |
| GET | `/v1/admin/audit-logs?actor=&action=&target=&from=&to=` | filtros | trilha paginada | Admin | RF-008 |

Notas de contrato:
- Erros padronizados: `400` validação, `401` não autenticado, `403` sem permissão, `404` não encontrado, `409` conflito/idempotência, `429` rate limit (admin/login conforme domínio conta).
- Listagens sempre paginadas (`page/limit` com teto).
- Respostas admin não incluem dados de saúde desnecessários (peso/medidas) por padrão (RNF-004, A-002).

### 6.2 Eventos/mensagens (se aplicável)

| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `execution.checkin.recorded` (lógico) | Domínio Execução Treino/Dieta | Aggregation/Progress (leitura de `execution_events`) | `{eventId, userId, type, occurredAt, sourceId, metadata}` | At-least-once na origem; dedupe por `eventId` |
| `notification.scheduled` | Engagement Scheduler | Notification Dispatcher | `{deliveryId, userId, type, slot, deviceId}` | At-least-once interno; idempotency_key única |
| `notification.sent/failed` | Notification Dispatcher | Observabilidade/Métricas | `{deliveryId, status, providerId?, errorCode?}` | Best-effort log + persistência |
| `admin.action.performed` | Admin/Catalog Modules | Audit Module | `{actorId, role, action, targetType, targetId, before, after, at}` | At-least-once interno; append-only |

### 6.3 Contratos internos / interfaces de módulo

- `ProgressQueryService.getDashboard(userId, period)` → DTO dashboard.
- `MeasurementService.create/list(userId, payload/filter)`.
- `NotificationPreferenceService.upsert(userId, dto)` / `DeviceTokenService.register(...)`.
- `NotificationDispatchService.dispatchDueNotifications(now)` (idempotente).
- `AdminUserService.search/detail/block/unblock(...)` (block/unblock exige transação + auditoria).
- `CatalogService.create/update/publish/unpublish(entity, dto, actor)`.
- `AuditLogService.record(entry)` e `AuditLogQueryService.list(filters)` (append-only).
- `AggregationService.rebuildDaily(date)` / `rebuildUser(userId, range)` (idempotente).

## 7. Regras de negócio e validações

| Regra (RN/RF) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| RN-001 / RF-001 | Dashboard calcula métricas apenas a partir de `execution_events` e agregados derivados; admin não altera histórico do aluno. | Aggregation Job + ProgressQueryService; sem endpoints admin de edição de eventos. | N/A (proteção por desenho); tentativa de rota inexistente → 404 |
| RN-002 / RF-003 | Envio só para `push_opt_in=true`, device ativo e permissão concedida; preferências por tipo/horário verificadas antes do dispatch. | NotificationDispatchService + query de elegibilidade. | Registro `skipped_opt_out`/`skipped_permission`; sem envio |
| RN-003 / RF-004,5,6,8 | Ações críticas (bloqueio/desbloqueio, publicar/despublicar, CRUD catálogo, alterações sensíveis) geram audit log na mesma transação lógica. | Admin/Catalog services (transactional). | Se falhar auditoria, operação falha/rollback → 500 `AUDIT_REQUIRED` |
| RF-001 | `period` aceito apenas `7d` ou `30d`; timezone do usuário aplicada para contagem diária. | Controller DTO + service. | 400 `INVALID_PERIOD` |
| RF-002 | `weightKg` obrigatório e em faixa válida (ex.: 20–400, A-016); medidas opcionais positivas; `measuredAt` não futuro. | DTO validation (class-validator/zod). | 400 com detalhes de campo |
| RF-003 | Horários em formato HH:mm; pelo menos um canal ou opt-out explícito; quiet hours respeitadas (A-012). | DTO + service. | 400 `INVALID_SCHEDULE` |
| RF-004 | Busca por e-mail/id com paginação; bloqueio só por `admin`; support não bloqueia (A-015). | RBAC guard + service. | 403 `FORBIDDEN_ROLE` |
| RF-005/006 | Campos obrigatórios do catálogo validados; publicação exige campos mínimos completos; item referenciado não é deletado fisicamente. | DTO + service. | 400/409 `CATALOG_IN_USE` |
| RF-007 | Métricas operacionais expostas como agregados; atualização mínima diária. | Aggregation job + endpoint read-only. | 200 com `lastUpdatedAt`; se atraso, flag `stale=true` |
| RNF-004 / A-002 | Respostas admin minimizadas (sem PII/saúde desnecessária); acesso auditável. | DTO de resposta + guards + audit. | 403/mascaramento |

## 8. Requisitos não funcionais (como atender)

| RNF | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| RNF-001 Desempenho | Agregados pré-calculados (`user_progress_summary/daily`), índices por `user_id+date`, payload enxuto, paginação, cache HTTP curto opcional (A-016). | Dashboard < 2s p95 | Teste de carga em endpoint dashboard; métricas de latência p95 |
| RNF-002 Confiabilidade | Push best-effort com idempotency key, retries limitados, status de entrega persistido, tokens inválidos desativados. | Taxa de entrega monitorada; sem duplicidade por slot | Testes de integração com provider mock; dashboard técnico de entregas |
| RNF-003 Segurança | Supabase Auth JWT + RBAC guards NestJS (`admin/support/student`), validação DTO, rate limit em rotas admin, segredos em env. | Apenas admin autorizado executa ações críticas | Testes de autorização por papel; revisão de guards |
| RNF-004 Privacidade/LGPD | Minimização de campos, mascaramento de e-mail em listagens, sem exposição de medidas ao admin, logs sem payload sensível, retenção definida (A-017). | Mínimo privilégio | Revisão de DTOs/respostas; checklist LGPD; testes de contrato |
| RNF-005 Observabilidade | Logs estruturados (requestId, userId, actorId, action), métricas (latência, jobs, push delivery, falhas), tracing básico HTTP/DB/jobs. | Eventos-chave definidos e versionados | Dashboards/log queries; alertas de job falho/latência |

## 9. Segurança e privacidade

- **Autenticação/autorização:** Supabase Auth emite JWT; NestJS valida assinatura/JWKS e extrai `sub`/claims. RBAC por decorator `@Roles('admin','support','student')` + guard. Matriz mínima: `student` (próprios dados), `support` (leitura operacional usuários/assinaturas/métricas), `admin` (tudo do suporte + mutações catálogo + bloqueio/desbloqueio). (A-002, A-015)
- **Proteção de dados:** TLS em trânsito (Supabase/HTTPS). Criptografia em repouso gerenciada pelo provedor (Supabase/Postgres). Tokens de push armazenados com proteção (hash quando possível ou criptografia de aplicação, a definir no DTD).
- **Auditoria/trilha:** `admin_audit_logs` append-only para toda ação admin crítica (RN-003/RF-008). Correlation/request ID em logs.
- **Minimização/retenção/consentimento (LGPD):** coletar apenas medidas necessárias (RF-002). Admin não vê histórico corporal. Consentimento/opt-in de push registrado (RN-002). Retenção sugerida (A-017): audit logs 5 anos; deliveries 90 dias; eventos/agregados enquanto conta ativa + política de exclusão/anonimização a definir com jurídico.
- **Segredos:** `SUPABASE_*`, `FIREBASE_*` em variáveis de ambiente/secret manager; nunca no client bundle.

## 10. Observabilidade e operação

- **Logs (estruturados, campos-chave):** `timestamp`, `level`, `service`, `module`, `requestId`, `userId` (quando aplicável), `actorId`, `role`, `action`, `targetType`, `targetId`, `durationMs`, `result`, `errorCode`.
- **Métricas:** HTTP latência/erros por rota; `dashboard_query_duration_ms`; `aggregation_job_duration_ms`; `aggregation_job_last_success_timestamp`; `push_sent_total{type,status}`; `push_opt_in_rate`; `audit_log_write_failures_total`.
- **Tracing:** OpenTelemetry (ou wrapper NestJS) para requests HTTP, queries críticas e jobs; correlação por `requestId`.
- **Alertas/SLOs:** alerta se job de agregação falhar 2 ciclos; p95 dashboard > 2s por 15 min; taxa de falha push acima de limiar (A-018); falha de gravação de auditoria.
- **Runbook/suporte:** procedimentos para reprocessar agregação por data/usuário, invalidar token push, despublicar item de catálogo, consultar audit log por incidente.

## 11. Tratamento de erros e edge cases

| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| Usuário sem dados de progresso (UC-001 exceção) | Dashboard retorna 200 com métricas zeradas e `empty=true` | Sem erro; CTA no front |
| Permissão de push negada no SO | Preferência pode ser salva, mas envio marcado como não elegível | `skipped_permission`; orientar ativação no SO |
| Token FCM/APNs inválido/expirado | Marcar device inativo, não repetir indefinidamente | Desativação no primeiro erro terminal; retry só transitório |
| Envio push duplicado por reexecução de job | Não enviar duplicata para mesmo slot | Idempotency key única (`user_id+type+slot+date`) |
| Job de agregação falha | Dados do dia podem ficar stale; endpoint informa `lastUpdatedAt` | Retry com backoff; job idempotente (upsert); reprocessamento manual |
| Evento de execução duplicado na fonte | Não inflar métricas | Deduplicação por `event_id`/unique constraint na ingestão/contagem |
| Admin tenta bloquear sem permissão (support) | Operação negada | RBAC 403; tentativa logada (sem dado sensível) |
| Falha ao gravar audit log em ação crítica | Ação crítica não deve concluir | Transação/rollback; erro 500 `AUDIT_REQUIRED` |
| Catálogo referenciado por plano ativo | Não deletar fisicamente | Soft-delete/despublicar; 409 se delete físico solicitado |
| Consulta admin de usuário inexistente | Retorno claro | 404 |
| Divergência entre agregados e fatos | Métrica recalculável | Job de rebuild por usuário/período; fatos são fonte (RN-001) |
| Pico de acessos no dashboard | Degradação controlada | Índices, agregados, paginação, rate limit; cache curto opcional |

## 12. Plano de entrega técnica

### 12.1 Fases / marcos

| Fase | Entrega técnica | PRDs/RFs cobertos | Dependências |
|---|---|---|---|
| MVP-0 | Base de schema (medidas, prefs, device tokens, catálogo, audit, agregados), RBAC guards, migrations | RF-002..RF-006, RF-008 (base) | D-001, D-002, A-007 |
| MVP-1 | Ingestão/leitura de `execution_events` + aggregation job + endpoint dashboard | RF-001, RN-001, RNF-001 | D-001 (execução) |
| MVP-2 | Preferências + registro device + scheduler/dispatch push | RF-003, RN-002, RNF-002 | D-003 (FCM/APNs) |
| MVP-3 | Painel admin: usuários/assinaturas, CRUD catálogo, métricas operacionais | RF-004, RF-005, RF-006, RF-007, RF-008 | D-002 (assinatura/conta) |
| MVP-4 | Observabilidade, hardening segurança/LGPD, testes e2e/contrato | RNF-001..RNF-005 | Ambientes/segredos |

### 12.2 Estratégia de rollout

- **Feature flag:** `progress_dashboard_v1`, `push_notifications_v1`, `admin_panel_v1`, `admin_catalog_v1` (flags por ambiente; habilitar gradualmente).
- **Migração de dados:** migrations versionadas + backfill de agregados a partir de eventos históricos; rebuild idempotente.
- **Roll-back:** rollback de aplicação via deploy anterior; migrations reversíveis quando seguro. Para agregados, rollback lógico = rebuild. Desabilitar flags em incidente.
- **Ordem de deploy:** DB migrations → API → Web. Jobs habilitados após validação de schema.

## 13. Testes e qualidade

- **Testes unitários:** cálculo de streak/frequência; validação DTOs (medidas, horários); regras RBAC; idempotência de dispatch; formatação de métricas.
- **Testes de integração:** endpoints REST com DB de teste (Postgres/Supabase local); transação de bloqueio+audit; CRUD catálogo+publish; aggregation job sobre fixtures de eventos.
- **Testes e2e/contrato:** fluxos UC-001/002/003 no web; contrato API (OpenAPI); cenários de permissão (student/support/admin).
- **Casos críticos de aceite técnico:**
  - RF-001: dashboard retorna métricas corretas para 7/30 dias com eventos seedados.
  - RF-002: criação e listagem histórica de medidas; rejeição de payload inválido.
  - RF-003: opt-out impede envio; opt-in com horário elegível gera delivery único.
  - RF-004: support consulta mas não bloqueia; admin bloqueia e gera audit.
  - RF-005/006: CRUD/publicação catálogo com audit.
  - RF-007: endpoint métricas retorna `lastUpdatedAt` e valores agregados.
  - RF-008: toda ação crítica tem registro consultável.
  - RNF-001: p95 dashboard < 2s em dataset representativo.

## 14. Riscos, trade-offs e alternativas

| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Contrato de `execution_events` indefinido entre domínios (D-001) | Alto | Definir schema mínimo de evento (seção 6.2) e versionar; adapter de leitura. |
| RT-002 | Agregação batch gera dados "stale" no mesmo dia | Médio | Aceito no MVP (A-001); mostrar `lastUpdatedAt`; V1 pode adicionar near-real-time incremental. |
| RT-003 | Push excessivo gera opt-out (PRD R-001) | Médio | Preferências granulares, quiet hours (A-012), limite de frequência por tipo, métricas de opt-out. |
| RT-004 | Ação admin incorreta (PRD R-003) | Alto | RBAC, confirmação no UI, auditoria transacional, soft-delete/despublicar. |
| RT-005 | Métricas inconsistentes por duplicidade/eventos fora de ordem (PRD R-002) | Médio | Eventos imutáveis, dedupe por `event_id`, jobs idempotentes, rebuild. |
| RT-006 | Sem fila externa no MVP limita escala de push | Médio | Suficiente para MVP; abstrar dispatcher para trocar por fila (BullMQ/SQS) em V1. |
| RT-007 | Dependência de domínios conta/assinatura/execução ainda não implementados | Alto | Definir contratos/IDs estáveis; usar views/adapters; mocks em dev. |
| RT-008 | Exposição indevida de dados sensíveis no admin | Alto | DTOs mínimos, mascaramento, testes de autorização/contrato, revisão LGPD. |

## 15. Questões em aberto

- **Q-001 (PRD):** Ferramenta de analytics de produto (Amplitude/Mixpanel/GA4 etc.). *Impacto:* instrumentação client-side e export de eventos. *Sugestão MVP:* manter eventos/agregados internos em Postgres; decidir na V1.
- **Q-002 (PRD):** Política de frequência/quiet hours para notificações. *Impacto:* regras do dispatcher. *Assunção atual:* quiet hours 22:00–07:00 local (A-012).
- **Q-003 (PRD):** Perfil de suporte separado do admin completo? *Assunção atual:* sim, `support` leitura operacional e `admin` mutações críticas (A-002/A-015); confirmar com Produto/Ops.
- **Q-004 (técnica):** ORM final (Drizzle vs Prisma) e padrão de migrations no Supabase. (A-008)
- **Q-005 (técnica):** Estratégia de autenticação final: Supabase Auth + RLS direto vs validação JWT no NestJS com service role controlado. (A-007)
- **Q-006 (técnica):** Onde será persistido `execution_events` (domínio execução) e qual o contrato de publicação? (A-010, D-001)
- **Q-007 (técnica):** Limites de retenção/anonimização para medidas corporais e logs (LGPD). (A-017)
- **Q-008 (técnica):** Necessidade de cache (Redis/in-memory) para dashboard em pico; default sem cache no MVP.

## 16. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (PTD Expert) | Criação inicial a partir do PRD de Progresso, Engajamento & Admin, stack padrão e assunções A-001..A-005 do Q&A |
