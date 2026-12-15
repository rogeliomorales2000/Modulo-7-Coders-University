# Roteiro de Elicitação Técnica — PTD → DTD

Use estes blocos como guia. Faça 5–7 perguntas por rodada, apenas sobre o que o PTD não detalha o suficiente para implementação segura. Pule o que já estiver definido no PTD/PRD/codebase.

## Bloco A — Contexto do codebase e convenções
> Stack padrão do projeto (assumir se não houver exceção): Turborepo + Bun; React+Vite+Tailwind (apps/web); NestJS (apps/api); PostgreSQL + Storage no Supabase. Ver `docs/stack-decisions.md`.
1. O repositório já está inicializado com essa stack? Qual o caminho e as versões/convenções reais (pastas, módulos, lint, tsconfig)?
2. Quais convenções devem ser seguidas (estrutura de pastas, naming, camadas NestJS, padrão de erro/resposta)?
3. Existem módulos/componentes similares no código que devem servir de referência (auth, CRUD, upload Supabase, etc.)?
4. Quais padrões/ferramentas de teste serão usados (Vitest/Jest/Playwright/Supertest) e onde ficam?
5. Qual ORM/query layer para Postgres/Supabase (Prisma, Drizzle, SQL, Supabase client) e como são feitas migrations?

## Bloco B — Escopo de implementação
1. Qual recorte do PTD será detalhado agora (MVP/fase específica)?
2. Quais componentes devem ser criados vs. alterados? Há arquivos/módulos-alvo preferidos?
3. Há funcionalidades do PTD que devem ser explicitamente adiadas neste DTD?
4. Qual a ordem de implementação desejada (dependências entre tarefas)?
5. Existe limite de tamanho/complexidade por PR/mudança?

## Bloco C — Contratos de dados e interfaces
1. Quais schemas/payloads precisam de definição exata (campos, tipos, obrigatoriedade, defaults)?
2. Quais endpoints/eventos/assinaturas internas devem ser especificados em nível de contrato?
3. Qual o formato padrão de erros/respostas (códigos, envelope, mensagens)?
4. Há requisitos de versionamento/compatibilidade de contrato (API/evento/schema)?
5. Existem exemplos reais (requests/responses) que o DTD deve refletir?

## Bloco D — Persistência e migrações
1. Quais tabelas/coleções/índices/constraints devem ser criados ou alterados (definição exata)?
2. Como será a migração forward e o rollback? Há dados existentes a migrar/backfill?
3. Quais limites de consistência/transação são necessários?
4. Há volume/consultas críticas que exijam índice ou estratégia de query específica?
5. Qual a estratégia para compatibilidade durante deploy (expand/contract, dual-write, etc.)?

## Bloco E — Lógica, estados e edge cases
1. Quais regras de negócio exigem pseudocódigo/algoritmo detalhado no DTD?
2. Quais estados/transições de entidade precisam ser explícitos?
3. Como tratar idempotência, concorrência e duplicidade (chaves, locks, upsert, dedup)?
4. Quais cenários de falha são críticos e qual o comportamento esperado (retry, fallback, erro)?
5. Quais timeouts, limites, paginação e validações de entrada devem ser definidos?

## Bloco F — Testes, rollout e operação
1. Quais casos de teste são obrigatórios para aceite técnico (unit/integração/e2e)?
2. Como será o rollout (feature flag, canary, gradual) e o critério de sucesso pós-deploy?
3. Qual o plano de rollback seguro (código + dados)?
4. Quais logs/métricas/traces devem ser emitidos (nomes/campos mínimos)?
5. Há runbook, alertas ou passos operacionais exigidos para a mudança?

## Dicas de condução
- Inspecione o PTD e o codebase antes de perguntar; prefira evidência do código a suposições.
- Peça exemplos concretos quando um contrato estiver ambíguo.
- Detalhe apenas o necessário para implementar com segurança; marque o resto como fora de escopo/assunção.
- Feche quando for possível preencher o template do DTD sem ambiguidade crítica (assunções permitidas).
