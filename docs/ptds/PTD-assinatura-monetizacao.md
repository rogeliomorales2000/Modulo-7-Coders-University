---
title: "PTD — Assinatura & Monetização"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_prd: "docs/prds/assinatura-monetizacao/PRD-assinatura-monetizacao.md"
stakeholders: ["Produto", "Engenharia", "Financeiro", "Marketing/Growth", "Jurídico"]
---

# PTD — Assinatura & Monetização

## 1. Resumo técnico
Este PTD define o desenho técnico para a capacidade de **Assinatura & Monetização** do FitNutri AI. A solução implementa catálogo de planos, paywall/entitlements, checkout e cobrança recorrente via **Stripe (default, com adapter)**, sincronização de estado por **webhooks assinados e idempotentes**, e autogestão de assinatura (status/cancelamento/troca). 

A **fonte de verdade** do estado de assinatura/entitlement é o **PostgreSQL (Supabase)**. O acesso a funcionalidades premium é aplicado de forma consistente por **guards/middleware no NestJS** (`apps/api`) e por checagens de UI no `apps/web` (apenas UX; enforcement real no backend). Dados sensíveis de cartão **nunca** transitam ou são armazenados no sistema (PCI delegada ao gateway via tokenização/hosted checkout).

Escopo técnico MVP: CAP-001..005, RF-001..007 (Must) e base para RF-008 (Should). Cupons/cortesias avançadas (CAP-006) ficam fora do MVP.

## 2. Contexto e referências
- **PRD fonte:** `docs/prds/assinatura-monetizacao/PRD-assinatura-monetizacao.md` (v0.1, 2026-12-15)
- **Stack padrão:** `docs/stack-decisions.md` (Turborepo, Bun, React+Vite+Tailwind, NestJS, Postgres/Supabase, Supabase Storage)
- **Requisitos relacionados:** RF-001, RF-002, RF-003, RF-004, RF-005, RF-006, RF-007, RF-008, RNF-001..005, RN-001..004, UC-001..003
- **Dependências de produto/integração:** D-001 (PRD Conta/Acesso & Perfis — identidade `user_id`), D-002 (gateway/contrato), D-003 (consumo de entitlements por treino/dieta/IA)
- **Restrições/decisões pré-existentes:**
  - BRL, Pix + cartão (PRD 8.3).
  - Sem armazenar PAN; tokenização no gateway (PRD 8.3, RNF-001).
  - Monorepo Turborepo + Bun; web React/Vite/Tailwind; api NestJS; Postgres Supabase (stack-decisions).
- **Pressupostos técnicos (Assunções):**
  - **A-001 (Assunção):** Gateway default = **Stripe** (Billing/Checkout/PaymentIntents + webhooks assinados). Uma camada `BillingProvider` (adapter) isola o domínio para troca futura (ex.: Pagar.me/MP), conforme D-002/Q-001.
  - **A-002 (Assunção):** Fonte de verdade = tabelas `plans`, `subscriptions`, `payments/invoices`, `entitlements`, `billing_events` no Postgres. Acesso gated por `EntitlementGuard`/middleware no NestJS; web faz apenas gating de UX.
  - **A-003 (Assunção):** Trial 7 dias, 1x por usuário (conforme PRD RF-001/RN-001). Detalhes não especificados: sem cupom no MVP (CAP-006 V2); upgrade/downgrade aplicados no ciclo seguinte por padrão (conservador) salvo confirmação; cancelamento mantém acesso até fim do período (RN-003).
  - **A-004 (Assunção):** Webhooks idempotentes via tabela `billing_events` (unique por `provider_event_id`), processamento transacional, retries seguros e job de reconciliação básica.
  - **A-005 (Assunção):** Integração com Conta/Acesso & Perfis por `user_id` (UUID) proveniente do auth (Supabase Auth/JWT). Não há codebase existente; estrutura proposta é convenção a confirmar.
  - **A-006 (Assunção):** Sem dados de cartão no sistema; uso de Stripe Checkout/Elements (hosted/tokenized). Pix via meio suportado pelo gateway/integração local quando habilitado; detalhes de oferta Pix dependem de Q-001.
  - **A-007 (Assunção):** Limites Free do PRD (1 plano ativo treino/dieta, 1 reajuste IA/mês, histórico 7 dias, notificações básicas) são consumidos por outras capacidades; este PTD expõe o "contrato de entitlement" e não implementa a lógica interna de treino/dieta/IA.
  - **A-008 (Assunção):** Moeda BRL. Preços são configuração (seed/config), não hardcoded (Q-003).
  - **A-009 (Assunção):** Período de graça por falha de pagamento = até 3 dias (RN-002). Após isso, status `past_due` aplica limites Free.
  - **A-010 (Assunção):** ORM/query layer em aberto (stack-decisions). PTD assume camada de repositório; DTD definirá escolha (Prisma/Drizzle/Kysely/Supabase SQL).

