---
title: "PTD — FitNutri AI (Overview / Arquitetura Cross-Cutting)"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead (a definir)"
source_prd: "docs/prds/PRD-fitnutri-ai-overview.md"
stakeholders: ["Produto", "Engenharia", "Design", "Marketing/Growth", "Jurídico/LGPD", "Suporte/Operações", "Segurança"]
---

# PTD — FitNutri AI (Overview / Arquitetura Cross-Cutting)

## 1. Resumo técnico

Este PTD define a **arquitetura técnica de referência (cross-cutting)** para o FitNutri AI, produto B2C web+mobile descrito no PRD overview. O documento consolida decisões compartilhadas de stack, fronteiras de módulos, identidade/autorização, modelo de dados (ownership), contratos entre capacidades, NFRs, segurança/LGPD e operação, para orientar os PTDs/DTDs das capacidades filhas.

**Escopo deste PTD (MVP):** decisões e contratos compartilhados que habilitam as jornadas E2E J1–J5 (PRD §3.2) nas 5 capacidades MVP (PRD §4): Conta/Acesso/Perfis, Anamnese & Planos por IA, Execução de Treino & Dieta, Assinatura & Monetização, Progresso/Engajamento & Admin.

**Fora de escopo deste PTD:** implementação detalhada de cada capacidade (schemas finos, endpoints completos, prompts/guardrails específicos da IA, regras comerciais detalhadas de billing, UX), marketplace/teleconsulta, wearables, contagem calórica/macro detalhada, multi-idioma/país (alinhado a PRD §2.2 NO1–NO4, §7 V2).

**Abordagem proposta:** monorepo Turborepo + Bun; frontend React+Vite+Tailwind (`apps/web`) consumindo API REST do backend NestJS (`apps/api`) organizado como **monólito modular** (bounded modules por capacidade); PostgreSQL (Supabase) como banco transacional; Supabase Storage para mídias; Supabase Auth para autenticação; RBAC no NestJS + RLS no Postgres (defesa em profundidade); integrações externas (LLM, gateway pagamento, push, e-mail) isoladas por adaptadores.

## 2. Contexto e referências

- **PRD fonte:** `docs/prds/PRD-fitnutri-ai-overview.md` (v0.1, 2026-12-15).
- **Stack padrão:** `docs/stack-decisions.md` (v0.1).
- **PRDs filhos (fronteiras de produto):** `conta-acesso-perfis`, `anamnese-planos-ia`, `execucao-treino-dieta`, `assinatura-monetizacao`, `progresso-engajamento-admin` (PRD §4/§9).
- **Requisitos/produto relacionados (PRD):** O1–O4, NO1–NO4, J1–J5, §4 (mapa de capacidades), §4.1 (dependências), §5 (arquitetura alto nível), §6 (requisitos globais/transversais), §7 (roadmap), §8 (riscos/premissas/questões).
- **Restrições/decisões pré-existentes:**
  - Stack fixa (A-002 / stack-decisions): Turborepo, Bun, React+Vite+Tailwind, NestJS, Postgres Supabase, Supabase Storage, TypeScript E2E.
  - Lançamento BR, pt-BR, BRL, B2C (PRD A-001).
  - MVP 12 semanas (PRD A-002).

### 2.1 Pressupostos técnicos (Assunções)

- **A-001 (Assunção, escopo):** Este PTD é referência cross-cutting (não implementação isolada). Cobre decisões compartilhadas para as 5 capacidades MVP e define fronteiras/contratos; detalhes de implementação ficam nos PTDs/DTDs filhos.
- **A-002 (Assunção, stack):** Conforme `docs/stack-decisions.md`: Turborepo+Bun, React+Vite+Tailwind, NestJS, Postgres Supabase, Supabase Storage, TypeScript end-to-end.
- **A-003 (Assunção, auth):** Autenticação via Supabase Auth (e-mail/senha + Google/Apple). Autorização por papéis com RBAC no NestJS + RLS no Postgres para isolamento por usuário/conta. MFA opcional fora do MVP. Detalhes finos no PTD `conta-acesso-perfis`.
- **A-004 (Assunção, billing):** Billing MVP via gateway compatível (ex.: Stripe/Pagar.me — escolha final aberta, PRD Q-002) com webhooks; fonte de verdade de entitlement no Postgres. Detalhes no PTD `assinatura-monetizacao`.
- **A-005 (Assunção, IA):** Geração de planos via provedor LLM externo behind service no NestJS, com versionamento de planos e disclaimers; detalhes (prompts, guardrails, schema do plano) no PTD `anamnese-planos-ia`.
- **A-006 (Assunção, privacidade):** Dados sensíveis de saúde tratados como PII/LGPD (minimização, acesso restrito, auditoria, consentimento explícito).
- **A-007 (Assunção, MVP):** MVP foca fluxos principais das 5 capacidades; sem integrações wearables/ERP/marketplace/teleconsulta.
- **A-008 (Assunção, arquitetura):** Backend em **monólito modular NestJS** (um deploy `apps/api`) para MVP, com módulos por bounded context e contratos internos explícitos; extração para serviços separados somente se escala/custo justificar (V1+).
- **A-009 (Assunção, ORM):** ORM/query layer a confirmar (Prisma ou Drizzle recomendados); DTD deve fixar. Critério: migrations versionadas, tipagem forte, compatibilidade Supabase Postgres.
- **A-010 (Assunção, API):** REST JSON (NestJS) como padrão; versionamento `/api/v1`; contratos OpenAPI gerados. GraphQL fora do MVP.
- **A-011 (Assunção, mobile):** "Apps móveis iOS/Android" no MVP entregues como **web responsiva/PWA-first** ou wrapper (a confirmar); a API e o domínio são canal-agnósticos. Decisão de native/wrapper fica registrada como questão em aberto.
- **A-012 (Assunção, jobs):** Geração de IA e processamento de webhooks usam padrão assíncrono com persistência de estado (tabela de jobs/outbox) e polling por status; fila dedicada (ex.: BullMQ) opcional no MVP se latência/volume exigir.
- **A-013 (Assunção, ambientes):** Ambientes mínimos `dev`, `staging`, `prod` com projetos Supabase separados; segredos por ambiente.

