---
title: "DTD — Anamnese & Planos por IA"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead (a definir)"
source_ptd: "docs/ptds/PTD-anamnese-planos-ia.md"
source_prd: "docs/prds/anamnese-planos-ia/PRD-anamnese-planos-ia.md"
stakeholders: ["Produto", "Engenharia", "Design", "Nutrição/EF (consultoria)", "Jurídico/LGPD"]
---

# DTD — Anamnese & Planos por IA

## 1. Resumo
Este DTD detalha a implementação do MVP da capacidade **Anamnese & Planos por IA** no monorepo Turborepo (Bun) com `apps/api` (NestJS), `apps/web` (React+Vite+Tailwind) e `packages/shared` (tipos/schemas). O escopo cobre: anamnese treino/dieta (rascunho, autosave, submissão, flags de risco), geração assíncrona de planos por IA via job+polling, persistência versionada em PostgreSQL (Supabase), edição manual, reajuste por IA com confirmação, revisão por profissional vinculado (RBAC), guardrails/disclaimers LGPD e auditoria. A IA é chamada apenas pelo backend NestJS (módulo `ai`) com prompts versionados e saída JSON validada por Zod/JSON Schema; chaves nunca no front. O resultado esperado é um desenho implementável (schemas, contratos REST, módulos/arquivos, fluxos, erros, testes e rollout) alinhado ao PTD/PRD e à stack padrão.

## 2. Referências e rastreabilidade
- **PTD fonte:** `docs/ptds/PTD-anamnese-planos-ia.md` (v0.1)
- **PRD fonte:** `docs/prds/anamnese-planos-ia/PRD-anamnese-planos-ia.md` (v0.1)
- **Stack:** `docs/stack-decisions.md` (Turborepo+Bun, React+Vite+Tailwind, NestJS, PostgreSQL/Supabase, Supabase Storage)
- **Itens cobertos (MVP):** OT-001..OT-007; RF-001..RF-010; RNF-001..RNF-006; RN-001..RN-005; UC-001..UC-003; CAP-001..CAP-007.
- **Dependências externas (contratos):** conta-acesso-perfis (user/profile/auth/vínculo/consentimento) e assinatura-monetizacao (entitlement/limites). Neste DTD tratadas por contratos/adapters/stubs internos.

### 2.1 Assunções e decisões pré-preenchidas (Q&A)
- **A-001 (Assunção, Q&A):** LLM externo chamado por NestJS (`apps/api/src/modules/ai`); prompt templates versionados em código/config versionada; saída JSON estrita validada por Zod (runtime) + JSON Schema (contrato compartilhado); chave do provedor só em env do backend.
- **A-002 (Assunção, Q&A):** Postgres Supabase como fonte de verdade; planos/anamneses versionados (`plans` + `plan_versions`); dados de saúde tratados como PII/LGPD (minimização, RBAC, auditoria, mascaramento).
- **A-003 (Assunção, Q&A):** Geração assíncrona por `generation_jobs` + worker/poller in-process no NestJS; cliente faz polling HTTP (`GET /generation-jobs/:id`). Sem WebSocket no MVP.
- **A-004 (Assunção, Q&A):** Integração por contrato com conta-acesso-perfis (`profile_id`, role, vínculo profissional, consentimento) e assinatura-monetizacao (tier/limites). Se módulos não existirem, usar tabelas/adapters stub com interface estável.
- **A-005 (Assunção, Q&A):** Disclaimers obrigatórios (anamnese e plano) persistidos no payload de resposta (`disclaimers[]`) e exibidos no front; `audit_events` para geração/edição/revisão/bloqueio/acesso.
- **A-006 (Assunção, Q&A):** Supabase Storage bucket privado `health-uploads` para anexos/fotos opcionais (ex.: foto de progresso). Acesso por signed URL curta gerada pela API.
- **A-007 (Assunção, Q&A):** ORM recomendado Drizzle (TypeScript-first, SQL explícito, bom com Supabase Postgres) + migrations SQL em `supabase/migrations`. Alternativa: Prisma. Interfaces de repositório isolam o ORM.
- **A-008 (Assunção, Q&A):** RLS por `owner/profile_id` como defesa em profundidade; NestJS valida JWT Supabase e aplica ownership/RBAC antes de acessar dados. Service role usada apenas em jobs internos controlados.
- **A-009 (Assunção, Q&A):** Estrutura Turborepo: `apps/api` (NestJS), `apps/web` (React+Vite), `packages/shared` (schemas/tipos/constantes), `supabase/migrations`, `supabase/seed`.
- **A-010 (Assunção, Q&A):** Testes: Vitest em `apps/web` e `packages/shared`; Jest + Supertest em `apps/api`; e2e web com Playwright (quando ambiente disponível).
- **A-011 (Assunção, herdada PTD):** 1 plano ativo de treino e 1 de dieta por perfil (`unique parcial`).
- **A-012 (Assunção):** "Fair use" Pro = limite técnico configurável (default 20 gerações/dia por perfil) além do contador mensal de reajuste; valores em config.
- **A-013 (Assunção):** Lista de risco crítica inicial conservadora (gestação, dor torácica, desmaio, menor de idade < 18, condição cardiovascular/respiratória grave reportada). Q-001 permanece aberta para validação clínica.
- **A-014 (Assunção):** Catálogo de exercícios/receitas não é implementado neste DTD; geração usa conhecimento do modelo + constraints e um seed mínimo de regras/itens de referência no prompt (Q-002 aberta).

## 3. Escopo detalhado
### 3.1 Incluído (MVP)
- Anamnese treino/dieta: criar rascunho, autosave parcial, submissão, validação, `risk_flags`, bloqueio de geração quando crítico.
- Consentimento LGPD: checagem obrigatória antes de submit/geração (RN-004); registro de evidência.
- Geração IA assíncrona: criar job, processar em worker, chamar LLM, validar JSON schema, aplicar guardrails, persistir plano/versão vigente.
- Reajuste por IA: job de reajuste com contexto, nova versão `pending_confirmation`/aplicável, confirmação do usuário para virar vigente.
- Edição manual: nova versão imutável, atualização de versão vigente em transação.
- Visualização/histórico/feedback: plano vigente, versões, thumbs up/down.
- Revisão profissional vinculada: leitura/edição limitada por vínculo e tipo de plano.
- Entitlement/limites: checagem antes de criar job (RF-010).
- Auditoria, logs estruturados mascarados, métricas básicas.
- Supabase Storage (bucket privado) para fotos opcionais (upload URL assinada).
- Migrations SQL, RLS policies, seeds de `risk_rules` e templates de prompt.