## 3. Objetivos técnicos e não-objetivos
### 3.1 Objetivos técnicos
- **OT-001 (RF-001, RF-003, RN-001):** Implementar catálogo de planos configurável e fluxo de checkout/assinatura (mensal/anual, trial elegível 1x) com Pix/cartão via gateway.
- **OT-002 (RF-004, RF-006, RNF-002/003):** Sincronizar estado de cobrança/assinatura por webhooks assinados, idempotentes, com atualização consistente (< 2 min, meta RNF-003).
- **OT-003 (RF-007, RN-002, RN-004):** Expor serviço/API de entitlement único para decisão de acesso (free/trial/pro) consumível por todas as capacidades.
- **OT-004 (RF-002, RF-005, RN-003):** Implementar paywall (bloqueio + oferta) e autogestão (status/cancelamento) com aplicação correta das regras de ciclo.
- **OT-005 (RF-008, RNF-004):** Garantir auditoria de mudanças de assinatura (incluindo ações manuais admin).
- **OT-006 (RNF-001):** Garantir ausência de dados sensíveis de cartão no boundary do sistema.

### 3.2 Não-objetivos
- **NOT-001:** Cupons/cortesias avançadas, afiliados, B2B, múltiplas moedas (PRD NO1-NO3, CAP-006 V2).
- **NOT-002:** Implementar lógica interna de limites de treino/dieta/IA (apenas expor/consumir entitlement).
- **NOT-003:** Armazenar/processar PAN ou implementar fluxo PCI próprio.
- **NOT-004:** Definir preços finais/termos legais (Q-002/Q-003) — tratados como configuração/conteúdo.

## 4. Arquitetura da solução
### 4.1 Visão geral
Abordagem **monólito modular** no `apps/api` (NestJS), com módulo `billing` isolado por fronteira de domínio e um **adapter de gateway** (`BillingProvider`). Comunicação síncrona (REST) para ações do usuário; **assíncrona orientada a eventos** para confirmação de pagamento via webhooks do gateway. Estado persistido em Postgres (Supabase) como fonte de verdade.

Justificativa:
- Alinha à stack padrão (NestJS + Postgres/Supabase) e ao estágio MVP (sem codebase prévio).
- Adapter reduz lock-in (A-001) e localiza impacto de Q-001.
- Webhooks + idempotência atendem confiabilidade/consistência (RNF-002/003).

### 4.2 Diagrama (alto nível)
```mermaid
flowchart LR
  U[Aluno Web/Mobile\nReact+Vite] -->|REST /api| API[NestJS API\napps/api]
  ADM[Admin] -->|REST /api/admin| API

  API -->|SQL| DB[(PostgreSQL\nSupabase)]
  API -->|Checkout/Subscription API| STRIPE[Stripe\nBilling Gateway]
  STRIPE -->|Webhooks assinados| WH[/POST /billing/webhooks/stripe/]
  WH --> API

  API -->|consulta entitlement| MOD[Outros módulos\nTreino/Dieta/IA]
  MOD -->|EntitlementGuard/Service| API

  API -->|emails transacionais| MAIL[Provedor de e-mail\nfuturo]
```

