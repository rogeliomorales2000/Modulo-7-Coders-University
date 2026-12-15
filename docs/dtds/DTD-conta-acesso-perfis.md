---
title: "DTD — Conta, Acesso & Perfis"
type: dtd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_ptd: "docs/ptds/PTD-conta-acesso-perfis.md"
source_prd: "docs/prds/conta-acesso-perfis/PRD-conta-acesso-perfis.md"
stakeholders: ["Produto", "Engenharia", "Design", "Segurança", "Jurídico/LGPD"]
---

# DTD — Conta, Acesso & Perfis

## 1. Resumo

Este DTD detalha a implementação do MVP da capacidade **Conta, Acesso & Perfis** do FitNutri AI, conforme o PTD fonte. O escopo cobre: sincronização de usuário autenticado via Supabase Auth no domínio local, perfil básico com avatar, consentimentos LGPD versionados (terms/privacy/health_data), convites e vínculos aluno-profissional por escopo (training/nutrition), gestão de sessão/logout, solicitações de exportação/exclusão de dados, auditoria de ações sensíveis e controles mínimos de autorização (RBAC + ownership + vínculo).

Resultado técnico esperado: monorepo Turborepo com `apps/web` (React/Vite/Tailwind) e `apps/api` (NestJS modular) integrados ao Supabase (Auth, Postgres, Storage), com migrations SQL versionadas, políticas RLS por titularidade/vínculo, contratos REST JSON padronizados e suíte de testes (Vitest/Jest/Supertest) cobrindo fluxos críticos.

## 2. Referências e rastreabilidade

- **PTD fonte:** `docs/ptds/PTD-conta-acesso-perfis.md`
- **PRD fonte:** `docs/prds/conta-acesso-perfis/PRD-conta-acesso-perfis.md`
- **Stack padrão:** `docs/stack-decisions.md`
- **Itens cobertos (PTD/PRD):** OT-001..OT-006; RF-001..RF-010; RNF-001..RNF-006; RN-001..RN-004; UC-001..UC-004; CAP-001..CAP-006.
- **Fora do escopo deste DTD:** CAP-007 (MFA/V2), SSO corporativo, marketplace, chat, verificação automática CREF/CRN (Q-003), apps mobile nativos (apenas compatibilidade de contrato API).

### Assunções

- **A-001 (Assunção, Q&A):** Auth via Supabase Auth (e-mail/senha; OAuth Google/Apple futuro/externo ao backend). Supabase emite JWT; NestJS valida JWT via JWKS (`SUPABASE_URL/auth/v1/.well-known/jwks.json`) ou segredo conforme ambiente.
- **A-002 (Assunção, Q&A):** RBAC com papéis de domínio `student`, `personal`, `nutritionist`, `admin`. Um papel principal por usuário no MVP. Vínculo aluno-profissional por escopo (`training`|`nutrition`); 1:N perfis de saúde pertencem ao titular (modelo preparado, tabela de perfis de saúde fora deste DTD).
- **A-003 (Assunção, Q&A):** Postgres Supabase com RLS por `owner_id`/titular. PII/LGPD com consentimento versionado; exportação e exclusão lógica com anonimização.
- **A-004 (Assunção, Q&A):** NestJS modular monolith (`auth`, `users`, `profiles`, `consents`, `professional-links`, `audit`, `health`). Front React + Vite + Tailwind.
- **A-005 (Assunção, Q&A):** Sem codebase existente. Estrutura proposta: Turborepo (`apps/web`, `apps/api`, `packages/shared`, `packages/config`). ORM recomendado: **Drizzle ORM** + SQL migrations versionadas em `supabase/migrations/` (fonte de verdade). Alternativa aceita: Prisma. Este DTD usa SQL/Drizzle como referência.
- **A-006 (Assunção, Q&A):** Logs estruturados JSON + `audit_logs` para ações sensíveis.
- **A-007 (Assunção, Q&A):** Avatar em bucket privado Supabase Storage `avatars`; acesso por signed URL.
- **A-008 (Assunção, Q&A):** Convites por token aleatório (exibido uma vez), persistido como hash + expiração (7 dias). Rate limit em auth/convites.
- **A-009 (Assunção, Q&A):** Testes: Vitest (front/shared), Jest + Supertest (NestJS).
- **A-010 (Assunção, Q&A):** Contratos REST JSON; erros padrão `{ code, message, details, traceId }`.
- **A-011 (Assunção):** Recuperação de senha e OAuth são executados pelo Supabase Auth/SDK no front (delegação). API expõe endpoint de proxy opcional para recovery com resposta genérica (anti-enumeração).
- **A-012 (Assunção):** Exportação MVP gera JSON síncrono limitado (até 5MB/10s). Se exceder, retorna `202` com `data_request` em `processing` (worker futuro). V1: fila (BullMQ/cron) — fora.
- **A-013 (Assunção):** Exclusão é lógica: `users.status='deleted'`, PII anonimizada, vínculos revogados, sessões revogadas via Supabase Admin API (`auth.admin.signOut` por usuário) quando configurado; caso indisponível, marca `token_version`/`deleted_at` e rejeita JWTs antigos no guard.
- **A-014 (Assunção):** `admin` é papel de domínio. Operações admin exigem `role=admin` no registro local e claim validada no JWT (se presente) ou somente registro local (MVP), com audit log obrigatório.
- **A-015 (Assunção):** Multi-role não suportado no MVP (campo `users.role` único). Evolução para `user_roles` em V2.

## 3. Escopo detalhado

### 3.1 Incluído

- Estrutura base do monorepo (Turborepo/Bun/TS) e convenções.
- Schema Postgres para: `users`, `auth_identities`, `profiles`, `consent_documents`, `consents`, `professional_links`, `invites`, `data_requests`, `audit_logs`.
- Migrations SQL versionadas e índices/constraints.
- Políticas RLS (defesa em profundidade) para tabelas de usuário.
- Módulos NestJS: `auth`, `users`, `profiles`, `consents`, `professional-links`, `audit`, `health`.
- Guards: JWT auth, roles, ownership, professional link scope, consent.
- Contratos REST `/v1/*` com envelope de erro padronizado.
- Fluxos: session sync, logout, password recovery proxy, perfil/avatar, consentimentos, convites/vínculos, export/delete, admin mínimo.
- Frontend: rotas/telas e integração Supabase SDK + API.
- Observabilidade: logs estruturados, audit log, métricas básicas.
- Testes unitários/integração/e2e técnico.

### 3.2 Excluído / adiado