## 3. Objetivos técnicos e não-objetivos

### 3.1 Objetivos técnicos

- **OT-001:** Estabelecer base monorepo (Turborepo+Bun) com apps `web`/`api` e packages compartilhados, habilitando TypeScript E2E e reuso de tipos/schemas (atende PRD §5, A-002).
- **OT-002:** Definir fronteiras modulares por capacidade (bounded contexts) com contratos claros, reduzindo acoplamento e permitindo evolução independente (atende PRD §4, §4.1).
- **OT-003:** Implementar identidade/autorização cross-cutting (Supabase Auth + JWT + RBAC NestJS + RLS Postgres) com isolamento por usuário/papel (atende PRD §6 Autenticação/RBAC, J1/J5).
- **OT-004:** Definir modelo de ownership de dados e convenções de persistência/auditoria no Postgres Supabase, incluindo dados sensíveis de saúde (atende PRD §6 Segurança/LGPD, R-003).
- **OT-005:** Padronizar integração com serviços externos por adaptadores (LLM, gateway pagamento, push, e-mail, OAuth) com idempotência, retry e observabilidade (atende PRD §5, R-004, R-005).
- **OT-006:** Garantir NFRs transversais: p95 geração IA com feedback <=30s (assíncrono), telas principais <2s p95, disponibilidade 99,5%, observabilidade ponta-a-ponta (atende PRD §6, A-007).
- **OT-007:** Suportar rollout seguro (migrations, feature flags, rollback) para MVP em 12 semanas (atende PRD §7, A-002).

### 3.2 Não-objetivos

- **NOT-001:** Não definir schema detalhado/endpoints completos de cada capacidade (responsabilidade dos PTDs/DTDs filhos).
- **NOT-002:** Não implementar arquitetura de microserviços no MVP (A-008).
- **NOT-003:** Não projetar integrações de wearables, marketplace, teleconsulta, BI avançado, contagem calórica detalhada (PRD NO2/NO3/§7 V2).
- **NOT-004:** Não definir escolha final de gateway de pagamento, provedor LLM específico, ou estratégia de conteúdo da biblioteca (PRD Q-002/Q-005).
- **NOT-005:** Não tratar multi-região/multi-idioma no MVP (PRD NO4, A-001).

## 4. Arquitetura da solução

### 4.1 Visão geral

Arquitetura **monólito modular** em `apps/api` (NestJS), com um frontend web `apps/web` (React+Vite). O monólito modular é escolhido para otimizar velocidade de entrega do MVP (12 semanas, time enxuto — PRD A-002), manter consistência transacional no Postgres e simplificar observabilidade/deploy, sem bloquear evolução futura (módulos com interfaces internas e ownership de tabelas).

Comunicação principal: **síncrona HTTP/REST** entre web e API. Processos potencialmente lentos/externos (geração IA, webhooks de pagamento, envio push/e-mail) usam **padrão assíncrono**: registro de job/evento no Postgres + processamento por worker interno (NestJS scheduler/worker) com polling de status pelo cliente. Isso atende p95 de geração IA <=30s com feedback de progresso (PRD §6, A-007) e resiliência a falhas externas (R-004).

### 4.2 Diagrama (alto nível)

