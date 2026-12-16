---
name: Address Linear Ticket
description: Implementa uma issue do Linear ponta a ponta (buscar issue, criar branch pelo ID, implementar, rodar qualidade, abrir PR). Use quando o usuário fornecer uma URL/ID de issue do Linear e pedir para resolver/implementar, ou executar /address-linear-ticket.
---

# Address Linear Ticket

Implemente **uma** issue do Linear de ponta a ponta, com branch/PR rastreáveis.

## Entrada

- URL ou ID da issue (ex.: `https://linear.app/.../issue/MOD7-123/...` ou `MOD7-123`).
- Se não vier, pergunte.

## Fluxo (obrigatório)

### 1) Entender a issue
- Extraia o identificador (ex.: `MOD7-123`).
- Busque a issue no Linear (MCP `linear` via `execute` / tools). Leia título, descrição, critérios/acceptance, comentários e anexos relevantes.
- Identifique o contexto no repo: PRD/PTD/DTD relacionados em `docs/` e o milestone/capacidade.
- Se houver ambiguidade que bloqueie implementação, pergunte objetivamente; caso contrário registre suposições no PR.

### 2) Branch por ID da issue
- Base: `main` (atualizada).
- Nome da branch: `feat/<issue-id-kebab>-<slug-curto>` (ex.: `feat/mod7-8-cadastro-login`). O **ID da issue deve estar no nome**.
- Comandos (adaptar ao estado local):
  ```sh
  git fetch origin
  git switch main
  git pull --ff-only origin main
  git switch -c feat/<issue-id>-<slug>
  ```
- Não trabalhe direto na `main`.

### 3) Implementar
- Siga PRD/PTD/DTD e convenções do repositório (`docs/stack-decisions.md` quando aplicável).
- Faça mudanças pequenas e rastreáveis; não inclua segredos.
- Atualize docs/testes quando o comportamento mudar.

### 4) Bateria de qualidade (rodar e corrigir até passar)
Detecte o gerenciador/comandos do projeto (`package.json`, `bun.lock`, `pnpm-lock.yaml`, etc.). Para stack padrão (Turborepo+Bun), preferir:
```sh
bun install
bun run lint
bun run format        # ou format:check + format
bun run test          # unit
bun run test:integration  # se existir
bun run test:e2e          # se existir
bun run build
```
Regras:
- Rode os que existirem; **não pule** um existente sem justificar.
- Se o repo ainda não tiver app/código (somente docs), registre no PR que lint/test/build são N/A e execute validações aplicáveis (ex.: verificação de arquivos/links básicos).
- Não finalize com falhas conhecidas.

### 5) Commit e PR
- Commit(s) claros referenciando a issue (ex.: `feat(MOD7-8): ...`).
- Garanta template de PR: `.github/pull_request_template.md`. Se não existir, crie.
- Push da branch e abra PR (preferir `gh`):
  ```sh
  git push -u origin <branch>
  gh pr create --fill --base main --head <branch>
  ```
- O corpo do PR deve seguir o template e incluir: link/ID da issue Linear, resumo, como testar (QA manual), checklist de qualidade com resultado real dos comandos.

## Checklist final
- [ ] Issue entendida (Linear + docs)
- [ ] Branch criada com ID da issue e checkout feito
- [ ] Implementação concluída
- [ ] Qualidade executada (unit/int/e2e/lint/format/build conforme disponível)
- [ ] PR aberto com template
- [ ] Sem segredos no código/commits/PR
