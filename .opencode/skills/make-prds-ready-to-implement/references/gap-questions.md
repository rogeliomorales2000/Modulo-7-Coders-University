# Perguntas/Checklist para o Subagente Q&A (Classificador de Lacunas)

O Q&A só entra quando houver lacunas que bloqueiem PTD/DTD. Ele deve responder com base em: PRD, PTD (se houver), `docs/stack-decisions.md`, codebase (se existir) e convenções do projeto. Se não houver evidência, registrar **Assunção**.

## Saída esperada do Q&A

- `Respostas confirmadas` (com evidência: arquivo/trecho/decisão)
- `Assunções` (explicitamente marcadas `A-xxx`)
- `Questões em aberto` (somente se realmente bloqueante; sugerir default)
- `Instruções para o gerador` (PTD ou DTD): decisões que o expert deve aplicar

## Checklist — antes de gerar PTD (PRD → PTD)

1. **Escopo/MVP**: quais RFs são MVP e entram no PTD?
2. **Auth/papéis**: usar Supabase Auth + RLS ou auth no NestJS? (mapear papéis do PRD)
3. **Dados**: entidades principais e sensibilidade (LGPD/PII); o que vai no Postgres?
4. **Storage**: há upload/arquivos? buckets/políticas no Supabase Storage?
5. **Integrações**: APIs externas/webhooks/filas necessárias no MVP?
6. **NFRs**: metas mínimas (latência, disponibilidade, auditoria, observabilidade).
7. **Arquitetura**: modular monolith no NestJS (default) vs. serviço separado; fronteiras de módulos.
8. **Multi-tenancy/isolamento**: há separação por conta/organização? (impacta RLS/modelo)

## Checklist — antes de gerar DTD (PTD → DTD)

1. **Codebase real**: existe estrutura Turborepo/apps/packages? caminhos-alvo.
2. **ORM/migrations**: Prisma/Drizzle/SQL/Supabase client? padrão de migration.
3. **Contratos API**: formato de request/response/erro no NestJS; versionamento.
4. **Schemas**: tabelas/colunas/tipos/índices/constraints/RLS necessárias.
5. **AuthZ**: como papéis viram guards/policies (NestJS guards, RLS policies, ambos).
6. **Fluxos críticos**: pseudocódigo para regras complexas, idempotência, concorrência.
7. **Testes**: ferramenta/padrão (unit/integration/e2e) e casos mínimos.
8. **Rollout**: feature flag, migração expand/contract, rollback.

## Regra

- Não perguntar ao usuário final durante o fluxo automático. Escolher default seguro, marcar como `Assunção`, e seguir.
- Preferir consistência com `docs/stack-decisions.md` e com o código existente.
