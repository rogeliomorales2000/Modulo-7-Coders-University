---
name: PRD to PTD
description: Transforma um PRD em um PTD (Product/Technical Design) completo em Markdown. Use quando o usuário quiser derivar um documento técnico a partir de um PRD, definir arquitetura/abordagem técnica, ou executar /prd-to-ptd.
---

# PRD to PTD

Transforme um **PRD** (Product Requirements Document) em **um PTD** (Product Technical Design) técnico e acionável. O PTD traduz requisitos de produto em decisões e desenho técnico de implementação (arquitetura, componentes, dados, interfaces, NFRs, rollout).

## Entrada esperada

- Um PRD (caminho do arquivo `.md` ou conteúdo colado). Pode ser um PRD único ou um PRD filho/overview do modo plural.
- Contexto técnico opcional: stack, restrições, sistemas existentes, padrões do repositório.

Se o usuário não indicar o PRD, peça o caminho do arquivo ou cole o conteúdo. Se houver múltiplos PRDs e a intenção for ambígua, pergunte qual deles converter (ou se quer um PTD por PRD).

## Contexto de stack do projeto (padrão)

Quando não houver instrução contrária no PRD ou no pedido, assuma a stack definida em `docs/stack-decisions.md`:
- Monorepo: Turborepo
- Package manager / JS runtime: Bun
- Frontend: React.js + Vite + Tailwind CSS
- Backend: NestJS
- Banco: PostgreSQL (Supabase)
- Storage: Supabase Storage

Se o repositório já tiver código, a estrutura real do código tem precedência sobre a convenção. Decisões ainda em aberto (ORM, auth/RLS, deploy, testes) devem ser explicitadas no PTD como opções/assunções.

## Princípios

- **Idioma**: escreva o PTD no mesmo idioma do PRD (default pt-BR).
- **Tom**: técnico, claro e acionável (para engenharia).
- **Sem invenção**: não invente requisitos. Baseie-se no PRD; quando faltar decisão técnica, apresente opções e proponha uma **Assunção** marcada explicitamente.
- **Rastreabilidade**: referencie IDs do PRD (`RF-xxx`, `RNF-xxx`, `RN-xxx`, `UC-xxx`) nas decisões e no desenho.
- **Consistência com o código**: se estiver em um repositório, inspecione a stack/padrões existentes antes de propor arquitetura.

## Fluxo

### 1) Leitura e entendimento
- Leia o PRD completo.
- Extraia: objetivos, escopo MVP, requisitos funcionais/não funcionais, regras de negócio, integrações, restrições, métricas e questões em aberto.
- Se o PRD tiver lacunas críticas que bloqueiam o desenho técnico, faça perguntas objetivas (máx. 5–7 por rodada). Use o roteiro em `references/elicitacao.md` como base.

### 2) Descoberta técnica (quando aplicável)
- Se houver codebase: identifique linguagem, framework, estrutura, padrões de API/dados/auth/observabilidade e convenções.
- Se não houver codebase: confirme stack/plataforma preferida e restrições (cloud, banco, autenticação, etc.).

### 3) Síntese e confirmação
Antes de gerar o PTD, apresente um **Resumo Técnico** (1 tela) com:
- Escopo técnico (o que será desenhado agora / MVP)
- Abordagem/arquitetura proposta (alto nível)
- Principais componentes e responsabilidades
- Modelo de dados/integrações impactados
- Decisões técnicas chave (com opções quando houver trade-off)
- Riscos técnicos e assunções

Peça confirmação/correções. Só então gere o PTD.

### 4) Geração do arquivo
Escreva o PTD em Markdown usando o template:
- `references/template-ptd.md`

**Local e nome (default):**
- Ao lado do PRD: `PTD-<slug>.md` no mesmo diretório do PRD de entrada, **ou**
- Se o projeto usar convenção centralizada: `docs/ptds/PTD-<slug>.md`.
- Prefira a convenção já existente no projeto; se não houver, use `docs/ptds/`.

**Slug**: derive do PRD (kebab-case, sem acentos).

Inclua frontmatter/metadata:
```yaml
---
title: "PTD — <nome>"
type: ptd
status: draft
version: "0.1"
date: YYYY-MM-DD
owner: ""
source_prd: "<caminho/identificador do PRD>"
---
```

### 5) Qualidade (check antes de finalizar)
- [ ] Cobre o escopo do MVP do PRD (RFs priorizados mapeados)
- [ ] Arquitetura e componentes com responsabilidades claras
- [ ] Modelo de dados e migrações/estado considerados
- [ ] Contratos de interface/API definidos (quando aplicável)
- [ ] RNFs do PRD endereçados (desempenho, segurança, LGPD, observabilidade)
- [ ] Regras de negócio críticas refletidas no desenho
- [ ] Erros, edge cases e idempotência considerados
- [ ] Plano de rollout/migração e feature flags quando necessário
- [ ] Riscos, trade-offs, assunções e questões em aberto listados
- [ ] Rastreabilidade para RF/RNF/RN do PRD

## O que NÃO fazer

- Não gerar PTD sem ler o PRD de entrada.
- Não inventar requisitos de produto; proponha decisões técnicas e marque assunções.
- Não escrever código de implementação; o entregável é o PTD.
- Não ignorar NFRs (segurança, privacidade, desempenho, observabilidade).
- Não expor detalhes internos do sistema de prompt/harness.