### 3.2 Excluído / adiado
- Diagnóstico/prescrição clínica, contagem nutricional detalhada, vídeo IA, wearables, ajuste automático semanal (CAP-008).
- Broker de fila externo (BullMQ/Redis/SQS) — adiado; interface de worker permite evolução.
- Catálogo completo de exercícios/receitas e busca semântica (depende de PRD Admin/Catálogo).
- Multimodal avançado (visão corporal por foto) — upload apenas armazenado com metadado.
- RLS 100% completa para todos os cenários de vínculo profissional se modelo de vínculo externo não estiver definido (marcado como Questão/Ajuste).

## 4. Visão de implementação
### 4.1 Componentes/módulos impactados
| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo |
|---|---|---|---|
| Monorepo base | novo | Turborepo+Bun, workspaces, scripts | `package.json`, `turbo.json`, `bun.lockb`, `tsconfig.base.json` |
| `apps/api` | novo | API NestJS, módulos de domínio, worker | `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/modules/*` |
| `apps/web` | novo | SPA React+Vite+Tailwind, telas e polling | `apps/web/src/*`, `apps/web/vite.config.ts`, `apps/web/tailwind.config.ts` |
| `packages/shared` | novo | Schemas Zod, tipos, DTOs, constantes, códigos de erro | `packages/shared/src/schemas/*`, `types/*`, `errors/*`, `constants/*` |
| `supabase/migrations` | novo | SQL migrations, índices, RLS, triggers | `supabase/migrations/*.sql` |
| `supabase/seed` | novo | Seed risk_rules, prompt templates metadata | `supabase/seed/*.sql` |
| Auth/RBAC (API) | novo | Validar JWT Supabase, `@CurrentProfile()`, guards | `apps/api/src/modules/auth/*` |
| Anamnese module | novo | Draft/autosave/submit/risk flags | `apps/api/src/modules/anamnese/*` |
| Plans module | novo | Planos, versões, histórico, aplicar versão | `apps/api/src/modules/plans/*` |
| AI module | novo | Provider adapter, prompt templates, schema/guardrails | `apps/api/src/modules/ai/*` |
| Generation jobs | novo | Job CRUD, worker dispatch, polling status | `apps/api/src/modules/generation-jobs/*` |
| Entitlement module | novo | Limites/quotas/fair use | `apps/api/src/modules/entitlement/*` |
| Audit module | novo | Eventos auditáveis mascarados | `apps/api/src/modules/audit/*` |
| Storage module | novo | Signed upload/download URLs Supabase Storage | `apps/api/src/modules/storage/*` |
| Web features | novo | Steps anamnese, status geração, plano, histórico | `apps/web/src/features/anamnese/*`, `features/plans/*`, `features/generation/*` |

### 4.2 Diagrama de fluxo detalhado (geração assíncrona)
```mermaid
sequenceDiagram
  autonumber
  participant U as Web (React)
  participant API as NestJS API
  participant ENT as Entitlement
  participant DB as Postgres/Supabase
  participant W as Worker in-process
  participant AI as AI Module
  participant LLM as LLM Provider

  U->>API: POST /api/v1/plans/generate {type, anamneseId, idempotencyKey}
  API->>API: Auth JWT + consent check + anamnese check
  API->>ENT: assertCanGenerate(profileId,type)
  ENT->>DB: lê tier/usage
  ENT-->>API: ok
  API->>DB: INSERT generation_jobs (queued) UNIQUE idempotency_key
  API-->>U: 202 {jobId,status:"queued"}
  W->>DB: poll/claim queued jobs (FOR UPDATE SKIP LOCKED)
  W->>DB: UPDATE job running
  W->>AI: generatePlan(input)
  AI->>LLM: prompt versionado + JSON schema instruction
  LLM-->>AI: JSON plan
  AI->>AI: Zod/JSON Schema validate + guardrails (RN-002/003/RF-009)
  alt válido
    AI-->>W: PlanContent válido
    W->>DB: TX create plan_version + upsert plan + set current_version_id
    W->>DB: UPDATE job succeeded + metrics
    W->>DB: INSERT audit_events/quota usage
  else inválido
    AI->>LLM: retry corretivo (1x)
    alt ainda inválido
      W->>DB: create fallback_template version OR mark failed
    end
  end
  U->>API: GET /api/v1/plans/generation-jobs/:jobId (poll)
  API->>DB: SELECT job
  API-->>U: {status, planId?, errorCode?}
  U->>API: GET /api/v1/plans/:type/current
  API-->>U: {plan,currentVersion,disclaimers}
```

## 5. Modelagem de dados detalhada
### 5.1 Schemas / estruturas (PostgreSQL)
> Tipos lógicos; implementação em SQL migration. `uuid` default `gen_random_uuid()`. Timestamps `timestamptz` default `now()`. JSONB validado na API (Zod) e, quando útil, com CHECK de campos chave.

#### `profiles` (referência/contrato mínimo; pode ser externo)
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | profile id interno |
| user_id | uuid | sim | - | unique, not null | id Supabase Auth user |
| role | text | sim | 'student' | check in ('student','personal','nutritionist','admin') | papel |
| created_at | timestamptz | sim | now() |  |  |

#### `professional_links` (referência/contrato)
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| professional_profile_id | uuid | sim | - | FK profiles(id) | profissional |
| patient_profile_id | uuid | sim | - | FK profiles(id) | aluno |
| type | text | sim | - | check in ('personal','nutritionist') | escopo |
| status | text | sim | 'active' | check in ('active','revoked') | vínculo |
| created_at | timestamptz | sim | now() |  |  |

#### `consent_records`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) | dono |
| type | text | sim | 'lgpd_health_data' | check | tipo |
| granted_at | timestamptz | sim | now() |  | aceite |
| revoked_at | timestamptz | não | null |  | revogação |
| version | text | sim | 'v1' |  | versão do termo |
| metadata | jsonb | não | '{}' |  | IP/UA minimizado opcional |

