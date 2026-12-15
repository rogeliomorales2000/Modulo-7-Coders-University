---
title: "PTD — Conta, Acesso & Perfis"
type: ptd
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Tech Lead / Engenharia (a definir)"
source_prd: "docs/prds/conta-acesso-perfis/PRD-conta-acesso-perfis.md"
stakeholders: ["Produto", "Engenharia", "Design", "Segurança", "Jurídico/LGPD"]
---

# PTD — Conta, Acesso & Perfis

## 1. Resumo técnico

Este PTD define o desenho técnico para a capacidade de **Conta, Acesso & Perfis** do FitNutri AI (MVP). A solução adota a stack padrão do projeto (Turborepo + Bun; React + Vite + Tailwind; NestJS; PostgreSQL/Supabase; Supabase Storage) em um **monólito modular NestJS** com frontend web SPA.

A autenticação será provida por **Supabase Auth** (e-mail/senha e OAuth Google/Apple), com validação de JWT no NestJS e autorização por **RBAC** + escopo de vínculo profissional. Dados de conta/perfil/consentimento/vínculo residem no **Postgres (Supabase)**, com **RLS por `owner_id`** como camada de defesa em profundidade e enforcement também na API. O desenho cobre onboarding, consentimento LGPD versionado, vínculo por convite, gestão de sessões/logout e solicitações de exportação/exclusão de dados, com auditoria de ações sensíveis.

Escopo técnico deste PTD: MVP (RF-001..RF-010, RNF-001..RNF-006, RN-001..RN-004). MFA e gestão avançada de sessões ficam para V2 (fora deste desenho detalhado).

## 2. Contexto e referências

- **PRD fonte:** `docs/prds/conta-acesso-perfis/PRD-conta-acesso-perfis.md`
- **Stack padrão:** `docs/stack-decisions.md`
- **Requisitos relacionados:** RF-001, RF-002, RF-003, RF-004, RF-005, RF-006, RF-007, RF-008, RF-009, RF-010, RNF-001, RNF-002, RNF-003, RNF-004, RNF-005, RNF-006, RN-001, RN-002, RN-003, RN-004
- **Casos de uso relacionados:** UC-001, UC-002, UC-003, UC-004
- **Restrições/decisões pré-existentes:**
  - Web + iOS + Android (PRD). Este PTD detalha web (`apps/web`) e API (`apps/api`); clientes mobile futuros consomem a mesma API REST.
  - pt-BR, BR.
  - RBAC obrigatório para dados de saúde.
  - Stack fixa: Turborepo, Bun, React+Vite+Tailwind, NestJS, Postgres/Supabase, Supabase Storage.
- **Pressupostos técnicos (Assunções):**
  - **A-001 (Assunção, Q&A):** Auth via Supabase Auth (e-mail/senha; OAuth Google/Apple). Sessão JWT emitida pelo Supabase e validada no NestJS.
  - **A-002 (Assunção, Q&A):** RBAC com papéis mínimos `user` (aluno/titular) e `admin` no nível de plataforma, e papéis de domínio `student`, `personal`, `nutritionist` no perfil. Perfis de saúde pertencem ao titular (1:N) conforme PRD; multi-profissional por vínculo é suportado apenas no escopo de vínculo aluno-profissional (treino/dieta). Marketplace/descoberta fora do MVP.
  - **A-003 (Assunção, Q&A):** Dados de conta/perfil no Postgres (Supabase) com RLS por `owner_id`/titular. PII/LGPD: consentimento versionado, exportação e exclusão/anonimização lógica no MVP conforme PRD.
  - **A-004 (Assunção, Q&A):** NestJS modular monolith (`modules: auth, users, profiles, consents, invites/professional-links, audit`). Front React+Vite+Tailwind.
  - **A-005 (Assunção, Q&A):** Sem codebase existente; contratos REST e schemas são propostos. ORM/migrations em aberto (default recomendado: **Drizzle** para tipagem SQL-first + migrations versionadas; alternativa: Prisma). Decisão final no DTD/implementação.
  - **A-006 (Assunção, Q&A):** Observabilidade mínima: logs estruturados, audit log para ações sensíveis.
  - **A-007 (Assunção):** O "papel" do PRD (aluno/personal/nutricionista/admin) é modelado como `role` de domínio; `admin` também recebe claim/autorização administrativa. Um usuário pode ter um papel principal no MVP (simplificação). Evolução para multi-role em V2 se necessário.
  - **A-008 (Assunção):** Armazenamento de foto de perfil usa Supabase Storage (bucket privado `avatars`), com URL assinada/controlled access.
  - **A-009 (Assunção):** Recuperação de senha e confirmação de e-mail são delegadas ao Supabase Auth (templates/fluxo nativo), reduzindo implementação custom.
  - **A-010 (Assunção):** Exportação de dados no MVP gera pacote JSON (assíncrono simplificado: job em background/inline com limite) e disponibiliza download autenticado por tempo limitado. Exclusão é lógica (soft-delete + anonimização) com trilha de auditoria.
  - **A-011 (Assunção):** Rate limiting básico em endpoints de auth/convite (NestJS Throttler) para mitigação de abuso.