### 4.3 Componentes e responsabilidades
| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados |
|---|---|---|---|
| `apps/web` — Billing UI | Telas de planos/paywall, status da assinatura, CTA checkout, cancelamento; exibe estado (UX) | React + Vite + Tailwind | RF-001, RF-002, RF-003, RF-005 |
| `apps/api` — `BillingModule` | Orquestra casos de uso de billing (checkout, cancel, sync, admin) | NestJS (TS) | RF-001..006, RF-008 |
| `BillingProvider` (interface) + `StripeBillingProvider` | Adapter de gateway: criar checkout/session, consultar assinatura, cancelar, validar assinatura de webhook, mapear eventos | NestJS provider + Stripe SDK | RF-003, RF-004, RF-006, RNF-001 |
| `EntitlementService` | Calcula entitlement efetivo (free/trial/pro + limites) a partir de subscription/plan; cache curto | NestJS service + Postgres | RF-007, RN-002, RN-004 |
| `EntitlementGuard` / Decorator | Enforcement de acesso por feature/limite nos endpoints premium | NestJS Guard/Decorator | RF-002, RF-007, RN-002 |
| `WebhookController` | Recebe webhooks, valida assinatura, enfileira/processa idempotentemente | NestJS controller | RF-006, RNF-002 |
| `SubscriptionRepository` / `BillingEventRepository` | Persistência e transações (estado + log de eventos) | Postgres/Supabase (ORM a definir) | RF-004..006, RNF-004 |
| `ReconciliationJob` | Reconciliação periódica (polling gateway para estados pendentes/divergentes) | Cron/scheduler NestJS (A-004) | RF-006, RNF-003 |
| Postgres (Supabase) | Fonte de verdade: planos, assinaturas, pagamentos, entitlements, eventos, auditoria | PostgreSQL | RF-001..008, RNF-002..004 |
| Provedor e-mail (externo) | Recibos/avisos de cobrança (integração futura) | API (TBD) | RF-004 (notificação) |

### 4.4 Fluxos principais
#### Fluxo 1 — Assinar Pro (UC-001, RF-001/003/006/007)
1. Usuário autenticado abre planos/paywall (`GET /billing/plans`, `GET /billing/subscription`).
2. Web chama `POST /billing/checkout` com `plan_id` (mensal/anual) e contexto de retorno.
3. API valida elegibilidade (trial 1x por `user_id`, RN-001), cria registro local `subscription` em `pending` (se aplicável) e cria sessão/checkout no Stripe via adapter.
4. API retorna URL/token de checkout (hosted). Web redireciona; pagamento ocorre no gateway (sem PAN no sistema, RNF-001).
5. Gateway envia webhook assinado (`checkout.session.completed` / `invoice.paid` / `customer.subscription.updated`).
6. `WebhookController` valida assinatura, registra evento em `billing_events` (idempotente), processa em transação: atualiza `subscription`/`payment`, recalcula `entitlement`.
7. Web consulta `GET /billing/subscription` e libera acesso Pro (RF-007).

#### Fluxo 2 — Renovação e inadimplência (UC-002, RF-004/006, RN-002)
1. Gateway tenta cobrança recorrente.
2. Sucesso: webhook `invoice.paid` → API renova período (`current_period_end`), status `active/trialing`, registra pagamento/auditoria.
3. Falha: webhook `invoice.payment_failed` → API marca `past_due`, inicia janela de graça (até 3 dias, A-009), registra evento.
4. Retries são controlados pelo gateway; cada evento é processado idempotentemente.
5. Após expiração da graça sem recuperação (`customer.subscription.updated`/`deleted` ou job de reconciliação): status `canceled/unpaid` efetivo → entitlement cai para Free (RN-002).
6. Notificação ao usuário: evento interno gera mensagem (e-mail transacional quando integrado; MVP pode registrar outbox/log + notificação in-app, **Assunção**).

#### Fluxo 3 — Cancelamento (UC-003, RF-005, RN-003)
1. Usuário chama `POST /billing/subscription/cancel`.
2. API confirma identidade, registra intenção e chama gateway para cancelar no fim do período (`cancel_at_period_end=true`, A-003).
3. API persiste `cancel_at_period_end=true`, mantém status ativo até `current_period_end`; audita.
4. Webhook de atualização confirma estado; `EntitlementService` mantém Pro até fim do ciclo.
5. Ao final do período, webhook/reconciliação move para `canceled` e entitlement vira Free.

#### Fluxo 4 — Enforcement de entitlement (RF-002/007, RN-002/004)
1. Módulo consumidor (treino/dieta/IA) chama `EntitlementService.check(userId, feature, usageContext)`.
2. Serviço resolve assinatura ativa/trial + plano + limites efetivos (cache curto, ex. 60s, invalidado em mudança).
3. Se permitido: prossegue. Se negado: retorna erro de domínio `PAYWALL_REQUIRED` com motivo/limite (para web exibir oferta).

