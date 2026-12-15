---
title: "Decisões de Stack — FitNutri"
type: tech-stack
status: draft
version: "0.1"
date: "2026-12-15"
owner: ""
---

# Decisões de Stack (base para PTD/DTD)

Estas decisões são **premissas padrão** para geração de PTDs/DTDs neste projeto. Se algum PRD exigir exceção, registrar como trade-off/assunção no documento correspondente.

## Stack definida

- **Monorepo:** Turborepo
- **Package manager / runtime JS:** Bun
- **Frontend:** React.js + Vite
- **Estilos:** Tailwind CSS
- **Backend:** NestJS
- **Banco de dados:** PostgreSQL (Supabase)
- **Storage de arquivos:** Supabase Storage
- **Auth (provável):** Supabase Auth (confirmar por PRD; se diferente, documentar)

## Convenções recomendadas (default)

- **Linguagem:** TypeScript end-to-end (front e back).
- **Validação:** schemas compartilhados (ex.: Zod) quando fizer sentido no monorepo.
- **API:** REST (NestJS) por padrão; GraphQL apenas se o PRD justificar.
- **Migrations:** versionadas e reproduzíveis (ferramenta a definir no PTD/DTD; compatível com Postgres/Supabase).
- **Config/segredos:** variáveis de ambiente; nunca hardcode. Chaves Supabase separadas por ambiente.
- **Observabilidade:** logs estruturados, métricas básicas e tracing onde aplicável.
- **Segurança/LGPD:** RLS/controle de acesso no Postgres quando aplicável, mínimo privilégio, auditoria de ações sensíveis.

## Estrutura sugerida do monorepo (a confirmar)

> Ajustar conforme o código real quando o repositório for inicializado.

```text
apps/
  web/        # React + Vite
  api/        # NestJS
packages/
  ui/         # componentes compartilhados (opcional)
  config/     # eslint/tsconfig/tailwind presets (opcional)
  shared/     # tipos/schemas/utilitários
supabase/
  migrations/
  seed/
```

## Implicações para os documentos

- **PTD** deve: assumir essa stack, detalhar arquitetura dentro dela, mapear RF/RNF para componentes (web/api/db/storage), e explicitar decisões em aberto (ex.: ORM, estratégia de auth/RLS, fila).
- **DTD** deve: detalhar schemas Postgres, contratos de API NestJS, módulos/arquivos no Turborepo, migrations, políticas de acesso (RLS) e casos de teste.

## Questões em aberto (confirmar quando houver codebase)

- ORM/query layer (Prisma, Drizzle, Kysely, Supabase JS/SQL direto).
- Estratégia de autenticação/autorização (Supabase Auth + RLS vs. auth no NestJS).
- Estratégia de deploy (Vercel/Fly/Render/etc.) e CI/CD.
- Padrão de testes (Vitest/Jest/Playwright) e lint/format.
