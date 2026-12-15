---
title: "PTD — Execução de Treino & Dieta"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_prd: "docs/prds/execucao-treino-dieta/PRD-execucao-treino-dieta.md"
stakeholders: ["Produto", "Engenharia", "Design", "Conteúdo (exercícios/receitas)"]
---

# PTD — Execução de Treino & Dieta

## 1. Resumo técnico

Este PTD define o desenho técnico para a capacidade **Execução de Treino & Dieta**: execução do treino do dia (sessão, séries/reps/carga, timer, conclusão) e check-ins de dieta/água, com histórico confiável para adesão. A solução é um **módulo dentro de um monólito modular NestJS** (`apps/api`) expondo API REST, consumido por um app web **React + Vite + Tailwind** (`apps/web`) com suporte **offline básico (PWA + cache local + fila de sincronização)**. A persistência é **PostgreSQL no Supabase**, com controle de acesso por autenticação e políticas de autorização (RLS/guardas) alinhadas aos papéis do PRD.

**Escopo técnico (MVP):** CAP-001..CAP-006 / RF-001..RF-010 (com RF-003/RF-008 como Should), UC-001..UC-003, RN-001..RN-004, RNF-001..RNF-006. Fora: wearables, contagem calórica detalhada, registro livre fora do plano (V1), social.

**Abordagem chave (offline leve):** escrita otimista no cliente com `client_event_id` (idempotência), persistência local (IndexedDB) de rascunhos/fila, e sincronização posterior *last-write-wins* com trilha de auditoria de conflitos/resoluções. Sem resolução de conflito complexa no MVP.

## 2. Contexto e referências

- **PRD fonte:** `docs/prds/execucao-treino-dieta/PRD-execucao-treino-dieta.md`
- **Stack padrão:** `docs/stack-decisions.md` (Turborepo + Bun; React/Vite/Tailwind; NestJS; PostgreSQL Supabase; Supabase Storage)
- **Requisitos relacionados:** RF-001..RF-010; RNF-001..RNF-006; RN-001..RN-004; UC-001..UC-003.
- **Dependências de produto/sistema (PRD):** D-001 Planos vigentes (Anamnese & Planos IA), D-002 Autenticação (Conta), D-003 Regras de acesso (Assinatura), D-004 Catálogo administrável (Admin).
- **Restrições/decisões pré-existentes:**
  - Sem integrações wearables no MVP (NO1 / A-004 do Q&A).
  - Nível B de dieta (sem calorias/macros detalhados) (A-001 do PRD).
  - Mobile-first; uso com conexão instável (RNF-003, seção 8.3 PRD).
  - REST por padrão (stack-decisions).
- **Pressupostos técnicos (Assunções):**
  - **A-001 (Assunção, Q&A):** O plano vigente (treino/dieta) e seu versionamento são fornecidos pela capacidade `anamnese-planos-ia` como *read model*/contrato de leitura. Este PTD não define geração do plano; apenas consome `plan_version_id`/estrutura do dia. Depende de conta/perfis (auth/RLS) do PRD Conta.
  - **A-002 (Assunção, Q&A):** Check-ins/sessões são registrados em Postgres. Idempotência por chave composta `client_event_id` (ou `user_id + date + item_ref + client_event_id`) para tolerar retries/offline sync.
  - **A-003 (Assunção, Q&A):** Offline básico no MVP: PWA/web com cache local (IndexedDB) e sync posterior. Sem merge complexo; estratégia **last-write-wins** com auditoria de eventos de sincronização/conflito.
  - **A-004 (Assunção, Q&A):** Sem wearables no MVP. Métricas de adesão geradas aqui alimentam `progresso-engajamento-admin` via eventos/tabelas de leitura.
  - **A-005 (Assunção, Q&A):** NestJS modular monolith + React/Vite/Tailwind; API REST.
  - **A-006 (Assunção):** Autenticação primária via **Supabase Auth** (JWT) e autorização reforçada por **RLS no Postgres** para dados do próprio usuário; NestJS valida JWT e aplica guardas de papel/assinatura. (Decisão em aberto no stack; ver Q-002.)
  - **A-007 (Assunção):** ORM/query layer **Prisma** (ou equivalente compatível com Supabase Postgres). A escolha final não bloqueia o desenho lógico; mapear no DTD. (Em aberto.)
  - **A-008 (Assunção):** Limite free = 7 dias de histórico (PRD A-002). Enforcement no backend (filtro por data) e na UI.
  - **A-009 (Assunção):** Biblioteca MVP curada (exercícios/receitas) servida por leitura; mídia (imagem/gif) em **Supabase Storage** com URLs assinadas/públicas conforme política (default: bucket público de leitura para catálogo, sem PII). Quantidade inicial de itens em aberto (Q-001 do PRD).
  - **A-010 (Assunção):** "Substituição de exercício" (UC-001 exceção) no MVP é seleção de exercício equivalente da biblioteca (mesmo grupo muscular) registrada no log, sem alterar o plano vigente (RN-003).
  - **A-011 (Assunção):** "Refeição fora do plano" (UC-002 exceção) é **V1** (CAP-007); no MVP apenas substituição/nota textual simples no check-in (RF-008).
  - **A-012 (Assunção):** Timezone do usuário para "dia" é armazenada no perfil (Conta). Cálculo de "hoje" usa timezone do perfil; persistência em UTC + `local_date`.