- MFA, gestão avançada de sessões multi-device (V2).
- Chat, marketplace, SSO B2B.
- Verificação CREF/CRN automática.
- Worker/fila dedicada para exportação (V1; interface prevista).
- Coleta de anamnese de saúde (apenas gate de consentimento exposto).
- Apps iOS/Android nativos (API compatível).

## 4. Visão de implementação

### 4.1 Componentes/módulos impactados

| Componente/módulo | Tipo | Responsabilidade | Arquivos/pacotes-alvo |
|---|---|---|---|
| Monorepo raiz | novo | Orquestração workspaces/scripts | `package.json`, `turbo.json`, `bun.lockb`, `tsconfig.base.json`, `.env.example` |
| `apps/api` | novo | API NestJS REST | `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/modules/*` |
| `apps/web` | novo | SPA React | `apps/web/src/main.tsx`, `apps/web/src/app/*`, `apps/web/src/features/*` |
| `packages/shared` | novo | Tipos/schemas/constantes compartilhadas | `packages/shared/src/contracts/*`, `packages/shared/src/schemas/*`, `packages/shared/src/enums/*` |
| `packages/config` | novo | tsconfig/eslint/tailwind presets | `packages/config/*` |
| `auth` module | novo | JWT validation, current user, session sync, logout | `apps/api/src/modules/auth/*` |
| `users` module | novo | Conta local, export/delete, admin users | `apps/api/src/modules/users/*` |
| `profiles` module | novo | Perfil e avatar signed upload | `apps/api/src/modules/profiles/*` |
| `consents` module | novo | Catálogo/aceite/consulta de consentimentos | `apps/api/src/modules/consents/*` |
| `professional-links` module | novo | Convites e vínculos por escopo | `apps/api/src/modules/professional-links/*` |
| `audit` module | novo | Persistência de trilha de auditoria | `apps/api/src/modules/audit/*` |
| `health` module | novo | Health/readiness | `apps/api/src/modules/health/*` |
| Supabase migrations | novo | DDL, índices, RLS | `supabase/migrations/*.sql` |
| Supabase seed | novo | Documentos de consentimento ativos | `supabase/seed/001_consent_documents.sql` |

### 4.2 Diagrama de sequência/fluxo detalhado

```mermaid
sequenceDiagram
  autonumber
  participant U as Web (React)
  participant SA as Supabase Auth
  participant API as NestJS API
  participant DB as Postgres/Supabase
  participant ST as Supabase Storage

  U->>SA: signIn/signUp/OAuth
  SA-->>U: session (access_token JWT)
  U->>API: POST /v1/auth/session/sync (Bearer JWT)
  API->>SA: validar JWT (JWKS) / extrair claims
  API->>DB: upsert users + auth_identities + profile default
  API->>DB: insert audit_log(auth.session_synced)
  API-->>U: {user, profile, consentsPending}

  U->>API: GET /v1/consents/current
  API->>DB: select consent_documents active
  API-->>U: documentos ativos
  U->>API: POST /v1/consents/accept
  API->>DB: insert consent (append-only, unique user/type/version)
  API->>DB: insert audit_log(consent.accepted)
  API-->>U: consent registrado

  U->>API: POST /v1/profiles/me/avatar/upload-url
  API->>ST: create signed upload URL (bucket avatars)
  API-->>U: {uploadUrl, path}
  U->>ST: upload arquivo (signed URL)
  U->>API: PATCH /v1/profiles/me {avatarPath}
  API->>DB: update profile
  API-->>U: profile atualizado
```

```mermaid
sequenceDiagram
  autonumber
  participant S as Aluno (Web)
  participant P as Profissional (Web)
  participant API as NestJS API
  participant DB as Postgres

  S->>API: POST /v1/invites {scope}
  API->>API: valida role=student + rate limit
  API->>DB: insert invite (code_hash, expires_at=+7d, pending)
  API->>DB: insert audit_log(invite.created)
  API-->>S: {code (uma vez), expiresAt}

  P->>API: POST /v1/invites/accept {code}
  API->>DB: select invite by hash FOR UPDATE
  API->>API: valida status/expiração/role-scope
  API->>DB: insert professional_link active
  API->>DB: update invite accepted
  API->>DB: insert audit_log(invite.accepted, link.created)
  API-->>P: {link}
```

## 5. Modelagem de dados detalhada

### 5.1 Schemas / estruturas

#### `users`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | - | PK; = `auth.users.id` (Supabase) | Identidade canônica |
| `email` | `citext` | sim | - | unique, lowercase | E-mail do usuário |
| `name` | `text` | não | null | len 2..120 quando presente | Nome exibido |
| `role` | `text` | sim | `'student'` | check in (`student`,`personal`,`nutritionist`,`admin`) | Papel principal (MVP) |
| `status` | `text` | sim | `'active'` | check in (`active`,`blocked`,`pending_deletion`,`deleted`) | Estado da conta |
| `token_version` | `int` | sim | `1` | >=1 | Invalidação lógica de sessão (A-013) |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |
| `updated_at` | `timestamptz` | sim | `now()` | - | Atualização |
| `deleted_at` | `timestamptz` | não | null | - | Exclusão lógica |
| `anonymized_at` | `timestamptz` | não | null | - | Momento da anonimização |

#### `auth_identities`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID interno |
| `user_id` | `uuid` | sim | - | FK `users.id` ON DELETE CASCADE | Dono |
| `provider` | `text` | sim | - | check in (`email`,`google`,`apple`) | Provedor |
| `provider_user_id` | `text` | sim | - | unique (`provider`,`provider_user_id`) | ID no provedor |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |

#### `profiles`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `user_id` | `uuid` | sim | - | FK `users.id` unique ON DELETE CASCADE | 1:1 com user |
| `avatar_path` | `text` | não | null | path em bucket `avatars` | Caminho do avatar |
| `locale` | `text` | sim | `'pt-BR'` | - | Idioma |
| `units` | `text` | sim | `'metric'` | check in (`metric`,`imperial`) | Unidade |
| `preferences` | `jsonb` | sim | `'{}'::jsonb` | objeto JSON | Preferências |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |
| `updated_at` | `timestamptz` | sim | `now()` | - | Atualização |

#### `consent_documents`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `type` | `text` | sim | - | check in (`terms`,`privacy`,`health_data`) | Tipo |
| `version` | `text` | sim | - | unique (`type`,`version`) | Versão semântica/data |
| `title` | `text` | sim | - | - | Título |
| `content_hash` | `text` | sim | - | sha256 hex | Hash do conteúdo publicado |
| `url` | `text` | não | null | URL pública/interna | Local do documento |
| `published_at` | `timestamptz` | sim | `now()` | - | Publicação |
| `active` | `boolean` | sim | `true` | - | Versão ativa |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |

#### `consents`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `user_id` | `uuid` | sim | - | FK `users.id` | Titular |
| `type` | `text` | sim | - | check in (`terms`,`privacy`,`health_data`) | Tipo |
| `version` | `text` | sim | - | - | Versão aceita |
| `document_hash` | `text` | sim | - | - | Hash no aceite |
| `accepted_at` | `timestamptz` | sim | `now()` | - | Aceite |
| `ip` | `inet` | não | null | - | IP (auditoria) |
| `user_agent` | `text` | não | null | truncado 512 | User agent |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |

Constraint: `unique (user_id, type, version)` (append-only/idempotente por versão).

#### `professional_links`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `student_user_id` | `uuid` | sim | - | FK `users.id` | Aluno |
| `professional_user_id` | `uuid` | sim | - | FK `users.id` | Profissional |
| `scope` | `text` | sim | - | check in (`training`,`nutrition`) | Escopo |
| `status` | `text` | sim | `'active'` | check in (`active`,`revoked`) | Status |
| `created_by_user_id` | `uuid` | sim | - | FK `users.id` | Criador (aceite) |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |
| `revoked_at` | `timestamptz` | não | null | - | Revogação |
| `revoked_by_user_id` | `uuid` | não | null | FK `users.id` | Quem revogou |

Constraint parcial: `unique (student_user_id, professional_user_id, scope) where status='active'`.

#### `invites`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `student_user_id` | `uuid` | sim | - | FK `users.id` | Dono |
| `scope` | `text` | sim | - | check in (`training`,`nutrition`) | Escopo |
| `code_hash` | `text` | sim | - | unique, sha256 | Hash do código |
| `code_prefix` | `text` | sim | - | 6 chars | Apoio visual/auditoria |
| `expires_at` | `timestamptz` | sim | - | > created_at | Expiração (7d) |
| `status` | `text` | sim | `'pending'` | check in (`pending`,`accepted`,`expired`,`revoked`) | Estado |
| `accepted_by_user_id` | `uuid` | não | null | FK `users.id` | Profissional |
| `accepted_at` | `timestamptz` | não | null | - | Aceite |
| `revoked_at` | `timestamptz` | não | null | - | Revogação |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |

#### `data_requests`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `user_id` | `uuid` | sim | - | FK `users.id` | Titular |
| `type` | `text` | sim | - | check in (`export`,`delete`) | Tipo |
| `status` | `text` | sim | `'requested'` | check in (`requested`,`processing`,`completed`,`failed`) | Estado |
| `payload` | `jsonb` | sim | `'{}'::jsonb` | - | Metadados (format, reason) |
| `result_path` | `text` | não | null | path Storage | Arquivo export |
| `error_code` | `text` | não | null | - | Erro |
| `requested_at` | `timestamptz` | sim | `now()` | - | Solicitação |
| `completed_at` | `timestamptz` | não | null | - | Conclusão |
| `created_at` | `timestamptz` | sim | `now()` | - | Criação |

#### `audit_logs`

| Campo | Tipo | Obrigatório | Default | Restrições | Descrição |
|---|---|---|---|---|---|
| `id` | `uuid` | sim | `gen_random_uuid()` | PK | ID |
| `actor_user_id` | `uuid` | não | null | FK `users.id` | Ator (null=sistema) |
| `action` | `text` | sim | - | ex: `invite.accepted` | Ação |
| `resource_type` | `text` | sim | - | - | Tipo recurso |
| `resource_id` | `uuid/text` | não | null | - | ID recurso |
| `target_user_id` | `uuid` | não | null | FK `users.id` | Titular afetado |
| `metadata` | `jsonb` | sim | `'{}'::jsonb` | sem PII sensível | Contexto |
| `ip` | `inet` | não | null | - | IP |
| `user_agent` | `text` | não | null | truncado | UA |
| `trace_id` | `text` | não | null | - | Correlação |
| `created_at` | `timestamptz` | sim | `now()` | - | Evento |

### 5.2 Índices, constraints e relacionamentos

- `users(email)` unique; `users(role,status)` index.
- `auth_identities(user_id)` index; unique `(provider, provider_user_id)`.
- `profiles(user_id)` unique.
- `consent_documents(type, active)` index; unique `(type, version)`.
- `consents(user_id,type,accepted_at desc)` index; unique `(user_id,type,version)`.
- `invites(code_hash)` unique; `invites(student_user_id,status,created_at desc)` index; `invites(expires_at,status)` index.
- `professional_links(student_user_id, scope, status)` index; `professional_links(professional_user_id, scope, status)` index; unique parcial ativo.
- `data_requests(user_id,type,status,requested_at desc)` index.
- `audit_logs(target_user_id,created_at desc)` index; `audit_logs(actor_user_id,created_at desc)` index; `audit_logs(action,created_at desc)` index.
- FKs com `ON DELETE RESTRICT` para auditabilidade onde apropriado (`audit_logs`, `consents`) e `CASCADE` apenas em `auth_identities/profiles` (dados dependentes diretos). **Assunção:** usar RESTRICT em `users` quando houver registros sensíveis; exclusão lógica é o caminho padrão.

### 5.3 Migração de dados

| Migração | Descrição | Forward | Rollback | Risco |
|---|---|---|---|---|
| `0001_enable_extensions.sql` | Extensões | `pgcrypto`, `citext` | drop apenas se vazio (não recomendado) | Baixo |
| `0002_create_users_profiles_identities.sql` | Tabelas base | create tables/indexes/triggers `updated_at` | drop tables (greenfield) | Médio |
| `0003_create_consents.sql` | Consentimentos | create `consent_documents`, `consents` | drop tables | Baixo |
| `0004_create_links_invites.sql` | Vínculos/convites | create tables + unique parcial | drop tables | Baixo |
| `0005_create_data_requests_audit.sql` | LGPD/auditoria | create tables | drop tables | Baixo |
| `0006_apply_rls_policies.sql` | RLS | enable RLS + policies | disable policies/RLS | Alto (acesso) |
| `0007_seed_initial_consent_docs.sql` (seed) | Docs ativos iniciais | insert terms/privacy/health_data v1 | delete seed ids | Baixo |

Estratégia: migrations aditivas; nomes timestampados `YYYYMMDDHHMMSS_*.sql`. Rollback em produção via migração compensatória (expand/contract). Greenfield permite reset em dev.

## 6. Contratos de interface detalhados

### 6.1 APIs/endpoints

