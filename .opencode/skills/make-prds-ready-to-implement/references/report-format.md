# Formato do Relatório do Analisador

O subagente analisador deve devolver um relatório objetivo neste formato.

## 1) Resumo

- Escopo analisado: `<path>`
- Total de PRDs: N
- Completos: N
- Falta PTD: N
- Falta DTD: N
- Falta PTD+DTD: N

## 2) Tabela de lacunas

| PRD | Slug | PTD encontrado | DTD encontrado | Status | Ação necessária | Saída esperada |
|---|---|---|---|---|---|---|
| docs/prds/x/PRD-x.md | x | não | não | FALTA_PTD_E_DTD | gerar PTD depois DTD | docs/ptds/PTD-x.md; docs/dtds/DTD-x.md |

## 3) Plano de execução (ordenado)

Para cada item com lacuna:
- `id`: slug
- `status`: `FALTA_PTD` | `FALTA_DTD` | `FALTA_PTD_E_DTD`
- `prd_path`: ...
- `ptd_path`: existente ou destino
- `dtd_path`: existente ou destino
- `depends_on`: [] (ex.: DTD depende do PTD gerado)
- `needs_qna`: true/false
- `qna_focus`: lista curta de lacunas técnicas/produto a esclarecer
- `notes`: observações (overview vs capability, convenção de pasta, etc.)

## 4) Riscos/ambiguidades

- Liste PRDs sem slug claro, nomes conflitantes, múltiplos PTDs/DTDs candidatos, ou PRDs overview que podem exigir tratamento especial.

## 5) Recomendação de orquestração

- Quais itens podem rodar em paralelo.
- Quais dependem de outro artefato.
- Limite de concorrência sugerido.