```mermaid
flowchart LR
  subgraph Clients["Canais (PRD §5)"]
    WEB["Web App\nReact+Vite+Tailwind"]
    MOB["Mobile (PWA/wrapper)\n(Assunção A-011)"]
  end

  subgraph API["apps/api — NestJS Monólito Modular"]
    GW["API Layer\nAuth Guard / RBAC / Validation"]
    ACC["Módulo Conta/Perfis"]
    ANA["Módulo Anamnese/Planos IA"]
    EXE["Módulo Execução Treino/Dieta"]
    SUB["Módulo Assinatura/Entitlements"]
    ENG["Módulo Progresso/Engajamento/Admin"]
    EVT["Outbox/Jobs internos"]
  end

  subgraph Data["Supabase"]
    PG[("PostgreSQL\n+ RLS")]
    ST[("Storage\nmídias")]
    AUTH["Supabase Auth\nOAuth/e-mail"]
  end

  subgraph Ext["Serviços Externos"]
    LLM["Provedor LLM"]
    PAY["Gateway Pagamento\nPix/Cartão"]
    PUSH["FCM/APNs"]
    MAIL["E-mail transacional"]
    OAUTH["Google/Apple OAuth"]
  end

  WEB --> GW
  MOB --> GW
  GW --> ACC
  GW --> ANA
  GW --> EXE
  GW --> SUB
  GW --> ENG
  ACC <--> PG
  ANA <--> PG
  EXE <--> PG
  SUB <--> PG
  ENG <--> PG
  ANA <--> ST
  EXE <--> ST
  ACC --> AUTH
  AUTH --> OAUTH
  ANA --> LLM
  SUB --> PAY
  PAY --> GW
  ENG --> PUSH
  ACC --> MAIL
  EVT <--> PG
  ANA --> EVT
  SUB --> EVT
  ENG --> EVT
```

### 4.3 Componentes e responsabilidades

| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados (PRD) |
|---|---|---|---|
| `apps/web` | UI web responsiva (pt-BR), fluxos J1–J5, estado de sessão, consumo de API, upload/download via URLs assinadas | React, Vite, Tailwind, TypeScript | §3.2 J1–J5, §5 Canais, §6 Acessibilidade/localização |
| `apps/api` (API Layer) | Bootstrap NestJS, versionamento `/api/v1`, validação DTO/schema, auth guard (JWT Supabase), RBAC, rate limit, correlation-id, tratamento de erros | NestJS, TypeScript | §6 Autenticação/autorização, Segurança, Observabilidade |
| Módulo `accounts` | Usuários, perfis/papéis (aluno/personal/nutri/admin), vínculo por convite, consentimentos LGPD, conta/dados | NestJS module + Postgres | §4 Conta/Perfis, J1/J5, §6 LGPD/RBAC |
| Módulo `plans-ai` | Anamnese, orquestração de geração/ajuste IA, versionamento de plano, status de job, disclaimers/flags de risco (enforcement) | NestJS module + Postgres + adaptador LLM | §4 Anamnese/Planos IA, J1/J3, §6 Segurança de conteúdo saúde, R-001/R-004 |
| Módulo `execution` | Sessões de treino, check-ins de refeição/água, histórico diário, acesso a biblioteca (metadados) | NestJS module + Postgres/Storage | §4 Execução, J2, §6 Desempenho |
| Módulo `billing` | Planos/produtos, assinatura, webhooks de pagamento, entitlement/limites, estado de acesso | NestJS module + Postgres + adaptador gateway | §4 Assinatura, J4, R-005, Q-002/Q-003 |
| Módulo `engagement-admin` | Métricas/progresso agregado, notificações, painel admin, catálogo, auditoria operacional | NestJS module + Postgres + adaptadores push/e-mail | §4 Progresso/Admin, J2/J3, §6 Observabilidade |
| Módulo `shared-kernel` (packages/shared) | Tipos, DTOs, schemas de validação, enums (papéis, status), utilitários de erro/paginação, contratos de eventos | TypeScript package | OT-001, consistência cross-cutting |
| `supabase/postgres` | Fonte de verdade transacional, RLS, migrations, outbox/jobs/audit tables | PostgreSQL (Supabase) | §5 Dados, §6 LGPD/Segurança, R-003 |
| `supabase/storage` | Mídias (gifs/imagens exercícios, assets) com acesso controlado | Supabase Storage | §5 Dados |
| Supabase Auth | Autenticação, tokens JWT, OAuth Google/Apple, recuperação de senha | Supabase Auth | §5 Integrações, §6 Autenticação |
| Adaptador LLM | Interface interna para provedor LLM; timeout, retry limitado, redaction de PII desnecessária, logging seguro | NestJS provider | §5 Motor de IA, R-001/R-004, A-005 |
| Adaptador Gateway Pagamento | Checkout/webhook, verificação de assinatura, mapeamento de eventos para entitlement | NestJS provider | §5 Pagamentos, J4, R-005, A-004 |
| Adaptador Push/E-mail | Envio transacional e notificações; templates pt-BR | FCM/APNs + provedor e-mail | §5 Integrações, J2 |

### 4.4 Fluxos principais

#### Fluxo 1 — Onboarding e 1º plano (J1, O1/O4)
1. Usuário autentica via Supabase Auth (e-mail/senha ou Google/Apple) no `apps/web` (A-003).
2. API (`accounts`) cria/atualiza perfil, registra consentimento LGPD explícito (PRD §6) e papel default `aluno`.
3. `plans-ai` recebe anamnese, valida campos mínimos e flags de risco (idade/gravidez/cardiopatia/lesão — PRD §6 Segurança de conteúdo).
4. `billing` é consultado para entitlement/limite de geração (PRD §4.1, A-004).
5. `plans-ai` cria registro `plan_generation_job` (status `queued`) e chama adaptador LLM de forma assíncrona (A-012).
6. Cliente acompanha status (`queued/running/succeeded/failed`) por polling; ao concluir, plano versionado é persistido com disclaimer e metadados de origem.
7. Evento de domínio `plan.generated` alimenta progresso/engajamento (outbox).

