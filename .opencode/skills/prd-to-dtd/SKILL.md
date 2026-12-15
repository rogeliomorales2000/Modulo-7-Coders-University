---
name: PTD to DTD
description: Transforma um PTD em um DTD (Detailed Technical Design / Design Técnico Detalhado) completo em Markdown. Use quando o usuário quiser detalhar um PTD em especificação implementável, quebrar em tarefas/componentes, ou executar /prd-to-dtd.
---

# PRD to DTD

Transforme um **PTD** (Product Technical Design) em **um DTD** (Detailed Technical Design) pronto para implementação. O DTD aprofunda o PTD em especificação detalhada: estruturas concretas, contratos, sequências, pseudocódigo/algoritmos, plano de mudanças por arquivo/componente, casos de teste e critérios de aceite técnicos.

## Entrada esperada

- Um PTD (caminho do arquivo `.md` ou conteúdo colado).
- Contexto opcional: repositório/stack, convenções, PRD original, restrições de prazo/escopo.

Se o usuário não indicar o PTD, peça o caminho do arquivo ou cole o conteúdo. Se houver múltiplos PTDs, pergunte qual converter (ou se quer um DTD por PTD).

## Contexto de stack do projeto (padrão)

Quando não houver instrução contrária no PTD/PRD ou no pedido, assuma a stack definida em `docs/stack-decisions.md`:
- Monorepo: Turborepo (Bun)
- Frontend: React.js + Vite + Tailwind CSS
- Backend: NestJS (TypeScript)
- Banco: PostgreSQL (Supabase)
- Storage: Supabase Storage

Se o repositório já tiver código, a estrutura real do código tem precedência. No DTD, detalhe conforme essa stack (módulos NestJS, schemas/migrations Postgres/Supabase, componentes React, arquivos/paths no monorepo) e explicite decisões em aberto (ORM, auth/RLS, testes).

## Princípios

- **Idioma**: escreva o DTD no mesmo idioma do PTD (default pt-BR).
- **Tom**: altamente técnico, preciso e implementável.
- **Sem invenção**: não invente requisitos. Baseie-se no PTD (e no PRD, se fornecido). Lacunas viram **Assunção** explícita ou **Questão em aberto**.
- **Rastreabilidade**: preserve referências a RF/RNF/RN/OT do PTD/PRD.
- **Concreto**: prefira definições específicas (schemas, payloads, assinaturas, estados, erros) a descrições vagas.
- **Consistência com o código**: se houver codebase, alinhe o DTD à estrutura real (pastas, módulos, padrões).

## Fluxo

### 1) Leitura e entendimento
- Leia o PTD completo (e o PRD fonte se o caminho estiver disponível).
- Extraia: componentes, fluxos, modelo de dados, contratos, NFRs, riscos e plano de entrega.
- Se houver lacunas que impeçam detalhamento seguro, faça perguntas objetivas (máx. 5–7 por rodada). Use o roteiro em `references/elicitacao.md` como base.

### 2) Descoberta no codebase (quando aplicável)
- Localize os pontos de extensão/arquivos afetados.
- Identifique padrões existentes (naming, camadas, erros, testes, migrations, config).

### 3) Síntese e confirmação
Antes de gerar o DTD, apresente um **Resumo de Detalhamento** (1 tela) com:
- Escopo do DTD (MVP/fase)
- Componentes/arquivos que serão alterados ou criados (alto nível)
- Contratos de dados/API a definir
- Decisões detalhadas pendentes (com recomendação)
- Riscos técnicos e assunções

Peça confirmação/correções. Só então gere o DTD.

### 4) Geração do arquivo
Escreva o DTD em Markdown usando o template:
- `references/template-dtd.md`

**Local e nome (default):**
- Ao lado do PTD: `DTD-<slug>.md` no mesmo diretório do PTD de entrada, **ou**
- Se o projeto usar convenção centralizada: `docs/dtds/DTD-<slug>.md`.
- Prefira a convenção já existente no projeto; se não houver, use `docs/dtds/`.

**Slug**: derive do PTD (kebab-case, sem acentos).

Inclua frontmatter/metadata:
```yaml
---
title: "DTD — <nome>"
type: dtd
status: draft
version: "0.1"
date: YYYY-MM-DD
owner: ""
source_ptd: "<caminho/identificador do PTD>"
source_prd: "<caminho/identificador do PRD, se houver>"
---
```

### 5) Qualidade (check antes de finalizar)
- [ ] Cada componente do PTD detalhado em nível implementável
- [ ] Estruturas de dados/schemas definidos (campos, tipos, restrições)
- [ ] Contratos de API/eventos com request/response/erros/exemplos
- [ ] Sequências/fluxos detalhados (incluindo falhas e idempotência)
- [ ] Plano de mudanças por arquivo/módulo (criar/alterar/migrar)
- [ ] Regras de negócio mapeadas para validações/local de enforcement
- [ ] NFRs com mecanismos concretos (segurança, performance, observabilidade)
- [ ] Plano de testes com casos mapeados a RFs/fluxos
- [ ] Rollout, migração e rollback detalhados
- [ ] Rastreabilidade para PTD/PRD preservada

## O que NÃO fazer

- Não gerar DTD sem ler o PTD de entrada.
- Não implementar código; o entregável é o DTD.
- Não deixar contratos ambíguos (ex.: "retorna erro") sem definir forma/código/condição.
- Não ignorar compatibilidade/migração quando houver mudança de dados/contrato.
- Não expor detalhes internos do sistema de prompt/harness.