## 3. Objetivos técnicos e não-objetivos

### 3.1 Objetivos técnicos
- **OT-001:** Implementar autenticação baseada em Supabase Auth com validação JWT no NestJS (RF-001, RF-002, RF-003, RF-009, RNF-001, RNF-002).
- **OT-002:** Implementar RBAC por papel e autorização por vínculo aluno-profissional (RF-004, RF-006, RF-010, RN-002).
- **OT-003:** Persistir perfil, consentimentos e vínculos com rastreabilidade/auditoria (RF-005, RF-007, RF-008, RN-001, RN-003, RN-004, RNF-003).
- **OT-004:** Expor contratos REST claros para web/mobile, com validação de entrada e erros padronizados (RF-001..RF-010).
- **OT-005:** Garantir proteção de dados (RLS, mínimo privilégio, HTTPS, logs sem PII sensível) (RNF-001..RNF-003, RNF-006).
- **OT-006:** Suportar operação básica (logs estruturados, audit log, métricas de auth) (RNF-005, métricas PRD).

### 3.2 Não-objetivos
- **NOT-001:** SSO corporativo/B2B (NO3 PRD).
- **NOT-002:** Marketplace/descoberta de profissionais (NO1).
- **NOT-003:** Chat/mensageria (NO2).
- **NOT-004:** MFA (CAP-007, V2).
- **NOT-005:** Verificação automática de credencial profissional (CREF/CRN) — Q-003 em aberto.
- **NOT-006:** Implementação mobile nativa neste PTD (apenas contrato API compatível).

## 4. Arquitetura da solução

### 4.1 Visão geral

Abordagem: **monólito modular** no NestJS (`apps/api`) + SPA React (`apps/web`) no monorepo Turborepo. Comunicação síncrona via **REST/JSON**. Supabase provê Postgres, Auth e Storage.

Justificativa: escopo MVP pequeno, equipe/produto em fase inicial, baixo overhead operacional, e alinhado à stack padrão. Módulos NestJS isolam domínios (auth/users/profiles/consents/links/audit) e permitem extração futura se necessário.

Auth: Supabase Auth gerencia credenciais/OAuth/tokens; o NestJS valida o JWT (JWKS/secret conforme config Supabase) e aplica RBAC/autorização de domínio. RLS no Postgres adiciona defesa em profundidade para acesso direto via Supabase (se usado) e para proteção por `owner_id`.

### 4.2 Diagrama (alto nível)

```mermaid
flowchart LR
  U[Usuário\nWeb React/Vite] -->|HTTPS| API[NestJS API\napps/api]
  API -->|Auth/JWKS/SDK| SA[Supabase Auth]
  API -->|SQL/ORM| DB[(PostgreSQL\nSupabase)]
  API -->|Upload/URL assinada| ST[Supabase Storage\navatars/exports]
  API -->|Eventos de auditoria| AL[(audit_logs)]
  SA -->|OAuth| GP[Google/Apple OAuth]
  API -->|Email transacional*| EM[Provedor Email\nSupabase/externo]
```

\* Recuperação de senha e confirmação de e-mail preferencialmente via Supabase Auth (A-009).

### 4.3 Componentes e responsabilidades