#### Fluxo 2 — Execução diária (J2, O2)
1. Usuário autenticado consulta plano vigente (`plans-ai`) e tarefas do dia (`execution`).
2. `execution` registra sessão de treino/check-in refeição/água com idempotency key (evita duplicidade offline/retry).
3. Escritas geram eventos (`workout.completed`, `meal.checked_in`) para `engagement-admin` agregar métricas/streak (PRD §4.1).
4. Notificações push são agendadas/enviadas por `engagement-admin` conforme preferências e consentimento.

#### Fluxo 3 — Ajuste de plano (J3, O2/O4)
1. Aluno ou profissional vinculado solicita ajuste (mudança objetivo, lesão, baixa adesão).
2. `accounts` valida permissão (dono ou profissional vinculado com escopo). 
3. `plans-ai` cria nova versão de plano (nunca sobrescreve sem versão), preserva histórico e auditoria.
4. Se profissional revisar, ação é registrada em trilha de auditoria (quem/quando/o que).

#### Fluxo 4 — Assinatura/paywall (J4, O3)
1. `billing` avalia entitlement ao acessar recurso limitado (geração/ajuste premium, histórico completo — conforme PRD filho).
2. Web exibe paywall; checkout é iniciado no gateway (Pix/cartão) via adaptador.
3. Gateway confirma via webhook assinado; `billing` valida assinatura/idempotência, atualiza assinatura e entitlement no Postgres (fonte de verdade).
4. Acesso Pro liberado por leitura de entitlement; falhas de webhook geram alerta (PRD §6 Observabilidade).

#### Fluxo 5 — Vínculo e acompanhamento profissional (J5)
1. Aluno gera convite (token/escopo/expiração) em `accounts`.
2. Personal/Nutri aceita convite; vínculo fica registrado com permissões mínimas necessárias.
3. Profissional acessa apenas dados/planos autorizados (RBAC + RLS); ações de ajuste geram auditoria.

## 5. Modelo de dados

### 5.1 Entidades e campos (ownership cross-cutting)

> Nível de referência: entidades e ownership. Campos completos, índices e constraints ficam nos DTDs filhos.

| Entidade (lógica) | Owner (módulo) | Campos principais | Sensibilidade (LGPD) |
|---|---|---|---|
| `users` | accounts | id, auth_provider_user_id, email, status, created_at | PII |
| `profiles` | accounts | user_id, role (aluno/personal/nutri/admin), name, birth_year/age_range, locale | PII |
| `consents` | accounts | user_id, type, version, granted_at, revoked_at, source | PII/compliance |
| `professional_links` | accounts | student_user_id, professional_user_id, role_scope, status, invited_at | PII |
| `anamnese_responses` | plans-ai | user_id, type (treino/dieta), version, answers_json, risk_flags | **Sensível/saúde** |
| `plan_generation_jobs` | plans-ai | id, user_id, type, status, input_ref, error_code, started/ended_at | Pode conter ref. sensível |
| `plans` | plans-ai | id, user_id, type, version, status, source (ai/professional), content_structured, disclaimer_version | **Sensível/saúde** (inferível) |
| `workout_sessions` | execution | id, user_id, plan_version_id, date, items/checks, duration | Saúde/comportamental |
| `meal_checkins` | execution | id, user_id, plan_version_id, date, meal_slot, status, water_ml | Saúde/comportamental |
| `subscriptions` | billing | id, user_id, provider, provider_customer_id, plan_code, status, renews_at | PII/financeiro |
| `entitlements` | billing | user_id, feature_key, limit/value, source, valid_until | Baixa/média |
| `payment_events` | billing | provider_event_id (idempotency), type, payload_hash, processed_at, status | Financeiro/compliance |
| `progress_snapshots` | engagement-admin | user_id, period, metrics_json (peso/medidas/frequência/streak) | **Sensível/saúde** |
| `notifications` | engagement-admin | user_id, type, channel, status, scheduled_at, sent_at | PII (contato indireto) |
| `audit_logs` | shared/cross-cutting | actor_id, action, entity_type, entity_id, metadata_min, ip_hash?, created_at | Compliance (minimizado) |
| `domain_outbox` | shared/cross-cutting | id, event_type, aggregate_type/id, payload_min, status, published_at | Operacional |

### 5.2 Relacionamentos

- `users 1—1..n profiles` (por papel; modelagem exata no PTD de conta).
- `users 1—n consents`, `anamnese_responses`, `plans`, `workout_sessions`, `meal_checkins`, `subscriptions`.
- `plans` referencia `anamnese_responses`/job de origem e pode referenciar autor profissional (revisão).
- `workout_sessions`/`meal_checkins` referenciam `plan`/versão vigente no momento do registro (rastreabilidade).
- `entitlements` são derivadas de `subscriptions` + regras de produto (fonte de verdade no DB).
- `professional_links` conecta profissional a aluno com escopo explícito.
- `audit_logs`/`domain_outbox` referenciam entidades por tipo/id (não FK rígida cross-módulo obrigatória).

### 5.3 Migrações / compatibilidade

