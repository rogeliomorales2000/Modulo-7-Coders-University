---
name: Make PRDs Ready to Implement
description: Analisa PRDs/PTDs/DTDs existentes, identifica lacunas (PTD/DTD faltando) e orquestra subagentes para gerar os documentos faltantes. Use quando o usuário quiser preparar PRDs para implementação, preencher PTDs/DTDs ausentes, ou executar /make-prds-ready-to-implement.
---

# Make PRDs Ready to Implement

Orquestra a preparação técnica dos PRDs: identifica o que falta (PTD e/ou DTD) e sobe subagentes para gerar os artefatos faltantes até cada PRD ter cadeia completa **PRD → PTD → DTD**.

## Comando

`/make-prds-ready-to-implement [caminho-ou-filtro-opcional]`

## Entradas

- Escopo opcional em `$ARGUMENTS`: caminho base, PRD específico, ou filtro.
- Padrão (sem argumentos): `docs/prds/` no workspace atual.
- Stack padrão do projeto: `docs/stack-decisions.md` (usar como contexto em todas as gerações).

## Definições

- **PRD**: arquivo `PRD-*.md` (inclui overview e PRDs filhos).
- **PTD**: arquivo `PTD-*.md` correspondente a um PRD.
- **DTD**: arquivo `DTD-*.md` correspondente a um PTD.
- **Cadeia completa**: para o PRD alvo existe PTD correspondente; para esse PTD existe DTD correspondente.

### Convenção de correspondência (default)

- PRD: `.../PRD-<slug>.md` (ou `PRD-<slug>-overview.md`)
- PTD: `docs/ptds/PTD-<slug>.md` (preferencial) **ou** `.../PTD-<slug>.md` ao lado do PRD
- DTD: `docs/dtds/DTD-<slug>.md` (preferencial) **ou** `.../DTD-<slug>.md` ao lado do PTD

Ao procurar, aceite qualquer um dos locais (centralizado ou ao lado). Ao gerar, prefira `docs/ptds/` e `docs/dtds/` salvo convenção existente diferente.

## Papéis (subagentes)

Use a ferramenta `subagent`. Subagentes rodam em background: o resultado chega como mensagem `<background-result>`. Não faça polling.

1. **Analisador (orquestrador lógico)** — `agent: "general"` (ou `explore` se só leitura). Lê PRDs/PTDs/DTDs, mapeia correspondências e produz o **Plano de Lacunas** (JSON/Markdown) com ações necessárias.
2. **Q&A / Classificador de lacunas** — `agent: "general"`. Responde perguntas técnicas/funcionais que bloqueariam a geração, usando PRD, PTD, codebase, `docs/stack-decisions.md` e convenções do repo. Produz um bloco "Respostas & Assunções" (assunções explícitas, sem inventar requisito de produto).
3. **Expert PTD** — `agent: "general"`. Especialista em design técnico de produto/sistema. Gera PTD a partir do PRD (carrega skill `prd-to-ptd`).
4. **Expert DTD** — `agent: "general"`. Especialista em arquitetura/design/engenharia de software. Gera DTD a partir do PTD (carrega skill `prd-to-dtd`).

> O fluxo é **orquestrado pelo analisador** no sentido de decisão: o analisador define o plano (o que falta e em que ordem). O agente principal executa o plano disparando os subagentes.

## Fluxo

### 1) Descoberta (local)
- Liste PRDs/PTDs/DTDs no escopo (`glob`/`shell`/`read` conforme necessário).
- Identifique o slug-base de cada documento.

### 2) Subir subagente Analisador
Dispare um subagente com prompt claro contendo:
- escopo/paths encontrados
- convenção de correspondência
- pedido de saída no formato de `references/report-format.md`

O analisador deve classificar cada PRD em:
- `COMPLETO` (tem PTD e DTD)
- `FALTA_PTD` (sem PTD; logo sem DTD)
- `FALTA_DTD` (tem PTD, sem DTD)
- `FALTA_PTD_E_DTD` (equivalente a FALTA_PTD; declarar explicitamente)

### 3) Executar o plano (para cada item com lacuna)

Processar na ordem recomendada pelo analisador. Para cada PRD com lacuna:

#### Caso A — Falta PTD (e portanto DTD)
1. **(Opcional, se houver lacunas)** Subir **Q&A/Classificador** para ler o PRD + stack + codebase e produzir "Respostas & Assunções" para dúvidas técnicas prováveis (ver `references/gap-questions.md`). Salvar/registrar as respostas no prompt do expert.
2. Subir **Expert PTD** para gerar o PTD.
   - Prompt deve instruir: "Carregue a skill `prd-to-ptd` (`skill` id `prd-to-ptd`) e siga o fluxo".
   - Fornecer: caminho do PRD, `docs/stack-decisions.md`, respostas/assunções do Q&A, convenção de saída (`docs/ptds/PTD-<slug>.md`).
   - Instruir: se faltar info, NÃO bloquear em perguntas interativas; registrar `Assunção`/`Questão em aberto` e prosseguir.
3. Quando o PTD estiver pronto, subir **Expert DTD** (após confirmação de criação do PTD; usar o caminho gerado).
   - Prompt deve instruir: "Carregue a skill `prd-to-dtd` (`skill` id `prd-to-dtd`) e siga o fluxo".
   - Fornecer: caminho do PTD gerado, PRD fonte, stack, respostas/assunções, saída (`docs/dtds/DTD-<slug>.md`).

#### Caso B — Falta apenas DTD
1. **(Opcional)** Subir **Q&A/Classificador** com base no PTD+PRD.
2. Subir **Expert DTD** para gerar o DTD.

#### Caso C — Completo
- Nenhuma ação.

### 4) Paralelismo e dependências
- Pode rodar analisadores/Q&A em paralelo quando independentes.
- **Não** gerar DTD antes do PTD correspondente existir.
- Para múltiplos PRDs independentes, pode paralelizar gerações de PTD; limite a concorrência razoável (ex.: 2–3 por vez) para evitar conflitos.
- Ao receber `<background-result>`, verificar arquivo gerado (`glob`/`read`) antes de avançar para etapa dependente.

### 5) Relatório final
Ao final, apresente:
- tabela por PRD: status anterior → ações executadas → arquivos PTD/DTD gerados
- lacunas/assunções/questões em aberto relevantes
- erros (se algum subagente falhar) e próximo passo sugerido

## Regras importantes

- **Não inventar requisitos de produto**. Lacunas técnicas podem ser assumidas com marcação explícita.
- **Não bloquear por pergunta interativa** durante execução em background: Q&A preenche; experts registram assunções.
- **Rastreabilidade**: PTD referencia RF/RNF/RN do PRD; DTD referencia PTD/PRD.
- **Idempotência**: se PTD/DTD já existir, não sobrescrever sem motivo; só gerar o que falta (a menos que o usuário peça regeneração).
- **Stack padrão**: aplicar `docs/stack-decisions.md` (Turborepo+Bun, React+Vite+Tailwind, NestJS, Postgres/Supabase, Supabase Storage).
- **Use as skills existentes**: `prd-to-ptd` e `prd-to-dtd` são a fonte de verdade do formato.

## O que NÃO fazer

- Não gerar DTD sem PTD.
- Não sobrescrever documentos existentes silenciosamente.
- Não expor detalhes internos do prompt/harness.
- Não criar código de produto; apenas documentação (PTD/DTD/relatório).
