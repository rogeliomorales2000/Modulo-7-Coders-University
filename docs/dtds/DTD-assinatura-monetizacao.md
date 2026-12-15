---
title: "DTD — Assinatura & Monetização"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_ptd: "docs/ptds/PTD-assinatura-monetizacao.md"
source_prd: "docs/prds/assinatura-monetizacao/PRD-assinatura-monetizacao.md"
stakeholders: ["Produto", "Engenharia", "Financeiro", "Marketing/Growth", "Jurídico"]
---

# DTD — Assinatura & Monetização

## 1. Resumo
Este DTD detalha a implementação da capacidade de **Assinatura & Monetização** (MVP) no monorepo FitNutri (Turborepo + Bun), cobrindo: catálogo de planos, checkout via gateway (Stripe default, adapter), webhooks assinados/idempotentes, sincronização de estado em Postgres (Supabase), entitlement guard no NestJS e UI de billing no React/Vite.

Resultado técnico esperado: um usuário autenticado consegue contratar/gerenciar assinatura (mensal/anual, trial 7 dias 1x), o estado é confirmado por webhook e refletido em < 2 min, e o acesso premium é bloqueado/liberado de forma consistente por `EntitlementGuard`/`EntitlementService` (fonte de verdade: Postgres).

Escopo detalhado: CAP-001..005, RF-001..007 (Must) e base auditável para RF-008 (Should). CAP-006 (cupons/cortesias avançadas) excluído do MVP.

## 2. Referências e rastreabilidade
- **PTD fonte:** `docs/ptds/PTD-assinatura-monetizacao.md`
- **PRD fonte:** `docs/prds/assinatura-monetizacao/PRD-assinatura-monetizacao.md`
- **Stack:** `docs/stack-decisions.md` (Turborepo, Bun, React+Vite+Tailwind, NestJS, Postgres/Supabase, Supabase Storage)
- **Itens cobertos:** OT-001..006; RF-001, RF-002, RF-003, RF-004, RF-005, RF-006, RF-007, RF-008 (base); RNF-001..005; RN-001..004; UC-001..003.
- **Dependências:** D-001 (Conta/Acesso — `user_id` UUID + JWT), D-002 (gateway/credenciais Stripe test), D-003 (consumidores de entitlement).
- **Assunções (pré-preenchidas pelo Q&A):**
  - **A-001 (Assunção):** Gateway default = **Stripe** (Checkout/Subscriptions/Invoices + webhooks assinados). Domínio isolado por interface `BillingProvider` para troca futura (Pagar.me/MP).
  - **A-002 (Assunção):** Fonte de verdade = Postgres (Supabase). Enforcement por `EntitlementGuard`/`EntitlementService` no NestJS; web apenas UX.
  - **A-003 (Assunção):** Sem cupom no MVP. Upgrade/downgrade efetivo no fim do ciclo (proration desabilitada no MVP). Cancelamento no fim do período (`cancel_at_period_end=true`). Trial 7 dias, 1x por usuário.
  - **A-004 (Assunção):** Idempotência por `billing_events.provider_event_id` UNIQUE + processamento transacional. Reconciliação por job periódico.
  - **A-005 (Assunção):** Sem codebase existente; estrutura Turborepo proposta: `apps/web`, `apps/api`, `packages/shared`. Módulos NestJS: `billing`, `subscriptions`, `webhooks`, `entitlements`.
  - **A-006 (Assunção):** Sem dados de cartão no sistema (Stripe Checkout hosted/tokenized). Pix depende do gateway; habilitado por feature flag (`billing_pix_enabled`), default off no MVP até validação da conta Stripe/BR.
  - **A-007 (Assunção):** ORM em aberto. **Recomendação:** Prisma (migrations versionadas, tipagem forte, bom fit NestJS). O DTD mantém SQL/migrations portáveis; troca por Drizzle/Kysely não altera o modelo.
  - **A-008 (Assunção):** RLS por `user_id` quando usando Supabase Auth. NestJS valida JWT Supabase (JWKS/secret) e usa `service_role` **apenas** para webhooks/jobs, com auditoria e sem exposição ao client.
  - **A-009 (Assunção):** Graça de 3 dias por falha de pagamento (`past_due` mantém Pro durante `grace_period_ends_at`). Job de expiração rebaixa para Free.
  - **A-010 (Assunção):** Testes: Vitest para `packages/shared` e utilitários; Jest + Supertest para `apps/api` (NestJS padrão); Vitest + React Testing Library para `apps/web` (opcional no MVP, foco em API).

## 3. Escopo detalhado
### 3.1 Incluído (MVP)
- Schema Postgres/Supabase para billing (plans, billing_customers, subscriptions, payments, billing_events, entitlements, subscription_audit_log) + migrations + seed.
- Módulo NestJS `billing` com adapter `StripeBillingProvider`.
- Endpoints: listar planos, consultar assinatura, consultar entitlement, criar checkout, cancelar assinatura, trocar plano (fim de ciclo), webhook Stripe, admin consulta/ajuste.
- Validação de assinatura de webhook Stripe (raw body).
- Idempotência de eventos + processamento transacional + reconciliação.
- `EntitlementService` + `EntitlementGuard`/decorator para consumo por outros módulos.
- UI web: página de planos/paywall, status da assinatura, CTA checkout, cancelamento.
- Observabilidade mínima (logs estruturados, métricas contadores/latência).
- Testes unitários/integrados dos fluxos críticos.

### 3.2 Excluído / adiado
- Cupons/cortesias avançadas, afiliados, B2B, múltiplas moedas (CAP-006/NO1-NO3).
- Lógica interna de limites de treino/dieta/IA (apenas contrato de entitlement).
- Proration imediata de upgrade/downgrade (MVP: fim de ciclo) — **Questão em aberto Q-008**.
- Portal do cliente Stripe (pode ser V1; MVP usa endpoints próprios).
- Dunning avançado (V1).
- Backoffice completo (apenas endpoints admin mínimos).