Convenções:
- Base: `/v1`. JSON UTF-8.
- Auth: `Authorization: Bearer <supabase_jwt>` para rotas protegidas.
- Sucesso: payload direto (sem envelope) ou `{ data: ... }` não usado; usar objeto simples.
- Erro padrão (A-010):

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Dados inválidos",
  "details": [{"field":"email","issue":"invalid_format"}],
  "traceId": "req_01J..."
}
```

#### `POST /v1/auth/session/sync`
- **Objetivo:** sincronizar/upsert usuário local após login Supabase (RF-001/002/004/009).
- **Auth/permissão:** Bearer JWT válido.
- **Request:**
```json
{}
```
- **Response sucesso (200):**
```json
{
  "user": {"id":"uuid","email":"a@b.com","name":null,"role":"student","status":"active"},
  "profile": {"userId":"uuid","locale":"pt-BR","units":"metric","avatarPath":null,"preferences":{}},
  "consentsPending": ["terms","privacy","health_data"]
}
```
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 401 `UNAUTHORIZED` | JWT ausente/inválido/expirado | erro padrão | sim após refresh |
| 403 `ACCOUNT_BLOCKED` | usuário blocked/deleted | erro padrão | não |
| 500 `INTERNAL_ERROR` | falha DB | erro padrão | sim |

#### `GET /v1/me`
- **Objetivo:** obter contexto autenticado (RF-004/005/009).
- **Auth/permissão:** Bearer.
- **Request:** vazio.
- **Response sucesso (200):**
```json
{
  "user": {"id":"uuid","email":"a@b.com","name":"Ana","role":"student","status":"active"},
  "profile": {"userId":"uuid","locale":"pt-BR","units":"metric","avatarPath":"avatars/uuid.png","preferences":{}},
  "consents": [{"type":"health_data","version":"2026-12-15","acceptedAt":"2026-12-15T10:00:00Z"}]
}
```
- **Erros:** 401 `UNAUTHORIZED`.

#### `POST /v1/auth/logout`
- **Objetivo:** registrar logout e invalidar sessão lógica (RF-009).
- **Auth/permissão:** Bearer.
- **Request:**
```json
{ "allSessions": false }
```
- **Response sucesso (200):**
```json
{ "ok": true }
```
- **Erros:** 401 `UNAUTHORIZED`. 400 `VALIDATION_ERROR`.
- **Comportamento:** se `allSessions=true`, incrementa `users.token_version` e (best-effort) chama Supabase Admin signOut. Cliente sempre descarta sessão local.

#### `POST /v1/auth/password-recovery`
- **Objetivo:** solicitar recuperação de senha (RF-003).
- **Auth/permissão:** Público + rate limit.
- **Request:**
```json
{ "email": "a@b.com" }
```
- **Response sucesso (200):** sempre genérico (anti-enumeração).
```json
{ "ok": true }
```
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 400 `VALIDATION_ERROR` | e-mail inválido | erro padrão | não |
| 429 `RATE_LIMITED` | excesso | erro padrão | sim após janela |

#### `GET /v1/profiles/me`
- **Objetivo:** obter perfil próprio (RF-005).
- **Auth/permissão:** Bearer (owner).
- **Response (200):** `{ "profile": { ... } }`
- **Erros:** 401, 404 `PROFILE_NOT_FOUND`.

#### `PATCH /v1/profiles/me`
- **Objetivo:** editar perfil próprio (RF-005).
- **Auth/permissão:** Bearer (owner).
- **Request:**
```json
{
  "name": "Ana Silva",
  "locale": "pt-BR",
  "units": "metric",
  "preferences": {"theme":"light"},
  "avatarPath": "avatars/<userId>/avatar.png"
}
```
- **Response (200):** `{ "profile": { ... } }`
- **Erros:** 400 `VALIDATION_ERROR`, 401, 403 `FORBIDDEN`.

#### `POST /v1/profiles/me/avatar/upload-url`
- **Objetivo:** gerar URL assinada de upload (RF-005, A-007).
- **Auth/permissão:** Bearer.
- **Request:**
```json
{ "contentType": "image/png", "fileName": "avatar.png" }
```
- **Response (200):**
```json
{ "uploadUrl": "https://...", "path": "avatars/<userId>/<uuid>.png", "expiresInSeconds": 300 }
```
- **Erros:** 400 `INVALID_FILE_TYPE` (apenas png/jpeg/webp), 413/400 `FILE_TOO_LARGE` (max 2MB declarado), 401.

#### `GET /v1/consents/current`
- **Objetivo:** listar documentos ativos (RF-007).
- **Auth/permissão:** Bearer.
- **Request:** `?types=terms,privacy,health_data` (opcional).
- **Response (200):**
```json
{ "documents": [ { "type":"health_data","version":"2026-12-15","title":"Consentimento Saúde","contentHash":"sha256:...","url":"..." } ] }
```

#### `POST /v1/consents/accept`
- **Objetivo:** registrar aceite versionado (RF-007, RN-001).
- **Auth/permissão:** Bearer.
- **Request:**
```json
{ "type": "health_data", "version": "2026-12-15", "accepted": true }
```
- **Response (201 ou 200 idempotente):**
```json
{ "consent": { "id":"uuid","type":"health_data","version":"2026-12-15","acceptedAt":"..." } }
```
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 400 `VALIDATION_ERROR` | accepted!=true ou tipo inválido | erro padrão | não |
| 404 `CONSENT_DOCUMENT_NOT_FOUND` | versão não ativa/existente | erro padrão | não |
| 409 `CONSENT_ALREADY_ACCEPTED` | mesma versão já aceita (opcional; preferir 200 idempotente) | erro padrão | não |

#### `GET /v1/consents/me`
- **Objetivo:** listar consentimentos do usuário (RF-007).
- **Auth/permissão:** Bearer.
- **Response (200):** `{ "consents": [ ... ] }`

#### `POST /v1/invites`
- **Objetivo:** criar convite (RF-006, RN-003).
- **Auth/permissão:** Bearer + role `student`.
- **Request:**
```json
{ "scope": "training" }
```
- **Response (201):**
```json
{ "invite": { "id":"uuid","code":"ABCD-EFGH-IJKL","scope":"training","expiresAt":"2026-12-22T12:00:00Z" } }
```
- **Erros:** 400 `VALIDATION_ERROR`, 403 `FORBIDDEN`, 429 `RATE_LIMITED`.

#### `POST /v1/invites/accept`
- **Objetivo:** aceitar convite e criar vínculo (RF-006/010, RN-002/003).
- **Auth/permissão:** Bearer + role `personal` ou `nutritionist`.
- **Request:**
```json
{ "code": "ABCD-EFGH-IJKL" }
```
- **Response (200):**
```json
{ "link": { "id":"uuid","studentUserId":"uuid","professionalUserId":"uuid","scope":"training","status":"active" } }
```
- **Erros:**
| Código/erro | Condição | Payload/mensagem | Retry? |
|---|---|---|---|
| 400 `INVITE_INVALID` | código inexistente | erro padrão | não |
| 400 `INVITE_EXPIRED` | expirado | erro padrão | não |
| 409 `INVITE_ALREADY_USED` | usado/revogado | erro padrão | não |
| 403 `ROLE_SCOPE_MISMATCH` | personal!=training ou nutritionist!=nutrition | erro padrão | não |
| 403 `SELF_LINK_NOT_ALLOWED` | mesmo usuário | erro padrão | não |

#### `GET /v1/professional-links`
- **Objetivo:** listar vínculos do usuário (RF-006).
- **Auth/permissão:** Bearer (student ou professional).
- **Request:** `?status=active`.
- **Response (200):** `{ "links": [ ... ] }`

#### `DELETE /v1/professional-links/{id}`
- **Objetivo:** revogar vínculo (RF-006/RN-002).
- **Auth/permissão:** Bearer; student dono, professional participante ou admin.
- **Response (200):** `{ "ok": true }`
- **Erros:** 403 `FORBIDDEN`, 404 `LINK_NOT_FOUND`, 409 `LINK_ALREADY_REVOKED`.

#### `POST /v1/me/export`
- **Objetivo:** solicitar exportação de dados (RF-008).
- **Auth/permissão:** Bearer (titular).
- **Request:**
```json
{ "format": "json" }
```
- **Response (200 ou 202):**
```json
{ "requestId":"uuid","status":"completed","downloadUrl":"https://signed..." }
```
- **Erros:** 401, 409 `REQUEST_ALREADY_IN_PROGRESS`, 500.

#### `POST /v1/me/delete`
- **Objetivo:** solicitar exclusão/anonimização (RF-008/RN-004).
- **Auth/permissão:** Bearer (titular).
- **Request:**
```json
{ "confirm": true, "reason": "opcional" }
```
- **Response (202/200):**
```json
{ "requestId":"uuid","status":"completed" }
```
- **Erros:** 400 `CONFIRMATION_REQUIRED`, 401, 409 `REQUEST_ALREADY_IN_PROGRESS`.

#### `GET /v1/admin/users`
- **Objetivo:** suporte/admin listar usuários (RF-004/RF-008).
- **Auth/permissão:** Bearer + role `admin`.
- **Request:** `?page=1&pageSize=20&status=&role=&q=`
- **Response (200):** `{ "items": [ ... ], "page":1, "pageSize":20, "total": 0 }`

#### `PATCH /v1/admin/users/{id}/role`
- **Objetivo:** alterar papel (RF-004).
- **Auth/permissão:** admin.
- **Request:** `{ "role": "personal" }`
- **Response (200):** `{ "user": { ... } }`
- **Erros:** 400, 403, 404.

#### `GET /v1/admin/audit-logs`
- **Objetivo:** consultar auditoria (RF-008/RF-010).
- **Auth/permissão:** admin.
- **Request:** `?actorUserId=&targetUserId=&action=&from=&to=&page=&pageSize=`
- **Response (200):** `{ "items": [ ... ], "page":1, "pageSize":50, "total":0 }`

### 6.2 Eventos/mensagens (se aplicável)

#### `audit.log.recorded` (lógico, interno)
- **Schema/payload:** `{ action, actorUserId, targetUserId, resourceType, resourceId, metadata, traceId, ip }`
- **Produtor/consumidor:** módulos de domínio -> `AuditService` -> `audit_logs`.
- **Idempotência/dedup:** não deduplicado globalmente; ações críticas usam idempotência de negócio (ex.: consent unique, invite status transition).
- **Ordenação/garantias:** mesma transação para ações críticas (aceite consentimento, aceite convite, revogação, delete). Se insert audit falhar, faz rollback da ação.

#### `data_request.created` (futuro)
- **Payload:** `{ requestId, userId, type, format }`
- **Produtor/consumidor:** `users` module -> worker futuro.
- **Idempotência:** por `requestId`; consumer idempotente por status.

### 6.3 Interfaces internas (assinaturas)

- `AuthJwtVerifier.verify(token: string): Promise<JwtClaims>` — valida assinatura/issuer/audience/exp; retorna `sub`, `email`, `role?`, `aal?`.
- `CurrentUserFactory.fromClaims(claims): Promise<AuthContext>` — carrega usuário local e checa `status/token_version`.
- `SessionSyncService.sync(claims): Promise<SessionSyncResult>` — upsert idempotente user/profile/identity; retorna consents pendentes.
- `ConsentService.getCurrent(types?): Promise<ConsentDocument[]>`
- `ConsentService.accept(userId, dto, reqMeta): Promise<ConsentRecord>` — valida doc ativo, insere append-only, audita.
- `ConsentService.hasHealthDataConsent(userId): Promise<boolean>` — gate para anamnese futura.
- `InviteService.create(studentId, scope): Promise<InviteCreated>` — gera código, hash SHA-256, expira +7d.
- `InviteService.accept(professionalId, role, code): Promise<ProfessionalLink>` — transação com `SELECT ... FOR UPDATE`.
- `ProfessionalLinkService.revoke(actor, linkId): Promise<void>` — valida ownership/participação/admin.
- `ProfessionalLinkGuard.assertAccess(actor, studentId, scope): Promise<void>` — usado por capacidades futuras.
- `DataRequestService.export(userId): Promise<DataRequestResult>`
- `DataRequestService.delete(userId, reason?): Promise<DataRequestResult>`
- `AuditService.record(event): Promise<void>` — sanitiza metadata/PII.

## 7. Lógica detalhada e algoritmos

### 7.1 Session sync (idempotente)

- **Entrada:** JWT claims (`sub`, `email`, provider claims quando disponíveis).
- **Saída:** `SessionSyncResult`.
- **Passos (pseudocódigo):**
```text
1. verificar JWT (assinatura/exp/iss/aud)
2. begin tx
3. upsert users by id=sub
     - on insert: email, role default 'student', status 'active'
     - on conflict: atualizar email se mudou; manter role/status locais