## 5. Modelo de dados
### 5.1 Entidades e campos
| Entidade | Campos principais | Tipo/observações | Sensibilidade (LGPD) |
|---|---|---|---|
| `plans` | `id` (uuid), `code` (free/trial/pro_monthly/pro_yearly), `name`, `price_cents`, `currency` (BRL), `interval` (month/year/null), `is_active`, `limits` (jsonb), `provider_price_id`, `created_at` | Catálogo configurável; sem dados pessoais | Baixa |
| `users` (ref) | `id` (uuid, dono = Conta/Acesso) | Referência externa (D-001/A-005); não duplicar auth | Média (identificador) |
| `billing_customers` | `id`, `user_id` (unique), `provider` (stripe), `provider_customer_id`, `created_at` | Mapeamento user↔customer no gateway | Média |
| `subscriptions` | `id`, `user_id`, `plan_id`, `provider`, `provider_subscription_id` (unique), `status` (trialing/active/past_due/canceled/incomplete/expired), `trial_start/end`, `current_period_start/end`, `cancel_at_period_end` (bool), `canceled_at`, `grace_period_ends_at`, `metadata` (jsonb), `created_at/updated_at` | Fonte de verdade local; status mapeado do gateway | Média |
| `payments` | `id`, `user_id`, `subscription_id`, `provider`, `provider_invoice_id`/`payment_intent_id` (unique), `amount_cents`, `currency`, `method` (card/pix/unknown), `status` (pending/succeeded/failed/refunded), `paid_at`, `created_at` | Sem PAN; apenas ids/token refs do gateway | Média (financeiro) |
| `billing_events` | `id`, `provider`, `provider_event_id` (unique), `type`, `payload` (jsonb, minimizado), `received_at`, `processed_at`, `status` (received/processed/failed/ignored), `error` | Idempotência + trilha (RF-006/RNF-002) | Média (pode conter metadados; minimizar) |
| `entitlements` | `user_id` (pk), `plan_code`, `status`, `effective_limits` (jsonb), `valid_until`, `source_subscription_id`, `updated_at` | Visão materializada para consulta rápida (RF-007) | Média |
| `subscription_audit_log` | `id`, `user_id`, `subscription_id`, `actor_type` (user/admin/system/webhook), `actor_id`, `action`, `before` (jsonb), `after` (jsonb), `reason`, `created_at` | Auditoria (RF-008/RNF-004) | Média/Alta (trilha) |

### 5.2 Relacionamentos
- `users (Conta)` 1—1 `billing_customers`.
- `users` 1—N `subscriptions` (histórico); no máximo 1 assinatura "vigente" por usuário (regra de aplicação/índice parcial).
- `plans` 1—N `subscriptions`.
- `subscriptions` 1—N `payments`.
- `subscriptions` 1—N `subscription_audit_log`.
- `users` 1—1 `entitlements` (estado efetivo atual).
- `billing_events` independente, correlacionável por `provider_event_id`/ids no payload.

### 5.3 Migrações / compatibilidade
- **Estratégia de migração:** migrations versionadas no diretório `supabase/migrations/` (ou ferramenta definida no DTD), reproduzíveis por ambiente.
- **Backward compatibility:** criação aditiva de tabelas; enums/status com valores conhecidos; `limits`/`metadata` em `jsonb` para evolução controlada.
- **Índices críticos:** unique em `billing_events.provider_event_id`, `subscriptions.provider_subscription_id`, `billing_customers.user_id`, `payments.provider_invoice_id`; índice parcial para assinatura vigente por `user_id`.
- **Seed:** planos Free/Trial/Pro mensal/anual com placeholders de preço (A-008/Q-003), marcados como configuráveis.

