---
title: "PTD — Anamnese & Planos por IA"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead (a definir)"
source_prd: "docs/prds/anamnese-planos-ia/PRD-anamnese-planos-ia.md"
stakeholders: ["Produto", "Engenharia", "Design", "Nutrição/EF (consultoria)", "Jurídico/LGPD"]
---

# PTD — Anamnese & Planos por IA

## 1. Resumo técnico
Este PTD define o desenho técnico para a capacidade de **Anamnese & Planos por IA** do FitNutri: coleta de anamnese de treino e dieta, geração de planos personalizados via provedor LLM externo orquestrado pelo backend NestJS, persistência versionada em PostgreSQL (Supabase), visualização/edição/revisão profissional e reajuste por IA. A geração é **assíncrona** (request cria job e cliente faz polling) para respeitar latência variável do LLM e meta p95 < 30s (RNF-001). Dados de saúde são tratados como PII sensível (LGPD): acesso por RBAC, trilha de auditoria, mascaramento em logs e storage privado para eventuais anexos/fotos. O escopo técnico cobre MVP (CAP-001..CAP-007, RF-001..RF-010).

## 2. Contexto e referências
- **PRD fonte:** `docs/prds/anamnese-planos-ia/PRD-anamnese-planos-ia.md` (v0.1, 2026-12-15)
- **Stack padrão:** `docs/stack-decisions.md` (Turborepo+Bun; React+Vite+Tailwind; NestJS; PostgreSQL+Storage Supabase)
- **Requisitos relacionados:** RF-001..RF-010, RNF-001..RNF-006, RN-001..RN-005, UC-001..UC-003, CAP-001..CAP-007
- **Dependências conceituais (outros PRDs):** conta-acesso-perfis (auth, perfil, vínculo profissional, consentimento LGPD), assinatura-monetizacao (entitlement/limites), admin-catalogo-conteudo (catálogo de exercícios/receitas — MVP pode operar com catálogo mínimo interno seed).
- **Restrições/decisões pré-existentes:**
  - Saída da IA deve ser JSON estruturado validado por schema (PRD §8.3, RNF-004).
  - Guardrails: filtro de condições de risco, alergias e limites de escopo (PRD §8.3, RF-009, RN-002/RN-003).
  - pt-BR e unidades métricas (PRD §8.3).
  - Sem codebase existente; definir contratos REST e storage (A-006).
- **Pressupostos técnicos (Assunções):**
  - **A-001 (Assunção, Q&A):** Geração IA via provedor LLM externo chamado por serviço NestJS (módulo `ai`) com prompt templates versionados; saída validada por schema JSON (Zod/class-validator); chave do provedor nunca exposta ao front.
  - **A-002 (Assunção, Q&A):** Anamnese e planos persistidos em Postgres (Supabase) com versionamento (`plan_versions`); dados de saúde tratados como PII/LGPD.
  - **A-003 (Assunção, Q&A):** Fluxo assíncrono para geração (job com status) para evitar timeout; MVP usa polling HTTP (sem WebSocket).
  - **A-004 (Assunção, Q&A):** Integra dependências conceituais: conta-acesso-perfis (`user_id`, `profile_id`, auth/roles) e assinatura-monetizacao (entitlement/limite de gerações). No MVP, integração por contratos internos (módulos) e checagem de entitlement via tabela/serviço stub se os módulos ainda não existirem.
  - **A-005 (Assunção, Q&A):** Disclaimers obrigatórios (não substitui profissional) persistidos/exibidos; trilha de auditoria de gerações e alterações de plano.
  - **A-006 (Assunção, Q&A):** Sem codebase existente; contratos REST, schemas e storage (fotos opcionais) em Supabase Storage com bucket privado.
  - **A-007 (Assunção):** 1 plano ativo de treino e 1 de dieta por usuário no MVP (PRD A-001).
  - **A-008 (Assunção):** Reajuste Pro ilimitado com fair use; Free 1/mês (PRD A-002). Limites aplicados por checagem de entitlement + contador de gerações.
  - **A-009 (Assunção):** Catálogo de exercícios/receitas curado internamente; MVP pode usar conjunto seed mínimo embutido no prompt/referência, sem busca semântica (PRD A-003).
  - **A-010 (Assunção):** ORM a definir no DTD/implementação; default sugerido: Drizzle ou Prisma (compatível Supabase Postgres). PTD permanece agnóstico ao ORM.
  - **A-011 (Assunção):** Auth padrão Supabase Auth (JWT) + RBAC no NestJS; RLS no Postgres como defesa em profundidade quando viável. Confirmação no DTD.
  - **A-012 (Assunção):** Provedor LLM com política de não retenção/DPA exigida antes de produção (Q-003 do PRD permanece aberta); em dev usar provedor configurável via env.
  - **A-013 (Assunção):** "Fair use" = rate limit técnico (ex.: máx. 20 gerações/dia/usuário Pro) para controle de custo (RNF-006); valor exato a calibrar.