## 3. Objetivos técnicos e não-objetivos

### 3.1 Objetivos técnicos
- **OT-001 (RF-001/002/004, RNF-001/003):** Implementar registro de sessão de treino com autosave por série e finalização idempotente, garantindo não perda de dados em interrupção.
- **OT-002 (RF-005/006/007/008, RNF-002):** Implementar check-in de dieta/água com interação de baixo atrito (1 toque para marcar refeição) e persistência idempotente.
- **OT-003 (RF-010, RN-001/RN-004, A-008):** Aplicar controle de acesso (dono) e enforcement de limite de assinatura (free 7 dias / Pro completo) no backend e refletir na UI.
- **OT-004 (A-001, RN-003, D-001):** Consumir plano vigente/versionado via contrato de leitura estável, desacoplado da geração de planos.
- **OT-005 (A-003, RNF-003):** Prover offline básico com fila local de eventos e sincronização last-write-wins com auditoria.
- **OT-006 (RF-009):** Expor biblioteca de exercícios/receitas com busca/filtro básico e mídia via Supabase Storage.
- **OT-007 (A-004, D-004/progresso):** Emitir eventos/métricas de adesão (sessão concluída, check-in refeição, água) para consumo por progresso-engajamento-admin.
- **OT-008 (RNF-005/006):** Garantir acessibilidade básica (WCAG 2.1 AA alvo) e proteção de dados de saúde/aderência (RBAC/RLS, criptografia em trânsito/repouso).

### 3.2 Não-objetivos
- **NOT-001:** Implementar geração/versão de planos (pertence a Anamnese & Planos IA).
- **NOT-002:** Integração com wearables (V2, CAP-008).
- **NOT-003:** Contagem calórica/macro detalhada ou base nutricional completa (NO2).
- **NOT-004:** Registro livre de alimento fora do plano no MVP (CAP-007, V1).
- **NOT-005:** Resolução avançada de conflitos offline (CRDT/merge por campo complexo).
- **NOT-006:** Edição de histórico do aluno por profissional/admin (RN-001).

## 4. Arquitetura da solução

### 4.1 Visão geral
Abordagem **monólito modular** no NestJS (alinhado à stack). Módulos de domínio isolados por fronteira (`workout-execution`, `diet-execution`, `catalog`, `plan-read`, `adherence-events`), compartilhando infra comum (auth, db, config, observabilidade). Comunicação **síncrona REST** cliente↔API. Eventos de adesão registrados em tabela `domain_events`/outbox (assíncrono lógico, consumo interno/polling futuro) para desacoplar de progresso/engajamento sem exigir broker no MVP.

Justificativa: escopo MVP pequeno, time único, baixo overhead operacional; facilita consistência transacional em Postgres e evolução para extração futura se necessário.

### 4.2 Diagrama (alto nível)

```mermaid
flowchart LR
  subgraph Client["apps/web (React+Vite+Tailwind, PWA)"]
    UI[UI Treino/Dieta/Biblioteca]
    LC[Cache Local + Fila Sync\nIndexedDB]
    UI <--> LC
  end

  subgraph API["apps/api (NestJS Monólito Modular)"]
    Auth[Auth/Guards\nJWT Supabase + Assinatura]
    WE[Workout Execution Module]
    DE[Diet Execution Module]
    CAT[Catalog Module]
    PR[Plan Read Adapter]
    EVT[Adherence Events/Outbox]
    Auth --> WE
    Auth --> DE
    Auth --> CAT
    WE --> PR
    DE --> PR
    WE --> EVT
    DE --> EVT
  end

  subgraph Data["Supabase"]
    PG[(PostgreSQL\nTabelas + RLS)]
    ST[(Storage\nmídia exercícios/receitas)]
  end

  subgraph External["Módulos/Capacidades relacionadas"]
    PLAN[Anamnese & Planos IA\n(read model)]
    ACC[Conta/Perfis/Auth]
    SUB[Assinatura/Entitlements]
    PROG[Progresso/Engajamento/Admin\n(consumidor métricas)]
  end

  UI -->|REST/JSON + Bearer JWT| Auth
  WE --> PG
  DE --> PG
  CAT --> PG
  CAT --> ST
  PR -->|read contract/view| PLAN
  Auth --> ACC
  Auth --> SUB
  EVT --> PG
  PROG -->|leitura eventos/métricas| PG
```

### 4.3 Componentes e responsabilidades

| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados |
|---|---|---|---|
| Web App — Execução Treino | Tela "Treino do dia", execução de sessão, registro de séries, timer, resumo; autosave local | React, Vite, Tailwind, Zustand/Reducer (Assunção), IndexedDB | RF-001..004, RNF-001..003, UC-001 |
| Web App — Execução Dieta | Tela "Dieta do dia", check-in refeição 1-toque, água, substituição/porção | React, Vite, Tailwind, IndexedDB | RF-005..008, RNF-002/003, UC-002 |
| Web App — Biblioteca | Listagem/busca/filtro e detalhe de exercício/receita | React, Vite, Tailwind | RF-009, UC-003 |
| Web App — Sync Client | Fila de mutations offline, retry com backoff, reconciliação por `client_event_id` | Service Worker (PWA) + IndexedDB | RNF-003, A-002/A-003 |
| API — AuthN/AuthZ Guard | Validar JWT Supabase, resolver usuário/papel, checar entitlement de assinatura | NestJS Guards/Interceptors | RF-010, RN-001/RN-004, D-002/D-003 |
| API — Workout Execution Module | CRUD/controlador de sessão e logs de série; regras de estado; resumo | NestJS module + REST | RF-001..004, RN-001..002 |
| API — Diet Execution Module | Check-ins de refeição e água; metas do dia | NestJS module + REST | RF-005..008, RN-001 |
| API — Catalog Module | Leitura de exercícios/receitas, busca/filtro | NestJS module + REST | RF-009 |
| API — Plan Read Adapter | Contrato de leitura do plano vigente (treino/dieta do dia) | NestJS provider (interface) | RF-001/005, RN-003, D-001, A-001 |
| API — Adherence Events/Outbox | Registrar eventos de adesão para métricas downstream | NestJS provider + tabela outbox | OT-007, A-004 |
| PostgreSQL (Supabase) | Persistência transacional, RLS, constraints de idempotência | Postgres | RF/RN/RNF |
| Supabase Storage | Mídia de exercícios/receitas | Storage buckets | RF-009 |

### 4.4 Fluxos principais

#### Fluxo 1 — Abrir treino do dia (RF-001, RN-003, UC-001)
1. Cliente autentica (JWT Supabase) e chama `GET /v1/workouts/today?localDate=YYYY-MM-DD`.
2. API valida auth + entitlement (RF-010/RN-004) e resolve usuário.
3. `Plan Read Adapter` obtém o plano de treino vigente do dia (fonte: anamnese-planos-ia; A-001). Se não houver plano, retorna `404/409` com código `NO_ACTIVE_PLAN` (RN-003).
4. API combina plano do dia com sessão existente (se houver) e retorna DTO com exercícios, séries sugeridas, progresso e `plan_version_id`.
5. Cliente renderiza e cacheia resposta para leitura offline.

#### Fluxo 2 — Registrar série / autosave (RF-002, RNF-003, A-002/A-003, UC-001)
1. Usuário registra reps/carga/marca concluído. Cliente gera `client_event_id` (UUID) por ação e grava no IndexedDB (fila) imediatamente.
2. Cliente envia `PUT /v1/workout-sessions/{id}/sets/{setLogId}` (ou endpoint bulk) com `client_event_id`, `local_date`, payload.
3. API valida dono (RN-001), estado da sessão (não concluída de forma imutável além de correção), grava em transação com constraint única de idempotência.
4. Se repetição (mesmo `client_event_id`), API retorna resultado anterior (idempotente). Se conflito de versão (last-write-wins), grava novo valor, marca evento `sync_conflict_resolved` em auditoria.
5. Resposta confirma `server_updated_at`. Cliente remove item da fila.

#### Fluxo 3 — Finalizar sessão de treino (RF-004, RN-002, UC-001)
1. Usuário finaliza/abandona. Cliente envia `POST /v1/workout-sessions/{id}/finish` com status `completed|abandoned|partial` e resumo local.
2. API calcula resumo autoritativo (duração, exercícios concluídos) e persiste `WorkoutSession` com status final.
3. Para sessão `completed`, cria registro de resumo imutável (`workout_session_summaries`) e evento de adesão `workout.session.completed` (OT-007). Correções posteriores geram `workout.session.corrected` (RN-002), sem sobrescrever resumo original.
4. API retorna resumo.

#### Fluxo 4 — Check-in de refeição/água (RF-005..008, RNF-002, UC-002)
1. Cliente chama `GET /v1/diet/today?localDate=...` para obter refeições do plano vigente e check-ins existentes.
2. Usuário marca refeição (feito/parcial/não feito) em 1 toque. Cliente aplica update otimista, enfileira mutation com `client_event_id`.
3. API `PUT /v1/meal-checkins/{mealKey}` (upsert por `user_id+local_date+meal_key`) valida dono/assinatura e persiste.
4. Água: `POST /v1/water-logs/increment` (delta, ex.: +250ml) com `client_event_id`; API agrega total do dia.
5. Emite eventos `diet.meal.checked` / `diet.water.logged`.