- **Estratégia de migração:** migrations SQL versionadas no repositório (`supabase/migrations/`), aplicadas por ambiente (dev/stage/prod) via CI/CD; nunca alteração manual em prod.
- **Backward compatibility:** expand/contract para mudanças breaking (adiciona coluna/tabela → backfill → troca código → remove antigo). Campos JSON estruturados (`content_structured`, `metrics_json`) versionados por `schema_version`.
- **RLS/policies:** versionadas junto com migrations. Toda tabela com dados de usuário deve ter policy explícita (default deny).
- **Seeds:** catálogo mínimo (exercícios/receitas/metadados) em `supabase/seed/` apenas para dev/stage; prod via processo admin controlado.

## 6. Contratos e interfaces

### 6.1 APIs / endpoints (referência cross-cutting)

> Contratos detalhados (request/response completos) nos PTDs/DTDs filhos. Padrão: REST JSON, `/api/v1`, auth Bearer JWT Supabase, erros no formato padrão, paginação cursor/offset definida no shared-kernel.

| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | PRD ref. |
|---|---|---|---|---|---|
| POST | `/api/v1/auth/session` (ou callback Supabase) | token/provider | perfil/sessão | público/controlado | J1, §6 Auth |
| GET/PUT | `/api/v1/me/profile` | dados perfil | perfil | aluno/profissional/admin | J1/J5 |
| POST | `/api/v1/me/consents` | tipo, versão, aceite | registro consentimento | autenticado | §6 LGPD |
| POST | `/api/v1/anamnese/{type}` | respostas | anamnese registrada | aluno | J1 |
| POST | `/api/v1/plans/generate` | tipo, anamnese_ref | job `202 Accepted` + job_id | aluno (entitlement) | J1/J3, A-007 |
| GET | `/api/v1/plans/jobs/{id}` | — | status/progresso/erro | dono | J1, §6 Desempenho |
| GET | `/api/v1/plans/current` | tipo | plano vigente versionado | dono/profissional vinculado | J1/J2/J3 |
| POST | `/api/v1/execution/workouts/checkins` | sessão/itens, idempotency_key | check-in registrado | aluno | J2 |
| POST | `/api/v1/execution/meals/checkins` | refeição/água, idempotency_key | check-in registrado | aluno | J2 |
| POST | `/api/v1/billing/checkout` | plano/preço | checkout_url/session | aluno | J4 |
| POST | `/api/v1/billing/webhooks/{provider}` | payload assinado | `200` ack | assinatura webhook | J4, R-005 |
| GET | `/api/v1/billing/entitlements` | — | entitlements ativos | autenticado | §4.1 |
| GET | `/api/v1/progress/summary` | período | métricas agregadas | dono/profissional autorizado | J2/J3 |
| POST | `/api/v1/admin/*` | conforme ação | conforme ação | admin (RBAC) | §4 Admin |

**Convenções de contrato (cross-cutting):**
- **Erros:** `{ code, message, details?, correlationId }`; códigos estáveis por domínio (ex.: `ENTITLEMENT_REQUIRED`, `PLAN_GENERATION_FAILED`, `CONSENT_REQUIRED`).
- **Idempotência:** header `Idempotency-Key` obrigatório em check-ins e operações sensíveis a retry; webhooks idempotentes por `provider_event_id`.
- **Paginação:** `limit` + cursor; ordenação determinística.
- **Versionamento:** breaking changes => nova versão de rota; additive changes compatíveis dentro de `/v1`.

### 6.2 Eventos/mensagens (se aplicável)

| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `user.consented` | accounts | audit/engajamento | user_id, consent_type, version, at | at-least-once (outbox) |
| `plan.generation_requested` | plans-ai | worker IA | job_id, user_id, type | at-least-once (job table) |
| `plan.generated` | plans-ai | engagement-admin, audit | plan_id, version, user_id, type | at-least-once (outbox) |
| `plan.generation_failed` | plans-ai | observabilidade/suporte | job_id, error_code | at-least-once |
| `workout.checked_in` | execution | engagement-admin | user_id, date, plan_version_id | at-least-once (outbox) |
| `meal.checked_in` | execution | engagement-admin | user_id, date, slot | at-least-once (outbox) |
| `subscription.updated` | billing | accounts/entitlements/admin | user_id, status, plan_code, provider_event_id | at-least-once + idempotente |
| `professional.linked` | accounts | audit/engajamento | student_id, professional_id, scope | at-least-once |

**Padrão MVP:** outbox table no Postgres para eventos de domínio + processador interno; sem broker externo obrigatório no MVP (A-012). Evolução para fila (BullMQ/SQS/etc.) em V1 se necessário.

### 6.3 Contratos internos / interfaces de módulo

- **AuthContext:** `{ userId, roles[], scopes[], sessionId }` injetado pelo guard em toda request autenticada.
- **EntitlementService (billing):** `check(userId, featureKey, quantity?) -> { allowed, reason, limit }` — usado por `plans-ai` e `execution`.
- **PlanProvider (plans-ai):** `getCurrentPlan(userId, type)` / `getPlanVersion(id)` — usado por `execution` e `engagement-admin`.
- **AuditWriter (shared):** `record(action, actor, entity, metadataMin)` — usado por módulos sensíveis.
- **NotificationPort (engagement-admin):** interface para push/e-mail; implementações por adaptador.
- **AIPlannerPort (plans-ai):** `generate(input): Promise<StructuredPlan>`; implementação real LLM isolada.