## 3. Objetivos técnicos e não-objetivos
### 3.1 Objetivos técnicos
- **OT-001 (RF-001/002, UC-001):** Implementar captura de anamnese treino/dieta com validação, salvamento parcial e submissão versionada.
- **OT-002 (RF-003/004/006, UC-002, RNF-001/004):** Implementar pipeline assíncrono de geração IA com schema validation, guardrails e versionamento do plano.
- **OT-003 (RF-005/006/007, UC-003, RN-005):** Permitir edição manual e reajuste por IA gerando nova versão, preservando histórico e "plano vigente".
- **OT-004 (RF-008):** Permitir revisão por profissional vinculado (RBAC por vínculo) com auditoria.
- **OT-005 (RF-009, RN-002/003/004, RNF-003/005):** Aplicar consentimento LGPD, disclaimers, bloqueios de risco e proteção de dados sensíveis.
- **OT-006 (RF-010, RNF-006):** Integrar checagem de entitlement/limites de geração por plano.
- **OT-007 (RNF-005):** Instrumentar logs/métricas de geração (latência, sucesso, custo estimado) com mascaramento de PII.

### 3.2 Não-objetivos
- **NOT-001:** Diagnóstico médico/prescrição clínica ou lógica clínica avançada (NO1 PRD).
- **NOT-002:** Contagem calórica/macro por alimento em base detalhada (NO2 PRD).
- **NOT-003:** Geração de vídeo personalizado por IA (NO3 PRD).
- **NOT-004:** Ajuste automático semanal proativo (CAP-008, V1).
- **NOT-005:** Integração com wearables, multimodal avançado (V2/fora de escopo).

## 4. Arquitetura da solução
### 4.1 Visão geral
Abordagem **monorepo modular (monólito NestJS)** com front SPA separado, seguindo a stack padrão. A geração de plano é **assíncrona**: a API cria um registro de `plan_generation_job` (status `queued/running/succeeded/failed`) e processa em background (worker in-process no MVP, extraível para fila depois). O módulo `ai` encapsula provedor LLM, prompt templates versionados, validação de schema e guardrails. O front faz polling do status do job até conclusão. Comunicação síncrona HTTP/JSON (REST). Storage Supabase para fotos opcionais (bucket privado). Banco Postgres (Supabase) como fonte de verdade.

Justificativa: simplicidade operacional no MVP (sem infra de fila dedicada), atendimento à RNF-001 (evita timeout HTTP), isolamento do provedor de IA atrás de interface (permite troca), e aderência à stack padrão.

### 4.2 Diagrama (alto nível)
```mermaid
flowchart LR
  U[Aluno/Profissional\nWeb React+Vite] -->|HTTPS REST + JWT| API[NestJS API\napps/api]
  API --> AUTH[Auth/RBAC Guard\nSupabase Auth JWT]
  API --> ANAM[Anamnese Module]
  API --> PLAN[Plans Module]
  API --> AI[AI Module\nprompt+schema+guardrails]
  API --> ENT[Entitlement/Quota Module]
  API --> AUD[Audit/Events Module]
  AI -->|HTTPS| LLM[Provedor LLM Externo]
  ANAM --> DB[(PostgreSQL\nSupabase)]
  PLAN --> DB
  AUD --> DB
  ENT --> DB
  API --> ST[(Supabase Storage\nbucket privado)]
  API --> WRK[Worker in-process\njob poll/dispatch]
  WRK --> AI
  WRK --> DB
```