| Componente | Responsabilidade | Tecnologia/stack | Requisitos relacionados |
|---|---|---|---|
| `apps/web` | UI de login/cadastro, onboarding LGPD, perfil, convites, gestão de conta | React + Vite + Tailwind | RF-001..RF-009, RNF-006 |
| `apps/api` | API REST, validação, RBAC, orquestração de regras | NestJS (TS) | RF-001..RF-010, RNF-001..RNF-005 |
| `auth` module | Validação JWT Supabase, sessão/contexto do usuário, guards de papel | NestJS + Supabase Auth | RF-001..RF-004, RF-009, RF-010, RNF-002 |
| `users` module | Conta do usuário, estado, exclusão/exportação | NestJS + DB | RF-004, RF-008, RN-004 |
| `profiles` module | Perfil básico e preferências | NestJS + DB + Storage | RF-005 |
| `consents` module | Termos/consentimentos versionados, bloqueio de anamnese sem consentimento | NestJS + DB | RF-007, RN-001, RNF-003 |
| `professional-links` module | Convites, vínculo/revogação, escopo treino/dieta | NestJS + DB | RF-006, RF-010, RN-002, RN-003 |
| `audit` module | Registro de audit log para ações sensíveis | NestJS + DB | RF-008, RF-010, RNF-003, A-006 |
| PostgreSQL (Supabase) | Persistência, constraints, RLS | Postgres | RF-001..RF-010, RNF-003 |
| Supabase Auth | Identidade, senha, OAuth, recuperação | Supabase Auth | RF-001..RF-003, RNF-001, RNF-002 |
| Supabase Storage | Avatares e artefatos de exportação | Supabase Storage | RF-005, RF-008 |

### 4.4 Fluxos principais

#### Fluxo 1 — Cadastro/Login (UC-001, RF-001/002/003/004/009)
1. Usuário escolhe e-mail/senha ou Google/Apple no `apps/web`.
2. Front usa Supabase Auth SDK para `signUp`/`signInWithPassword`/`signInWithOAuth`.
3. Supabase Auth retorna sessão/JWT.
4. Front chama `POST /v1/auth/session` (ou `GET /v1/me`) com Bearer JWT para sincronizar/criar usuário local (`users`, `profiles`) no primeiro acesso.
5. API valida JWT, faz upsert idempotente do usuário, registra audit `auth.login`/`auth.signup_sync`.
6. Front redireciona para onboarding LGPD se consentimento pendente; senão para home.

#### Fluxo 2 — Recuperação de senha (UC-001, RF-003)
1. Usuário informa e-mail na tela de recuperação.
2. Front chama Supabase Auth `resetPasswordForEmail`.
3. Supabase envia link/token com expiração (A-009).
4. Usuário define nova senha no fluxo do Supabase; próximo login usa nova credencial.

#### Fluxo 3 — Consentimento LGPD (UC-002, RF-007, RN-001)
1. Front busca termos ativos: `GET /v1/consents/current`.
2. Usuário aceita; front envia `POST /v1/consents/accept` com `type`, `version`, `accepted=true`.
3. API valida versão ativa, grava `consents` (user, tipo, versão, timestamp, ip/user-agent) e audit `consent.accepted`.
4. API libera flag `health_data_consent_ok=true` no contexto de perfil/conta.
5. Tentativas de salvar anamnese (capacidade futura) consultam este estado e bloqueiam sem consentimento.

#### Fluxo 4 — Vínculo por convite (UC-003, RF-006, RF-010, RN-002/RN-003)
1. Aluno autenticado chama `POST /v1/invites` com `scope` (`training`|`nutrition`).
2. API gera código opaco, `expires_at = now()+7d` (A-003/RN-003), persiste e audita.
3. Profissional autenticado informa código em `POST /v1/invites/accept`.
4. API valida: convite ativo, não expirado, papel do profissional compatível com escopo, não auto-vínculo.
5. API cria `professional_links` (ativo) e marca convite como usado; audita.
6. Aluno pode revogar via `DELETE /v1/professional-links/{id}`; API audita.

#### Fluxo 5 — Exportação/exclusão (UC-004, RF-008, RN-004)
1. Usuário solicita `POST /v1/me/export` ou `POST /v1/me/delete`.
2. API exige autenticação, revalida sessão e (para exclusão) confirmação explícita (`confirm=true` + texto).
3. Exportação: coleta dados do titular, gera JSON, armazena em bucket privado de exports, registra solicitação e audit; retorna link assinado temporário.
4. Exclusão: marca conta como `pending_deletion`/`deleted`, anonimiza PII (nome/email/telefone), revoga vínculos/convites, invalida sessões via Supabase Admin API (A-010), registra audit. Retenção fiscal/legal tratada por política (Q-002).

## 5. Modelo de dados

### 5.1 Entidades e campos