## 7. Regras de negócio e validações

| Regra (PRD) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| §6 Autenticação: login e-mail/senha + Google/Apple; RBAC | Supabase Auth emite JWT; NestJS valida JWT e mapeia roles; rotas protegidas por guard/decorator de role | API Gateway/Guards + RLS | `401 UNAUTHENTICATED`, `403 FORBIDDEN` |
| §6 LGPD: consentimento explícito para dados sensíveis de saúde | Bloquear criação/uso de anamnese sem consentimento ativo compatível com versão | `accounts` + `plans-ai` | `412 CONSENT_REQUIRED` |
| §6 Segurança de conteúdo: sem diagnóstico/prescrição; flags de risco | Validação de input (idade/condições sinalizadas), regras de bloqueio/alerta, disclaimer obrigatório no plano gerado | `plans-ai` (validação + pós-processamento) | `422 RISK_FLAG_REQUIRES_ATTENTION` / plano com disclaimer + recomendação procurar profissional |
| §4.1 Dependência Assinatura→Planos/Execução | `EntitlementService.check` antes de geração/ajuste premium e acesso a recursos premium | `plans-ai`, `execution`, `billing` | `402/403 ENTITLEMENT_REQUIRED` (código interno estável) |
| J3: plano versionado (não sobrescrever silenciosamente) | `plans` imutável por versão; nova geração/ajuste cria nova versão; ponteiro `current_plan` atualizado transacionalmente | `plans-ai` + DB transaction | Conflito de versão => `409 PLAN_VERSION_CONFLICT` |
| J5: profissional só acessa aluno vinculado | Checagem de vínculo ativo + escopo de papel; RLS por relacionamento | `accounts` guard + Postgres RLS | `403 FORBIDDEN` |
| Idempotência de check-ins/webhooks (R-004/R-005, confiabilidade) | `Idempotency-Key`/`provider_event_id` único; upsert/unique constraint | `execution`, `billing` + DB unique index | Retorno idempotente do registro original |
| PRD A-004: sem contagem calórica/macro detalhada no MVP | Modelo de check-in de dieta limitado a refeição/água/substituição/porção; sem campos de macro detalhado | `execution` DTO/schema | `400 VALIDATION_ERROR` para campos não suportados |
| Retenção/remoção LGPD (Q-003 parcial, §6) | Jobs de exclusão/anonimização por solicitação; auditoria preservada minimizada | `accounts` + admin/processo | Confirmação de solicitação registrada |

## 8. Requisitos não funcionais (como atender)

| RNF (PRD §6 / metas) | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| Desempenho — geração IA | Geração assíncrona (job + polling), timeout no adaptador LLM, fallback/erro amigável, cache de templates (quando aplicável) | Feedback de status imediato; conclusão p95 <= 30s (A-007) | Métrica `plan_generation_duration_seconds` p50/p95; testes de carga sintética |
| Desempenho — telas principais | API paginada, índices DB, consultas por `user_id`/data, payloads enxutos, cache HTTP onde seguro | < 2s p95 (A-007) | APM/metrics p95 por endpoint; Lighthouse/Web Vitals no web |
| Disponibilidade | Monólito stateless, health checks, retries com backoff para integrações, degradação graciosa (IA/push indisponível não derruba check-in) | 99,5% mensal MVP (A-007) | SLO/monitoramento uptime; alertas de error rate |
| Segurança | TLS em trânsito, criptografia em repouso (Supabase), JWT Supabase Auth, RBAC NestJS, RLS Postgres, secrets em env, least privilege | Sem acesso cross-user; OWASP Top 10 mitigado | Testes de autorização (BOLA/BFLA), revisão RLS, scan dependências |
| Privacidade/LGPD | Consentimento explícito versionado, minimização, trilha de auditoria, exportação/exclusão de dados, segregação por ambiente | Atendimento a direitos do titular | Checklist LGPD, testes de fluxo de consentimento/exclusão, revisão de logs |
| Observabilidade | Logs estruturados JSON (correlationId, userId hash quando necessário, módulo), métricas (Prometheus/OpenTelemetry compatível), tracing básico, alertas | Falhas de pagamento e geração IA alertadas (PRD §6) | Dashboards + alertas acionados em teste controlado |
| Acessibilidade/localização | pt-BR, BRL, kg/cm, datas BR, componentes acessíveis | WCAG 2.1 AA para fluxos críticos (alvo) | Checklist a11y, axe/lighthouse nos fluxos J1–J4 |
| Confiabilidade de integrações | Idempotência, retries limitados, DLQ lógica (job failed), circuit breaker simples para LLM/push | Nenhum webhook duplicado gera dupla cobrança/entitlement | Testes de replay de webhook e retry de job |

## 9. Segurança e privacidade

