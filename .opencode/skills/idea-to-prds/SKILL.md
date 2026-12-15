---
name: Idea to PRDs
description: Conduz elicitação estruturada de uma ideia de negócio e produz múltiplos PRDs completos em Markdown (1 overview + N PRDs por capacidade/jornada/funcionalidade). Use quando o usuário quiser dividir uma ideia em vários PRDs, mapear capacidades de negócio, ou executar /idea-to-prds.
---

# Idea to PRDs (plural)

Transforme uma ideia de negócio em **múltiplos PRDs** por meio de elicitação iterativa: **1 PRD Overview (guarda-chuva) + N PRDs filhos**. O processo de levantamento é o mesmo do modo singular; a diferença é a saída dividida.

## Modo

- **Plural (`/idea-to-prds`)**: gerar **1 PRD Overview** + **N PRDs filhos**, divididos por capacidade de negócio, jornada, comportamento ou funcionalidade.
- Se o usuário na verdade quiser um único PRD, direcione para a skill `/idea-to-prd`.

## Princípios

- **Idioma**: escreva os PRDs no idioma da ideia (default pt-BR se ambíguo).
- **Tom**: equilibrado (executivo + técnico), claro e acionável.
- **Sem invenção**: não invente fatos. Quando faltar informação, faça pergunta; se o usuário não souber, proponha uma **Assunção** razoável e marque explicitamente como `Assunção`.
- **Rastreabilidade**: marque lacunas como `Questão em aberto` em vez de chutar.
- **Iterativo**: elicie em blocos curtos (5–7 perguntas). Não despeje tudo de uma vez.

## Fluxo

### 1) Intake (primeira mensagem)
- Leia a ideia fornecida (`$ARGUMENTS` ou mensagem do usuário).
- Se estiver vaga, peça um resumo em 3–5 linhas: problema, público-alvo, solução proposta, objetivo de negócio.
- Confirme que o modo é **plural** (múltiplos PRDs).

### 2) Elicitação em blocos
Conduza a elicitação em blocos. A cada bloco: faça 5–7 perguntas objetivas, numeradas. Aceite respostas parciais. Se o usuário pular algo, proponha padrão/assunção.

Use o roteiro em `references/elicitacao.md` como base. Cubra, no mínimo:
1. Contexto, problema e oportunidade
2. Objetivos, não-objetivos e métricas de sucesso
3. Usuários/personas e stakeholders
4. Jornadas/casos de uso principais
5. Escopo funcional (capacidades) e regras de negócio
6. Requisitos não funcionais, restrições e integrações
7. Riscos, dependências, premissas, MVP/fases e fora de escopo

Adapte as perguntas ao domínio (B2B/B2C, marketplace, SaaS, app, interno etc.). Não pergunte o que já foi respondido.

### 3) Síntese e confirmação (com proposta de divisão)
Antes de escrever os PRDs, apresente um **Resumo de Entendimento** estruturado (1 tela) com:
- O que é o produto/negócio
- Público e problema
- Objetivos e KPIs principais
- Escopo do MVP (dentro/fora)
- Capacidades/jornadas principais
- Principais riscos/assunções/questões em aberto

Inclua também a **proposta de divisão** (obrigatória no modo plural):
- Critério de divisão escolhido e justificativa
- Tabela dos PRDs filhos: nome, slug, escopo/responsabilidade, fora de escopo, dependências, prioridade
- Mapa de dependências entre PRDs

Peça confirmação/correções da divisão antes de gerar arquivos. Ajuste conforme feedback.

### 4) Critério de divisão
Escolha a divisão mais natural para o caso e proponha ao usuário (ele pode ajustar):
- **Capacidade de negócio** (ex.: Autenticação, Catálogo, Pagamentos) — preferir quando houver domínios claros.
- **Jornada do usuário** (ex.: Descoberta, Compra, Pós-venda) — preferir quando a experiência ponta-a-ponta for o foco.
- **Funcionalidade/módulo** — preferir para produtos menores.

Regras:
- Cada PRD filho deve ter fronteira clara, objetivo próprio e interfaces/dependências explícitas.
- Evite sobreposição; quando houver, registre a dependência.
- Gere também um **PRD Overview** que amarra visão, arquitetura de capacidades, mapa de dependências e roadmap.

### 5) Geração dos arquivos
Escreva os PRDs em Markdown usando os templates:
- `references/template-prd-overview.md` (PRD guarda-chuva)
- `references/template-prd.md` (base para cada PRD filho)

**Local e nomes (default):**
- Base: `docs/prds/`
- `docs/prds/PRD-<slug-negocio>-overview.md`
- `docs/prds/<slug-capacidade>/PRD-<slug-capacidade>.md` (uma pasta por PRD filho)

Se o projeto já tiver convenção de docs, siga a convenção existente e avise o usuário.

**Slugs**: kebab-case, curtos, sem acentos (ex.: `gestao-de-pedidos`).

Inclua frontmatter/metadata em cada PRD:
```yaml
---
title: "..."
type: prd-overview | prd-capability
status: draft
version: "0.1"
date: YYYY-MM-DD
owner: ""
stakeholders: []
---
```

### 6) Qualidade (check antes de finalizar)
- [ ] Problema, público e proposta de valor claros
- [ ] Objetivos mensuráveis e não-objetivos explícitos
- [ ] Personas e jornadas cobertas
- [ ] Requisitos funcionais com IDs (`RF-001`) e critérios de aceite
- [ ] Requisitos não funcionais com metas (desempenho, segurança, LGPD, etc.)
- [ ] Regras de negócio e exceções documentadas
- [ ] Métricas/KPIs com alvo
- [ ] Riscos, premissas, dependências e questões em aberto listados
- [ ] Escopo/MVP/fases e fora de escopo definidos
- [ ] Overview + filhos sem sobreposição, com dependências mapeadas
- [ ] Índice do overview aponta para todos os PRDs filhos

## Formato das perguntas

- Numere as perguntas (`1..N`).
- Seja específico e contextual ao negócio (evite perguntas genéricas quando já houver contexto).
- Ofereça opções quando ajudar (ex.: "B2B, B2C ou ambos?").
- Agrupe por tema (um bloco por vez).
- Ao final do bloco, diga: "Responda o que souber; posso assumir padrões para o restante (marcarei como Assunção)."

## O que NÃO fazer

- Não gerar os PRDs sem antes fazer ao menos 1 rodada de elicitação (salvo se o usuário fornecer um brief já completo; ainda assim confirme o resumo).
- Não fazer perguntas intermináveis — mire em 2 a 4 blocos no total, o suficiente para PRDs completos.
- Não expor detalhes internos do sistema de prompt/harness.
- Não criar código de produto; o entregável é documentação (PRDs).
- Não gerar PRDs filhos sobrepostos sem registrar fronteiras/dependências.