### 4.3 Componentes e responsabilidades
| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados |
|---|---|---|---|
| `apps/web` (SPA) | UI de anamnese (steps), geração (status/polling), visualização/edição de plano, histórico, disclaimers, feedback thumbs | React + Vite + Tailwind | RF-001..RF-009, UC-001..003 |
| `apps/api` (NestJS) | API REST, auth guard, orquestração, validação | NestJS (TS), Bun | Todos |
| `auth` module | Valida JWT Supabase, extrai `user_id`/roles, aplica RBAC e vínculo profissional | NestJS guards + Supabase JWT | RF-008, RF-009, RNF-003, RN-004 |
| `anamnese` module | CRUD/submit anamnese treino/dieta, progresso parcial, versionamento, flags de risco | NestJS + DB | RF-001, RF-002, RN-001, RN-003, RN-004 |
| `plans` module | CRUD plano vigente/histórico, edição manual, aplicar versão, solicitação de reajuste | NestJS + DB | RF-005, RF-006, RF-007, RF-008, RN-005 |
| `ai` module | Monta prompt (templates versionados), chama LLM, valida JSON schema, aplica guardrails, calcula custo estimado | NestJS + Zod/JSON Schema | RF-003, RF-004, RF-007, RF-009, RNF-001/004/006 |
| `generation-jobs` module/worker | Cria job, executa geração assíncrona, atualiza status, retry controlado | NestJS provider + in-process worker | RF-003, RF-004, RNF-001/002 |
| `entitlement` module | Checa limite do plano (free/pro), contador de gerações/reajustes, fair use | NestJS + DB | RF-010, RNF-006 |
| `audit` module | Registra eventos de geração/edição/acesso sensível com mascaramento | NestJS + DB | RF-008, RF-009, RNF-003/005 |
| `storage` (Supabase Storage) | Armazena fotos opcionais (progresso/corpo) em bucket privado, URL assinada curta | Supabase Storage | A-006, RNF-003 |
| PostgreSQL (Supabase) | Persistência de anamneses, planos, versões, jobs, auditoria, contadores | Postgres | RF-001..008, RNF-003 |

### 4.4 Fluxos principais
#### Fluxo 1 — Preencher/submeter anamnese (RF-001/002, UC-001, RN-001/004)
1. Front chama `POST /anamneses/{type}/draft` para criar/recuperar rascunho (type=`treino|dieta`).
2. Front salva progresso parcial via `PATCH /anamneses/{type}/{id}` (autosave por etapa); API valida campos conhecidos e persiste JSON estruturado.
3. Ao submeter (`POST /anamneses/{type}/{id}/submit`), API verifica consentimento LGPD ativo (RN-004), valida obrigatórios (RN-001) e executa regras de risco (RF-009, RN-003): calcula `risk_flags`.
4. Se `risk_flags` contiver condição crítica (Q-001 lista pendente), API marca anamnese como `submitted_blocked_generation` e retorna alerta + recomendação de procurar profissional; salva permitida, geração bloqueada. (Assunção)
5. Caso contrário, marca `submitted` e registra evento de auditoria.

#### Fluxo 2 — Gerar plano por IA assíncrono (RF-003/004/006/010, UC-002, RN-002/003/005, RNF-001/002/004/006)
1. Front chama `POST /plans/generate` com `{ type: "treino"|"dieta"|"ambos", anamneseIds }`.
2. API valida auth, consentimento (RN-004), anamnese mínima (RN-001), entitlement/limites (RF-010) e idempotency-key.
3. API cria `plan_generation_job` (`queued`) e retorna `202 { jobId }`.
4. Worker pega job, marca `running`, carrega anamnese + contexto (restrições, lesões, plano vigente/histórico se reajuste), seleciona prompt template versionado.
5. `ai` module chama LLM externo com timeout (ex.: 25s), exige resposta JSON; valida contra schema Zod/JSON Schema (RNF-004).
6. `ai` aplica guardrails determinísticos: rejeita plano com alergênico (RN-002), exercícios conflitantes com lesão marcada (RN-003, regra baseada em lista), ausência de campos obrigatórios, ou conteúdo fora de escopo (diagnóstico/prescrição). Se inválido, tenta 1 retry com prompt de correção; se falhar, usa fallback template seguro (RNF-002) marcado como `fallback_template`.
7. Em sucesso, persiste `plan` + `plan_version` (origem `ai`), marca versão como vigente (RN-005, transação), atualiza job `succeeded`, registra auditoria/custos.
8. Front faz polling `GET /plans/generation-jobs/{jobId}` (intervalo 2s, backoff até 10s, timeout total 60s). Ao concluir, busca plano via `GET /plans/{type}/current`.

#### Fluxo 3 — Editar plano manualmente (RF-005/006, RN-005)
1. Front chama `PUT /plans/{planId}/versions` com payload editado e `source=manual`.
2. API valida schema/ownership (ou vínculo profissional para RF-008), aplica guardrails básicos (não inserir alergênico declarado), cria nova `plan_version`, atualiza ponteiro vigente em transação.
3. Registra auditoria (quem, quando, diff resumido/metadados).

#### Fluxo 4 — Reajuste por IA (RF-007, UC-003)
1. Front chama `POST /plans/{planId}/readjust` com `reason` (enum + texto curto).
2. API checa entitlement (RF-010), cria job `readjustment` com contexto (anamnese + plano vigente + motivo + histórico resumido).
3. Pipeline igual ao Fluxo 2; nova versão `source=ai_readjustment`, requer confirmação do usuário (`POST /plans/versions/{versionId}/apply`) antes de virar vigente (RF-007 "Usuário confirma aplicação").