| Entidade | Campos principais | Tipo/observações | Sensibilidade (LGPD) |
|---|---|---|---|
| `users` | `id` (uuid, pk, = auth.user.id), `email`, `name`, `role` (`student`/`personal`/`nutritionist`/`admin`), `status` (`active`/`blocked`/`pending_deletion`/`deleted`), `created_at`, `updated_at`, `deleted_at` | Usuário de domínio sincronizado do Supabase Auth | Alta (PII) |
| `auth_identities` | `id` (uuid), `user_id` (fk), `provider` (`email`/`google`/`apple`), `provider_user_id`, `created_at` | Metadados de vínculo de identidade; sem senha local (senha no Supabase) | Média |
| `profiles` | `id` (uuid), `user_id` (fk unique), `avatar_url`, `locale` (default `pt-BR`), `units` (`metric`/`imperial`), `preferences` (jsonb), `created_at`, `updated_at` | Perfil básico | Baixa/Média |
| `consents` | `id` (uuid), `user_id` (fk), `type` (`terms`/`privacy`/`health_data`), `version`, `accepted_at`, `ip`, `user_agent`, `document_hash` | Versionado, imutável (append-only) | Alta (auditoria/saúde) |
| `consent_documents` | `id`, `type`, `version`, `content_hash`, `published_at`, `active` | Catálogo de versões ativas | Baixa |
| `professional_links` | `id` (uuid), `student_user_id` (fk), `professional_user_id` (fk), `scope` (`training`/`nutrition`), `status` (`active`/`revoked`), `created_at`, `revoked_at`, `revoked_by` | Vínculo por escopo | Alta (relação com dado de saúde) |
| `invites` | `id` (uuid), `code_hash`, `code_prefix` (apoio), `student_user_id` (fk), `scope` (`training`/`nutrition`), `expires_at`, `status` (`pending`/`accepted`/`expired`/`revoked`), `accepted_by`, `accepted_at`, `created_at` | Código armazenado como hash; exibido uma vez | Média |
| `data_requests` | `id`, `user_id`, `type` (`export`/`delete`), `status` (`requested`/`processing`/`completed`/`failed`), `requested_at`, `completed_at`, `result_url`, `error` | Solicitações LGPD | Alta |
| `audit_logs` | `id`, `actor_user_id`, `action`, `resource_type`, `resource_id`, `target_user_id`, `metadata` (jsonb, sem PII desnecessária), `ip`, `created_at` | Append-only | Alta (auditoria) |

### 5.2 Relacionamentos

- `users 1:1 profiles`.
- `users 1:N auth_identities`.
- `users 1:N consents` (por tipo/versão).
- `users (student) 1:N professional_links` ; `users (professional) 1:N professional_links`.
- `users (student) 1:N invites`.
- `users 1:N data_requests`.
- `users 1:N audit_logs` (ator/target).

### 5.3 Migrações / compatibilidade

- **Estratégia de migração:** migrations versionadas no diretório `supabase/migrations/` (A-005). Ferramenta: Drizzle Kit ou SQL migrations Supabase (decisão em aberto; default recomendado Drizzle).
- **Backward compatibility:** schema inicial (greenfield). Campos novos devem ser aditivos; alterações destrutivas exigem migração em etapas.
- **Índices:** `users(email)` unique, `users(role,status)`, `consents(user_id,type,version)`, `invites(code_hash)` unique, `invites(student_user_id,status)`, `professional_links(student_user_id,professional_user_id,scope,status)`, `audit_logs(target_user_id,created_at)`.
- **RLS:** habilitar RLS em todas as tabelas com dados de usuário. Policies base: titular (`auth.uid() = user_id`/`student_user_id`) pode ler/escrever seus registros; profissional pode ler vínculo/recursos do aluno apenas quando existir `professional_links` ativo com escopo compatível; admin via role de serviço/claim administrativa (detalhe no DTD).

## 6. Contratos e interfaces

### 6.1 APIs / endpoints (se aplicável)

Base: `/v1`. Auth: `Authorization: Bearer <supabase_jwt>` salvo login/signup (tratados pelo Supabase Auth). Respostas de erro padronizadas: `{ "error": { "code": "...", "message": "...", "details": [...] } }`.