## 4. Visão de implementação
### 4.1 Componentes/módulos impactados
| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo |
|---|---|---|---|
| `apps/api/src/modules/billing` | novo | Orquestração de casos de uso (checkout, cancel, change-plan, admin) | `billing.module.ts`, `billing.controller.ts`, `billing.service.ts`, `billing-admin.controller.ts` |
| `apps/api/src/modules/billing/providers` | novo | Adapter de gateway | `billing-provider.interface.ts`, `stripe-billing.provider.ts`, `billing-provider.token.ts` |
| `apps/api/src/modules/subscriptions` | novo | Persistência/consulta de assinatura e customer | `subscriptions.module.ts`, `subscriptions.repository.ts`, `subscriptions.service.ts` |
| `apps/api/src/modules/webhooks` | novo | Endpoint webhook, verificação, dispatch idempotente | `webhooks.module.ts`, `stripe-webhook.controller.ts`, `webhook.service.ts`, `webhook-event.repository.ts` |
| `apps/api/src/modules/entitlements` | novo | Cálculo e enforcement de acesso | `entitlements.module.ts`, `entitlement.service.ts`, `entitlement.guard.ts`, `entitlement.decorator.ts`, `entitlement.repository.ts` |
| `apps/api/src/modules/billing/jobs` | novo | Reconciliação e expiração de graça | `reconciliation.job.ts`, `grace-expiry.job.ts` |
| `apps/api/src/common` | novo | Auth guard JWT Supabase, roles, erros, request-id, config | `auth/*`, `errors/*`, `filters/*`, `middleware/*` |
| `apps/web/src/features/billing` | novo | UI planos/paywall/status/cancelamento | `pages/*`, `components/*`, `api/billing-client.ts`, `hooks/*` |
| `packages/shared/src/billing` | novo | Tipos/DTOs/enums compartilhados (planos, status, erros) | `types.ts`, `schemas.ts` (Zod, se adotado) |
| `supabase/migrations` | novo | DDL e RLS | `YYYYMMDDHHMMSS_create_billing_tables.sql`, `..._billing_rls.sql` |
| `supabase/seed` | novo | Planos padrão | `seed_billing_plans.sql` |

### 4.2 Diagrama de sequência/fluxo detalhado
```mermaid
sequenceDiagram
  autonumber
  participant U as Web (React)
  participant API as NestJS Billing API
  participant DB as Postgres/Supabase
  participant S as Stripe
  participant WH as POST /api/billing/webhooks/stripe

  U->>API: GET /api/billing/plans
  API->>DB: SELECT active plans
  DB-->>API: plans
  API-->>U: plans + trial eligibility

  U->>API: POST /api/billing/checkout {planCode}
  API->>API: Auth JWT -> user_id
  API->>DB: check trial eligibility + upsert billing_customer
  API->>DB: insert subscription(status='pending_checkout') + audit
  API->>S: Create Checkout Session (customer, price, metadata.user_id)
  S-->>API: session.url/id
  API->>DB: update subscription.provider_checkout_session_id
  API-->>U: {checkoutUrl}

  U->>S: Hosted Checkout (pagamento)
  S-->>WH: webhook (signed)
  WH->>WH: verify Stripe-Signature (raw body)
  WH->>DB: INSERT billing_events(provider_event_id, ...) ON CONFLICT DO NOTHING
  alt evento novo
    WH->>DB: BEGIN; lock/select subscription by provider ids
    WH->>DB: upsert subscription/payment; compute entitlement; insert audit
    WH->>DB: update billing_events processed; COMMIT
  else duplicado
    WH-->>S: 200 (idempotent no-op)
  end
  WH-->>S: 200

  U->>API: GET /api/billing/subscription
  API->>DB: select subscription + entitlement
  API-->>U: status=active/trialing, valid_until
```

## 5. Modelagem de dados detalhada
### 5.1 Schemas / estruturas
#### `plans`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK | ID interno |
| code | text | sim |  | UNIQUE | `free`, `pro_monthly`, `pro_yearly` |
| name | text | sim |  |  | Nome exibível |
| description | text | não | null |  | Descrição marketing |
| price_cents | integer | sim | 0 | >=0 | Preço em centavos BRL |
| currency | char(3) | sim | 'BRL' | = 'BRL' no MVP | Moeda |
| interval | text | não | null | in (null,'month','year') | null para free |
| trial_days | integer | não | 0 | >=0 | 7 para planos Pro elegíveis |
| is_active | boolean | sim | true |  | Exibição/compra |
| limits | jsonb | sim | '{}'::jsonb | objeto | Limites efetivos (ver abaixo) |
| provider | text | não | 'stripe' |  | Gateway |
| provider_price_id | text | não | null | unique quando não nulo | Stripe Price ID |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

`limits` (jsonb) padrão MVP (A-007/Q-004, configurável):
```json
{
  "max_active_workout_plans": 1,
  "max_active_diet_plans": 1,
  "ai_adjustments_per_month": 1,
  "history_days": 7,
  "notifications": "basic"
}
```
Pro/trial: valores altos/`null` para ilimitado conforme definição final (ex.: `ai_adjustments_per_month: 999999` ou `null` = ilimitado com fair use tratado pelo módulo IA).

#### `billing_customers`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim |  | UNIQUE, FK lógico -> auth.users.id | Dono (D-001) |
| provider | text | sim | 'stripe' |  |  |
| provider_customer_id | text | sim |  | UNIQUE(provider, provider_customer_id) | Stripe Customer |
| email | text | não | null |  | Cópia operacional mínima |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `subscriptions`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim |  | FK lógico auth.users |  |
| plan_id | uuid | sim |  | FK plans.id |  |
| provider | text | sim | 'stripe' |  |  |
| provider_subscription_id | text | não | null | UNIQUE quando não nulo | Stripe Subscription |
| provider_checkout_session_id | text | não | null | UNIQUE quando não nulo | Stripe Checkout Session |
| status | text | sim | 'pending_checkout' | enum lógico (ver 7.2) | Estado canônico |
| trial_start | timestamptz | não | null |  |  |
| trial_end | timestamptz | não | null |  |  |
| current_period_start | timestamptz | não | null |  |  |
| current_period_end | timestamptz | não | null |  |  |
| cancel_at_period_end | boolean | sim | false |  | RN-003 |
| canceled_at | timestamptz | não | null |  |  |
| grace_period_ends_at | timestamptz | não | null |  | A-009 |
| trial_used_at | timestamptz | não | null |  | Marca de elegibilidade RN-001 |
| pending_plan_id | uuid | não | null | FK plans.id | Downgrade/upgrade fim de ciclo (A-003) |
| latest_provider_event_created | timestamptz | não | null |  | Ordenação básica anti-stale |
| metadata | jsonb | sim | '{}'::jsonb |  |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `payments`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim |  |  |  |
| subscription_id | uuid | não | null | FK subscriptions.id |  |
| provider | text | sim | 'stripe' |  |  |
| provider_invoice_id | text | não | null | UNIQUE quando não nulo |  |
| provider_payment_intent_id | text | não | null | UNIQUE quando não nulo |  |
| amount_cents | integer | sim |  | >=0 |  |
| currency | char(3) | sim | 'BRL' |  |  |
| method | text | sim | 'unknown' | in ('card','pix','boleto','unknown') | Sem PAN |
| status | text | sim | 'pending' | in ('pending','succeeded','failed','refunded','expired') |  |
| failure_code | text | não | null |  | Código do gateway |
| paid_at | timestamptz | não | null |  |  |
| created_at | timestamptz | sim | now() |  |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `billing_events`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| provider | text | sim | 'stripe' |  |  |
| provider_event_id | text | sim |  | UNIQUE(provider, provider_event_id) | Idempotência (A-004) |
| type | text | sim |  |  | Ex.: `invoice.paid` |
| payload | jsonb | sim |  |  | Payload minimizado (sem segredos) |
| received_at | timestamptz | sim | now() |  |  |
| processed_at | timestamptz | não | null |  |  |
| status | text | sim | 'received' | in ('received','processed','failed','ignored') |  |
| error_message | text | não | null |  | Erro resumido |
| correlation_id | text | não | null |  | request_id |