## 6. Contratos e interfaces
### 6.1 APIs / endpoints (se aplicável)
| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | RF |
|---|---|---|---|---|---|
| GET | `/api/billing/plans` | — | lista de planos ativos (preço, período, limites, elegibilidade trial) | público/autenticado | RF-001 |
| GET | `/api/billing/subscription` | — | assinatura atual + status + renovação + `cancel_at_period_end` | user (JWT) | RF-005, RF-007 |
| GET | `/api/billing/entitlement` | — | entitlement efetivo (plan, status, limites, valid_until) | user (JWT) | RF-007 |
| POST | `/api/billing/checkout` | `{ planCode, successUrl, cancelUrl }` | `{ checkoutUrl, sessionId }` ou instrução Pix/QR (conforme provider) | user (JWT) | RF-001, RF-003 |
| POST | `/api/billing/subscription/cancel` | `{ reason?: string }` | assinatura atualizada (cancel_at_period_end, valid_until) | user (JWT) | RF-005, RN-003 |
| POST | `/api/billing/subscription/change-plan` | `{ newPlanCode }` | confirmação de mudança (imediata/fim de ciclo) | user (JWT) | RF-004 (gestão) |
| POST | `/api/billing/webhooks/stripe` | payload bruto + header `Stripe-Signature` | `200 ok` (rápido) | assinatura Stripe | RF-006 |
| GET | `/api/admin/billing/subscriptions` | filtros (userId/status) | lista paginada | admin | RF-008 |
| POST | `/api/admin/billing/subscriptions/:id/adjust` | `{ action, reason, effectiveAt? }` | assinatura/entitlement atualizado | admin + auditoria | RF-008, RNF-004 |

**Notas de contrato:**
- Erros padronizados: `PAYWALL_REQUIRED` (402/403 semântico, a definir no DTD), `TRIAL_NOT_ELIGIBLE`, `BILLING_PROVIDER_ERROR`, `SUBSCRIPTION_NOT_FOUND`.
- `POST /billing/checkout` é idempotente por chave (`user_id` + `planCode` + janela de tempo) para evitar sessões duplicadas.
- Webhook endpoint retorna 2xx apenas após persistência segura do evento; processamento pesado pode ser assíncrono interno, mas sem perder o evento (A-004).

### 6.2 Eventos/mensagens (se aplicável)
| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `checkout.session.completed` (Stripe) | Gateway | `WebhookController` | customer, subscription, status | at-least-once (gateway) |
| `customer.subscription.created/updated/deleted` | Gateway | `WebhookController` | subscription id, status, period, cancel_at_period_end | at-least-once |
| `invoice.paid` | Gateway | `WebhookController` | invoice, subscription, amount, method | at-least-once |
| `invoice.payment_failed` | Gateway | `WebhookController` | invoice, subscription, reason | at-least-once |
| `billing.subscription.changed` (interno, opcional) | `BillingModule` | Notificações/outros módulos | user_id, old/new status, plan | at-least-once interno (outbox, **Assunção**) |

### 6.3 Contratos internos / interfaces de módulo
```ts
// Contrato conceitual (DTD detalha)
interface BillingProvider {
  createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult>;
  cancelSubscription(providerSubscriptionId: string, atPeriodEnd: boolean): Promise<void>;
  changePlan(providerSubscriptionId: string, providerPriceId: string): Promise<void>;
  getSubscription(providerSubscriptionId: string): Promise<ProviderSubscription>;
  verifyAndParseWebhook(rawBody: Buffer, signature: string): ProviderEvent;
}

interface EntitlementService {
  getEffectiveEntitlement(userId: string): Promise<Entitlement>;
  checkAccess(userId: string, feature: FeatureKey, context?: UsageContext): Promise<AccessDecision>;
}
```
- Outros módulos (Treino/Dieta/IA) dependem apenas de `EntitlementService`/`EntitlementGuard`, nunca do Stripe diretamente (RF-007).