| Método | Rota/Contrato | Request (resumo) | Response (resumo) | Auth | RF |
|---|---|---|---|---|---|
| POST | `/v1/auth/session/sync` | `{ accessToken? }` (opcional; preferir header) | `{ user, profile, consentsPending }` | Bearer | RF-001, RF-002, RF-004 |
| GET | `/v1/me` | - | `{ user, profile, roles, consents }` | Bearer | RF-004, RF-005, RF-009 |
| POST | `/v1/auth/logout` | `{ allSessions?: boolean }` | `{ ok: true }` | Bearer | RF-009 |
| POST | `/v1/auth/password-recovery` | `{ email }` | `{ ok: true }` (resposta genérica) | Público | RF-003 |
| GET | `/v1/profiles/me` | - | `{ profile }` | Bearer | RF-005 |
| PATCH | `/v1/profiles/me` | `{ name?, avatarUploadToken?, locale?, units?, preferences? }` | `{ profile }` | Bearer | RF-005 |
| POST | `/v1/profiles/me/avatar/upload-url` | `{ contentType, fileName }` | `{ uploadUrl, publicPath }` | Bearer | RF-005 |
| GET | `/v1/consents/current` | `?types=terms,privacy,health_data` | `{ documents: [...] }` | Bearer | RF-007 |
| POST | `/v1/consents/accept` | `{ type, version, accepted: true }` | `{ consent }` | Bearer | RF-007, RN-001 |
| GET | `/v1/consents/me` | - | `{ consents: [...] }` | Bearer | RF-007 |
| POST | `/v1/invites` | `{ scope: "training"|"nutrition" }` | `{ invite: { code, expiresAt, scope } }` (código só na criação) | Bearer (student) | RF-006, RN-003 |
| POST | `/v1/invites/accept` | `{ code }` | `{ link }` | Bearer (personal/nutritionist) | RF-006, RF-010 |
| GET | `/v1/professional-links` | `?status=active` | `{ links: [...] }` | Bearer | RF-006 |
| DELETE | `/v1/professional-links/{id}` | - | `{ ok: true }` | Bearer (student dono ou admin) | RF-006, RN-002 |
| POST | `/v1/me/export` | `{ format?: "json" }` | `{ requestId, status }` ou `{ downloadUrl }` | Bearer | RF-008 |
| POST | `/v1/me/delete` | `{ confirm: true, reason?: string }` | `{ requestId, status }` | Bearer | RF-008, RN-004 |
| GET | `/v1/admin/users` | filtros/paginação | `{ items, page }` | Bearer (admin) | RF-004 |
| PATCH | `/v1/admin/users/{id}/role` | `{ role }` | `{ user }` | Bearer (admin) | RF-004 |
| GET | `/v1/admin/audit-logs` | filtros | `{ items }` | Bearer (admin) | RF-008, RF-010 |

Observações:
- Cadastro/login OAuth/e-mail/senha são executados pelo Supabase Auth SDK no front (RF-001/002). A API recebe JWT e sincroniza o usuário local.
- `POST /v1/auth/password-recovery` pode ser proxy fino ou orientação de uso direto do SDK; default: front chama Supabase direto (A-009). Endpoint mantido como contrato de produto alternativo.
- Endpoints admin são mínimos no MVP para suporte (RF-004/RF-008) e devem ser protegidos por role `admin`.

### 6.2 Eventos/mensagens (se aplicável)

| Evento | Produtor | Consumidor | Payload (resumo) | Garantia entrega |
|---|---|---|---|---|
| `audit.*` (lógico) | módulos API | `audit` module/DB | actor, action, resource, metadata | At-least-once no contexto da request; falha crítica em ações sensíveis deve bloquear/alertar (a definir) |
| `data_request.created` (futuro) | `users` module | worker de exportação | requestId, userId, type | Fora do MVP se exportação for inline; recomendado para V1 |

MVP não exige fila externa. Processamento assíncrono pode ser inline com limite de tamanho/timeout; se volume crescer, introduzir fila (Q/Aberto).

### 6.3 Contratos internos / interfaces de módulo

- `AuthGuard`: valida JWT Supabase, injeta `CurrentUser`.
- `RolesGuard`: verifica `role` exigida por rota.
- `ResourceOwnershipGuard` / `ProfessionalLinkGuard`: valida titularidade ou vínculo ativo com escopo.
- `ConsentService.hasHealthDataConsent(userId)`: consulta usada por capacidades de anamnese (futuras).
- `AuditService.record(event)`: API única para audit log.
- DTOs/validação: `class-validator`/`zod` (decisão em aberto; default recomendado Zod em `packages/shared` para reuso front/back).

## 7. Regras de negócio e validações