#### `entitlements`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| user_id | uuid | sim |  | PK | 1 por usuário |
| plan_code | text | sim | 'free' |  | free/pro_monthly/pro_yearly |
| status | text | sim | 'free' | in ('free','trialing','active','grace','expired') | Estado efetivo |
| effective_limits | jsonb | sim | '{}'::jsonb |  | Limites resolvidos |
| valid_until | timestamptz | não | null |  | Fim do acesso |
| source_subscription_id | uuid | não | null | FK subscriptions.id |  |
| updated_at | timestamptz | sim | now() |  |  |

#### `subscription_audit_log`
| Campo | Tipo | Obrig. | Default | Restrições | Descrição |
|---|---|---:|---|---|---|
| id | uuid | sim | gen_random_uuid() | PK |  |
| user_id | uuid | sim |  |  | Dono da assinatura |
| subscription_id | uuid | não | null | FK subscriptions.id |  |
| actor_type | text | sim |  | in ('user','admin','system','webhook') |  |
| actor_id | text | não | null |  | user_id/admin_id/system |
| action | text | sim |  |  | ex.: `checkout_created`, `status_changed` |
| before_state | jsonb | não | null |  |  |
| after_state | jsonb | não | null |  |  |
| reason | text | não | null |  | obrigatório para admin |
| correlation_id | text | não | null |  | request/event id |
| created_at | timestamptz | sim | now() |  |  |

### 5.2 Índices, constraints e relacionamentos
- `plans_code_key` UNIQUE (`code`).
- `billing_customers_user_id_key` UNIQUE (`user_id`).
- `billing_customers_provider_customer_key` UNIQUE (`provider`,`provider_customer_id`).
- `subscriptions_provider_subscription_id_key` UNIQUE (`provider_subscription_id`) WHERE `provider_subscription_id IS NOT NULL`.
- `subscriptions_provider_checkout_session_key` UNIQUE (`provider_checkout_session_id`) WHERE `provider_checkout_session_id IS NOT NULL`.
- `billing_events_provider_event_key` UNIQUE (`provider`,`provider_event_id`) (idempotência RF-006).
- `payments_provider_invoice_key` UNIQUE (`provider_invoice_id`) WHERE `provider_invoice_id IS NOT NULL`.
- `payments_provider_pi_key` UNIQUE (`provider_payment_intent_id`) WHERE `provider_payment_intent_id IS NOT NULL`.
- Índice parcial "assinatura vigente": `CREATE UNIQUE INDEX subscriptions_one_current_per_user_idx ON subscriptions(user_id) WHERE status IN ('pending_checkout','incomplete','trialing','active','past_due');`
- Índices de consulta: `subscriptions(user_id, created_at desc)`, `subscriptions(status, current_period_end)`, `subscriptions(status, grace_period_ends_at)`, `payments(subscription_id)`, `billing_events(status, received_at)`, `subscription_audit_log(subscription_id, created_at desc)`.
- FKs internas: `subscriptions.plan_id -> plans.id`, `subscriptions.pending_plan_id -> plans.id`, `payments.subscription_id -> subscriptions.id`, `entitlements.source_subscription_id -> subscriptions.id`, `subscription_audit_log.subscription_id -> subscriptions.id`.
- `user_id` é FK lógica para auth Supabase (`auth.users.id`) quando o schema auth estiver presente; em migrations locais sem auth schema, manter como UUID + constraint de aplicação (**Assunção A-005**).