## 7. Regras de negócio e validações
| Regra (RN/RF) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| RN-001 / RF-001 | Ao criar checkout de trial, verificar `subscriptions` históricas do `user_id` com trial usado; bloquear se já utilizado. Flag `trial_used_at`/histórico por usuário. | `BillingService.createCheckout` + constraint/índice de apoio | `TRIAL_NOT_ELIGIBLE` |
| RN-002 / RF-002 / RF-007 | `EntitlementService` calcula status efetivo: `active|trialing` => Pro; `past_due` dentro de graça => Pro (A-009); fora graça/canceled/incomplete => Free. | `EntitlementGuard` no backend; consumidores chamam `checkAccess` | `PAYWALL_REQUIRED` (com `feature`, `limit`, `plan`) |
| RN-003 / RF-005 | Cancelamento seta `cancel_at_period_end=true` no provider e local; não revoga acesso antes de `current_period_end`. | `BillingService.cancel` + webhook sync | Estado com `valid_until` |
| RN-004 | Plano Pro/trial mapeia para limites Pro no `plans.limits`/entitlement; limites de fair use de IA sinalizados no entitlement (enforcement no módulo IA). | `EntitlementService` | `PAYWALL_REQUIRED` / `LIMIT_EXCEEDED` |
| RF-002 | Ao exceder limite Free, endpoint consumidor consulta entitlement antes da ação premium. | Guard/decorator por feature | 402/403 + payload de upgrade |
| RF-003 | Checkout só via provider; sistema não recebe PAN. Pix: expiração tratada por status `incomplete/expired` vindo do provider/webhook. | `BillingProvider` + webhook | `BILLING_PROVIDER_ERROR` |
| RF-006 | Todo webhook: verificar assinatura, inserir `billing_events` com unique `provider_event_id`; se duplicado, retornar 200 sem reprocessar efeito. | `WebhookController` + DB unique constraint | 200 idempotente |
| RF-008 | Ação admin exige `reason`, grava `subscription_audit_log` before/after. | `AdminBillingController` | 400 sem motivo; 403 sem papel admin |