#### `anamnese_treino`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) | dono |
| status | text | sim | 'draft' | check in ('draft','submitted','submitted_blocked_generation') | estado |
| schema_version | int | sim | 1 | >0 | versão do payload |
| data | jsonb | sim | '{}' | objeto | campos RF-001 |
| risk_flags | jsonb | sim | '[]' | array | flags calculadas |
| consent_record_id | uuid | não | null | FK consent_records(id) | evidência |
| submitted_at | timestamptz | não | null |  |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

`data` (treino, Zod): `{ goal, level, age, sex, weightKg, heightCm, daysPerWeek, minutesPerSession, location, equipment[], injuriesLimitations[], preferences?, notes? }`.

#### `anamnese_dieta`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) | dono |
| status | text | sim | 'draft' | check | draft/submitted/submitted_blocked_generation |
| schema_version | int | sim | 1 | >0 |  |
| data | jsonb | sim | '{}' | objeto | campos RF-002 |
| risk_flags | jsonb | sim | '[]' | array |  |
| consent_record_id | uuid | não | null | FK consent_records(id) |  |
| submitted_at | timestamptz | não | null |  |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

`data` (dieta): `{ goal, age, sex, weightKg, heightCm, routine, mealsPerDay, restrictionsAllergies[], aversions[], budgetPreference?, culinaryPreference?, healthObservations? }`.

#### `plans`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) | dono |
| type | text | sim | - | check in ('treino','dieta') | tipo |
| status | text | sim | 'active' | check in ('active','archived') |  |
| current_version_id | uuid | não | null | FK plan_versions(id) | versão vigente |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `plan_versions`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| plan_id | uuid | sim | - | FK plans(id) |  |
| version_number | int | sim | - | unique(plan_id,version_number) | incremental |
| source | text | sim | - | check in ('ai','ai_readjustment','manual','professional_review','fallback_template') | origem |
| status | text | sim | 'active' | check in ('active','pending_confirmation','superseded','rejected') | reajuste IA cria pending_confirmation |
| author_profile_id | uuid | sim | - | FK profiles(id) | autor |
| reason | text | não | null |  | motivo |
| input_job_id | uuid | não | null | FK generation_jobs(id) | rastreio |
| schema_version | int | sim | 1 |  |  |
| content | jsonb | sim | - | objeto | plano validado |
| model_meta | jsonb | não | '{}' |  | provider/model/latency/tokens/cost; sem prompt/PII |
| disclaimers | jsonb | sim | '[]' | array | disclaimers aplicados |
| created_at | timestamptz | sim | now() |  |  |

#### `generation_jobs`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) | dono |
| type | text | sim | - | check in ('treino','dieta') |  |
| trigger | text | sim | 'initial' | check in ('initial','readjustment') |  |
| anamnese_id | uuid | sim | - |  | ref anamnese (por type) |
| plan_id | uuid | não | null | FK plans(id) | reajuste |
| status | text | sim | 'queued' | check in ('queued','running','succeeded','failed','blocked') |  |
| error_code | text | não | null |  | código domínio |
| attempts | int | sim | 0 | >=0 |  |
| max_attempts | int | sim | 2 |  |  |
| idempotency_key | text | não | null | unique | dedup |
| input_hash | text | sim | - |  | hash do contexto |
| requested_by_profile_id | uuid | sim | - | FK profiles(id) |  |
| started_at | timestamptz | não | null |  |  |
| finished_at | timestamptz | não | null |  |  |
| latency_ms | int | não | null |  |  |
| token_usage | jsonb | não | '{}' |  |  |
| cost_estimate_usd | numeric(10,6) | não | null |  |  |
| model | text | não | null |  |  |
| prompt_version | text | não | null |  |  |
| result_version_id | uuid | não | null | FK plan_versions(id) |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `generation_quota_usage`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) |  |
| period_start | date | sim | - |  | mês |
| period_end | date | sim | - |  |  |
| plan_tier | text | sim | 'free' | check in ('free','pro') |  |
| generation_count | int | sim | 0 |  |  |
| readjust_count | int | sim | 0 |  |  |
| daily_generation_count | int | sim | 0 |  | fair use |
| daily_date | date | não | null |  |  |
| updated_at | timestamptz | sim | now() |  |  |
| unique |  |  |  | (profile_id, period_start) |  |

#### `audit_events`
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| actor_profile_id | uuid | não | null | FK profiles(id) | quem |
| subject_profile_id | uuid | sim | - | FK profiles(id) | dono do dado |
| action | text | sim | - |  | ex: `plan.generate.requested` |
| entity_type | text | sim | - |  |  |
| entity_id | uuid | não | null |  |  |
| metadata | jsonb | sim | '{}' | mascarado | sem PII/saúde em claro |
| created_at | timestamptz | sim | now() |  |  |

#### `risk_rules` (config/seed)
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| code | text | sim | - | unique | ex: `PREGNANCY` |
| trigger | text | sim | - | check in ('treino','dieta','both') |  |
| condition | jsonb | sim | - |  | matcher declarativo |
| severity | text | sim | - | check in ('block','warn') |  |
| message_ptbr | text | sim | - |  |  |
| active | boolean | sim | true |  |  |

#### `uploads` (metadados; arquivo no Supabase Storage)
| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| profile_id | uuid | sim | - | FK profiles(id) |  |
| kind | text | sim | - | check in ('body_photo','progress_photo','exam_optional') |  |
| bucket | text | sim | 'health-uploads' |  |  |
| path | text | sim | - | unique |  |
| mime_type | text | sim | - |  |  |
| size_bytes | int | sim | - | >0 |  |
| created_at | timestamptz | sim | now() |  |  |