### 5.3 Migração de dados
| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_create_billing_tables` | Cria enums lógicos (checks), tabelas, índices, triggers `updated_at` | SQL aditivo | `DROP TABLE` em dev apenas; prod: rollback via app/flag (não dropar) | Baixo |
| `0002_seed_billing_plans` | Insere planos free/pro_monthly/pro_yearly (preço placeholder) | UPSERT por `code` | DELETE seed (dev) | Baixo |
| `0003_billing_rls_policies` | Habilita RLS e policies por `user_id` | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + policies | `DISABLE RLS`/drop policies (dev) | Médio (acesso) |
| `0004_billing_reconciliation_indexes` | Índices para jobs (se necessário) | CREATE INDEX CONCURRENTLY (fora de transação) | DROP INDEX | Baixo |

Compatibilidade: expand-only. Mudanças futuras em `limits`/`metadata` são aditivas (jsonb). Não armazenar PAN (RNF-001).

## 6. Contratos de interface detalhados
### 6.1 APIs/endpoints
Convenções:
- Base: `/api` (NestJS global prefix).
- Auth: `Authorization: Bearer <supabase_jwt>`; backend extrai `sub` = `user_id`.
- Erros (envelope padrão):
```json
{
  "error": {
    "code": "PAYWALL_REQUIRED",
    "message": "Recurso disponível no plano Pro.",
    "details": {"feature": "ai_adjustment", "limit": 1},
    "requestId": "req_..."
  }
}
```
- IDs são UUIDs. Datas ISO-8601 UTC.

#### `GET /api/billing/plans`
- **Objetivo:** Listar planos ativos e elegibilidade de trial.
- **Auth:** opcional (público); se autenticado, calcula `trialEligible`.
- **Request:** sem body.
- **Response 200:**
```json
{
  "plans": [
    {
      "code": "pro_monthly",
      "name": "Pro Mensal",
      "priceCents": 4990,
      "currency": "BRL",
      "interval": "month",
      "trialDays": 7,
      "isActive": true,
      "limits": {"max_active_workout_plans": null, "ai_adjustments_per_month": null}
    }
  ],
  "trialEligible": true
}
```
- **Erros:**
| Código/erro | Condição | HTTP | Retry? |
|---|---|---:|---|
| `INTERNAL_ERROR` | falha inesperada | 500 | sim |

#### `GET /api/billing/subscription`
- **Objetivo:** Retornar assinatura atual do usuário.
- **Auth:** user JWT.
- **Response 200:**
```json
{
  "subscription": {
    "id": "uuid",
    "planCode": "pro_monthly",
    "status": "active",
    "trialEnd": null,
    "currentPeriodStart": "2026-12-15T00:00:00Z",
    "currentPeriodEnd": "2027-01-15T00:00:00Z",
    "cancelAtPeriodEnd": false,
    "gracePeriodEndsAt": null,
    "pendingPlanCode": null
  }
}
```
Quando não houver assinatura: `{"subscription": null, "effectivePlanCode": "free"}`.
- **Erros:** `UNAUTHORIZED` (401), `INTERNAL_ERROR` (500).

#### `GET /api/billing/entitlement`
- **Objetivo:** Retornar entitlement efetivo (consumo por web/outros módulos via BFF).
- **Auth:** user JWT.
- **Response 200:**
```json
{
  "entitlement": {
    "planCode": "pro_monthly",
    "status": "active",
    "effectiveLimits": {"max_active_workout_plans": null, "ai_adjustments_per_month": null},
    "validUntil": "2027-01-15T00:00:00Z",
    "source": "subscription"
  }
}
```
- **Erros:** `UNAUTHORIZED` (401).

#### `POST /api/billing/checkout`
- **Objetivo:** Criar sessão de checkout no gateway (RF-001/003).
- **Auth:** user JWT.
- **Request:**
```json
{
  "planCode": "pro_monthly",
  "successUrl": "https://app.fitnutri.ai/billing/success?session_id={CHECKOUT_SESSION_ID}",
  "cancelUrl": "https://app.fitnutri.ai/billing/cancel"
}
```
- **Validações:** `planCode` existe/ativo/não free; URLs pertencem a allowlist de origem; trial elegível se plano com trial.
- **Response 200:**
```json
{
  "checkoutUrl": "https://checkout.stripe.com/c/pay/cs_test_...",
  "sessionId": "cs_test_...",
  "provider": "stripe"
}
```
- **Erros:**
| Código/erro | Condição | HTTP | Retry? |
|---|---|---:|---|
| `PLAN_NOT_FOUND` | plano inválido/inativo | 404 | não |
| `TRIAL_NOT_ELIGIBLE` | já usou trial (RN-001) | 409 | não |
| `CHECKOUT_ALREADY_PENDING` | sessão pendente recente (idempotência) | 409 | sim após expirar |
| `BILLING_PROVIDER_ERROR` | falha Stripe | 502 | sim |
| `INVALID_RETURN_URL` | URL fora da allowlist | 400 | não |

#### `POST /api/billing/subscription/cancel`
- **Objetivo:** Cancelar no fim do período (RF-005/RN-003).
- **Auth:** user JWT.
- **Request:**
```json
{ "reason": "too_expensive" }
```
`reason` opcional para user, armazenado se presente.
- **Response 200:**
```json
{
  "subscription": {
    "id": "uuid",
    "status": "active",
    "cancelAtPeriodEnd": true,
    "currentPeriodEnd": "2027-01-15T00:00:00Z",
    "validUntil": "2027-01-15T00:00:00Z"
  }
}
```
- **Erros:** `SUBSCRIPTION_NOT_FOUND` (404), `SUBSCRIPTION_NOT_CANCELABLE` (409), `BILLING_PROVIDER_ERROR` (502).

#### `POST /api/billing/subscription/change-plan`
- **Objetivo:** Trocar plano (MVP: efetiva no fim do ciclo, A-003).
- **Auth:** user JWT.
- **Request:**
```json
{ "newPlanCode": "pro_yearly" }
```
- **Response 200:**
```json
{
  "subscription": {
    "id": "uuid",
    "planCode": "pro_monthly",
    "pendingPlanCode": "pro_yearly",
    "effectiveAt": "2027-01-15T00:00:00Z",
    "mode": "end_of_cycle"
  }
}
```
- **Erros:** `PLAN_NOT_FOUND` (404), `SUBSCRIPTION_NOT_FOUND` (404), `INVALID_PLAN_CHANGE` (400/409), `BILLING_PROVIDER_ERROR` (502).

#### `POST /api/billing/webhooks/stripe`
- **Objetivo:** Receber eventos Stripe (RF-006).
- **Auth:** assinatura `Stripe-Signature` (não JWT). Requer **raw body**.
- **Request:** payload Stripe (raw) + header `Stripe-Signature`.
- **Response 200:** `{"received": true}` (após persistência do evento; processamento pode ser inline síncrono curto ou assíncrono interno com evento já durável).
- **Erros:**
| Código/erro | Condição | HTTP | Retry? |
|---|---|---:|---|
| `INVALID_WEBHOOK_SIGNATURE` | assinatura inválida | 400 | não (Stripe não deve repetir por assinatura errada, mas tratar como inválido) |
| `WEBHOOK_PERSISTENCE_ERROR` | falha DB antes de ack | 500 | sim (Stripe retry) |
| `WEBHOOK_PROCESSING_ERROR` | falha após persistência (estratégia ver 7.1) | 200/500 conforme política | sim se 500 |

**Política:** se o evento foi persistido em `billing_events` mas falhou no processamento, responder **500** para permitir retry do Stripe (o handler é idempotente e marcará retry), **ou** responder 200 e depender do job de reconciliação/worker. **Decisão DTD (MVP):** persistir + processar na mesma request; em falha de processamento transacional fazer rollback e retornar 500 (Stripe retenta). O insert do evento deve ocorrer na mesma transação do processamento para simplificar; se já existir (unique), retornar 200.

#### `GET /api/admin/billing/subscriptions`
- **Objetivo:** Consulta operacional (RF-008).
- **Auth:** admin role.
- **Query:** `userId?`, `status?`, `page`, `pageSize`.
- **Response 200:** lista paginada com assinatura, plano, usuário, última atualização.
- **Erros:** `FORBIDDEN` (403).

#### `POST /api/admin/billing/subscriptions/:id/adjust`
- **Objetivo:** Ajuste manual auditado (RF-008).
- **Auth:** admin role.
- **Request:**
```json
{ "action": "grant_pro|revoke|set_status|cancel_immediately", "reason": "suporte ticket #123", "effectiveAt": null }
```
- **Regras:** `reason` obrigatório; gravar before/after em `subscription_audit_log`; refletir entitlement.
- **Response 200:** assinatura/entitlement atualizado.
- **Erros:** `FORBIDDEN` (403), `INVALID_ACTION` (400), `REASON_REQUIRED` (400), `SUBSCRIPTION_NOT_FOUND` (404).

### 6.2 Eventos/mensagens (se aplicável)
#### `checkout.session.completed` (Stripe -> Webhook)
- **Payload mínimo usado:** `id`, `customer`, `subscription`, `metadata.user_id`, `metadata.plan_code`, `mode`.
- **Ação:** vincular `provider_subscription_id`/customer à assinatura local pending; marcar checkout concluído (aguarda `subscription.updated/invoice.paid` para ativar).

#### `customer.subscription.created|updated|deleted` (Stripe -> Webhook)
- **Payload mínimo:** `id`, `customer`, `status`, `current_period_start/end`, `cancel_at_period_end`, `trial_start/end`, `items[].price.id`, `metadata.user_id`.
- **Idempotência/dedup:** `billing_events.provider_event_id` unique; ignorar se `event.created` < `latest_provider_event_created` aplicado (stale guard).
- **Ação:** upsert de status/períodos/plano; recalcular entitlement; registrar audit.

#### `invoice.paid` (Stripe -> Webhook)
- **Payload mínimo:** `id`, `customer`, `subscription`, `amount_paid`, `currency`, `payment_intent`, `payment_method_types`, `status`.
- **Ação:** registrar pagamento `succeeded`; garantir assinatura `active/trialing`; renovar período; limpar `grace_period_ends_at`; atualizar entitlement.

#### `invoice.payment_failed` (Stripe -> Webhook)
- **Payload mínimo:** `id`, `customer`, `subscription`, `amount_due`, `next_payment_attempt`.
- **Ação:** registrar pagamento `failed`; mover assinatura para `past_due` se estava ativa; set `grace_period_ends_at = now() + interval '3 days'` quando ainda não definido (A-009); manter entitlement Pro até graça expirar.

#### `billing.subscription.changed` (interno, opcional)
- **Payload:** `{ userId, subscriptionId, oldStatus, newStatus, planCode, occurredAt }`.
- **Produtor:** `BillingService` após commit.
- **Consumidor:** notificação (futuro), invalidação de cache.
- **Garantia:** at-least-once; MVP pode ser in-process event emitter (Nest EventEmitter) + log; outbox table fica como evolução (**Assunção**).

### 6.3 Interfaces internas (assinaturas)
```ts
// apps/api/src/modules/billing/providers/billing-provider.interface.ts
export interface BillingProvider {
  createCustomer(input: { userId: string; email?: string }): Promise<{ providerCustomerId: string }>;
  createCheckoutSession(input: {
    userId: string;
    customerId: string;
    planCode: 'pro_monthly' | 'pro_yearly';
    providerPriceId: string;
    trialDays?: number;
    successUrl: string;
    cancelUrl: string;
    idempotencyKey: string;
  }): Promise<{ checkoutUrl: string; sessionId: string }>;
  cancelSubscription(input: { providerSubscriptionId: string; atPeriodEnd: boolean }): Promise<void>;
  changeSubscriptionPlan(input: { providerSubscriptionId: string; newProviderPriceId: string; atPeriodEnd: boolean }): Promise<void>;
  getSubscription(input: { providerSubscriptionId: string }): Promise<ProviderSubscriptionSnapshot>;
  verifyAndParseWebhook(input: { rawBody: Buffer; signature: string }): ProviderEvent;
}

