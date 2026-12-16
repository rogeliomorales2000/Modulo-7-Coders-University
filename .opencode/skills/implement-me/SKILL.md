---
name: Implement Me
description: Orquestra implementação via subagentes (software-engineer + software-qa) com troca de modelo. Use quando o usuário pedir /implement-me ou quiser implementar 1..N issues do Linear ou um domínio/contexto com handoff automático para QA e abertura de PR.
---

# Implement Me

Orquestre a implementação delegando para os subagentes corretos (com modelos definidos nos agentes).

## Entrada

`$ARGUMENTS` pode ser:
- **1 issue Linear**: URL ou ID (ex.: `MOD7-123`).
- **N issues Linear**: múltiplas URLs/IDs (lista ou texto com vários IDs).
- **Domínio/contexto**: nome/descrição (ex.: "execução de treino e dieta").

Se vazio ou ambíguo, pergunte ao usuário o que deseja implementar.

## Mapeamento de modelos (automático via agentes)

- `software-engineer` (implementação): `opencode/nemotron-3.5-lightning-free` (rápido/barato).
- `software-qa` (validação): `opencode/mimo-v2.6-flash-free` (intermediário).

Os modelos já estão configurados nos arquivos dos agentes em `.opencode/agents/`. Ao lançar o subagente, **não** force outro modelo.

## Roteamento (obrigatório)

1. **Classificar o input**:
   - Se contiver 1 referência de issue Linear (padrão `([A-Z][A-Z0-9]+-\d+)` ou URL do Linear) → caso "1 issue".
   - Se contiver 2+ referências de issue → caso "N issues".
   - Caso contrário → caso "domínio/contexto".
2. **Selecionar a skill de execução** (o implementador deve seguir):
   - 1 issue → `address-linear-ticket`
   - N issues → `address-linear-tickets`
   - domínio → `address-linear-domain`
3. **Lançar o subagente implementador** usando a ferramenta `subagent`:
   - `agent`: `"software-engineer"`
   - `description`: curta (3-5 palavras), ex.: "Implementar issue MOD7-8"
   - `prompt`: inclua (a) o input bruto, (b) o caso classificado, (c) a skill a seguir (`address-linear-ticket` / `address-linear-tickets` / `address-linear-domain`), (d) instrução explícita para: seguir a skill indicada, rodar qualidade, delegar ao `software-qa` quando pronto, corrigir bloqueios do QA e só então abrir o PR.
4. **Não bloquear**: subagentes rodam em background. Informe o que foi lançado e encerre. Quando chegar `<background-result>` do implementador, reporte o resultado ao usuário (PRs, status QA, pendências).

## Modelo do prompt para o software-engineer

Use este formato (preencha os campos):

```
Implementar via /implement-me.

Input: <INPUT>
Tipo: <1 issue | N issues | domínio>
Skill a seguir: <address-linear-ticket | address-linear-tickets | address-linear-domain>

Instruções:
- Carregue a skill indicada e execute o fluxo completo.
- Faça branch/worktree conforme a skill (ID da issue no nome quando houver).
- Rode bateria de qualidade e corrija até passar.
- Ao finalizar implementação+qualidade, delegue validação ao subagente `software-qa` (via ferramenta `subagent`) com contexto completo (branch/dir, mudanças, checks, critérios de aceite).
- Se o QA retornar BLOQUEADO: corrija, reexecute checks e chame o QA novamente.
- Somente com QA APROVADO: abra o PR seguindo o template e reporte o link.
```

## Observações
- Para N issues, o implementador deve garantir 1 worktree/branch/PR por issue (conforme `address-linear-tickets`).
- O QA não edita código; ele apenas valida e reporta. A correção volta para o `software-engineer`.
- Não pule o gate de QA.