#### Fluxo 5 — Consulta biblioteca (RF-009, UC-003)
1. Cliente chama `GET /v1/catalog/exercises?query=&muscleGroup=&page=`.
2. API retorna itens paginados com metadados e URL de mídia (Supabase Storage).
3. Detalhe `GET /v1/catalog/exercises/{id}` / `recipes/{id}`. Evento de visualização opcional (fora do MVP, **Assunção** não instrumentar por padrão).

#### Fluxo 6 — Sync offline (A-002/A-003, RNF-003)
1. Ao reconectar, Sync Client envia mutations pendentes em ordem de criação.
2. API processa idempotentemente; retorna status por item.
3. Conflitos: aplica last-write-wins (maior `client_updated_at` ou ordem de chegada no servidor, **Assunção A-013** — definir regra exata no DTD), registra auditoria.
4. Cliente reconcilia estado local com respostas.

## 5. Modelo de dados

### 5.1 Entidades e campos

| Entidade | Campos principais | Tipo/observações | Sensibilidade (LGPD) |
|---|---|---|---|
| `workout_sessions` | `id` (uuid PK), `user_id` (uuid FK), `plan_version_id` (uuid), `local_date` (date), `status` (enum: in_progress/completed/partial/abandoned), `started_at`, `ended_at`, `duration_seconds`, `client_event_id` (uuid, unique por user+scope), `created_at`, `updated_at` | Sessão do dia; 1 ativa por usuário/data/plano (**Assunção**) | Alta (dado de saúde/aderência) |
| `workout_set_logs` | `id`, `session_id` FK, `user_id`, `plan_exercise_id`/`exercise_id`, `set_index` (int), `target_reps`, `target_load`, `actual_reps`, `actual_load`, `completed` (bool), `substituted_exercise_id` (nullable), `notes` (nullable), `client_event_id`, `client_updated_at`, `server_updated_at` | Log por série; unique `(session_id, set_index, exercise_ref, client_event_id)` para idempotência | Alta |
| `workout_session_summaries` | `id`, `session_id` (unique), `user_id`, `total_exercises`, `completed_exercises`, `total_sets`, `completed_sets`, `duration_seconds`, `generated_at`, `immutable` (bool default true) | Resumo imutável na conclusão (RN-002) | Alta |
| `meal_checkins` | `id`, `user_id`, `plan_version_id`, `local_date`, `meal_key` (ex.: breakfast/lunch/dinner/snack-1), `status` (enum: done/partial/skipped/pending), `substitution_text` (nullable), `portion_adjustment` (nullable enum/text), `client_event_id`, `client_updated_at`, `server_updated_at` | Upsert por `(user_id, local_date, meal_key)`; edição mesmo dia permitida (RF-006) | Alta |
| `water_logs` | `id`, `user_id`, `local_date`, `total_ml` (int), `goal_ml` (int snapshot), `updated_at` | Total diário agregado | Média/Alta |
| `water_log_events` | `id`, `user_id`, `local_date`, `delta_ml` (int), `client_event_id` (unique por user), `created_at` | Evento incremental para idempotência de água (A-002) | Alta |
| `exercises` | `id`, `name`, `muscle_group`, `instructions`, `media_url`, `media_type`, `tags`, `active` | Catálogo (admin-gerido, D-004) | Baixa (público interno) |
| `recipes` | `id`, `name`, `meal_type`, `items` (jsonb), `instructions`, `media_url`, `tags`, `active` | Catálogo/itens do plano | Baixa |
| `adherence_events` (outbox) | `id`, `user_id`, `event_type`, `local_date`, `payload` (jsonb), `source_id`, `created_at`, `consumed_at` (nullable) | Alimenta progresso-engajamento-admin (A-004) | Alta (metadados de saúde) |
| `sync_audit_logs` | `id`, `user_id`, `entity_type`, `entity_id`, `client_event_id`, `resolution` (applied/conflict_lww/duplicate), `details` (jsonb), `created_at` | Auditoria de sync/idempotência/conflito | Alta |

**Nota:** Entidades de `User`, `Profile`, `Subscription/Entitlement`, `Plan/PlanVersion` são externas (D-001/D-002/D-003) e referenciadas por ID/contrato.

### 5.2 Relacionamentos

- `workout_sessions (1) -> (N) workout_set_logs`
- `workout_sessions (1) -> (0..1) workout_session_summaries`
- `users (1) -> (N) workout_sessions | meal_checkins | water_logs | adherence_events` (user externo)
- `meal_checkins` referencia refeição do plano por `meal_key` + `plan_version_id` (contrato do plano; sem FK rígida cross-módulo inicialmente, **Assunção**).
- `exercises/recipes` referenciados por logs/check-ins/catalog view.

### 5.3 Migrações / compatibilidade