4. upsert profile by user_id (defaults pt-BR/metric/{})
5. upsert auth_identity (provider, provider_user_id) quando disponível
6. calcular consentsPending comparando consent_documents ativos vs consents do user
7. insert audit_log action='auth.session_synced' (actor=sub)
8. commit
9. return user+profile+consentsPending
```
- **Invariantes/validações:** `users.id == auth.sub`; usuário `deleted/blocked` => 403.
- **Idempotência/concorrência:** upserts por unique keys; transação serializável não necessária (read committed + uniques).

### 7.2 Aceite de consentimento (RN-001/RNF-003)

- **Entrada:** `userId`, `{type,version,accepted}`, `ip/userAgent`.
- **Saída:** registro de consentimento.
- **Passos:**
```text
1. validar accepted == true
2. buscar consent_document ativo por type+version
3. se não existir -> 404
4. inserir consent (user_id,type,version,document_hash,accepted_at,ip,ua)
   on conflict (user_id,type,version) do nothing
5. se inseriu -> audit_log 'consent.accepted'
6. retornar consent existente/novo
```
- **Invariantes:** append-only; sem update/delete; versão deve ser ativa.
- **Idempotência:** unique constraint + conflict do nothing.

### 7.3 Criação/aceite de convite (RN-003, RF-006)

- **Entrada criação:** `studentId`, `scope`.
- **Saída criação:** código em claro (uma vez), expiração.
- **Passos criação:**
```text
1. validar role student
2. gerar code = base32url(10 bytes) formatado XXXX-XXXX-XXXX
3. code_hash = sha256(code + INVITE_CODE_PEPPER)
4. expires_at = now() + interval '7 days'
5. insert invite(status='pending')
6. audit_log 'invite.created' (metadata: scope, expires_at, code_prefix)
7. retornar code + expiresAt
```
- **Entrada aceite:** `professionalId`, `professionalRole`, `code`.
- **Saída aceite:** `professional_link`.
- **Passos aceite:**
```text
1. code_hash = sha256(code + pepper)
2. begin tx
3. select invite where code_hash for update
4. se não achar -> 400 INVITE_INVALID
5. se status != pending -> 409 INVITE_ALREADY_USED
6. se expires_at < now() -> update status='expired', 400 INVITE_EXPIRED
7. validar role-scope: personal->training, nutritionist->nutrition
8. validar student_user_id != professionalId
9. upsert professional_link ativo (student,professional,scope)
10. update invite status='accepted', accepted_by, accepted_at
11. audit_log 'invite.accepted' e 'professional_link.created'
12. commit
```
- **Concorrência:** `FOR UPDATE` evita duplo aceite; unique parcial evita vínculo ativo duplicado.

### 7.4 Gate de autorização para dados de aluno (RN-002/RF-010)

- **Entrada:** `actor`, `studentUserId`, `scope`.
- **Passos:**
```text
1. se actor.role == 'admin' -> permitir (com audit quando acesso a dado sensível)
2. se actor.id == studentUserId -> permitir
3. buscar professional_link ativo (professional=actor.id, student=studentUserId, scope, status='active')
4. se não existir -> audit_log 'access.denied' e retornar 403 ACCESS_DENIED
5. permitir
```
- **Invariante:** toda negação relevante gera audit.

### 7.5 Exportação (RF-008)

- **Entrada:** `userId`, `format=json`.
- **Passos:**
```text
1. verificar request ativa (type=export,status in requested/processing) -> 409
2. insert data_request(status='processing')
3. coletar dados: user, profile, consents, invites, professional_links, data_requests
4. serializar JSON e medir tamanho
5. se <= limite: upload para bucket privado 'exports/<userId>/<requestId>.json'
6. gerar signed URL curta (ex: 15 min)
7. update data_request completed + result_path
8. audit_log 'data.export.completed'
9. retornar downloadUrl
```
- **Falha:** marca `failed`, registra `error_code`, audita `data.export.failed`.

### 7.6 Exclusão/anonimização (RF-008/RN-004)

- **Entrada:** `userId`, `confirm=true`, `reason`.
- **Passos:**
```text
1. validar confirm==true
2. verificar request delete ativa -> 409
3. begin tx
4. insert data_request(delete, processing)
5. update users set status='deleted', deleted_at=now(), name=null,
   email='deleted+'||id||'@anon.local', anonymized_at=now(), token_version=token_version+1