| Regra (RN/RF) | Como será aplicada tecnicamente | Ponto de enforcement | Erros/retorno |
|---|---|---|---|
| RN-001 / RF-007 | Bloquear coleta/salvamento de anamnese sem consentimento `health_data` ativo | `ConsentGuard`/`ConsentService` na API de anamnese (futura) + flag no perfil | `403 CONSENT_REQUIRED` |
| RN-002 / RF-010 | Profissional só acessa aluno vinculado e escopo compatível | `ProfessionalLinkGuard` em endpoints de dados de aluno | `403 ACCESS_DENIED` + audit `access.denied` |
| RN-003 / RF-006 | Convite expira em 7 dias; código único; não reutilizar | Geração com `expires_at`; validação transacional no aceite | `400 INVITE_EXPIRED` / `INVITE_INVALID` / `INVITE_ALREADY_USED` |
| RN-004 / RF-008 | Exclusão confirma identidade, anonimiza PII, revoga acessos | Endpoint `POST /v1/me/delete` com confirmação + transação | `400 CONFIRMATION_REQUIRED`; `202/200` conforme processamento |
| RF-001 | Validação de e-mail/senha | Supabase Auth + validação front; API valida payloads próprios | `400 VALIDATION_ERROR` / erro Supabase mapeado |
| RF-004 | Papel restrito a enum conhecido; mudança de papel só admin | DTO + `RolesGuard` admin | `403 FORBIDDEN` |
| RF-005 | Usuário só edita próprio perfil | `owner_id` = JWT subject + RLS | `403 FORBIDDEN` |
| RF-006 | Escopo treino só personal; dieta só nutricionista (Assunção) | Validação no aceite do convite | `403 ROLE_SCOPE_MISMATCH` |
| RF-010 | Tentativa de acesso não autorizado é auditada | Guard + `AuditService` | `403 ACCESS_DENIED` |

## 8. Requisitos não funcionais (como atender)

| RNF | Estratégia técnica | Meta | Como validar |
|---|---|---|---|
| RNF-001 Segurança | Senhas gerenciadas pelo Supabase Auth (hash forte gerenciado pelo provedor). Não armazenar senha no DB da aplicação. | bcrypt/argon2 (gerenciado Supabase; **Assunção** de conformidade do provedor) | Revisão de config Supabase; teste de criação/login; garantir ausência de coluna de senha |
| RNF-002 Segurança | JWT com expiração; HTTPS obrigatório; Bearer token; logout invalida sessão no cliente e, quando possível, no Supabase; cookies não usados para token no MVP web (ou httpOnly se adotado). | Tokens com expiração; HTTPS | Testes de expiração/401; config TLS; revisão de headers |
| RNF-003 Privacidade/LGPD | Consentimentos versionados append-only; audit log; RLS; minimização de PII em logs; export/delete | 100% consentimentos versionados | Teste integração: criar consentimento => registro com versão/data/user; query de auditoria |
| RNF-004 Desempenho | Endpoints leves, índices, paginação, cache de JWKS, sem N+1 | Login/cadastro < 2s p95 (percepção ponta a ponta) | Medição APM/logs de latência; teste de carga básico |
| RNF-005 Disponibilidade | Supabase gerenciado + API stateless; health checks; retries seguros no front | 99,5% mensal (MVP) | Monitoramento uptime endpoint `/health` |
| RNF-006 Acessibilidade | Formulários com labels, erros acessíveis, foco, contraste Tailwind tokens, navegação teclado | WCAG 2.1 AA (alvo) | Checklist axe/lighthouse; revisão manual teclado/leitor |

## 9. Segurança e privacidade

- **Autenticação/autorização:** Supabase Auth (JWT). NestJS valida assinatura/expiração/issuer/audience. RBAC por `role`; autorização contextual por `professional_links` e `owner_id`.
- **Proteção de dados (em trânsito/repouso):** HTTPS em toda comunicação; Postgres/Storage gerenciados pelo Supabase (criptografia em repouso pelo provedor, **Assunção**). Segredos em env vars.
- **Auditoria/trilha:** `audit_logs` append-only para login sync, aceite de consentimento, criação/aceite/revogação de convite, acesso negado, exportação, exclusão, alteração de papel admin.
- **Minimização/retenção/consentimento (LGPD):** coletar apenas campos necessários; consentimentos `terms/privacy/health_data` versionados; exportação/exclusão sob solicitação autenticada. Retenção pós-exclusão para dados fiscais/legais: **Q-002 em aberto** (aplicar anonimização por padrão no MVP, marcar exceções conforme política jurídica).
- **Gestão de segredos:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (somente backend), `SUPABASE_JWT_SECRET/JWKS` conforme setup. Nunca expor service role no front.
- **Ameaças e mitigação:** brute force (rate limit/captcha futuro), enumeração de e-mail (respostas genéricas em recovery), IDOR (guards + RLS), token leakage (expiração curta/refresh gerenciado Supabase).