#### Fluxo 5 — Revisão por profissional vinculado (RF-008)
1. Profissional autenticado acessa aluno vinculado (`GET /professionals/patients/{patientId}/plans`).
2. API verifica vínculo ativo (conta-acesso-perfis) e papel (`personal` só treino, `nutri` só dieta).
3. Edição gera versão `source=professional_review` com `author_id` do profissional; auditoria obrigatória.

## 5. Modelo de dados
### 5.1 Entidades e campos
| Entidade | Campos principais | Tipo/observações | Sensibilidade (LGPD) |
|---|---|---|---|
| `users/profiles` (externo) | `id`, `user_id`, `role`, `consent_lgpd_at` | Referência ao domínio de conta-acesso-perfis; não duplicar auth | Sim (identificador) |
| `professional_links` (externo) | `professional_profile_id`, `patient_profile_id`, `type` (personal/nutri), `status` | Referência; base para RBAC RF-008 | Sim |
| `anamnese_treino` | `id` (uuid), `profile_id`, `status` (draft/submitted/submitted_blocked_generation), `version` (int), `data` (jsonb), `risk_flags` (jsonb), `submitted_at`, `created_at`, `updated_at` | `data`: objetivo, nível, idade, sexo, peso, altura, dias/semana, tempo/sessão, local, equipamentos[], lesões/limitações[], preferências. Validar por schema. | Sim (saúde) |
| `anamnese_dieta` | `id`, `profile_id`, `status`, `version`, `data` (jsonb), `risk_flags` (jsonb), `submitted_at`, `created_at`, `updated_at` | `data`: objetivo, idade, sexo, peso, altura, rotina, nº refeições, restrições/alergias[], aversões[], orçamento/preferência culinária, observações de saúde. | Sim (saúde) |
| `plan` | `id`, `profile_id`, `type` (treino/dieta), `current_version_id`, `status` (active/archived), `created_at`, `updated_at` | 1 ativo por tipo por perfil (RN-005, A-007). Unique parcial `(profile_id,type) WHERE status='active'`. | Sim (derivado de saúde) |
| `plan_version` | `id`, `plan_id`, `version_number`, `source` (ai/ai_readjustment/manual/professional_review/fallback_template), `author_profile_id`, `reason`, `content` (jsonb), `schema_version`, `model_meta` (jsonb mascarado), `created_at` | `content` validado por schema; `model_meta` sem PII/prompt bruto sensível. | Sim |
| `plan_generation_job` | `id`, `profile_id`, `type`, `anamnese_id`, `plan_id` (nullable), `trigger` (initial/readjustment), `status` (queued/running/succeeded/failed/blocked), `error_code`, `attempts`, `idempotency_key`, `input_hash`, `started_at`, `finished_at`, `latency_ms`, `token_usage` (jsonb), `cost_estimate` (numeric) | Sem payload de saúde em claro nos logs; referência por id. | Sim (metadados) |
| `generation_quota_usage` | `id`, `profile_id`, `period_start`, `period_end`, `plan_tier`, `generation_count`, `readjust_count` | Suporta RF-010/A-008/A-013. | Baixa |
| `audit_events` | `id`, `actor_profile_id`, `subject_profile_id`, `action`, `entity_type`, `entity_id`, `metadata` (jsonb mascarado), `ip`/`ua` (opcional, minimizado), `created_at` | Ações: `anamnese.submit`, `plan.generate`, `plan.apply`, `plan.edit`, `plan.review`, `plan.blocked_risk`, `consent.missing`. | Sim (trilha) |
| `consent_records` (externo ou local) | `profile_id`, `type` (lgpd_health_data), `granted_at`, `revoked_at`, `version` | Fonte de verdade para RN-004. Se módulo de conta não existir, tabela local mínima. | Sim |
| `risk_rules` (config) | `id`, `code`, `trigger` (treino/dieta), `pattern/condition`, `severity` (block/warn), `message_ptbr`, `active` | Lista configurável; Q-001 pendente. | Não |

### 5.2 Relacionamentos
- `profile 1..N anamnese_treino` e `1..N anamnese_dieta`.
- `profile 1..N plan` (máx. 1 ativo por `type`).
- `plan 1..N plan_version`; `plan.current_version_id -> plan_version.id`.
- `plan_generation_job N..1 anamnese` e `N..1 plan`.
- `audit_events` referencia ator/sujeito/entidade por IDs.
- `professional_links` conecta profissional e aluno para autorização RF-008.