// apps/api/src/modules/entitlements/entitlement.service.ts
export interface EntitlementService {
  getEffectiveEntitlement(userId: string): Promise<Entitlement>;
  checkAccess(userId: string, feature: FeatureKey, context?: UsageContext): Promise<AccessDecision>; // throws PaywallRequiredError
  recomputeAndPersist(userId: string, tx?: DbTx): Promise<Entitlement>;
}
```

## 7. Lógica detalhada e algoritmos
### 7.1 Processamento de webhook (idempotente, transacional)
- **Entrada:** `rawBody`, `stripe-signature`, `requestId`.
- **Saída:** `{ received: true }` ou erro.
- **Passos (pseudocódigo):**
```text
1. event = stripeProvider.verifyAndParseWebhook(rawBody, signature) // valida assinatura; lança INVALID_WEBHOOK_SIGNATURE
2. BEGIN TRANSACTION
3. inserted = INSERT INTO billing_events(provider, provider_event_id, type, payload, status, correlation_id)
             VALUES ('stripe', event.id, event.type, event.minPayload, 'received', requestId)
             ON CONFLICT (provider, provider_event_id) DO NOTHING
             RETURNING id
4. IF inserted is empty THEN
     COMMIT; RETURN 200 {received:true, deduped:true}
5. handler = resolveHandler(event.type) // map event -> handler
6. IF handler is null THEN
     UPDATE billing_events SET status='ignored', processed_at=now() WHERE id=inserted.id
     COMMIT; RETURN 200
7. context = loadContextByProviderIds(event) // customer/subscription/invoice ids; FOR UPDATE when row exists
8. IF context.subscription exists AND context.subscription.latest_provider_event_created > event.createdAt THEN
     UPDATE billing_events SET status='ignored', processed_at=now(), error_message='stale_event'
     COMMIT; RETURN 200
9. applyDomainMutation(context, event) // upsert subscription/payment, set grace/cancel/periods
10. entitlement = recomputeEntitlement(context.userId) // regra RN-001..004
11. upsert entitlements row for user
12. insert subscription_audit_log(action='webhook_applied', actor_type='webhook', actor_id=event.id, before/after)
13. UPDATE billing_events SET status='processed', processed_at=now() WHERE id=inserted.id
14. COMMIT
15. emit internal event billing.subscription.changed (best-effort, pós-commit)
```
- **Invariantes:** nunca aplicar o mesmo `provider_event_id` duas vezes; estado final deriva de assinatura vigente + regras locais.
- **Concorrência:** transação serializa por linha de assinatura (`SELECT ... FOR UPDATE`); unique constraint protege dedup.

### 7.2 Máquina de estados da assinatura (canônica)
Estados: `pending_checkout`, `incomplete`, `trialing`, `active`, `past_due`, `canceled`, `expired`.

Transições principais:
- `pending_checkout -> incomplete|trialing|active` (checkout/session/subscription updated).
- `trialing -> active` (invoice.paid após trial) | `trialing -> past_due/canceled` (falha/cancelamento).
- `active -> past_due` (invoice.payment_failed) | `active -> active` (renovação) | `active -> canceled` (fim de período após cancel_at_period_end) | `active -> expired`.
- `past_due -> active` (invoice.paid dentro da graça) | `past_due -> canceled/expired` (graça expirada/job ou subscription.deleted).
- `canceled/expired` são terminais para a assinatura; novo checkout cria nova assinatura.

Mapeamento Stripe -> canônico:
- `trialing` -> `trialing`
- `active` -> `active`
- `past_due`/`unpaid` -> `past_due`
- `canceled` -> `canceled`
- `incomplete` -> `incomplete`
- `incomplete_expired` -> `expired`

### 7.3 Cálculo de entitlement efetivo
- **Entrada:** `userId`.
- **Saída:** `Entitlement`.
- **Passos:**
```text
1. sub = find current subscription for user (priority: trialing/active/past_due/pending_checkout most recent)
2. IF no sub THEN return FREE default limits
3. now = clock.now()
4. IF sub.status in ('active','trialing') AND (sub.current_period_end is null OR sub.current_period_end > now)
     THEN effective = PRO (plan limits), validUntil=sub.current_period_end
5. ELSE IF sub.status == 'past_due' AND sub.grace_period_ends_at != null AND sub.grace_period_ends_at > now
     THEN effective = PRO_GRACE (plan limits), validUntil=sub.grace_period_ends_at  // A-009