## 10. Observabilidade e operação

- **Logs (estruturados, campos-chave):** JSON com `timestamp`, `level`, `requestId`, `userId` (quando disponível), `action`, `resource`, `statusCode`, `latencyMs`. Não logar tokens, senhas, payloads de saúde.
- **Métricas:** taxa de login sucesso/falha, latência p95 endpoints auth/profile/consent/invite, contagem de cadastros sincronizados, convites criados/aceitos/expirados, solicitações LGPD.
- **Tracing:** OpenTelemetry básico no NestJS (opcional MVP, recomendado). Correlação por `requestId`.
- **Alertas/SLOs:** alerta para erro 5xx > limiar, p95 > 2s em auth, falha em export/delete, pico de acessos negados.
- **Runbook/suporte:** procedimentos para desbloqueio de conta (admin), reenvio de convite, investigação de acesso negado via audit log, tratamento de solicitação LGPD.

## 11. Tratamento de erros e edge cases

| Cenário | Comportamento esperado | Estratégia (retry/fallback/idempotência) |
|---|---|---|
| E-mail já cadastrado (RF-001) | Mensagem clara, sem vazar detalhes sensíveis excessivos | Supabase retorna erro; front mapeia para UX amigável |
| Falha OAuth Google/Apple (RF-002) | Exibir erro e permitir retry/fallback e-mail | Retry no front; log de erro; fallback para e-mail/senha |
| JWT expirado/inválido (RF-009/RNF-002) | 401 e redirecionamento para login | Refresh via Supabase SDK; se falhar, logout |
| Consentimento já aceito para mesma versão | Operação idempotente, retorna registro existente | Unique constraint `(user_id,type,version)` + upsert/idempotent response |
| Convite expirado/revogado/usado (RN-003) | Bloquear aceite com erro específico | Validação transacional; status machine |
| Profissional tenta aceitar convite de escopo incompatível | 403/400 de regra | Validar `role` x `scope` |
| Acesso a aluno não vinculado (RF-010/RN-002) | 403 e audit log | Guard central + `audit.access_denied` |
| Solicitação de exclusão duplicada | Retornar status atual | Idempotência por request ativa por usuário/tipo |
| Exportação grande | Processar em job/limite; evitar timeout | MVP: limite de tamanho + processamento inline; V1: fila/worker (**Assunção**) |
| Falha ao gravar audit em ação sensível | Preferir falhar a ação (ou alerta forte) | Definir política no DTD; default: transação inclui audit para ações críticas |

## 12. Plano de entrega técnica

### 12.1 Fases / marcos

| Fase | Entrega técnica | PRDs/RFs cobertos | Dependências |
|---|---|---|---|
| MVP-0 | Fundação monorepo (Turborepo/Bun), apps web/api, config env, CI lint/test básico | Base OT-001..OT-006 | D-001 parcial (chaves Supabase) |
| MVP-1 | Auth Supabase + sync usuário + guards JWT/RBAC | RF-001, RF-002, RF-003, RF-004, RF-009, RNF-001, RNF-002 | D-001 (OAuth Google/Apple), Supabase projeto |
| MVP-2 | Perfil básico + avatar storage | RF-005 | Supabase Storage bucket |
| MVP-3 | Consentimentos LGPD versionados | RF-007, RN-001, RNF-003 | D-002 (textos legais/versões) |
| MVP-4 | Convites e vínculos profissional-aluno | RF-006, RF-010, RN-002, RN-003 | MVP-1 |
| MVP-5 | Exportação/exclusão + auditoria admin mínima | RF-008, RN-004, RNF-003 | D-002 (política retenção) |
| V2 | MFA, gestão avançada de sessões | CAP-007 | MVP estável |

### 12.2 Estratégia de rollout