## 8. Requisitos não funcionais (como atender)
| RNF | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| RNF-001 Segurança | Nenhum endpoint aceita PAN/CVV; checkout hosted/tokenized (Stripe Checkout/Elements). Segredos em env (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`). Logs sem dados sensíveis. | 0 dados de cartão em DB/logs | Revisão de código; scan de schema/logs; testes |
| RNF-002 Confiabilidade | `billing_events.provider_event_id` unique; processamento transacional; handlers idempotentes (upsert por estado). | 0 duplicidade de ativação | Testes de replay de webhook; constraint DB |
| RNF-003 Consistência | Webhook atualiza DB + entitlement na mesma transação; reconciliação periódica para pendentes > 2 min; cache de entitlement invalidado on-change. | Atualização < 2 min após webhook | Métrica `webhook_to_entitlement_latency`; testes integração |
| RNF-004 Auditoria | `subscription_audit_log` append-only para mudanças de status/plano/cancelamento/ajuste admin; `billing_events` armazenado. | 100% eventos auditados | Teste de cobertura de ações; consulta de trilha |
| RNF-005 Disponibilidade | Checkout depende do gateway; API stateless; timeout/retry controlado; degradação graciosa (mensagem de indisponibilidade). | 99,5% (checkout) | Monitoramento de endpoint; SLO/alerta |

## 9. Segurança e privacidade
- **Autenticação/autorização:** JWT Supabase Auth (A-005) validado no NestJS; `user_id` extraído do token. Rotas admin protegidas por role/claim (`admin`). Webhook autenticado por assinatura criptográfica do Stripe (não por JWT).
- **Proteção de dados (em trânsito/repouso):** HTTPS/TLS em todos os endpoints; Postgres Supabase com criptografia em repouso (plataforma). Segredos apenas em env/secret manager.
- **Auditoria/trilha:** `subscription_audit_log` para toda mutação; `billing_events` para eventos de gateway; logs estruturados com `request_id`, `user_id`, `event_id` (sem payload sensível).
- **Minimização/retenção/consentimento (LGPD):** armazenar apenas identificadores necessários e status de cobrança; não armazenar dados de cartão. Minimizar payload de webhook persistido (campos necessários). Retenção/política de expurgo a definir com jurídico (**Questão em aberto**). Acesso a dados por mínimo privilégio; RLS no Supabase a avaliar no DTD (A-010/stack).
- **Ameaças consideradas:** replay de webhook (mitigado por assinatura + idempotência), spoofing de user_id (mitigado por JWT), privilege escalation admin (RBAC + auditoria).

## 10. Observabilidade e operação
- **Logs (estruturados, campos-chave):** `timestamp`, `level`, `service`, `request_id`, `user_id`, `subscription_id`, `provider_event_id`, `action`, `result`, `latency_ms`, `error_code`. Sem PII desnecessária/sem PAN.
- **Métricas:** `billing_checkout_started_total`, `billing_checkout_completed_total`, `billing_webhook_received_total{type,status}`, `billing_webhook_processing_latency_ms`, `billing_subscription_status_total{status}`, `billing_entitlement_denied_total{feature}`, `billing_reconciliation_drift_total`.
- **Tracing:** span para checkout, webhook processing e cálculo de entitlement; propagar `request_id`.
- **Alertas/SLOs:** alerta para falha de webhook > X min, taxa de erro de processamento > 1%, divergência de reconciliação, latência webhook->entitlement > 2 min.
- **Runbook/suporte:** procedimento para replay seguro de evento (idempotente), reconciliação manual por `user_id`, ajuste admin auditado (RF-008), verificação de status no gateway.

## 11. Tratamento de erros e edge cases
| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| Webhook duplicado | Não duplicar ativação/renovação | Unique `provider_event_id` + retorno 200 |
| Webhook chega antes da criação local da assinatura | Não perder atualização | Upsert por `provider_subscription_id`/customer; criar registro mínimo "pending" e reconciliar |
| Webhook atrasado (UC-001) | UI mostra "pendente" até confirmação | Estado `pending/incomplete`; polling pelo cliente em `GET /billing/subscription`; reconciliação |
| Assinatura webhook inválida | Rejeitar | Validar `Stripe-Signature`; 400; log de segurança |
| Falha de DB ao processar webhook | Gateway reenvia | Retornar 5xx para retry do provider; evento já persistido ou transação atômica |
| Pix expira | Assinatura não ativa | Status `expired/incomplete` por webhook/timeout; usuário pode gerar novo checkout |
| Cartão recusado | Não ativar Pro | Erro no checkout; sem mudança de entitlement |
| Falha de cobrança na renovação | Graça + retries | `past_due` + `grace_period_ends_at`; retries do gateway; notificação |
| Usuário tenta 2º trial (RN-001) | Bloquear | Checagem de elegibilidade; `TRIAL_NOT_ELIGIBLE` |
| Cancelamento repetido | Idempotente | Se já `cancel_at_period_end`, retornar estado atual |
| Divergência local x gateway | Convergir | Job de reconciliação consulta gateway e atualiza por comparação de versão/timestamp |
| Downgrade/upgrade (detalhe não especificado) | Comportamento conservador | **Assunção:** aplicar no fim do ciclo; proration/configuração detalhada no DTD após Q-001/Q-003 |
| Admin ajusta manualmente (RF-008) | Ajuste rastreável | Exigir motivo; gravar before/after; refletir no entitlement |

## 12. Plano de entrega técnica
### 12.1 Fases / marcos
| Fase | Entrega técnica | PRDs/RFs cobertos | Dependências |
|---|---|---|---|
| MVP-1 Fundação | Schema DB (plans/subscriptions/payments/events/entitlements/audit), seed de planos, `BillingProvider` adapter + Stripe config | RF-001, RF-007 (base) | D-001 (user_id), D-002 (conta Stripe/test) |
| MVP-2 Checkout | Endpoints plans/checkout/subscription, UI de planos/paywall, integração Stripe Checkout | RF-001, RF-002, RF-003, RF-005 (consulta) | MVP-1 |
| MVP-3 Webhooks & Estado | Webhook assinado + idempotência + transição de status + entitlement materializado | RF-004, RF-006, RF-007, RN-001..004 | MVP-2, Stripe webhooks |
| MVP-4 Gestão & Operação | Cancelamento, troca de plano básica, reconciliação, auditoria admin | RF-005, RF-008, RNF-004 | MVP-3 |
| V1 | Dunning avançado, cupons | CAP-006 (parcial), RF-004 evolução | MVP |
| V2 | Afiliados/B2B | Fora do MVP | Definição produto |

### 12.2 Estratégia de rollout
- **Feature flag:** `billing_enabled`, `billing_paywall_enforced`, `billing_pix_enabled` (permitir ativação gradual por ambiente/percentual).
- **Migração de dados:** não há dados legados (sem codebase). Seed inicial de planos. Para go-live, criar produtos/preços no Stripe e mapear `provider_price_id`.
- **Rollback:** desabilitar `billing_paywall_enforced` (fallback para Free) sem remover dados; manter webhooks ativos para consistência; rollback de schema apenas aditivo (não dropar em rollback de app).
- **Ambientes:** Stripe test mode para dev/staging; chaves separadas por ambiente (stack-decisions).

## 13. Testes e qualidade
- **Testes unitários:** mapeamento de eventos Stripe→estado interno; cálculo de entitlement (RN-002/RN-004); elegibilidade de trial (RN-001); idempotência de handler.
- **Testes de integração:** endpoint→DB; webhook com assinatura válida/inválida; replay do mesmo `provider_event_id`; transição active→past_due→canceled; cancelamento mantém acesso até fim do ciclo.
- **Testes e2e/contrato:** fluxo UC-001 (checkout test mode), UC-002 (simulação de falha de pagamento via Stripe test), UC-003 (cancelamento). Contrato do endpoint de entitlement consumido pelos módulos.
- **Casos críticos de aceite técnico:**
  - Webhook duplicado não gera dupla ativação (RF-006/RNF-002).
  - Usuário sem assinatura válida recebe `PAYWALL_REQUIRED` em ação premium (RF-002/RF-007).
  - Trial só pode ser iniciado 1x por usuário (RF-001/RN-001).
  - Cancelamento mantém acesso até `current_period_end` (RF-005/RN-003).
  - Nenhum campo de cartão persistido (RNF-001).
  - Ajuste admin gera registro de auditoria com motivo (RF-008/RNF-004).

## 14. Riscos, trade-offs e alternativas
| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Gateway definitivo indefinido (Q-001); Stripe default pode não ser o escolhido final | Médio (refatoração de adapter) | Isolar em `BillingProvider`; mapear eventos para modelo interno canônico; confirmar Q-001 antes do go-live |
| RT-002 | Pix no Stripe pode ter limitações/fluxo diferente por região/conta | Alto (conversão BR) | Feature flag `billing_pix_enabled`; avaliar Pagar.me/MP no adapter se necessário (A-001/A-006) |
| RT-003 | Webhooks fora de ordem/atrasados causam estado incorreto temporário | Alto | Idempotência, upsert, reconciliação, checagem por timestamp/versão do evento |
| RT-004 | Divergência entre enforcement no front e back | Médio | Backend como autoridade; front só UX (A-002) |
| RT-005 | Falta de codebase/ORM definido | Médio | Camada de repositório; decisão de ORM no DTD (A-010) |
| RT-006 | Regras fiscais/legais (Q-002) impactam fluxo de cancelamento/reembolso | Médio | Parametrizar política (cancel at period end / immediate) e textos; auditoria |
| RT-007 | Limites Free/Pro finais indefinidos (Q-004) | Médio | Limites em config (`plans.limits` jsonb) sem hardcode; defaults conservadores (A-007) |
| RT-008 | Dependência de Conta/Acesso (D-001) sem contrato definido | Alto | Contrato mínimo: `user_id` UUID + JWT válido; mock de auth em dev |

## 15. Questões em aberto
- **Q-001 (PRD Q-001):** Gateway definitivo e taxas (Stripe/Pagar.me/MP)? Impacta Pix nativo, cobrança recorrente e adapter.
- **Q-002 (PRD Q-002):** Política de reembolso/cancelamento e textos legais (direito de arrependimento, cancelamento imediato vs. fim de ciclo).
- **Q-003 (PRD Q-003):** Valores de preço (mensal/anual) e oferta de lançamento.
- **Q-004 (PRD Q-004):** Limites exatos do Free/Pro (números finais) para `plans.limits`.
- **Q-005:** ORM/query layer (Prisma/Drizzle/Kysely/Supabase SQL) — herda stack-decisions.
- **Q-006:** Estratégia de auth no backend (validar JWT Supabase direto no NestJS vs. Supabase Auth + RLS) — herda stack-decisions.
- **Q-007:** Canal de notificação de cobrança no MVP (e-mail transacional, in-app, ambos)? PRD cita e-mail transacional.
- **Q-008:** Modelo de upgrade/downgrade (proration imediata, no fim do ciclo, crédito) — não especificado no PRD.
- **Q-009:** Política de retenção/expurgo de dados de billing para LGPD.
- **Q-010:** Estratégia de deploy/CI/CD e gestão de segredos (Stripe keys, webhook secret) por ambiente.

## 16. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial do PTD a partir do PRD de Assinatura & Monetização e stack-decisions |