### 5.3 Migrações / compatibilidade
- **Estratégia de migração:** migrations versionadas em `supabase/migrations/` (SQL). Convenção timestamp + nome descritivo. Sem dados legados (greenfield).
- **Backward compatibility:** `content`/`data` em JSONB com `schema_version`; evolução aditiva. Mudanças breaking exigem nova `schema_version` e migrador.
- **Índices previstos:** `(profile_id, type, status)` em plans; `(profile_id, created_at)` em anamneses/jobs/audit; unique parcial plano vigente; unique `idempotency_key` em jobs.
- **Retenção:** definir política de retenção/anonimização de anamneses e audit logs (Q aberta; default: manter enquanto conta ativa + exclusão sob solicitação LGPD).

## 6. Contratos e interfaces
### 6.1 APIs / endpoints (se aplicável)
Todos sob `/api/v1`, JSON, auth `Authorization: Bearer <supabase_jwt>`. Respostas de erro padronizadas `{ code, message, details? }`.

| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | RF |
|---|---|---|---|---|---|
| POST | `/anamneses/:type/draft` | `{}` type=`treino|dieta` | `201 { anamnese }` | Aluno | RF-001/002 |
| PATCH | `/anamneses/:type/:id` | campos parciais do `data` | `200 { anamnese }` | Dono | RF-001/002 |
| POST | `/anamneses/:type/:id/submit` | `{ consentAccepted: true }` | `200 { anamnese, riskFlags, canGenerate }` | Dono | RF-001/002/009, RN-001/004 |
| GET | `/anamneses/:type/current` | — | `200 { anamnese }` | Dono/Profissional vinculado (leitura) | RF-001/002/008 |
| POST | `/plans/generate` | `{ type, anamneseId, idempotencyKey }` | `202 { jobId, status }` | Aluno | RF-003/004/010, UC-002 |
| GET | `/plans/generation-jobs/:jobId` | — | `200 { jobId, status, planId?, errorCode? }` | Dono | RF-003/004, RNF-001 |
| GET | `/plans/:type/current` | type=`treino|dieta` | `200 { plan, currentVersion }` | Dono/Profissional vinculado | RF-005/006/008 |
| GET | `/plans/:planId/versions` | — | `200 { versions[] }` | Dono/Profissional vinculado | RF-006 |
| POST | `/plans/:planId/versions` | `{ content, source:"manual", reason? }` | `201 { version, current }` | Dono ou Profissional autorizado | RF-005/008 |
| POST | `/plans/:planId/readjust` | `{ reasonCode, reasonText? }` | `202 { jobId }` | Dono/Profissional autorizado | RF-007/010 |
| POST | `/plans/versions/:versionId/apply` | `{}` | `200 { plan, currentVersion }` | Dono/Profissional autorizado | RF-006/007, RN-005 |
| POST | `/plans/versions/:versionId/feedback` | `{ rating: "up"|"down", comment? }` | `201` | Dono | Métrica satisfação |
| GET | `/professionals/patients/:patientId/plans` | — | `200 { treino, dieta }` | Profissional vinculado | RF-008 |
| GET | `/entitlements/me` | — | `200 { tier, limits, usage }` | Dono | RF-010 |

Notas: payloads `content/data` seguem schemas JSON versionados (definidos no DTD). Erros de negócio usam códigos: `CONSENT_REQUIRED`, `ANAMNESE_INCOMPLETE`, `GENERATION_BLOCKED_RISK`, `QUOTA_EXCEEDED`, `ALLERGY_CONFLICT`, `AI_OUTPUT_INVALID`, `AI_PROVIDER_ERROR`.

### 6.2 Eventos/mensagens (se aplicável)
| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `PlanGenerationRequested` (interno) | `plans` service | `generation-jobs` worker | `{ jobId, profileId, type, trigger }` | at-least-once in-process (MVP); job na tabela é fonte de verdade |
| `PlanGenerationCompleted` (interno) | worker | `audit`, `entitlement` (incremento uso) | `{ jobId, planId, versionId, status }` | transacional no DB quando possível |
| `PlanGenerationFailed` (interno) | worker | `audit`, observabilidade | `{ jobId, errorCode }` | at-least-once |

MVP sem broker externo; eventos são chamadas de serviço + registros em tabela. Evolução para fila (BullMQ/pg-boss/SQS) em V1 se necessário (decisão DTD).

### 6.3 Contratos internos / interfaces de módulo
- `AiPlannerService.generate(input: GeneratePlanInput): Promise<PlanContent>` — encapsula provedor LLM; retorna JSON validado.
- `PlanSchemaValidator.validate(type, content): ValidationResult` — Zod/JSON Schema.
- `GuardrailsService.evaluate(anamnese, content): GuardrailResult` — RN-002/003, RF-009.
- `EntitlementService.assertCanGenerate(profileId, type): void` — RF-010.
- `AuditService.record(event): void` — mascaramento centralizado.
- `ConsentService.assertHealthDataConsent(profileId): void` — RN-004.