- **Feature flag:** flags para `social_login`, `professional_linking`, `data_export_delete` (ex.: config env simples ou tabela de feature flags; **Assunção**: env/config no MVP).
- **Migração de dados:** greenfield; migrations versionadas aplicadas por ambiente.
- **Rollback:** rollback de deploy da API/web; migrations aditivas (rollback destrutivo apenas com plano). Desativar feature flag em caso de incidente.
- **Ambientes:** dev/stage/prod (Supabase projetos/branches conforme estratégia; **Questão em aberto**).

## 13. Testes e qualidade

- **Testes unitários:** guards (RBAC/ownership/link scope), services de consent/invite/delete, validação DTOs.
- **Testes de integração:** endpoints REST com DB de teste (Supabase local ou Postgres test container). Cobrir sync de sessão, consentimento versionado, aceite de convite, acesso negado.
- **Testes e2e/contrato:** fluxos web principais (login, onboarding consentimento, criar/aceitar convite, logout). Contrato OpenAPI/DTO compartilhado (recomendado).
- **Casos críticos de aceite técnico:**
  - RF-001/002: criar/login e sincronizar usuário local.
  - RF-003: fluxo recovery dispara e-mail/link (mock/integration com Supabase).
  - RF-007/RN-001: sem consentimento `health_data` => bloqueio.
  - RF-006/RN-003: convite expira em 7 dias e não reutiliza.
  - RF-010/RN-002: acesso a aluno não vinculado retorna 403 e gera audit log.
  - RF-008/RN-004: exclusão exige confirmação e anonimiza PII.
  - RNF-002: endpoint protegido sem JWT retorna 401.

## 14. Riscos, trade-offs e alternativas

| ID | Risco/trade-off | Impacto | Mitigação/alternativa |
|---|---|---|---|
| RT-001 | Dependência forte de Supabase Auth (vendor lock-in moderado) | Médio | Isolar integração em `auth` module; contratos internos; exportar dados de auth quando necessário |
| RT-002 | Complexidade RLS + autorização na API (duplicidade de regras) | Médio | Definir fonte de verdade: API para regras de negócio, RLS como defesa em profundidade; testes de ambos |
| RT-003 | Modelo de papel único (A-007) pode limitar evolução | Médio | Modelar `role` em campo separado e prever tabela `user_roles` em V2 |
| RT-004 | Exportação/exclusão inline pode não escalar | Baixo/Médio no MVP | Limites e timeout; evoluir para fila/worker (V1) |
| RT-005 | Falha de configuração OAuth (Google/Apple) | Médio | Checklist de ambiente, fallback e-mail/senha, observabilidade de erros OAuth |
| RT-006 | Vazamento de PII por logs/erros | Alto | Redação de campos sensíveis, revisão de logger, testes de snapshot de logs |
| RT-007 | Trade-off ORM (Prisma vs Drizzle) | Médio | **Recomendação:** Drizzle (SQL-first, bom com Supabase/Postgres). Alternativa Prisma (DX/migrations maduras). Decidir no DTD |

## 15. Questões em aberto

- **Q-001 (PRD):** Idade mínima e tratamento de menores (<18). Impacto: consentimento parental, bloqueio de cadastro.
- **Q-002 (PRD):** Política de retenção pós-exclusão para dados fiscais/legais. Impacto: anonimização vs. retenção.
- **Q-003 (PRD):** Necessidade de verificação de credencial profissional (CREF/CRN) no cadastro. Impacto: onboarding e modelo de dados.
- **Q-004 (Técnica):** ORM/query layer final: Drizzle (recomendado) vs Prisma vs SQL direto.
- **Q-005 (Técnica):** Estratégia de uso do Supabase: somente Postgres/Auth/Storage ou também RLS via client direto. Default: acesso via API NestJS + RLS defense-in-depth.
- **Q-006 (Técnica):** Estratégia de deploy/CI/CD (Vercel/Fly/Render/etc.) e ambientes Supabase.
- **Q-007 (Técnica):** Padrão de testes/lint/format (Vitest/Jest/Playwright, ESLint, Prettier/Biome).
- **Q-008 (Técnica):** Formato de contrato compartilhado (OpenAPI gerado por NestJS + client gerado, ou Zod schemas em `packages/shared`).
- **Q-009 (Técnica):** Política de expiração/rotação de convites e limite de convites ativos por aluno/escopo.
- **Q-010 (Técnica):** Mecanismo de fila para exportação/exclusão em V1 (Supabase Edge Functions, BullMQ, cron) caso inline não seja suficiente.

## 16. Histórico de versões

| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial do PTD a partir do PRD de Conta, Acesso & Perfis e stack padrão |
