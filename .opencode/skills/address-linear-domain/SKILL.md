---
name: Address Linear Domain
description: Implementa um domínio/contexto do produto (sem issue Linear específica) em uma única branch e PR. Use quando o usuário pedir para implementar um domínio/capacidade/contexto (ex.: "execução de treino", "billing") ou executar /address-linear-domain.
---

# Address Linear Domain

Implemente um **domínio/contexto** (não uma issue específica) em **uma única branch + um PR**.

## Entrada

- Domínio/contexto (ex.: "assinatura e monetização", "execução treino/dieta").
- Escopo/resultado esperado (se faltar, perguntar).
- Se não vier, pergunte.

## Fluxo

### 1) Delimitar o domínio
- Mapeie o domínio para artefatos do repo: PRD/PTD/DTD em `docs/` e issues do Linear relacionadas (MCP `linear`, quando útil).
- Defina escopo MVP, fora de escopo e critérios de aceite.
- Se o domínio for grande, proponha fatias, mas entregue na mesma branch/PR apenas o recorte acordado.

### 2) Branch única
- Base: `main` atualizada.
- Nome: `feat/domain-<slug-curto>` (ex.: `feat/domain-execucao-treino-dieta`).
  ```sh
  git fetch origin
  git switch main
  git pull --ff-only origin main
  git switch -c feat/domain-<slug>
  ```

### 3) Implementar
- Seguir PRD/PTD/DTD e `docs/stack-decisions.md`.
- Cobrir o fluxo ponta a ponta do recorte (API + web + DB quando aplicável).
- Manter rastreabilidade: referencie PRD/PTD/DTD nos commits/PR.

### 4) Qualidade (rodar e corrigir)
Detecte comandos do projeto e execute:
```sh
bun install
bun run lint
bun run format
bun run test
bun run test:integration  # se existir
bun run test:e2e          # se existir
bun run build
```
- Rodar o que existir; N/A apenas quando não houver código/app (justificar no PR).

### 5) PR único
- Garantir `.github/pull_request_template.md` (criar se não existir).
- Push e abrir PR:
  ```sh
  git push -u origin <branch>
  gh pr create --fill --base main --head <branch>
  ```
- PR deve seguir template e incluir: domínio/escopo, PRD/PTD/DTD relacionados, issues Linear relacionadas (se houver), QA manual, checklist de qualidade com resultados reais.

## Checklist final
- [ ] Domínio/escopo delimitado
- [ ] Branch única criada e checkout feito
- [ ] Implementação do recorte concluída
- [ ] Qualidade executada (unit/int/e2e/lint/format/build conforme disponível)
- [ ] PR único aberto com template
- [ ] Sem segredos no código/commits/PR