### 5.2 Índices, constraints e relacionamentos
- `plans`: `UNIQUE (profile_id, type) WHERE status='active'` (RN-005/A-011). Índice `(profile_id, type, status)`.
- `plan_versions`: `UNIQUE (plan_id, version_number)`, índice `(plan_id, created_at desc)`.
- `generation_jobs`: `UNIQUE (idempotency_key) WHERE idempotency_key IS NOT NULL`; índice `(status, created_at)` para worker; `(profile_id, created_at desc)`.
- `anamneses`: índices `(profile_id, created_at desc)`; opcional partial unique para draft ativo por tipo/perfil (evita múltiplos rascunhos órfãos).
- `audit_events`: `(subject_profile_id, created_at desc)`, `(actor_profile_id, created_at desc)`, `(action, created_at desc)`.
- `generation_quota_usage`: unique `(profile_id, period_start)`.
- FKs com `ON DELETE RESTRICT` para dados de saúde (preferir anonimização/soft-delete por processo LGPD; Q-008).
- Trigger `updated_at` em tabelas mutáveis.

### 5.3 Migração de dados
| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_init_extensions.sql` | Extensões | `pgcrypto`/`uuid-ossp` conforme padrão Supabase | drop only se vazio | baixo |
| `0002_core_profiles_consents.sql` | profiles, consent_records, professional_links (mínimo) | create tables/FKs | drop tables (greenfield) | baixo |
| `0003_anamnese_tables.sql` | anamnese_treino/dieta + índices | create tables/checks | drop | baixo |
| `0004_plans_versions_jobs.sql` | plans, plan_versions, generation_jobs, quota | create + uniques | drop | médio (ordem FK) |
| `0005_audit_risk_uploads.sql` | audit_events, risk_rules, uploads | create | drop | baixo |
| `0006_rls_policies.sql` | RLS owner/profile_id e policies por role | enable RLS + policies | disable/drop policies | médio (bloquear acesso indevido) |
| `0007_seed_risk_rules.sql` | seed regras conservadoras | insert | delete by code | baixo |

Compatibilidade: greenfield, migrations aditivas. Mudanças futuras em JSON usam `schema_version` + migração lazy.

## 6. Contratos de interface detalhados
### 6.1 APIs/endpoints
Base: `/api/v1`. Auth: `Authorization: Bearer <supabase_jwt>`. Content-Type JSON. Erro padrão:
```json
{ "code": "STRING_CODE", "message": "Mensagem pt-BR segura", "details": {}, "requestId": "uuid" }
```

#### `POST /anamneses/:type/draft` (`type=treino|dieta`)
- **Auth:** aluno autenticado (dono).
- **Request:** `{}`
- **200/201:**
```json
{ "anamnese": { "id":"uuid", "type":"treino", "status":"draft", "schemaVersion":1, "data":{}, "riskFlags":[], "updatedAt":"..." } }
```
- **Erros:** 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`.

#### `PATCH /anamneses/:type/:id`
- **Auth:** dono.
- **Request (parcial):**
```json
{ "data": { "goal":"hipertrofia", "daysPerWeek":4, "equipment":["halteres"] }, "clientUpdatedAt":"2026-12-15T10:00:00Z" }
```
- **Response:** `200 { "anamnese": { ...campos atualizados... } }`
- **Erros:** 400 `INVALID_PAYLOAD`, 404 `NOT_FOUND`, 409 `STALE_UPDATE` (se `clientUpdatedAt` menor que `updated_at`), 422 `INVALID_FIELD`.

#### `POST /anamneses/:type/:id/submit`
- **Auth:** dono + consentimento.
- **Request:**
```json
{ "consentAccepted": true, "consentVersion": "v1" }
```
- **Response:**
```json
{ "anamnese": { "id":"uuid", "status":"submitted", "riskFlags":[{"code":"KNEE_INJURY","severity":"warn"}] }, "canGenerate": true, "disclaimers":["Este plano não substitui avaliação médica/profissional."] }
```
- **Erros:** 403 `CONSENT_REQUIRED`, 422 `ANAMNESE_INCOMPLETE` (details por campo), 200 com `status=submitted_blocked_generation` e `canGenerate=false` quando risco crítico.

#### `GET /anamneses/:type/current`
- **Auth:** dono; profissional vinculado com escopo correspondente (read-only).
- **Response:** `200 { "anamnese": { ... } }` ou `404 NOT_FOUND`.

#### `POST /plans/generate`
- **Auth:** dono.
- **Headers:** `Idempotency-Key` obrigatório.
- **Request:**
```json
{ "type":"treino", "anamneseId":"uuid" }
```
- **Response:** `202 { "jobId":"uuid", "status":"queued" }`
- **Erros:** 403 `CONSENT_REQUIRED`, 404 `ANAMNESE_NOT_FOUND`, 409 `GENERATION_ALREADY_RUNNING`, 422 `ANAMNESE_INCOMPLETE`, 422 `GENERATION_BLOCKED_RISK`, 429/403 `QUOTA_EXCEEDED`.

#### `GET /plans/generation-jobs/:jobId`
- **Auth:** dono (ou admin suporte com auditoria; MVP dono).
- **Response:**
```json
{ "jobId":"uuid", "status":"running", "type":"treino", "trigger":"initial", "planId":null, "versionId":null, "errorCode":null, "pollAfterMs":2000 }
```
Status finais: `succeeded|failed|blocked`.

#### `GET /plans/:type/current` (`type=treino|dieta`)
- **Auth:** dono; profissional vinculado (treino->personal, dieta->nutritionist).
- **Response:**
```json
{ "plan": {"id":"uuid","type":"treino","status":"active","currentVersionId":"uuid"}, "currentVersion": {"id":"uuid","versionNumber":2,"source":"ai","content":{}, "disclaimers":[]}, "disclaimers":["..."] }
```

#### `GET /plans/:planId/versions`
- **Auth:** dono/profissional vinculado.
- **Response:** `200 { "versions":[{"id":"uuid","versionNumber":1,"source":"ai","createdAt":"...","status":"superseded"}] }` (sem PII desnecessária).

#### `POST /plans/:planId/versions` (edição manual/revisão)
- **Auth:** dono; profissional vinculado no escopo.
- **Request:**
```json
{ "source":"manual", "reason":"ajuste de horário", "content":{ "...":"schema plan treino/dieta" } }
```
- **Response:** `201 { "plan":{...}, "currentVersion":{...} }`
- **Erros:** 400 `INVALID_SCHEMA`, 403 `FORBIDDEN_SCOPE`, 409 `VERSION_CONFLICT`, 422 `ALLERGY_CONFLICT`.