- **Autenticação/autorização:**
  - Supabase Auth como IdP (e-mail/senha, Google, Apple). JWT validado no NestJS (JWKS/secret conforme config Supabase).
  - RBAC por papéis `student`, `personal`, `nutritionist`, `admin` (nomes finais no DTD de contas). Guards por endpoint/ação.
  - RLS no Postgres para tabelas com dados de usuário (`user_id = auth.uid()`), com policies específicas para vínculo profissional e admin.
  - MFA fora do MVP (PRD §6, Assunção); interfaces preparadas.
- **Proteção de dados (em trânsito/repouso):** HTTPS/TLS obrigatório; Supabase encryption at rest; Storage buckets privados com acesso por signed URL curta; PII/saúde não vai para logs.
- **Auditoria/trilha:** `audit_logs` para ações sensíveis (consentimento, geração/ajuste plano, vínculo profissional, alteração assinatura, ações admin, exportação/exclusão). Campos mínimos, sem payload sensível.
- **Minimização/retenção/consentimento (LGPD):** coletar apenas campos necessários da anamnese (A-006); consentimento explícito versionado antes de dados de saúde; política de retenção/exclusão definida operacionalmente (Q-003 jurídico em aberto); direito de acesso/portabilidade/exclusão suportado por fluxo admin/suporte + automação técnica.

## 10. Observabilidade e operação

- **Logs (estruturados, campos-chave):** `timestamp`, `level`, `service`, `module`, `correlationId`, `requestId`, `userId` (pseudonimizado quando possível), `route`, `statusCode`, `durationMs`, `errorCode`. Proibido logar senha, token, payload de anamnese, dados de pagamento sensíveis.
- **Métricas:** taxa de erro 4xx/5xx, latência p95 por rota, `plan_generation_duration_seconds`, `plan_generation_failures_total`, `webhook_processed_total{provider,status}`, conversão checkout (evento de produto), DAU/MAU (analytics), fila/jobs pendentes.
- **Tracing:** OpenTelemetry (quando habilitado) propagando `correlationId` do web ao API e aos adaptadores externos; spans para DB, LLM, gateway, push.
- **Alertas/SLOs:** alerta para falha de webhook de pagamento, taxa de erro de geração IA, p95 API acima de meta, indisponibilidade health check. SLO MVP: 99,5% disponibilidade mensal (A-007).
- **Runbook/suporte:** procedimentos mínimos para: replay seguro de webhook, reprocessamento de job IA falho, bloqueio de conta, solicitação LGPD, rollback de migration/feature flag.

## 11. Tratamento de erros e edge cases

| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| LLM timeout/erro (R-004) | Job marca `failed` com erro seguro; UI mostra falha e ação de tentar novamente | Timeout configurado; retry limitado (ex.: 1-2) com backoff; sem duplicar plano vigente; alerta |
| Webhook de pagamento duplicado/fora de ordem (R-005) | Evento processado uma vez; estado final consistente | Idempotência por `provider_event_id`; máquina de estados de assinatura; log de duplicado |
| Geração concluída após cliente sair | Resultado persiste; cliente vê ao voltar | Job assíncrono persistido; polling/refresh |
| Usuário sem consentimento tenta anamnese | Bloquear e direcionar para consentimento | Enforcement server-side (`CONSENT_REQUIRED`) |
| Flag de risco de saúde detectada (R-001) | Plano não deve prescrever conduta clínica; exibir alerta/disclaimer e recomendar profissional/médico | Regras determinísticas pré/pós LLM + disclaimer obrigatório; auditoria do flag |
| Profissional sem vínculo acessa aluno | Negar acesso | RBAC + RLS + teste automatizado |
| Check-in duplicado por retry/offline | Não duplicar registro | `Idempotency-Key` + unique constraint |
| Serviço push/e-mail indisponível | Não bloquear fluxo principal | Fila/outbox com retry; degradação graciosa |
| Migração incompatível | Bloquear deploy | Expand/contract + smoke tests em staging antes de prod |

## 12. Plano de entrega técnica

### 12.1 Fases / marcos

| Fase | Entrega técnica | PRDs/RFs cobertos (ref. PRD) | Dependências |
|---|---|---|---|
| F0 — Fundação (Sem 1-2) | Monorepo, CI, ambientes Supabase, auth base, skeleton `web`/`api`, convenções shared, migrations/observabilidade base | §5, §6 Auth/Observabilidade, OT-001/OT-003 | Decisões de repo/CI (Q-Aberta) |
| F1 — Identidade + Billing base (Sem 2-4) | Contas/perfis/consentimentos, RBAC/RLS, modelo de assinatura/entitlement, webhook idempotente | J1/J4, §4 Conta e Assinatura, §4.1 | Gateway escolhido (PRD Q-002) — pode usar stub/adapter |
| F2 — Anamnese + IA (Sem 4-7) | Anamnese, jobs de geração, adaptador LLM, plano versionado, disclaimers/flags | J1/J3, §4 Anamnese/Planos IA, R-001/R-004 | F1, provedor LLM/credenciais |
| F3 — Execução + Progresso (Sem 7-10) | Check-ins treino/dieta, histórico, agregação progresso, notificações base | J2, §4 Execução e Progresso, §4.1 | F1/F2 |
| F4 — Admin/Hardening (Sem 10-12) | Painel admin mínimo, auditoria, ajustes de segurança/LGPD, performance, rollout MVP | §4 Admin, §6 Segurança/LGPD/Observabilidade | F1–F3 |