- **Estratégia de migração:** migrations versionadas no diretório `supabase/migrations/` (stack-decisions). Expand/contract para mudanças compatíveis.
- **Backward compatibility:** adicionar colunas nullable/default; não quebrar contrato de leitura do plano; versionar endpoints REST se necessário (`/v1`).
- **Índices críticos:** `(user_id, local_date)` em sessões/check-ins/água; unique de idempotência em `client_event_id` por escopo; índice por `plan_version_id`.
- **Retenção:** dados de histórico seguem política do produto (free 7 dias visível; armazenamento físico e retenção legal a definir com LGPD — ver Q-003).

## 6. Contratos e interfaces

### 6.1 APIs / endpoints (se aplicável)

Todos sob `/v1`, JSON, `Authorization: Bearer <supabase_jwt>`. Respostas de erro padronizadas `{ code, message, details, traceId }`.

| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | RF |
|---|---|---|---|---|---|
| GET | `/v1/workouts/today?localDate=YYYY-MM-DD` | query `localDate` | plano do dia + sessão atual + progresso | user (assinatura válida/limite free) | RF-001, RF-010, RN-003 |
| POST | `/v1/workout-sessions` | `{ planVersionId, localDate, clientEventId }` | sessão criada/existente (idempotente) | user dono | RF-002, RN-001 |
| PATCH | `/v1/workout-sessions/:id` | `{ status?, startedAt?, ... }` | sessão atualizada | user dono | RF-002/004 |
| PUT | `/v1/workout-sessions/:id/sets/:setLogId` | `{ exerciseId, setIndex, actualReps, actualLoad, completed, substitutedExerciseId?, clientEventId, clientUpdatedAt }` | set log salvo (idempotente) | user dono | RF-002, A-002 |
| POST | `/v1/workout-sessions/:id/sets/bulk-sync` | `{ items: [ ...setLogs ] }` | resultado por item (applied/duplicate/conflict) | user dono | RF-002, RNF-003, A-003 |
| POST | `/v1/workout-sessions/:id/finish` | `{ status: completed\|partial\|abandoned, endedAt, clientEventId }` | resumo da sessão | user dono | RF-004, RN-002 |
| GET | `/v1/workout-sessions?from=&to=&limit=` | paginação/data | histórico (aplica limite free 7 dias) | user dono | RF-010, A-008 |
| GET | `/v1/diet/today?localDate=YYYY-MM-DD` | query `localDate` | refeições do plano + check-ins + meta/total água | user | RF-005, RF-007, RN-003 |
| PUT | `/v1/meal-checkins/:mealKey` | `{ planVersionId, localDate, status, substitutionText?, portionAdjustment?, clientEventId, clientUpdatedAt }` | check-in salvo (upsert idempotente) | user dono | RF-006, RF-008, A-002 |
| POST | `/v1/water-logs/increment` | `{ localDate, deltaMl, clientEventId }` | `{ totalMl, goalMl }` | user dono | RF-007, A-002 |
| GET | `/v1/catalog/exercises` | `query, muscleGroup, page, pageSize` | lista paginada | user autenticado | RF-009 |
| GET | `/v1/catalog/exercises/:id` | - | detalhe exercício | user autenticado | RF-009 |
| GET | `/v1/catalog/recipes` | `query, mealType, page, pageSize` | lista paginada | user autenticado | RF-009 |
| GET | `/v1/catalog/recipes/:id` | - | detalhe receita | user autenticado | RF-009 |

**Códigos de erro relevantes:** `NO_ACTIVE_PLAN` (RN-003), `SUBSCRIPTION_REQUIRED`/`HISTORY_LIMIT_REACHED` (RF-010/RN-004), `FORBIDDEN_NOT_OWNER` (RN-001), `SESSION_IMMUTABLE` (RN-002), `IDEMPOTENCY_CONFLICT`.

### 6.2 Eventos/mensagens (se aplicável)

| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `workout.session.started` | Workout Execution | Progresso/Engajamento (A-004) | `{ userId, sessionId, planVersionId, localDate, occurredAt }` | at-least-once (outbox) |
| `workout.session.completed` | Workout Execution | Progresso/Engajamento | `{ userId, sessionId, durationSeconds, completedExercises, completedSets, localDate }` | at-least-once |
| `workout.session.corrected` | Workout Execution | Progresso/Engajamento/Auditoria | `{ userId, sessionId, correctionReason?, occurredAt }` | at-least-once |
| `diet.meal.checked` | Diet Execution | Progresso/Engajamento | `{ userId, localDate, mealKey, status, planVersionId }` | at-least-once |
| `diet.water.logged` | Diet Execution | Progresso/Engajamento | `{ userId, localDate, deltaMl, totalMl }` | at-least-once |

**Mecanismo MVP:** tabela `adherence_events` (outbox) na mesma transação do write. Consumidor pode ler por polling (fora deste PTD). Sem broker externo no MVP (**Assunção**).