#### `POST /plans/:planId/readjust`
- **Auth:** dono ou profissional vinculado.
- **Request:** `{ "reasonCode":"lack_of_time", "reasonText":"só tenho 30 min" }`
- **Response:** `202 { "jobId":"uuid", "status":"queued" }`
- **Erros:** `QUOTA_EXCEEDED`, `CONSENT_REQUIRED`, `ANAMNESE_NOT_FOUND`.

#### `POST /plans/versions/:versionId/apply`
- **Auth:** dono/profissional autorizado.
- **Request:** `{ "expectedPlanVersionId":"uuid-opcional" }`
- **Response:** `200 { "plan":{...}, "currentVersion":{...} }`
- **Erros:** 409 `VERSION_CONFLICT`, 404 `NOT_FOUND`.

#### `POST /plans/versions/:versionId/feedback`
- **Request:** `{ "rating":"up", "comment":"fácil de seguir" }` (comment opcional, max 500, sem dados sensíveis incentivados).
- **Response:** `201 { "ok":true }`

#### `GET /entitlements/me`
- **Response:** `200 { "tier":"free", "limits":{"maxActivePlansPerType":1,"monthlyReadjustments":1,"dailyGenerations":5}, "usage":{"monthlyReadjustments":0,"dailyGenerations":1} }`

#### `POST /storage/uploads/signed-url` (opcional MVP)
- **Auth:** dono.
- **Request:** `{ "kind":"progress_photo", "mimeType":"image/jpeg", "sizeBytes":123456 }`
- **Response:** `201 { "uploadId":"uuid", "bucket":"health-uploads", "path":"profile/{id}/...", "signedUrl":"https://...", "expiresInSeconds":300 }`
- **Erros:** 400 `INVALID_FILE_TYPE`, 413 `FILE_TOO_LARGE`.

### 6.2 Eventos/mensagens (internos)
#### `PlanGenerationRequested`
- **Payload:** `{ jobId, profileId, type, trigger, anamneseId, requestedAt }`
- **Produtor:** `PlansService`/`GenerationJobsService`.
- **Consumidor:** `GenerationJobsWorker`.
- **Entrega:** at-least-once in-process; idempotência pelo estado do job em DB.

#### `PlanGenerationCompleted/Failed`
- **Payload:** `{ jobId, profileId, planId?, versionId?, status, errorCode?, latencyMs, costEstimateUsd? }`
- **Consumidor:** audit, quota, observabilidade.
- **Idempotência:** atualizar quota/audit com chave natural `jobId+action`.

### 6.3 Interfaces internas (assinaturas)
- `AnamneseService.createDraft(profileId, type): Promise<AnamneseDto>`
- `AnamneseService.patch(profileId, type, id, patch, clientUpdatedAt?): Promise<AnamneseDto>`
- `AnamneseService.submit(profileId, type, id, consent): Promise<SubmitResultDto>` — valida RN-001/004, calcula risk flags.
- `GenerationJobsService.enqueue(input, idempotencyKey): Promise<JobDto>` — valida entitlement/consent/anamnese.
- `GenerationJobsWorker.processNextBatch(): Promise<number>` — claim atômico (`SKIP LOCKED`) e executa.
- `AiPlannerService.generate(input: GeneratePlanInput): Promise<PlanContent>` — prompt + LLM + parse.
- `PlanSchemaValidator.validate(type, content): {ok, errors?, data?}` — Zod + regras estruturais.
- `GuardrailsService.evaluate(ctx): GuardrailResult` — RN-002/003, RF-009, termos proibidos.
- `PlansService.createVersionFromJob(job, content, meta): Promise<PlanVersionDto>` — transação.
- `PlansService.applyVersion(profileId, versionId, expectedCurrent?): Promise<PlanDto>` — transação otimista.
- `EntitlementService.assertCanGenerate(profileId, type, trigger): Promise<void>`.
- `AuditService.record(event): Promise<void>` — remove campos sensíveis.

## 7. Lógica detalhada e algoritmos
### 7.1 Submissão de anamnese + risco (RF-001/002/009, RN-001/003/004)
- **Entrada:** `profileId, type, anamneseId, consentAccepted, consentVersion`.
- **Saída:** anamnese submetida + `riskFlags` + `canGenerate`.
- **Passos:**
```text
1. Carregar anamnese por id+profileId+type; se não existe -> NOT_FOUND.
2. Se consentAccepted != true ou consentimento ativo ausente -> CONSENT_REQUIRED.
3. Validar data contra schema de submissão (campos obrigatórios por tipo).
4. Calcular riskFlags = RiskRulesEngine.evaluate(type, data).
5. status = hasBlockingFlag(riskFlags) ? 'submitted_blocked_generation' : 'submitted'.
6. Persistir anamnese (status, riskFlags, submitted_at, consent_record_id).
7. Registrar audit_event 'anamnese.submit' com metadata {type, status, riskCodes} (sem dados de saúde).
8. Retornar canGenerate = (status == 'submitted').
```
- **Invariantes:** submit sem consentimento impossível; dados mínimos validados; flags sempre recalculadas no submit.
- **Concorrência:** `updated_at` otimista; último submit válido vence.

### 7.2 Enfileirar geração (RF-003/004/007/010, RN-001/004/005)
- **Entrada:** `profileId, type, anamneseId, trigger, planId?`, `Idempotency-Key`.
- **Passos:**
```text
1. AssertAuth(profileId).
2. AssertConsent(profileId, 'lgpd_health_data').
3. Carregar anamnese; exigir status submitted (ou submitted_blocked_generation => bloquear).
4. Se canGenerate == false -> GENERATION_BLOCKED_RISK.
5. EntitlementService.assertCanGenerate(profileId, type, trigger).
6. Calcular input_hash = sha256(anamnese.data normalizada + type + trigger + plan.currentVersion?.id + reason).
7. Inserir generation_job (queued) com idempotency_key.
8. Se conflito de idempotency_key, retornar job existente.
9. Emitir log/metric plan_generation_requested_total.
10. Retornar 202 jobId.
```
- **Idempotência:** header `Idempotency-Key` único por cliente/request; unique no DB; replays retornam mesmo job.