6. ELSE IF sub.cancel_at_period_end == true AND sub.current_period_end > now
     THEN effective = PRO (até fim do ciclo) // RN-003
7. ELSE effective = FREE
8. limits = (effective is PRO/GRACE) ? plan.limits : freePlan.limits
9. persist entitlements row (upsert user_id)
10. return entitlement
```
- **Invariantes:** backend é autoridade (A-002). Falha segura: se estado inconsistente, retornar Free e logar erro (não conceder Pro indevido).

### 7.4 Checkout (elegibilidade de trial e idempotência)
```text
1. validate user auth and planCode (must be paid/active)
2. if plan.trialDays > 0:
     trialUsed = exists subscription where user_id=? and (trial_used_at is not null OR status in trialed states)
     if trialUsed -> throw TRIAL_NOT_ELIGIBLE (RN-001)
3. customer = getOrCreate billing_customers (Stripe customer create if missing)
4. find recent pending checkout for same user+plan within 15 min; if has open session return it (idempotency)
5. create local subscription row status='pending_checkout', plan_id, trial_used_at=now() if trial
6. call Stripe createCheckoutSession with metadata {user_id, subscription_id, plan_code}
7. save provider_checkout_session_id; audit checkout_created
8. return checkoutUrl
```

### 7.5 Cancelamento e troca de plano
- **Cancelamento:** valida assinatura ativa/trialing; chama Stripe `cancel_at_period_end=true`; atualiza local `cancel_at_period_end=true`, `canceled_at=now()` (momento da solicitação), mantém `status` até período terminar; audit. Idempotente se já cancelado no fim do ciclo.
- **Troca de plano (MVP, A-003):** não altera acesso imediato. Atualiza `pending_plan_id` local e agenda mudança no Stripe (subscription schedule/price change com proration none, efetivo no próximo ciclo) — **detalhe de implementação Stripe a confirmar no DTD de integração**; se provider não suportar modo escolhido, fallback: registrar intenção e aplicar no job de renovação. Resposta sempre indica `mode=end_of_cycle`.

### 7.6 Jobs
- **Grace expiry job (a cada 5 min):** seleciona `subscriptions` com `status='past_due' AND grace_period_ends_at < now()`; marca `expired/canceled` conforme estado provider conhecido; recomputa entitlement; audit `grace_expired`.
- **Reconciliation job (a cada 10 min):** seleciona subscriptions `pending_checkout/incomplete/past_due` sem atualização recente (>10 min) ou com evento failed; consulta Stripe por `provider_subscription_id`/session; aplica snapshot via mesmo caminho de mutação (idempotente). Também reprocessa `billing_events` com `status='received'` antigos (>5 min).

## 8. Tratamento de erros, edge cases e estados
| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| Assinatura webhook inválida | verificação Stripe falha | 400, não persiste mutação | warn `billing_webhook_invalid_signature_total` | `INVALID_WEBHOOK_SIGNATURE` |
| Webhook duplicado | unique conflict `provider_event_id` | 200 no-op | counter `billing_webhook_dedup_total` | — |
| Evento stale (fora de ordem) | `event.created < latest_provider_event_created` | ignorar, marcar ignored | counter `billing_webhook_stale_total` | — |
| Webhook antes de subscription local | sem row local | upsert por `provider_subscription_id`/metadata.user_id; cria vínculo mínimo | info + metric | — |
| DB falha na transação | exception | rollback, 500 para retry Stripe | error + `billing_webhook_processing_errors_total` | 500 |
| Pix expira | status incomplete/expired via provider | subscription `expired/incomplete`, sem Pro | info | — |
| Cartão recusado | checkout falha / invoice.payment_failed | sem ativação; se renovação, `past_due`+graça | metric | — |
| Falha cobrança renovação | `invoice.payment_failed` | `past_due`, `grace_period_ends_at=now+3d`, mantém Pro na graça | metric `billing_payment_failed_total` | — |
| Graça expirada | job | entitlement vira Free | metric `billing_grace_expired_total` | — |
| 2º trial | consulta histórico | bloqueia checkout | warn | `TRIAL_NOT_ELIGIBLE` |
| Cancelamento repetido | `cancel_at_period_end` já true | retorna estado atual (idempotente) | info | — |
| Divergência local x gateway | job reconciliação | aplica snapshot do gateway | metric `billing_reconciliation_drift_total` | — |
| Provider indisponível | timeout/5xx Stripe | erro controlado, não criar estado ativo falso | error | `BILLING_PROVIDER_ERROR` |
| Usuário sem assinatura consulta entitlement | sem row | retorna Free default | — | — |
| Admin sem reason | validação DTO | 400 | — | `REASON_REQUIRED` |

## 9. Segurança e privacidade (implementação)
- **AutN/AuthZ:**
  - Endpoints de usuário: `SupabaseJwtGuard` valida JWT (JWKS/secret do projeto Supabase), extrai `user_id=sub`.
  - Endpoints admin: `RolesGuard` exige claim/role `admin` (fonte: app_metadata/claim) — **Assunção A-008**.
  - Webhook: validação de assinatura Stripe com `rawBody` (middleware NestJS para rota específica, `bodyParser: false`).
- **Validação/sanitização:** DTOs com `class-validator` (Nest) ou Zod em boundary; allowlist de `successUrl/cancelUrl` (domínios configurados em env); `planCode` enum.
- **Dados sensíveis/PII:** nenhum PAN/CVV; não logar payload completo do webhook sem redaction; armazenar apenas campos mínimos (ids, status, valores). E-mail opcional em `billing_customers` (operacional).
- **RLS (A-008):**
  - `plans`: RLS on; policy `select` pública (ou authenticated) para planos ativos.
  - `billing_customers`, `subscriptions`, `payments`, `entitlements`, `subscription_audit_log`: RLS on; policy `select`/`insert`/`update` apenas quando `auth.uid() = user_id` (para client direto). No MVP, acesso preferencial via NestJS; client direto desabilitado para tabelas sensíveis exceto leitura de `entitlements`/`subscriptions` se necessário.
  - `billing_events`: sem acesso ao client; apenas service role.
  - NestJS usa `SUPABASE_SERVICE_ROLE_KEY` somente em `webhooks`/`jobs`/admin; operações de usuário usam contexto autenticado e checagem de `user_id`.
- **Auditoria:** toda mutação de assinatura grava `subscription_audit_log` (before/after, actor, reason, correlation_id). Admin sempre com motivo.
- **Segredos/configuração (env):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET/JWKS`, `APP_URL`, `BILLING_*` feature flags. Nunca no código.