6. anonimizar profiles (avatar_path=null, preferences='{}')
7. revogar professional_links ativos do usuário (student ou professional)
8. revogar invites pendentes
9. insert audit_log 'account.delete.requested/completed'
10. update data_request completed
11. commit
12. best-effort: Supabase Admin signOut/revoke
```
- **Invariantes:** sem hard-delete em MVP; PII removida/mascarada; trilha de auditoria preservada sem PII desnecessária.
- **Questão em aberto:** retenção fiscal/legal pode exigir exceções (Q-002 PRD).

## 8. Tratamento de erros, edge cases e estados

| Caso | Detecção | Comportamento | Log/métrica | Código/erro |
|---|---|---|---|---|
| JWT ausente/inválido/expirado | guard JWT | 401 e pedir refresh/login | warn `auth.jwt_invalid` | `UNAUTHORIZED` |
| Usuário bloqueado/deletado | CurrentUserFactory | 403 | warn `auth.user_blocked` | `ACCOUNT_BLOCKED` |
| Role insuficiente | RolesGuard | 403 | warn + audit quando recurso sensível | `FORBIDDEN` |
| Acesso a aluno não vinculado | ProfessionalLinkGuard | 403 + audit | audit `access.denied`, metric | `ACCESS_DENIED` |
| Consentimento de versão inexistente | consents.accept | 404 | info | `CONSENT_DOCUMENT_NOT_FOUND` |
| Consentimento duplicado | unique conflict | retornar registro existente (idempotente) | info | 200 |
| Convite inválido | hash não encontrado | 400 | warn | `INVITE_INVALID` |
| Convite expirado | `expires_at < now()` | marca expired, 400 | info | `INVITE_EXPIRED` |
| Convite já usado/revogado | status != pending | 409 | info | `INVITE_ALREADY_USED` |
| Scope incompatível com role | regra de aceite | 403 | warn | `ROLE_SCOPE_MISMATCH` |
| Self-link | ids iguais | 403 | warn | `SELF_LINK_NOT_ALLOWED` |
| Export/delete duplicado | request ativa | 409 | info | `REQUEST_ALREADY_IN_PROGRESS` |
| Delete sem confirmação | DTO validation | 400 | info | `CONFIRMATION_REQUIRED` |
| Upload avatar tipo/tamanho inválido | validação DTO | 400 | info | `INVALID_FILE_TYPE`/`VALIDATION_ERROR` |
| Falha Supabase Admin signOut | exception externa | não bloquear delete concluída; registrar warning | error metric | - |
| Falha ao gravar audit em ação crítica | tx error | rollback da ação | error | `INTERNAL_ERROR` |

## 9. Segurança e privacidade (implementação)

- **AutN/AuthZ:** `SupabaseJwtGuard` em todas rotas privadas; `RolesGuard` por metadata; `OwnershipGuard` para `/me`; `ProfessionalLinkGuard` para acesso por escopo. Admin routes sob `@Roles('admin')`.
- **Validação/sanitização:** DTOs com Zod/class-validator; whitelist `ValidationPipe`; limites de tamanho (JSON 100kb, avatar 2MB, nome 120 chars).
- **Proteção de dados/PII:** não armazenar senha; não logar JWT/PII sensível; mascarar e-mail em logs (`a***@b.com`); `audit_logs.metadata` sem payload clínico.
- **RLS (defesa em profundidade):** habilitar RLS em todas as tabelas. Policies:
  - `users/profiles/consents/data_requests`: `auth.uid() = user_id/id` para select/update próprio (com restrições de colunas por API).
  - `invites`: aluno dono CRUD limitado; profissional só leitura de convite aceito por ele.
  - `professional_links`: visível para aluno ou profissional participante.
  - `audit_logs`: sem acesso direto por usuário comum; leitura por role de serviço/admin apenas.
- **Auditoria:** eventos mínimos `auth.session_synced`, `auth.logout`, `consent.accepted`, `invite.created`, `invite.accepted`, `professional_link.revoked`, `access.denied`, `data.export.*`, `data.delete.*`, `admin.user.role_changed`.
- **Segredos/configuração:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (somente API), `SUPABASE_JWT_AUD`, `SUPABASE_JWT_ISSUER`, `INVITE_CODE_PEPPER`, `EXPORT_SIGNED_URL_TTL_SECONDS`. `.env` por ambiente; nunca no front service role.
- **Rate limiting:** Throttler global + override: `password-recovery` 5 req/15min/IP, `session/sync` 30/min, `invites` 10/h/user, `invites/accept` 20/h/user.

## 10. Observabilidade (implementação)

- **Logs:** Pino/Nest logger JSON com campos `timestamp,level,traceId,requestId,method,path,statusCode,latencyMs,userId,action,errorCode`. Redação de campos sensíveis.
- **Métricas:** `http_requests_total{route,method,status}`, `http_request_duration_ms{route}`, `auth_sync_total{result}`, `consent_accept_total{type}`, `invite_created_total{scope}`, `invite_accept_total{result}`, `access_denied_total{resource,scope}`, `data_request_total{type,status}`.
- **Traces/spans:** OTel (opcional MVP) em HTTP inbound, DB queries, chamadas Supabase Admin/Storage.
- **Alertas:** 5xx > 2%/5min (alta); p95 auth > 2s/10min (média); `data_request` failed > 0 (alta); pico `access_denied_total` (média).

## 11. Performance e capacidade

- **Metas:** login/cadastro percepção < 2s p95; endpoints CRUD < 300ms p95 (exceto export).
- **Estratégias:** índices por FK/status/data; paginação keyset/offset em admin; JWKS cache em memória (TTL 10 min); `select` colunas necessárias; JSON export por stream quando possível.
- **Limites/timeouts/retries:** timeout HTTP API 10s (export 30s); Supabase client timeout 5s; retries apenas para operações idempotentes de leitura (máx 2). Convite: max 20 convites pendentes por aluno/escopo (Assunção).

## 12. Plano de mudanças (arquivos/módulos)

| Ação | Caminho/arquivo | Mudança detalhada | RF/RNF |
|---|---|---|---|
| criar | `package.json`, `turbo.json`, `bun.workspaces` | Monorepo Turborepo/Bun, scripts dev/build/test/lint | OT-001 |
| criar | `apps/api/src/main.ts` | Bootstrap NestJS, ValidationPipe, helmet, CORS, logger, traceId | RNF-002/003 |
| criar | `apps/api/src/modules/auth/*` | JWT verifier, guards, session sync/logout endpoints | RF-001..004, RF-009, RF-010 |
| criar | `apps/api/src/modules/users/*` | `GET /me`, export/delete, admin users/role | RF-004, RF-008, RN-004 |
| criar | `apps/api/src/modules/profiles/*` | perfil GET/PATCH, signed upload URL | RF-005 |
| criar | `apps/api/src/modules/consents/*` | current/accept/me, consent guard/service | RF-007, RN-001 |
| criar | `apps/api/src/modules/professional-links/*` | invites/links endpoints e regras de escopo | RF-006, RF-010, RN-002/003 |
| criar | `apps/api/src/modules/audit/*` | AuditService + repository append-only | RF-008, RF-010, A-006 |
| criar | `apps/api/src/modules/health/*` | `/health` liveness/readiness | RNF-005 |
| criar | `packages/shared/src/contracts/*` | DTOs/tipos/envelope de erro/códigos | A-010 |
| criar | `packages/shared/src/enums/*` | roles, scopes, statuses | RF-004/006 |
| criar | `apps/web/src/features/auth/*` | telas login/cadastro/recovery/callback | RF-001..003 |
| criar | `apps/web/src/features/onboarding/*` | aceite LGPD e bloqueio de anamnese | RF-007, RN-001 |
| criar | `apps/web/src/features/profile/*` | perfil/conta/export/delete | RF-005, RF-008 |
| criar | `apps/web/src/features/links/*` | convite e vínculos | RF-006 |
| criar | `apps/web/src/lib/supabase.ts` | Supabase client (anon key) | RF-001/002 |
| criar | `apps/web/src/lib/api.ts` | fetch wrapper com Bearer/traceId/erros | A-010 |
| criar | `supabase/migrations/0001_*.sql`..`0006_*.sql` | DDL, índices, RLS | RF/RNF dados |
| criar | `supabase/seed/001_consent_documents.sql` | versões iniciais de termos/políticas | RF-007 |
| criar | `apps/api/test/*` | Jest/Supertest integração | qualidade |
| criar | `apps/web/src/**/*.test.tsx` / `packages/shared/**/*.test.ts` | Vitest unitários | qualidade |

## 13. Plano de testes

### 13.1 Unitários

| Caso | Cobre | Entrada | Resultado esperado |
|---|---|---|---|
| JWT guard rejeita token expirado | RF-009/RNF-002 | token `exp` passado | 401 `UNAUTHORIZED` |
| RolesGuard bloqueia não-admin | RF-004 | role=student em rota admin | 403 `FORBIDDEN` |
| ConsentService aceita versão ativa | RF-007/RN-001 | type+version válidos | consent criado + audit |
| ConsentService rejeita sem doc ativo | RF-007 | versão inexistente | 404 `CONSENT_DOCUMENT_NOT_FOUND` |
| ConsentService idempotente | RF-007 | mesmo user/type/version | retorna existente, sem duplicar |
| InviteService gera hash/expiração 7d | RN-003 | scope=training | invite pending, expires_at +7d |
| InviteService bloqueia escopo incompatível | RF-006 | nutritionist + training | 403 `ROLE_SCOPE_MISMATCH` |
| LinkGuard bloqueia não vinculado | RF-010/RN-002 | professional sem link | 403 + `access.denied` |
| DeleteService exige confirmação | RN-004 | confirm=false | 400 `CONFIRMATION_REQUIRED` |
| DeleteService anonimiza PII | RF-008/RN-004 | confirm=true | email/nome mascarados, status deleted |

### 13.2 Integração/contrato

| Caso | Componentes | Cenário | Resultado esperado |
|---|---|---|---|
| Sync cria usuário local | API+DB+JWT mock | POST `/v1/auth/session/sync` novo | 200, user/profile criados |
| Sync idempotente | API+DB | chamada repetida | 200, sem duplicidade |
| Perfil update próprio | API+DB | PATCH `/v1/profiles/me` | 200, campos atualizados |
| Consent accept + list | API+DB | POST accept e GET me | consent versionado persistido |
| Convite create/accept | API+DB | student cria, personal aceita | link active, invite accepted |
| Convite expirado | API+DB | invite expires_at passado | 400 `INVITE_EXPIRED` |
| Acesso negado sem vínculo | API+DB+guard | personal acessa aluno não vinculado | 403 e audit `access.denied` |
| Export request | API+DB+Storage mock | POST `/v1/me/export` | 200/202 com requestId/downloadUrl |
| Delete request | API+DB+Supabase Admin mock | POST `/v1/me/delete` | status deleted, vínculos revogados |
| Admin altera role | API+DB | PATCH admin users role | role atualizado + audit |

### 13.3 E2E / aceite técnico

- [ ] RF-001/002: login/cadastro via Supabase Auth e sync local no primeiro acesso.
- [ ] RF-003: recovery dispara fluxo e resposta é genérica.
- [ ] RF-005: usuário edita perfil e avatar (signed URL).
- [ ] RF-007/RN-001: sem `health_data` consentido, tentativa de ação sensível futura retorna `CONSENT_REQUIRED`.
- [ ] RF-006/RN-003: convite expira em 7 dias e não pode ser reutilizado.
- [ ] RF-009: logout encerra sessão local; `allSessions` incrementa `token_version`.
- [ ] RF-010/RN-002: acesso não vinculado negado e auditado.
- [ ] RF-008/RN-004: exportação disponível ao titular; exclusão confirma e anonimiza.

## 14. Rollout, migração e rollback

- **Pré-requisitos:** projeto Supabase criado; buckets `avatars` e `exports` privados; variáveis de ambiente; documentos LGPD publicados (D-002).
- **Passos de deploy:**
  1. Aplicar migrations `0001..0006` em staging.
  2. Executar seed de `consent_documents`.
  3. Deploy `apps/api` com envs Supabase/Admin.
  4. Deploy `apps/web` com `SUPABASE_URL/ANON_KEY` e `API_URL`.
  5. Smoke tests: session sync, consent accept, invite flow.
- **Feature flag/config:** `FEATURE_SOCIAL_LOGIN`, `FEATURE_PROFESSIONAL_LINKING`, `FEATURE_DATA_EXPORT_DELETE` (env/config MVP).
- **Backfill/migração:** greenfield, sem backfill. Se houver usuários Auth pré-existentes, rodar job de sync sob demanda no primeiro login.
- **Critério de sucesso pós-deploy:** taxa 5xx < 1%, p95 sync < 500ms, fluxos E2E críticos passando, audit logs gravando.
- **Rollback:** rollback de deploy web/api; desabilitar feature flags; migrations aditivas mantidas. Em falha grave de RLS, aplicar policy corretiva por migration compensatória (não desabilitar RLS em produção).

## 15. Riscos e mitigação

| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| RT-001 | Divergência entre regra na API e RLS | Alto | Média | Testes de autorização em DB e API; matriz de policies; revisão conjunta |
| RT-002 | Config OAuth/redirect incorreta | Médio | Média | fallback email/senha, checklist env por ambiente, logs de auth |
| RT-003 | Vazamento de PII em logs/metadata | Alto | Baixa | redaction, schema de audit, revisão e testes |
| RT-004 | Exportação síncrona lenta | Médio | Média | limite tamanho/timeout, 202 + request assíncrona futura |
| RT-005 | Lock-in Supabase Auth | Médio | Média | adapter `AuthProvider` no módulo auth |
| RT-006 | Exclusão conflita com retenção legal | Alto | Média | anonimização default; política jurídica (Q-002) antes de GA |
| RT-007 | Duplo aceite de convite | Médio | Baixa | transação + `FOR UPDATE` + unique constraints |

## 16. Questões em aberto

- **Q-001 (PRD):** Idade mínima/tratamento de menores (<18) — impacta onboarding e consentimento.
- **Q-002 (PRD):** Retenção pós-exclusão para dados fiscais/legais — impacta anonimização/retention job.
- **Q-003 (PRD):** Verificação de credencial profissional (CREF/CRN) — fora do MVP, pode exigir campos e workflow.
- **Q-004 (Técnica):** ORM final: Drizzle (recomendado) vs Prisma vs SQL puro.
- **Q-005 (Técnica):** Uso de Supabase client direto no front para dados (além de Auth) vs somente API NestJS. Recomendado: somente Auth no client; dados via API.
- **Q-006 (Técnica):** Estratégia de deploy/CI/CD e ambientes Supabase (dev/stage/prod).
- **Q-007 (Técnica):** Lint/format (ESLint+Prettier vs Biome) e pipeline CI.
- **Q-008 (Técnica):** Contrato compartilhado: OpenAPI gerado pelo NestJS vs Zod schemas em `packages/shared` (recomendado Zod + OpenAPI).
- **Q-009 (Técnica):** Limite de convites ativos por aluno/escopo e política de revogação/regen.
- **Q-010 (Técnica):** Mecanismo de export assíncrono em V1 (queue/cron/edge function).
- **Q-011 (Técnica):** Política final quando falhar gravação de audit em ação não crítica (best-effort vs bloqueio).

## 17. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial do DTD a partir do PTD, PRD e stack padrão; premissas Q&A incorporadas como assunções |