### 7.3 Worker de geração (RF-003/004/006/007/009, RNF-001/002/004)
- **Passos:**
```text
1. A cada N segundos (config, default 2s) buscar até M jobs queued:
   SELECT ... FOR UPDATE SKIP LOCKED LIMIT M.
2. Marcar job running, started_at=now(), attempts++.
3. Montar GeneratePlanInput (anamnese.data, restrições, objetivo, plano vigente se reajuste, reason).
4. Chamar AiPlannerService.generate(input) com timeout 25s.
5. Validar JSON com PlanSchemaValidator (Zod/JSON Schema). Se falhar: retry corretivo 1x (prompt "corrija para schema X").
6. Rodar GuardrailsService.evaluate (alergia, lesão, termos proibidos, campos obrigatórios).
7. Se guardrail bloquear:
   - se tentativas < max_attempts: retry com reforço;
   - senão: criar versão fallback_template segura OU marcar job failed/blocked (config).
8. Persistir em transação:
   - upsert plan (ativo por type/profile)
   - inserir plan_version (version_number = max+1)
   - se trigger initial/manual apply imediato: set current_version_id
   - se readjustment: version status='pending_confirmation' (não troca current)
   - atualizar job succeeded, result_version_id, latency, token/cost
   - incrementar quota usage
   - audit_event
9. Em exceção transitória (timeout/5xx): se attempts < max_attempts requeue com backoff; senão failed.
```
- **Concorrência:** claim com `SKIP LOCKED`; apenas um worker processa job.
- **Fallback template:** plano mínimo seguro, sem alergênicos, sem exercícios de alto risco, marcado `source=fallback_template` e com disclaimer explícito.

### 7.4 Aplicar versão (RF-006/007, RN-005)
```text
1. Carregar version + plan + ownership/scope.
2. Se expectedCurrentVersionId informado e diferente -> 409 VERSION_CONFLICT.
3. TX: UPDATE plans SET current_version_id=$version, updated_at=now() WHERE id=$planId AND (current_version_id IS NULL OR current_version_id=$expected).
4. Marcar versão aplicada como active; anteriores active/superseded conforme regra.
5. Audit 'plan.version.applied'.
```

### 7.5 Guardrails determinísticos (RN-002/003, RF-009)
- **Alergia (dieta):** normalizar lista de alergias/ restrições da anamnese; comparar com ingredientes/nomes do plano (match case-insensitive + sinônimos seed). Qualquer match => `ALLERGY_CONFLICT`.
- **Lesão (treino):** mapear lesões para tags contraindicated (`knee`, `shoulder`, `lower_back`, etc.); rejeitar exercícios com tag conflitante.
- **Termos proibidos RF-009:** regex/lista (`diagnóstico`, `prescrevo`, `medicamento`, `dose`, etc.) no conteúdo textual; remover/bloquear conforme severidade.
- **Estrutura:** campos obrigatórios do plano presentes (dias/refeições/exercícios).

## 8. Tratamento de erros, edge cases e estados
| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| Anamnese incompleta | Zod submit schema | 422 com campos faltantes | `anamnese_submit_invalid_total` | `ANAMNESE_INCOMPLETE` |
| Sem consentimento LGPD | consent_records ausente/revogado | bloquear submit/geração | `consent_missing_total` | `CONSENT_REQUIRED` |
| Risco crítico | risk_rules severity=block | salva anamnese, `canGenerate=false` | `guardrail_block_total{rule}` | `GENERATION_BLOCKED_RISK` |
| Limite excedido | quota/tier | não cria job | `quota_exceeded_total{tier}` | `QUOTA_EXCEEDED` |
| Duplicidade de request | mesma idempotency key | retorna job existente | `idempotency_hit_total` | 200/202 idempotente |
| Timeout LLM | AbortController 25s | retry 1x, depois failed/fallback | `llm_timeout_total` | `AI_PROVIDER_TIMEOUT` |
| JSON inválido do LLM | parse/Zod falha | retry corretivo 1x; fallback/fail | `ai_output_invalid_total` | `AI_OUTPUT_INVALID` |
| Conflito alergia | guardrail pós-geração | não persiste vigente; retry/fallback | `guardrail_block_total{rule="allergy"}` | `ALLERGY_CONFLICT` |
| Conflito lesão | guardrail | idem | `guardrail_block_total{rule="injury"}` | `INJURY_CONFLICT` |
| Edição concorrente | expectedCurrentVersionId mismatch | 409 sem sobrescrever | `plan_version_conflict_total` | `VERSION_CONFLICT` |
| Acesso sem vínculo | RBAC/link check | 403 | `authz_denied_total` | `FORBIDDEN_SCOPE` |
| Job preso em running | started_at antigo > timeout+margin | recovery no boot: requeue/failed | `job_recovered_total` | — |
| Upload inválido | mime/size | 400/413 | `upload_rejected_total` | `INVALID_FILE_TYPE` |

Estados principais: `anamnese.draft -> submitted | submitted_blocked_generation`; `generation_job.queued -> running -> succeeded|failed|blocked` (requeue: running/queued); `plan_version.pending_confirmation -> active|superseded|rejected`.