## 10. Observabilidade (implementação)
- **Logs (JSON estruturado):** campos `timestamp`, `level`, `service=api-billing`, `requestId`, `userId`, `subscriptionId`, `providerEventId`, `action`, `result`, `latencyMs`, `errorCode`. Redigir campos sensíveis.
- **Métricas:**
  | Nome | Tipo | Labels | Uso |
  |---|---|---|---|
  | `billing_checkout_started_total` | counter | plan_code | RF-001/003 |
  | `billing_checkout_completed_total` | counter | plan_code, method | conversão |
  | `billing_webhook_received_total` | counter | type, status | RF-006 |
  | `billing_webhook_processing_latency_ms` | histogram | type | RNF-003 |
  | `billing_subscription_status_total` | gauge/counter snapshot | status | saúde |
  | `billing_entitlement_denied_total` | counter | feature, plan_code | paywall |
  | `billing_reconciliation_drift_total` | counter | kind | RNF-003 |
  | `billing_payment_failed_total` | counter | reason | RN-002 |
- **Traces/spans:** `billing.checkout.create`, `billing.webhook.verify`, `billing.webhook.process`, `billing.entitlement.compute`, `billing.reconciliation.run`.
- **Alertas:** webhook processing error rate > 1%/5min (sev2); nenhum webhook processado em 30min com checkouts ativos (sev2); latência webhook->entitlement p95 > 120s (sev2); drift de reconciliação > 0 por 15min (sev3).

## 11. Performance e capacidade
- **Metas:** checkout API p95 < 500ms (exclui Stripe); webhook ack p95 < 2s; GET entitlement p95 < 100ms (leitura indexada/materializada).
- **Estratégias:** `entitlements` materializada por `user_id` (lookup O(1)); índices nos campos de busca; cache in-memory curto (60s) no `EntitlementService` com invalidação em mutação (MVP opcional, dado volume baixo).
- **Limites/timeouts:** timeout Stripe SDK 10s; body webhook limitado (ex. 1MB); paginação admin `pageSize` max 100; rate limit em checkout (por user, ex. 10/min) e webhook (por IP/provider, defesa secundária).
- **Retries:** Stripe retenta webhooks em falha 5xx; reconciliação compensa perda. Não retry automático em erro de assinatura/validação.

## 12. Plano de mudanças (arquivos/módulos)
| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF |
|---|---|---|---|
| criar | `apps/api/src/main.ts` | Bootstrap Nest, global prefix `/api`, CORS, raw body para webhook | RF-006 |
| criar | `apps/api/src/app.module.ts` | Importa Billing/Webhooks/Entitlements/Subscriptions/Auth modules | OT-001 |
| criar | `apps/api/src/common/auth/supabase-jwt.guard.ts` | Valida JWT Supabase, injeta `userId` | D-001, A-008 |
| criar | `apps/api/src/common/auth/roles.guard.ts` | RBAC admin | RF-008 |
| criar | `apps/api/src/modules/billing/billing.module.ts` | Wiring providers/repos/services | OT-001 |
| criar | `apps/api/src/modules/billing/billing.controller.ts` | GET plans, GET subscription, POST checkout, POST cancel, POST change-plan | RF-001..005 |
| criar | `apps/api/src/modules/billing/billing-admin.controller.ts` | Endpoints admin | RF-008 |
| criar | `apps/api/src/modules/billing/billing.service.ts` | Casos de uso + auditoria | RF-001..005, RNF-004 |
| criar | `apps/api/src/modules/billing/providers/billing-provider.interface.ts` | Contrato adapter | A-001 |
| criar | `apps/api/src/modules/billing/providers/stripe-billing.provider.ts` | Implementação Stripe | RF-003, RF-006 |
| criar | `apps/api/src/modules/webhooks/stripe-webhook.controller.ts` | Endpoint raw body + verify | RF-006 |
| criar | `apps/api/src/modules/webhooks/webhook.service.ts` | Idempotência + dispatch + transação | RF-006, RNF-002 |
| criar | `apps/api/src/modules/webhooks/webhook-event.repository.ts` | Persistência billing_events | RF-006 |
| criar | `apps/api/src/modules/subscriptions/subscriptions.repository.ts` | CRUD/queries subscriptions/customers | RF-004..006 |
| criar | `apps/api/src/modules/entitlements/entitlement.service.ts` | Cálculo entitlement (RN-001..004) | RF-007, RN-002 |
| criar | `apps/api/src/modules/entitlements/entitlement.guard.ts` | Guard/decorator por feature | RF-002, RF-007 |
| criar | `apps/api/src/modules/billing/jobs/reconciliation.job.ts` | Reconciliação Stripe | RNF-003 |
| criar | `apps/api/src/modules/billing/jobs/grace-expiry.job.ts` | Expira graça (A-009) | RN-002 |
| criar | `packages/shared/src/billing/types.ts` | Enums/DTOs compartilhados | OT-003 |
| criar | `packages/shared/src/billing/schemas.ts` | Zod schemas (opcional) | validação |
| criar | `apps/web/src/features/billing/api/billing-client.ts` | Client HTTP tipado | RF-001..005 |
| criar | `apps/web/src/features/billing/pages/PlansPage.tsx` | Lista planos/CTA | RF-001, RF-002 |
| criar | `apps/web/src/features/billing/pages/BillingStatusPage.tsx` | Status/cancelar | RF-005 |
| criar | `apps/web/src/features/billing/components/PaywallBanner.tsx` | Paywall UX | RF-002 |
| criar | `supabase/migrations/202612150001_create_billing_tables.sql` | DDL tabelas/índices | RF-001..008 |
| criar | `supabase/migrations/202612150002_billing_rls.sql` | RLS/policies | A-008, RNF-001 |
| criar | `supabase/seed/202612150003_seed_billing_plans.sql` | Seed planos | RF-001 |
| criar | `apps/api/test/billing/*.spec.ts` | Testes Jest/Supertest | seção 13 |

## 13. Plano de testes
### 13.1 Unitários
| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| `mapStripeStatus_maps_unpaid_to_past_due` | mapeamento status | `unpaid` | `past_due` |
| `isTrialEligible_false_when_trial_used` | RN-001 | user com `trial_used_at` | false / erro |
| `computeEntitlement_active_within_period` | RN-002/RN-004 | sub active, period_end futuro | Pro, limites Pro |
| `computeEntitlement_past_due_within_grace` | A-009 | past_due, grace_end futuro | Pro (grace) |
| `computeEntitlement_past_due_after_grace` | A-009 | past_due, grace_end passado | Free |
| `computeEntitlement_cancel_at_period_end` | RN-003 | active + cancel_at_period_end + period_end futuro | Pro até validUntil |
| `webhookHandler_is_idempotent_same_event_id` | RNF-002 | mesmo `provider_event_id` 2x | 1ª aplica, 2ª no-op |
| `webhookHandler_ignores_stale_event` | RT-003 | event.created antigo | ignored, sem downgrade |
| `changePlan_sets_pending_plan` | A-003 | active + newPlan | `pending_plan_id` set, acesso atual mantido |