### 6.3 Contratos internos / interfaces de módulo

- `PlanReadPort.getWorkoutForDate(userId, localDate): Promise<WorkoutPlanDay | null>`
- `PlanReadPort.getDietForDate(userId, localDate): Promise<DietPlanDay | null>`
- `EntitlementPort.getExecutionAccess(userId): Promise<{ canExecute: boolean; historyDaysLimit: number | null }>`
- `AdherenceEventPublisher.publish(event): Promise<void>` (escreve outbox)
- `ClockPort.now()` / timezone resolver para testabilidade.

## 7. Regras de negócio e validações

| Regra (RN/RF) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| RN-001 Somente dono escreve/lê seus dados | `user_id` do JWT como owner; filtros por `user_id` em todas queries; RLS `auth.uid() = user_id`; guard NestJS valida ownership | API guard + DB RLS | 403 `FORBIDDEN_NOT_OWNER` |
| RN-002 Sessão concluída gera resumo imutável | Ao finalizar `completed`: cria `workout_session_summaries` imutável; updates posteriores na sessão geram evento `corrected` e não alteram summary original (ou criam correction record) | Serviço de domínio + transação DB | 409 `SESSION_IMMUTABLE` para mutação inválida |
| RN-003 Plano vigente é referência do dia | `PlanReadPort` consulta plano ativo; se ausente retorna `NO_ACTIVE_PLAN`; UI redireciona para anamnese/geração | API service + UI handling | 404/409 `NO_ACTIVE_PLAN` |
| RN-004 Limites free vs Pro | `EntitlementPort` determina limite; histórico filtrado por `local_date >= today - 7` para free; execução além do limite bloqueada conforme regra do produto | API guard/interceptor + query filter | 403 `SUBSCRIPTION_REQUIRED` / `HISTORY_LIMIT_REACHED` |
| RF-006 Editar check-in no mesmo dia | Upsert por `(user_id, local_date, meal_key)` permitido enquanto `local_date` = dia local atual do usuário | Service + validação de data | 422 `EDIT_WINDOW_CLOSED` (se fora do dia; **Assunção**) |
| RF-010 Acesso histórico completo só Pro | Endpoint de histórico aplica cutoff para free (A-008) | Repository/query layer | 200 com janela limitada + metadado `historyLimitApplied` |
| A-002 Idempotência | Unique constraint em `client_event_id` por escopo; operações upsert retornam registro existente em duplicata | DB constraint + service | 200 idempotente (não erro) ou 409 se payload conflitante (**Assunção**) |
| A-003 Last-write-wins | Comparar `client_updated_at`; aceitar mais recente, registrar auditoria quando sobrescrever | Service de sync | 200 com `resolution=conflict_lww` |

## 8. Requisitos não funcionais (como atender)

| RNF | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| RNF-001 Desempenho | Índices `(user_id, local_date)`; payloads enxutos; endpoint `today` agrega plano+estado em 1-2 queries; cache local no cliente; paginação no histórico | Abertura treino/dieta < 2s p95 | Teste de carga (k6) em staging; medição Web Vitals/TTI |
| RNF-002 Usabilidade | Check-in refeição 1 toque (botão de status direto); defaults; otimistic UI; componentes acessíveis | ≤ 3 toques para marcar refeição | Teste de usabilidade / walkthrough; analytics de interação |
| RNF-003 Confiabilidade | Autosave por série; fila IndexedDB; `client_event_id` idempotente; bulk-sync na reconexão; retry com backoff | Não perder registro em interrupção | Testes E2E offline (Playwright + network offline); teste de kill/reload |
| RNF-004 Disponibilidade | Monólito stateless; Supabase managed Postgres; health checks; graceful degradation (modo leitura do cache local) | 99,5% (MVP) | Monitoramento uptime endpoint `/health` |
| RNF-005 Acessibilidade | Componentes semânticos, labels, foco, contraste Tailwind tokens, alvos touch >= 44px, suporte teclado | WCAG 2.1 AA alvo | Audit Lighthouse/axe; checklist manual |
| RNF-006 Privacidade | HTTPS; RLS por `user_id`; mínimo privilégio; segredos em env; logs sem PII sensível; criptografia em repouso (Supabase) | RBAC + criptografia | Revisão de segurança; testes de autorização (403 cross-user) |

## 9. Segurança e privacidade