## 9. Segurança e privacidade (implementação)
- **AuthN:** `SupabaseJwtGuard` valida JWT (JWKS/secret Supabase) e resolve `profile_id`. Nenhuma chave Supabase service role no front.
- **AuthZ:** decorators/guards `@Roles()`, `@Ownership()` e `@ProfessionalScope(type)`. Regras: aluno só próprio `profile_id`; personal só treino de paciente vinculado ativo; nutri só dieta; admin sem acesso a conteúdo de saúde por padrão.
- **RLS (Supabase):** enable RLS em tabelas sensíveis. Policies base: `profile_id = auth.uid()` mapeado via profiles (ou claim). Operações de worker via service role em função server-side controlada. (Ajustar conforme modelo real de auth; A-008).
- **Validação/sanitização:** Zod DTOs no controller; whitelist de campos; limites de tamanho (texto curto, arrays max); `class-transformer` sem campos extras.
- **Dados sensíveis:** prompt LLM recebe apenas dados necessários (sem nome/email/CPF). `model_meta` armazena modelo/tokens/latência, nunca prompt bruto com saúde. Logs passam por redactor que remove chaves (`data`, `content`, `prompt`, `authorization`).
- **Storage:** bucket `health-uploads` privado; path `profiles/{profileId}/{kind}/{uuid}`; signed upload URL curta (5 min) e signed download URL curta.
- **Auditoria:** registrar actor, subject, action, entity, timestamp, metadata mínima (ex.: riskCodes, schemaVersion, source). Ações: `anamnese.submit`, `anamnese.blocked_risk`, `plan.generate.requested`, `plan.generate.succeeded/failed`, `plan.version.created/applied`, `plan.reviewed`, `upload.signed_url.created`.
- **Segredos/config:** `LLM_API_KEY`, `LLM_MODEL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (somente API), `SUPABASE_JWT_SECRET/JWKS` conforme setup. Nunca expor em `apps/web`.

## 10. Observabilidade (implementação)
- **Logs estruturados (Pino/Nest):** `timestamp, level, requestId, module, action, profileId, subjectProfileId, jobId, planType, trigger, status, latencyMs, errorCode, model, promptVersion, schemaVersion`. Redação automática de campos sensíveis.
- **Métricas:** `anamnese_submitted_total{type,status}`, `plan_generation_requested_total{type,trigger}`, `plan_generation_completed_total{type,status,source}`, `plan_generation_latency_ms` (histogram), `plan_generation_retries_total`, `guardrail_block_total{rule,type}`, `quota_exceeded_total{tier}`, `llm_tokens_total{model}`, `llm_cost_estimate_usd_total`.
- **Traces (opcional MVP):** spans `http.request`, `db.query/tx`, `llm.generate`, `guardrails.evaluate`, `job.process`.
- **Alertas:** falha job >2% em 5 min (sev2), p95 >30s (sev3), custo diário acima budget (sev2), aumento súbito de `GENERATION_BLOCKED_RISK` (sev3/investigar regra).

## 11. Performance e capacidade
- **Metas:** API submit/create job < 500ms p95; geração total job->succeeded < 30s p95 (RNF-001); polling leve (`select` por PK).
- **Estratégias:** job assíncrono; payload LLM mínimo; `schema_versioned` JSONB evita joins excessivos; índices por profile/status; paginação em histórico (`limit/cursor`).
- **Limites/timeouts:** LLM timeout 25s; worker batch size 5 (config); max attempts 2; request body 1MB (2MB para metadados upload); rate limit por perfil/IP em endpoints de geração.
- **Polling:** front inicia em 2s, backoff exponencial até 10s, timeout total 60s com CTA de retry/manual refresh.

## 12. Plano de mudanças (arquivos/módulos)
| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF |
|---|---|---|---|
| criar | `package.json`, `turbo.json`, `bunfig.toml` | Workspaces Turborepo/Bun, scripts dev/build/test/lint | base |
| criar | `apps/api/package.json`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts` | Bootstrap NestJS, pipes/filters/interceptors | base |
| criar | `apps/api/src/modules/auth/*` | `SupabaseJwtStrategy/Guard`, `CurrentProfile` decorator, RBAC guards | RF-008/009, RNF-003 |
| criar | `apps/api/src/modules/anamnese/*` | Controller/service/repository/DTOs para treino+dieta | RF-001/002, RN-001/003/004 |
| criar | `apps/api/src/modules/plans/*` | Controller/service/repository, versionamento, apply | RF-005/006/007/008, RN-005 |
| criar | `apps/api/src/modules/ai/*` | `AiPlannerService`, provider adapter, prompt templates, guardrails, validators | RF-003/004/007/009, RNF-004 |
| criar | `apps/api/src/modules/generation-jobs/*` | Job service, worker scheduler (`@Interval`/cron), recovery | RF-003/004, RNF-001/002 |
| criar | `apps/api/src/modules/entitlement/*` | Quota checks, usage increment | RF-010, RNF-006 |
| criar | `apps/api/src/modules/audit/*` | Audit service + redaction util | RF-008/009, RNF-005 |
| criar | `apps/api/src/modules/storage/*` | Signed URL upload/download Supabase Storage | A-006, RNF-003 |
| criar | `apps/api/src/common/*` | filtros de erro, logger redactor, idempotency interceptor | RNF-005 |
| criar | `packages/shared/src/schemas/anamnese.ts` | Zod schemas treino/dieta draft+submit | RF-001/002 |
| criar | `packages/shared/src/schemas/plan.ts` | Zod schemas plano treino/dieta + version meta | RF-003/004/006 |
| criar | `packages/shared/src/errors/codes.ts` | Códigos de erro de domínio | todos |
| criar | `packages/shared/src/constants/disclaimers.ts` | Disclaimers pt-BR versionados | RF-009, A-005 |
| criar | `supabase/migrations/0001..0007_*.sql` | Tabelas, índices, RLS, seeds | RF-001..010, RNF-003 |
| criar | `apps/web/src/app/*` | Router, layout, providers (Query) | base |
| criar | `apps/web/src/features/anamnese/*` | Steps UI, autosave, submit, alerta de risco | RF-001/002/009, UC-001 |
| criar | `apps/web/src/features/plans/*` | Visualizar/editar/histórico/feedback/disclaimer | RF-005/006/008/009 |
| criar | `apps/web/src/features/generation/*` | Botão gerar, polling job, estados loading/erro | RF-003/004/007, UC-002/003 |
| criar | `apps/web/src/lib/api-client.ts` | Fetch wrapper com JWT e erros | base |
| criar | `apps/api/test/*` | Jest+Supertest integração | A-010 |
| criar | `apps/web/src/**/*.test.tsx`, `packages/shared/**/*.test.ts` | Vitest | A-010 |

## 13. Plano de testes
### 13.1 Unitários
| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| Schema anamnese treino válido/inválido | RF-001/RN-001 | payload sem `daysPerWeek` | erro `ANAMNESE_INCOMPLETE`/Zod issue |
| Schema anamnese dieta alergia vazia/estruturada | RF-002 | `restrictionsAllergies` | normaliza/valida |
| Guardrail alergia | RN-002 | plano com "amendoim" + alergia amendoim | bloqueio `ALLERGY_CONFLICT` |
| Guardrail lesão | RN-003 | treino com agachamento pesado + lesão joelho | bloqueio/remoção conforme regra |
| Guardrail termos proibidos | RF-009 | texto "diagnóstico de..." | bloqueio/sanitização |
| Quota free excedida | RF-010 | 2ª geração no mês free | `QUOTA_EXCEEDED` |
| Fair use pro | A-012 | 21ª geração no dia | bloqueio técnico |
| Versionamento vigente | RN-005 | aplicar versão concorrente | apenas uma vigente; conflito controlado |
| Idempotency key | RNF-001/edge | mesma key 2x | mesmo `jobId` |

