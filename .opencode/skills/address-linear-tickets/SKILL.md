---
name: Address Linear Tickets
description: Implementa múltiplas issues do Linear em paralelo usando git worktrees (uma branch/worktree por issue, qualidade, PR por issue). Use quando o usuário fornecer várias URLs/IDs de issues do Linear e pedir para resolver em lote, ou executar /address-linear-tickets.
---

# Address Linear Tickets

Implemente **N issues do Linear** em paralelo, com **1 worktree + 1 branch + 1 PR por issue**.

## Entrada

- Lista de URLs/IDs de issues do Linear (separadas por linha/espaço).
- Opcional: limite de paralelismo (default: 2-3).
- Se não vier, pergunte.

## Fluxo

### 1) Planejar
- Extraia os IDs (ex.: `MOD7-10`, `MOD7-11`).
- Busque cada issue no Linear (MCP `linear`) e identifique dependências entre elas.
- Defina ordem/lotes:
  - independentes → podem rodar em paralelo (2-3 por vez)
  - dependentes → sequenciais
- Confirme o mapeamento: `issue -> branch -> worktree -> PR`.

### 2) Criar worktree + branch por issue
- Base: `origin/main` atualizado.
- Branch por issue: `feat/<issue-id-kebab>-<slug-curto>` (**ID obrigatório no nome**).
- Worktree por issue (caminho fora de sujeira do repo, ex.: `.worktrees/<issue-id>` ou diretório irmão):
  ```sh
  git fetch origin
  git worktree add .worktrees/<issue-id> -b feat/<issue-id>-<slug> origin/main
  ```
- Cada agente trabalha **somente no seu worktree**.

### 3) Implementar cada issue (pode usar subagentes)
- Para cada issue, em seu worktree: ler issue + PRD/PTD/DTD relevante, implementar, atualizar testes/docs.
- Pode disparar subagentes (1 por issue/lote) com contexto isolado: worktree, issue, arquivos-alvo, critérios.
- Evite que dois agentes editem os mesmos arquivos; se houver sobreposição, serialize.

### 4) Qualidade por worktree (obrigatório antes do PR)
Em cada worktree, detectar comandos e rodar:
```sh
bun install
bun run lint
bun run format
bun run test
bun run test:integration  # se existir
bun run test:e2e          # se existir
bun run build
```
- Executar o que existir; justificar N/A apenas quando não houver código/app.
- Corrigir falhas antes de abrir PR.

### 5) Commit, push e PR (um por issue)
- Commit por issue referenciando o ID (`feat(MOD7-10): ...`).
- Garantir `.github/pull_request_template.md` (criar se não existir).
- Para cada worktree/branch:
  ```sh
  git push -u origin <branch>
  gh pr create --fill --base main --head <branch>
  ```
- Cada PR deve seguir o template e conter: link/ID da issue, escopo, QA manual, resultados reais da qualidade.
- Retorne a lista final de PRs abertos (2, 3, ... N).

## Checklist final
- [ ] Todas as issues mapeadas
- [ ] 1 worktree + 1 branch (com ID) por issue
- [ ] Implementação feita por issue
- [ ] Qualidade executada por issue/worktree
- [ ] 1 PR por issue (N PRs) com template
- [ ] Sem conflitos de trabalho entre worktrees / sem segredos