## 7. Regras de negócio e validações
| Regra (RN/RF) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| RN-001 Anamnese mínima obrigatória | Schema de submissão exige campos obrigatórios por tipo; validação no backend | `POST /anamneses/:type/:id/submit`, `POST /plans/generate` | 422 `ANAMNESE_INCOMPLETE` |
| RN-002 Alergia inviolável | Guardrail pós-geração compara ingredientes/itens do plano com `restricoes/alergias` da anamnese; rejeita e regenera/fallback | `ai` module + `plans` service antes de persistir versão vigente | 422 `ALLERGY_CONFLICT` (interno: retry/fallback) |
| RN-003 Lesão/limitação restringe exercícios | Guardrail por tags de contraindicação (catálogo/metadata) vs. lesões; casos críticos bloqueiam geração | `anamnese.submit` (flag) + `ai` guardrails | 200 com `canGenerate=false`/`riskFlags` ou 422 `GENERATION_BLOCKED_RISK` |
| RN-004 Consentimento LGPD obrigatório | Checagem de `consent_records` ativo antes de submit/geração | Guard em endpoints de anamnese/geração | 403 `CONSENT_REQUIRED` |
| RN-005 Uma versão vigente por tipo | Transação DB: cria versão, atualiza `plan.current_version_id`, constraint unique parcial por plano ativo | `plans` service (transação) | Conflito tratado por retry transacional |
| RF-009 Sem diagnóstico/prescrição | Prompt system instruction + filtro de termos proibidos + disclaimer fixo no payload de resposta/UI | `ai` prompt + pós-validador + front | Bloqueio/remoção de trecho; log de incidente |
| RF-010 Limites por plano | Contador por período + tier; fair use rate limit | `EntitlementService` antes de criar job | 429/403 `QUOTA_EXCEEDED` |

## 8. Requisitos não funcionais (como atender)
| RNF | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| RNF-001 Desempenho | Geração assíncrona com job+polling; timeout LLM 25s; prompt enxuto; cache de template; sem bloquear request HTTP | p95 < 30s da submissão do job a `succeeded`; API de criação < 500ms | Métrica `generation_latency_ms` (p50/p95); teste de carga sintético |
| RNF-002 Disponibilidade | Retry controlado (1x) em falha transitória; fallback para template seguro; erro amigável com opção de retry manual; circuit breaker simples no cliente LLM | ≥ 99% jobs concluídos sem erro técnico (inclui fallback) | Dashboard de `job_status`; alarmes |
| RNF-003 Segurança/Privacidade | JWT Supabase + RBAC por perfil/vínculo; TLS; criptografia em repouso (Supabase); bucket privado; signed URLs curtas; mínimo privilégio; sem chave LLM no front | 100% acessos autorizados; zero vazamento de chave | Testes de autorização; revisão de logs; checklist OWASP |
| RNF-004 Qualidade de IA | Saída JSON com JSON Schema/Zod; validação estrutural + guardrails de domínio; `schema_version` | 100% planos salvos passam schema/regras | Testes de contrato de schema; rejeições métricas |
| RNF-005 Observabilidade | Logs estruturados (Pino/Nest) com `jobId`, `profileId` hash/ID interno, sem PII/saúde; métricas de latência/sucesso/custo; tracing OTel opcional | PII/saúde mascarada em 100% logs | Auditoria de campos logados; teste automatizado de masker |
| RNF-006 Custos | Limite de tokens por request; modelo configurável por env; rate limit/fair use; contador de custo estimado por job | Dentro de budget definido (a calibrar) | Métrica `cost_estimate` por job/usuário/mês |

## 9. Segurança e privacidade
- **Autenticação/autorização:** Supabase Auth JWT validado no NestJS guard. RBAC: `aluno` (dono), `personal` (vínculo + tipo treino), `nutricionista` (vínculo + tipo dieta), `admin` (métricas agregadas/auditoria; sem acesso a conteúdo de saúde sem justificativa/auditoria — A-004, PRD §4.3). Ownership check por `profile_id` em toda query.
- **Proteção de dados:** TLS em trânsito. Postgres/Supabase encryption at rest. Campos sensíveis em JSONB (dados de saúde) — considerar pgcrypto/column-level encryption para campos críticos no DTD se exigido. Fotos em Supabase Storage bucket privado, signed URL com expiração curta (ex.: 5 min).
- **Auditoria/trilha:** `audit_events` para submit de anamnese, geração, aplicação de versão, edição manual, revisão profissional, bloqueio por risco, acesso de profissional. Metadados mascarados (sem conteúdo clínico completo).
- **Minimização/retenção/consentimento (LGPD):** consentimento explícito antes de coletar/processar dados de saúde (RN-004). Coletar apenas campos necessários (RF-001/002). Prompt ao LLM envia mínimo necessário; sem identificadores diretos (nome, email, CPF) no prompt. Política de retenção/exclusão: definir com jurídico (Q-003/pendência). Direito de exclusão deve apagar/anonimizar anamneses, planos e fotos.
- **Segredos:** chaves LLM/Supabase em env/secret manager; nunca no front/build client. Rotação suportada.