### 13.2 Integração/contrato
| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| Submit sem consentimento | API+DB | POST submit sem consent | 403 `CONSENT_REQUIRED` |
| Geração happy path | API+worker+AI mock+DB | POST generate -> poll -> current | job succeeded, plano válido salvo |
| Saída LLM inválida | AI mock | JSON fora do schema | retry corretivo; não salva inválido |
| Alergia na saída | AI mock+guardrail | dieta com alergênico | plano não vigente; retry/fallback |
| RBAC profissional | API+DB | personal acessa dieta | 403 `FORBIDDEN_SCOPE` |
| Profissional vinculado edita treino | API+DB | vínculo ativo | versão `professional_review` criada + audit |
| Concorrência apply | API+DB | dois applies | um 200, outro 409 |
| Recovery job preso | worker+DB | job running antigo | requeue/fail controlado |

### 13.3 E2E / aceite técnico
- [ ] UC-001: usuário preenche anamnese treino e salva progresso parcial.
- [ ] UC-001: submissão sem campos obrigatórios mostra erros por campo.
- [ ] UC-002: gerar plano cria job e UI mostra polling até plano vigente.
- [ ] RN-002: plano exibido não contém alergênico declarado (teste com fixture).
- [ ] RF-006: histórico mostra versões e permite visualizar versão anterior.
- [ ] RF-007: reajuste gera versão pendente e só aplica após confirmação.
- [ ] RF-008: profissional vinculado vê/edita apenas escopo permitido.
- [ ] RF-009: disclaimers visíveis em anamnese e tela de plano.
- [ ] RNF-005: inspeção de logs de teste não contém payload de saúde/prompt bruto.

## 14. Rollout, migração e rollback
- **Pré-requisitos:** projeto Supabase criado; envs configurados; bucket `health-uploads` privado; DPA/zero-retention do provedor LLM aprovado antes de prod (Q-003).
- **Passos de deploy:**
  1. Aplicar migrations `0001..0007` em staging.
  2. Seed `risk_rules` e templates.
  3. Deploy `apps/api` com `ai_generation_enabled=false`.
  4. Deploy `apps/web`.
  5. Smoke test com dados sintéticos.
  6. Habilitar flags gradualmente (`ai_generation_enabled`, depois `ai_readjust_enabled`, depois `professional_review_enabled`).
- **Feature flags/config:** `AI_GENERATION_ENABLED`, `AI_READJUST_ENABLED`, `PROFESSIONAL_REVIEW_ENABLED`, `FALLBACK_TEMPLATE_ENABLED`, `LLM_MODEL`, `LLM_TIMEOUT_MS`, `MAX_DAILY_GENERATIONS_PRO`.
- **Backfill/migração:** não há. Somente seed.
- **Critério de sucesso pós-deploy:** ≥99% jobs sem erro técnico em 24h, p95 < 30s, zero incidentes de autorização/LGPD em testes de auditoria.
- **Rollback:** desabilitar flags (para novas gerações), manter leitura de planos existentes; reverter API/web para versão anterior; migrations aditivas não revertidas automaticamente (rollback de schema apenas se necessário e seguro).

## 15. Riscos e mitigação
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Worker in-process perde jobs em restart | Médio | Média | Job persistido em DB, claim atômico, recovery no boot; evolução para pg-boss/BullMQ |
| RT-002 | Latência/custo LLM | Médio | Média | Timeout 25s, prompt enxuto, modelo configurável, métricas custo, fair use |
| RT-003 | Alucinação/saída insegura | Alto | Média | Zod/JSON Schema + guardrails determinísticos + fallback + disclaimers + revisão profissional |
| RT-004 | Exposição de dados de saúde a provedor/logs | Alto | Baixa/Média | Minimização, sem identificadores diretos, redaction, DPA/zero-retention (Q-003) |
| RT-005 | Dependências conta/assinatura ausentes | Médio | Alta no greenfield | Adapters/stubs com contrato estável, feature flags, integração posterior |
| RT-006 | Regras de risco incompletas | Alto | Média | Lista conservadora seed, flag block por padrão em casos graves, validação com consultoria (Q-001) |
| RT-007 | Divergência schema front/back | Médio | Média | `packages/shared` com Zod schemas e tipos únicos |
| RT-008 | Polling excessivo | Baixo | Média | backoff, `pollAfterMs`, rate limit |

## 16. Questões em aberto
- **Q-001 (PRD):** Lista clínica/fitness exata de condições de risco para bloqueio/alerta (validar com EF/nutri/jurídico).
- **Q-002 (PRD):** Fonte/licença do catálogo inicial de exercícios e receitas para enriquecer prompts/guardrails.
- **Q-003 (PRD):** Política de uso de dados com provedor LLM (DPA, zero-retention, região). Bloqueador de produção.
- **Q-004:** ORM definitivo (Drizzle recomendado) e padrão de geração de migrations (drizzle-kit vs SQL manual Supabase).
- **Q-005:** Modelo final de autenticação/RLS com Supabase Auth (mapeamento `auth.uid()` -> `profiles.id`) e política para acesso por vínculo profissional.
- **Q-006:** Evolução do worker para fila durável (pg-boss/BullMQ/SQS) em V1.
- **Q-007:** Valores finais de fair use/budget (limite diário Pro, custo máximo por geração).
- **Q-008:** Política LGPD de retenção/exclusão/anonimização e procedimento operacional (DSAR).
- **Q-009:** Estratégia de representação do plano (JSON estruturado livre vs. tabelas normalizadas para itens/exercícios/refeições) — MVP usa JSONB versionado.

## 17. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (DTD expert) | Criação inicial a partir de PTD/PRD/stack-decisions; Q&A A-001..A-010 incorporado; lacunas registradas como Assunção/Questão. |