### 12.2 Estratégia de rollout

- **Feature flag:** flags por capacidade (ex.: `plans_ai_enabled`, `billing_webhook_mode`, `push_enabled`) para liberar gradualmente e rollback lógico.
- **Migração de dados:** migrations versionadas forward-only em produção; expand/contract; backfill em job controlado quando necessário.
- **Rollback:** rollback de app via deploy anterior; rollback de schema apenas por migration compensatória (não destrutiva automática). Feature flags para desativar integrações externas com falha.
- **Piloto MVP:** liberar para grupo controlado antes de abertura total (Assunção operacional).

## 13. Testes e qualidade

- **Testes unitários:** regras de domínio (entitlement, versionamento de plano, validação anamnese, idempotência), guards RBAC.
- **Testes de integração:** API + Postgres (migrations/RLS), webhooks de pagamento (assinatura/idempotência), jobs de geração IA com adaptador mockado.
- **Testes e2e/contrato:** fluxos J1–J4 no `apps/web` contra API staging; contratos OpenAPI; testes de contrato do adaptador LLM/gateway (mock/sandbox).
- **Casos críticos de aceite técnico:**
  - Usuário sem consentimento não grava anamnese.
  - Usuário não consegue acessar dados de outro usuário (RLS/RBAC).
  - Webhook duplicado não duplica entitlement.
  - Falha de LLM não corrompe plano vigente.
  - Geração de plano registra status e conclui/erra de forma observável.
  - Check-in duplicado com mesma idempotency key não cria duplicata.

## 14. Riscos, trade-offs e alternativas

| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Monólito modular pode acumular acoplamento | Médio | Boundaries por módulo, ownership de tabela, contratos internos, lint de imports, revisão arquitetural |
| RT-002 | Latência/custo/instabilidade do LLM (R-004) | Alto | Job assíncrono, timeout, retry limitado, templates/cache, observabilidade de custo, provider abstrato |
| RT-003 | Recomendação insegura de saúde (R-001) | Alto | Guardrails determinísticos, flags de risco, disclaimer, sem diagnóstico/prescrição, auditoria, revisão profissional (J5) |
| RT-004 | Complexidade RLS + RBAC duplicada | Médio | Definir regra: RBAC no API (UX/erros) + RLS no DB (segurança final); testes automatizados de acesso |
| RT-005 | Lock-in parcial Supabase (Auth/Storage/Postgres) | Médio | Postgres padrão, adapters para storage/auth onde viável, migrations SQL portáveis |
| RT-006 | Webhook/pagamento inconsistente (R-005) | Alto | Idempotência, assinatura de webhook, reconciliação, alertas, fonte de verdade local |
| RT-007 | Sem fila dedicada no MVP pode limitar throughput de jobs | Baixo/Médio | Iniciar com job table + worker; evoluir para BullMQ/queue em V1 (A-012) |
| RT-008 | Escolha de gateway/LLM indefinida (Q-002) | Médio | Interfaces/adapters e contrato canônico; decidir antes de F1/F2 |
| RT-009 | "Mobile nativo" vs PWA/wrapper ambíguo (A-011) | Médio | API canal-agnóstica; validar estratégia mobile no kickoff; não bloquear backend |

## 15. Questões em aberto

- **Q-001 (herdada PRD Q-001):** Nome/branding final do produto (impacta domínios, storage, templates).
- **Q-002 (herdada PRD Q-002):** Gateway de pagamento definitivo (Pagar.me, Stripe, Mercado Pago etc.) e política de antifraude.
- **Q-003 (herdada PRD Q-003):** Política de reembolso, cancelamento e renovação automática (regras comerciais/jurídicas).
- **Q-004 (herdada PRD Q-004):** Necessidade de responsável técnico (CREF/CRN) para curadoria/revisão de conteúdo e limites legais da recomendação.
- **Q-005 (herdada PRD Q-005):** Estratégia de conteúdo inicial da biblioteca (própria/licenciada/parceiro).
- **Q-006 (herdada PRD Q-006):** Faixa etária permitida (menores de 18 exigem fluxo específico?).
- **Q-007 (técnica):** ORM/query layer (Prisma, Drizzle, Kysely, SQL direto) — fixar no primeiro DTD.
- **Q-008 (técnica):** Estratégia mobile MVP: PWA responsiva, Capacitor/Expo wrapper, ou nativo (impacto em push, loja, prazo).
- **Q-009 (técnica):** Provedor LLM e política de residência/retencão de dados do provedor (LGPD).
- **Q-010 (técnica):** Estratégia de deploy/CI/CD (Vercel/Fly/Render/Supabase Edge etc.) e observabilidade gerenciada.
- **Q-011 (técnica):** Mecanismo de fila para jobs no MVP (somente DB polling vs BullMQ/worker dedicado).

## 16. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (PTD Expert) | Criação inicial do PTD cross-cutting de referência a partir do PRD overview e stack-decisions |