## 10. Observabilidade e operação
- **Logs (estruturados, campos-chave):** `timestamp`, `level`, `service`, `module`, `action`, `jobId`, `profileId` (interno), `planType`, `status`, `latencyMs`, `errorCode`, `model`, `schemaVersion`. Proibido logar: prompt completo com dados de saúde, resposta LLM bruta com PII, tokens de auth.
- **Métricas:** `anamnese_submitted_total{type}`, `plan_generation_requested_total{type,trigger}`, `plan_generation_completed_total{type,status,source}`, `plan_generation_latency_ms` (histogram), `plan_generation_retries_total`, `guardrail_block_total{rule}`, `quota_exceeded_total{tier}`, `llm_tokens_total`, `llm_cost_estimate_total`.
- **Tracing:** OpenTelemetry opcional no MVP; spans para `http.request`, `plan.generate`, `llm.call`, `db.transaction`.
- **Alertas/SLOs:** alerta se taxa de falha de job > 2%/5min; p95 latência > 30s; custo diário acima do budget; pico de `guardrail_block_total` (possível ataque ou prompt issue).
- **Runbook/suporte:** procedimento para reprocessar job falho, desativar geração (feature flag), trocar modelo LLM por env, revisar bloqueios por risco.

## 11. Tratamento de erros e edge cases
| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| Timeout/erro do provedor LLM | Job falha transitoriamente; 1 retry automático; se persistir, marca `failed` e front exibe erro com "tentar novamente" | Retry com backoff (1x); timeout 25s; circuit breaker após N falhas |
| Saída LLM inválida (schema) | Não persiste plano inválido; tenta prompt de correção 1x; depois fallback template seguro | Validação Zod; retry corretivo; fallback `fallback_template` |
| Saída viola alergia/lesão | Rejeita saída, regenera com reforço de restrição; se persistir bloqueia e sinaliza | Guardrail determinístico pós-validação |
| Campos obrigatórios faltando na anamnese | Bloqueia submit/geração | Validação síncrona 422 |
| Condição de risco crítica detectada | Salva anamnese, bloqueia geração automática, exibe alerta e recomendação profissional/médico | `risk_rules` severity=block; `canGenerate=false` |
| Consentimento LGPD ausente/revogado | Bloqueia submit/geração; direciona para consentimento | Guard 403 |
| Limite de plano excedido | Bloqueia criação de job; exibe paywall/upsell | 403/429 `QUOTA_EXCEEDED` |
| Duplo clique / request repetido | Não cria jobs/plano duplicados | `Idempotency-Key` header + unique no job; hash de input |
| Edição concorrente do plano | Não perder versão; última aplicação consistente | Versão imutável; aplicar versão por transação otimista (`current_version_id` esperado) |
| Profissional sem vínculo tenta acessar | Negar acesso | RBAC + verificação de `professional_links` |
| Provedor LLM indisponível | Fallback template ou falha controlada | Feature flag `ai_generation_enabled`; fallback |

## 12. Plano de entrega técnica
### 12.1 Fases / marcos
| Fase | Entrega técnica | PRDs/RFs cobertos | Dependências |
|---|---|---|---|
| MVP-0 | Fundação: monorepo, apps web/api, DB migrations base, auth guard, RBAC básico, schemas | Base para todos | D-001 (conta/perfis) contrato mínimo |
| MVP-1 | Anamnese treino/dieta: API + UI steps + autosave + submit + risk flags + consentimento | RF-001, RF-002, RF-009 (parcial), RN-001/003/004 | D-001 consentimento |
| MVP-2 | Geração IA: `ai` module, prompt templates, schema validation, job assíncrono, polling, plano vigente | RF-003, RF-004, RF-006, RNF-001/002/004 | Provedor LLM, env/secrets |
| MVP-3 | Edição manual, versionamento, histórico, aplicar versão | RF-005, RF-006, RN-005 | MVP-2 |
| MVP-4 | Reajuste por IA + limites/entitlement | RF-007, RF-010, RNF-006 | D-002 assinatura |
| MVP-5 | Revisão por profissional vinculado + auditoria completa | RF-008, RNF-003/005 | D-001 vínculo profissional |
| MVP-6 | Hardening: observabilidade, mascaramento logs, testes e2e, disclaimers UX, fallback | RNF-001..006, RF-009 | — |