### 13.2 Integração/contrato
| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| checkout cria sessão | API+DB+Stripe mock | POST /checkout plano mensal | 200 checkoutUrl; subscription pending_checkout; audit |
| checkout bloqueia 2º trial | API+DB | user já trialado | 409 `TRIAL_NOT_ELIGIBLE` |
| webhook signature inválida | Webhook+Stripe provider | assinatura errada | 400, nenhuma mutação |
| webhook invoice.paid ativa | Webhook+DB | evento novo | subscription active, payment succeeded, entitlement pro, event processed |
| webhook duplicado | Webhook+DB | mesmo event_id 2x | 2ª 200 deduped; 1 entitlement |
| payment_failed inicia graça | Webhook+DB | active + invoice.payment_failed | past_due, grace 3 dias, entitlement ainda pro |
| grace job expira | Job+DB | past_due grace vencida | status expired/canceled, entitlement free |
| cancel mantém acesso | API+DB+Stripe mock | POST cancel | cancel_at_period_end true, acesso até period_end |
| admin adjust exige reason | API+DB | adjust sem reason | 400 `REASON_REQUIRED` |
| admin adjust audita | API+DB | adjust com reason | audit_log before/after gravado |

### 13.3 E2E / aceite técnico
- [ ] UC-001: usuário cria checkout em Stripe test mode e, após webhook, `GET /billing/subscription` retorna `active/trialing` e `GET /billing/entitlement` retorna Pro.
- [ ] UC-002: simulação `invoice.payment_failed` no Stripe test coloca assinatura em `past_due` com graça; após expiração/job, entitlement cai para Free.
- [ ] UC-003: cancelamento mantém Pro até `current_period_end` e depois vira Free.
- [ ] Ação premium negada para Free com payload `PAYWALL_REQUIRED`.
- [ ] Nenhum campo PAN/CVV em DB/logs (busca automatizada em migrations e fixtures).
- [ ] Replay do mesmo webhook não duplica payment/ativação.

## 14. Rollout, migração e rollback
- **Pré-requisitos:** projeto Supabase criado; Stripe test mode com Products/Prices (monthly/yearly BRL); chaves de env configuradas; webhook endpoint registrado no Stripe.
- **Passos de deploy:**
  1. Aplicar migrations `0001..0004` em staging.
  2. Rodar seed de planos e preencher `provider_price_id` com IDs Stripe do ambiente.
  3. Deploy `apps/api` com `billing_enabled=true`, `billing_paywall_enforced=false`.
  4. Configurar webhook Stripe para `/api/billing/webhooks/stripe` (eventos: checkout.session.completed, customer.subscription.*, invoice.*).
  5. Testar E2E em staging (Stripe test).
  6. Habilitar `billing_paywall_enforced=true` gradualmente.
- **Feature flags/config:** `BILLING_ENABLED`, `BILLING_PAYWALL_ENFORCED`, `BILLING_PIX_ENABLED`, `BILLING_GRACE_DAYS` (default 3), `BILLING_RECONCILIATION_ENABLED`.
- **Backfill/migração:** sem dados legados. Em caso de import futuro, criar `billing_customers` e subscriptions por script idempotente.
- **Critério de sucesso pós-deploy:** webhooks processados sem erro > 99%; latência webhook->entitlement < 2 min p95; 0 duplicidades (constraint); checkouts concluídos refletem status correto.
- **Rollback:** set `BILLING_PAYWALL_ENFORCED=false` (fallback acesso Free/aberto conforme regra de produto); manter webhooks ativos para consistência; reverter app para versão anterior. Não dropar tabelas; migrations aditivas.

## 15. Riscos e mitigação
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Gateway definitivo diferente de Stripe (Q-001) | Médio | Média | `BillingProvider` adapter; modelo canônico interno; mapear apenas no provider |
| RT-002 | Pix no Stripe BR com limitações (A-006) | Alto | Média | Flag `BILLING_PIX_ENABLED`; fallback cartão; avaliar provider BR no adapter |
| RT-003 | Webhooks fora de ordem/atrasados | Alto | Média | Idempotência, upsert, stale guard por `event.created`, reconciliação |
| RT-004 | Divergência front/back no acesso | Médio | Baixa | Backend autoridade; guard no NestJS; web só UX |
| RT-005 | ORM não definido (A-007) | Médio | Alta | Recomendação Prisma; SQL portável; repositórios isolam acesso |
| RT-006 | Regras legais/reembolso (Q-002) | Médio | Média | Parametrizar política; auditoria; textos fora do código |
| RT-007 | Limites Free/Pro finais indefinidos (Q-004) | Médio | Média | `plans.limits` jsonb/config seed; sem hardcode |
| RT-008 | Dependência de Conta/Acesso (D-001) | Alto | Média | Contrato mínimo `user_id` UUID + JWT; mock auth em dev/test |
| RT-009 | Raw body mal configurado quebra assinatura webhook | Alto | Média | Teste de integração dedicado; middleware por rota; healthcheck de webhook |
| RT-010 | Dupla assinatura vigente por race | Médio | Baixa | Índice parcial unique por user + transação + checagem |

## 16. Questões em aberto
- **Q-001 (PRD):** Gateway definitivo e taxas (Stripe/Pagar.me/MP)? Confirma Pix recorrente e custos.
- **Q-002 (PRD):** Política de reembolso/cancelamento e textos legais (arrependimento, imediato vs fim de ciclo).
- **Q-003 (PRD):** Valores de preço mensal/anual e oferta de lançamento.
- **Q-004 (PRD):** Limites exatos Free/Pro (números finais) para `plans.limits`.
- **Q-005:** ORM final (Prisma recomendado; alternativa Drizzle/Kysely).
- **Q-006:** Estratégia final de auth (JWT Supabase validado no NestJS + RLS complementar; ou acesso direto via Supabase). DTD assume JWT no NestJS + RLS defensiva.
- **Q-007:** Canal de notificação de cobrança no MVP (e-mail transacional, in-app, ambos).
- **Q-008:** Upgrade/downgrade: proration imediata ou fim de ciclo; crédito proporcional. MVP assume fim de ciclo.
- **Q-009:** Retenção/expurgo LGPD para dados de billing/auditoria.
- **Q-010:** Deploy/CI/CD e gestão de segredos por ambiente (Stripe keys/webhook secret).
- **Q-011:** Modelo de "usuário" local: espelhar `auth.users` em tabela `public.users` ou referenciar apenas UUID? Impacta FKs.
- **Q-012:** Como módulos Treino/Dieta/IA reportam consumo (para limites como "1 reajuste IA/mês") — contador por feature/evento fora deste DTD.

## 17. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial do DTD a partir do PTD, PRD e stack-decisions; premissas A-001..A-010 aplicadas |