- **Autenticação/autorização:** Supabase Auth emite JWT; NestJS valida assinatura/JWKS e extrai `sub` (user_id). Guards mapeiam papéis (aluno/personal/nutricionista/admin) conforme PRD Conta (A-001). Profissionais só leem adesão de alunos vinculados (regra de vínculo delegada a Conta/Progresso — **Assunção A-014**: endpoint de leitura por profissional fora do escopo MVP deste módulo, exceto contrato de dados).
- **Proteção de dados (em trânsito/repouso):** TLS em todas as conexões; Postgres/Storage com criptografia em repouso (Supabase). Sem PII desnecessária nos eventos.
- **Auditoria/trilha:** `sync_audit_logs` para conflitos/idempotência; `adherence_events` como trilha de ações; `workout_session_summaries` imutável + evento `corrected` (RN-002). Admin sem permissão de alterar histórico (RN-001).
- **Minimização/retenção/consentimento (LGPD):** coletar apenas dados necessários para execução/adesão. Retenção/anonimização/exclusão sob demanda devem seguir política da plataforma (Conta/LGPD) — **Questão em aberto Q-003**. Consentimento de dados de saúde tratado na anamnese/conta (dependência).
- **Segredos/configuração:** variáveis de ambiente (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` apenas backend quando estritamente necessário), sem hardcode.

## 10. Observabilidade e operação

- **Logs (estruturados, campos-chave):** JSON logs com `timestamp`, `level`, `traceId`, `requestId`, `userId` (hash/ID interno, evitar PII), `route`, `statusCode`, `durationMs`, `module`, `errorCode`.
- **Métricas:** contadores de `workout_started/completed/abandoned`, `meal_checkin`, `water_increment`, `sync_conflict`, `idempotent_replay`, latência p95 por endpoint, taxa de erro 5xx.
- **Tracing:** OpenTelemetry (Assunção) com spans HTTP + DB; propagar `traceId` ao cliente.
- **Alertas/SLOs:** alerta para p95 > 2s em `/today`, taxa de erro > 1%, falhas de sync acima de limiar. SLO disponibilidade 99,5%.
- **Runbook/suporte:** procedimento para investigar perda de sync (consultar `sync_audit_logs` por `user_id`/`client_event_id`), replay seguro de outbox, e verificação de entitlement.

## 11. Tratamento de erros e edge cases

| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| Sem conexão ao salvar série/check-in (RNF-003) | Salva localmente, mostra estado "pendente de sync" | Fila IndexedDB + retry exponencial na reconexão; idempotência por `client_event_id` |
| Envio duplicado (retry/reconexão) | Não duplica registro | Unique `client_event_id`; retornar 200 com resultado existente |
| Conflito de edição concorrente (multi-device) | Última escrita prevalece | Last-write-wins por `client_updated_at` (A-013); auditar em `sync_audit_logs` |
| Sem plano vigente (RN-003) | API retorna `NO_ACTIVE_PLAN`; UI direciona para anamnese/geração | Sem retry automático; ação de navegação |
| Assinatura inválida/expirada (RF-010/RN-004) | Bloqueia escrita/histórico completo conforme regra | Guard de entitlement; UI mostra paywall/CTA |
| Sessão interrompida (app fechado) | Sessão permanece `in_progress`/rascunho; retomar | Autosave por série; estado recuperado no `GET /today` |
| Finalizar sessão já finalizada | Idempotente se mesmo payload; senão conflito controlado | Verificar status + `client_event_id`; RN-002 |
| Check-in em data diferente do "hoje" | Permitir apenas edição do mesmo dia (Assunção) | Validar `localDate` contra dia local do usuário |
| Mídia da biblioteca indisponível | UI mostra placeholder | Fallback de imagem; CDN/Storage retry |
| Delta de água negativo/absurdo | Rejeitar | Validação (ex.: 1..2000ml por incremento, total diário máx. **Assunção A-015**) |
| Payload inválido | 400 com detalhes | Validação DTO (class-validator/zod) |

## 12. Plano de entrega técnica

### 12.1 Fases / marcos

| Fase | Entrega técnica | PRDs/RFs cobertos | Dependências |
|---|---|---|---|
| MVP-0 | Fundação: schema DB, migrations, auth guard, entitlement guard, contratos PlanReadPort (mock/adapter) | RN-001/003/004, RF-010 base | D-001 contrato, D-002, D-003 |
| MVP-1 | Treino do dia + sessão + logs de série + autosave API | RF-001, RF-002, RF-004, RN-002 | MVP-0 |
| MVP-2 | Dieta do dia + check-in refeição/água + substituição simples | RF-005..008 | MVP-0 |
| MVP-3 | Biblioteca exercícios/receitas (leitura) + Storage mídia | RF-009 | D-004 catálogo |
| MVP-4 | Offline básico (IndexedDB + fila + bulk-sync) + PWA shell | RNF-003, A-003 | MVP-1/2 |
| MVP-5 | Eventos de adesão/outbox + observabilidade + hardening (RBAC, testes) | OT-007, RNF-001/004/005/006 | MVP-1/2 |
| V1 | Registro livre de alimento, substituições inteligentes | CAP-007 | MVP |
| V2 | Wearables | CAP-008 | MVP + integrações |

### 12.2 Estratégia de rollout

- **Feature flag:** `execution.workout.enabled`, `execution.diet.enabled`, `execution.offline_sync.enabled`, `execution.catalog.enabled` (provider a definir; **Assunção** config/env simples no MVP).
- **Migração de dados:** migrations aditivas; seed de catálogo mínimo (exercícios/receitas) para ambiente de teste.
- **Rollback:** desabilitar feature flags; rollback de app stateless; migrations backward-compatible (não dropar colunas em release conjunto).
- **Rollout gradual:** liberar para grupo interno/beta antes de 100% (**Assunção**).

## 13. Testes e qualidade

- **Testes unitários:** regras de domínio (transição de estado de sessão, cálculo de resumo, idempotência, limites de assinatura, validação de data/água).
- **Testes de integração:** endpoints REST com DB de teste (Postgres), RLS/ownership, constraints de idempotência, upsert de check-in.
- **Testes e2e/contrato:** Playwright para fluxos UC-001/UC-002/UC-003; teste de modo offline/reconexão; contrato do `PlanReadPort` (mock/stub).
- **Casos críticos de aceite técnico:**
  - RF-002: salvar série com retry duplica 0 registros (idempotente).
  - RF-004/RN-002: finalizar sessão gera resumo único; segunda finalização não corrompe resumo.
  - RF-006: marcar/desmarcar refeição no mesmo dia reflete estado final.
  - RF-010/RN-004: usuário free não acessa histórico > 7 dias; usuário sem assinatura recebe bloqueio conforme regra.
  - RN-001: usuário A não lê/escreve dados do usuário B (403/RLS).
  - RNF-003: interrupção/reload mantém rascunho local e sincroniza ao voltar.

## 14. Riscos, trade-offs e alternativas

| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Contrato do plano (D-001) indefinido atrasa integração | Alto | Definir `PlanReadPort` e DTO mínimo; usar mock/stub até contrato real; versionar contrato |
| RT-002 | Offline last-write-wins pode sobrescrever edição multi-dispositivo | Médio | Auditoria em `sync_audit_logs`; limitar escopo MVP a 1 dispositivo prático; evoluir para merge por campo se necessário |
| RT-003 | Autosave frequente aumenta carga de escrita | Médio | Debounce no cliente (500-1000ms), bulk-sync, índices adequados; monitorar p95 |
| RT-004 | Ambiguidade de "dia local" (timezone) causa check-in no dia errado | Médio | Persistir timezone no perfil; usar `local_date` explícito do cliente validado contra perfil (A-012) |
| RT-005 | RLS + acesso via NestJS (service role) pode bypassar RLS se mal configurado | Alto | Usar conexão com role limitada quando possível; testes de autorização; nunca expor service role ao cliente; guards no NestJS |
| RT-006 | Catálogo incompleto prejudica execução | Médio | Seed curado MVP + backoffice Admin (D-004); placeholders |
| RT-007 | Sem broker de eventos limita consumo em tempo real por progresso | Baixo (MVP) | Outbox em Postgres suficiente no MVP; evoluir para fila (SQS/BullMQ/etc.) em V1 se necessário |
| RT-008 | Escolha ORM/Auth aberta (stack) pode gerar retrabalho | Médio | Isolar por interfaces (ports/adapters); DTD fixará decisão |

**Trade-off adotado:** simplicidade (monólito + REST + outbox Postgres + LWW) vs. robustez distribuída. Adequado ao MVP; revisar em V1 conforme escala.

## 15. Questões em aberto

- **Q-001 (PRD):** Catálogo inicial: quantos exercícios/receitas no lançamento? (impacta seed/mídia/curadoria)
- **Q-002 (PRD):** Modo offline completo ou apenas autosave local? (este PTD assume autosave + sync básico — A-003; confirmar expectativa)
- **Q-003:** Política de retenção/exclusão de dados de saúde/aderência (LGPD) e efeito sobre "histórico limitado a 7 dias" (ocultar vs. apagar).
- **Q-004 (Stack):** ORM/query layer definitivo (Prisma/Drizzle/Kysely/Supabase JS).
- **Q-005 (Stack):** Estratégia de autenticação/autorização final (Supabase Auth + RLS apenas vs. validação também no NestJS) e modelo de papéis/vínculo profissional-aluno.
- **Q-006:** Contrato exato do read model de plano (Anamnese & Planos IA): formato dos exercícios/refeições, IDs estáveis (`plan_version_id`, `meal_key`, `exercise_ref`).
- **Q-007:** Regra de entitlement "assinatura válida" e comportamento exato do "limite free" (bloqueia escrita após 7 dias? apenas leitura de histórico?).
- **Q-008:** Definição canônica de "hoje" (timezone de perfil vs. dispositivo) e janela de edição de check-in.
- **Q-009:** Necessidade de endpoint para profissionais consultarem adesão (leitura) neste módulo ou em Progresso/Engajamento.
- **Q-010:** Estratégia de armazenamento de mídia (bucket público vs. signed URLs) e CDN.

## 16. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (PTD gerado a partir do PRD) | Criação inicial |