### 12.2 Estratégia de rollout
- **Feature flag:** `ai_generation_enabled`, `ai_readjust_enabled`, `professional_review_enabled`, `fallback_template_enabled` (config/env ou tabela de config).
- **Migração de dados:** greenfield; seed de `risk_rules` e templates de prompt.
- **Rollback:** desabilitar feature flags; jobs em fila marcados `failed` com mensagem; planos existentes permanecem legíveis (dados versionados). Rollback de migration apenas se backward-compatible; preferir migrações aditivas.
- **Ambientes:** dev/stage/prod com chaves LLM separadas; dados de saúde reais apenas em prod (ou sintéticos anonimizados em stage).

## 13. Testes e qualidade
- **Testes unitários:** validadores de schema (anamnese/plan), guardrails (alergia, lesão, termos proibidos), cálculo de quota, mapeamento de status de job.
- **Testes de integração:** endpoints REST com DB de teste (Supabase local/Postgres container); fluxo submit→generate→poll→plan; idempotência; RBAC/vínculo; consentimento bloqueante.
- **Testes e2e/contrato:** Playwright para jornadas J1-J4 (web); contrato JSON Schema dos payloads de plano; teste de polling.
- **Casos críticos de aceite técnico:**
  - Geração cria job e conclui com plano válido (schema ok) (RF-003/004, RNF-004).
  - Plano com alergênico nunca é persistido como vigente (RN-002).
  - Anamnese com flag crítica bloqueia geração (RN-003, RF-009).
  - Sem consentimento LGPD não gera (RN-004).
  - Usuário free excede limite e recebe bloqueio (RF-010).
  - Profissional só acessa/edita paciente vinculado e escopo correto (RF-008).
  - Versões preservadas e vigente única (RF-006, RN-005).
  - Logs não contêm PII/saúde em claro (RNF-005).

## 14. Riscos, trade-offs e alternativas
| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Worker in-process perde job em restart | Médio | Job persistido em DB (`queued/running`) com recovery no boot; evolução para pg-boss/BullMQ em V1 |
| RT-002 | Latência/custo do LLM variável | Médio | Timeout 25s, prompt otimizado, modelo configurável, cache de contexto estático, métricas de custo |
| RT-003 | Alucinação/saída insegura | Alto | Schema validation + guardrails determinísticos + fallback template + lista de termos proibidos; revisão profissional (RF-008) |
| RT-004 | Dados de saúde no prompt/provedor | Alto (LGPD) | Minimização de campos, sem identificadores diretos, DPA/zero-retention com provedor (Q-003), mascaramento logs |
| RT-005 | Acoplamento com módulos de conta/assinatura não prontos | Médio | Contratos internos + adapters/stubs; feature flag para bypass controlado em dev |
| RT-006 | Regras de risco clínico/fitness incompletas (Q-001) | Alto | Lançar com lista conservadora mínima (gestação, dor torácica, menor de idade, condições reportadas graves) + bloqueio por padrão; evoluir com consultoria |
| RT-007 | Trade-off: polling vs WebSocket | Baixo | Polling escolhido por simplicidade MVP (A-003); WebSocket/SSE em V1 se UX exigir |

## 15. Questões em aberto
- **Q-001 (herdada PRD):** Lista exata de condições de risco para bloqueio/alerta (clínicas/fitness). Impacta `risk_rules` e guardrails.
- **Q-002 (herdada PRD):** Fonte/licença do catálogo inicial de exercícios e receitas. Impacta qualidade do prompt e RN-002/RN-003.
- **Q-003 (herdada PRD):** Política de uso de dados de saúde no provedor de IA (DPA/zero-retention). Bloqueador para produção.
- **Q-004:** ORM definitivo (Prisma vs Drizzle vs Kysely) e convenção de migrations no Supabase.
- **Q-005:** Auth final: Supabase Auth + RLS direto no DB vs. validação JWT apenas no NestJS (defesa em profundidade recomendada).
- **Q-006:** Estratégia de fila em V1 (pg-boss, BullMQ/Redis, SQS) caso worker in-process não seja suficiente.
- **Q-007:** Definição de "fair use" numérica (limite/dia) e budget de custo por geração/usuário.
- **Q-008:** Política de retenção/exclusão de dados de saúde (LGPD) e procedimento operacional.

## 16. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (PTD expert) | Criação inicial a partir do PRD `PRD-anamnese-planos-ia.md` e `docs/stack-decisions.md`; assunções A-001..A-013 registradas. |
