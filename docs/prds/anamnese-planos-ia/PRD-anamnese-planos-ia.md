---
title: "FitNutri AI — Anamnese & Planos por IA"
type: prd-capability
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Design", "Nutrição/EF (consultoria)", "Jurídico/LGPD"]
parent_prd: "../PRD-fitnutri-ai-overview.md"
source_idea: "Aluno responde anamnese de treino e dieta; agentes de IA montam planos personalizados."
---

# PRD — Anamnese & Planos por IA

## 1. Resumo executivo
Esta capacidade coleta dados de anamnese de treino e dieta e usa **agentes de IA** para gerar **planos personalizados** (treino e alimentar). Inclui visualização, edição, versionamento, reajuste por IA e revisão por profissional vinculado. É o núcleo de personalização da plataforma.

## 2. Contexto e problema
### 2.1 Problema
- **Dor principal:** montar treino e dieta personalizados exige conhecimento técnico e tempo; soluções genéricas não consideram restrições, rotina e objetivos individuais.
- **Quem é afetado:** alunos que querem resultado com segurança e praticidade.
- **Impacto atual:** baixa adesão, risco de lesão/alimentação inadequada, abandono.

### 2.2 Situação atual / alternativas
Planilhas/modelos prontos, apps com templates fixos, ou consultoria com personal/nutricionista (cara e pouco escalável).

### 2.3 Oportunidade e proposta de valor
Gerar planos iniciais em minutos, personalizados pela anamnese, com possibilidade de ajuste contínuo e revisão profissional — equilibrando escala (IA) e confiança.

## 3. Objetivos e não-objetivos
### 3.1 Objetivos
- **O1:** Coletar anamnese completa com baixa fricção (conclusão < 8 min, **Assunção**).
- **O2:** Gerar plano de treino e dieta personalizados automaticamente em até 30s (p95).
- **O3:** Permitir edição e versionamento de planos.
- **O4:** Permitir reajuste por IA com base em feedback/histórico.

### 3.2 Não-objetivos
- **NO1:** Diagnóstico médico ou prescrição clínica.
- **NO2:** Contagem calórica/macro por alimento em base detalhada (MVP nível B).
- **NO3:** Geração de vídeo personalizado por IA.

### 3.3 Critérios de sucesso (negócio)
- ≥ 60% dos usuários que iniciam anamnese geram o 1º plano.
- ≥ 99% de gerações concluídas sem erro técnico.
- ≥ 70% dos usuários avaliam o plano inicial como "adequado" (thumbs up, **Assunção**).

## 4. Usuários, personas e stakeholders
### 4.1 Personas
| Persona | Perfil | Dores/necessidades | Objetivos |
|---|---|---|---|
| Aluno | Iniciante/intermediário | Não sabe montar plano; tem restrições | Receber plano seguro e viável |
| Personal | Profissional EF | Quer escalar atendimento | Revisar/ajustar treino IA |
| Nutricionista | Profissional nutrição | Quer garantir adequação | Revisar/ajustar dieta IA |

### 4.2 Stakeholders
| Stakeholder | Interesse/responsabilidade |
|---|---|
| Produto | Conversão do onboarding e valor percebido |
| Engenharia/IA | Qualidade, latência, custo e guardrails |
| Consultoria EF/Nutri | Regras de segurança e curadoria de templates |

### 4.3 Papéis e permissões (alto nível)
| Papel | Pode | Não pode |
|---|---|---|
| Aluno | Preencher anamnese, gerar/visualizar/editar próprios planos, solicitar reajuste | Ver planos de outros |
| Personal | Ver anamnese de treino e ajustar plano de treino de aluno vinculado | Editar dieta/anamnese de não vinculados |
| Nutricionista | Ver anamnese de dieta e ajustar plano alimentar de aluno vinculado | Editar treino/anamnese de não vinculados |
| Admin | Ver métricas agregadas e logs; gerenciar templates/regras | Acessar dados de saúde sem base/auditoria |

## 5. Jornadas e casos de uso
### 5.1 Jornadas principais
- **J1 — Anamnese treino:** aluno preenche dados de objetivo, nível, disponibilidade, equipamentos, lesões → salva.
- **J2 — Anamnese dieta:** aluno preenche objetivo, medidas, rotina, restrições, preferências → salva.
- **J3 — Geração de planos:** IA processa anamneses e retorna plano de treino + plano alimentar estruturados.
- **J4 — Ajuste/revisão:** aluno pede reajuste ou profissional vinculado edita/aprova nova versão.

### 5.2 Casos de uso / fluxos críticos
#### UC-001 — Preencher anamnese
- **Ator:** Aluno
- **Pré-condições:** logado; consentimento LGPD aceito.
- **Fluxo principal:**
  1. Usuário inicia anamnese (treino ou dieta).
  2. Preenche etapas com validação.
  3. Salva e submete para geração.
- **Fluxos alternativos/exceções:** campos obrigatórios faltando; sinal de risco (ex.: dor torácica, gravidez, menor) → exibe alerta e recomenda procurar profissional/médico; permite salvar mas bloqueia geração automática (**Assunção** para casos críticos).
- **Pós-condições:** anamnese salva e versionada.

#### UC-002 — Gerar plano por IA
- **Ator:** Aluno (ou sistema em nome do aluno)
- **Pré-condições:** anamnese mínima completa; limite do plano permite.
- **Fluxo principal:**
  1. Usuário clica "Gerar plano".
  2. Sistema envia dados ao motor de IA com guardrails.
  3. Sistema recebe plano estruturado, valida regras de segurança e armazena versão.
  4. Exibe plano ao usuário.
- **Fluxos alternativos/exceções:** timeout/erro IA → mensagem e retry; saída inválida → fallback template; limite free atingido → paywall.
- **Pós-condições:** plano vigente criado.

#### UC-003 — Reajustar plano
- **Ator:** Aluno / Personal / Nutricionista
- **Pré-condições:** plano vigente existe.
- **Fluxo principal:**
  1. Ator solicita ajuste (motivo: falta de tempo, lesão, dificuldade, progresso).
  2. IA gera nova versão considerando histórico.
  3. Ator revisa e aplica.
- **Pós-condições:** nova versão vigente; anterior preservada.

## 6. Escopo funcional
### 6.1 Capacidades / módulos
| ID | Capacidade | Descrição | Prioridade (MVP/V1/V2) |
|---|---|---|---|
| CAP-001 | Anamnese de treino | Formulário estruturado | MVP |
| CAP-002 | Anamnese de dieta | Formulário estruturado | MVP |
| CAP-003 | Motor de geração IA | Gera plano treino+dieta | MVP |
| CAP-004 | Visualização/edição de plano | Tela de plano, edição manual | MVP |
| CAP-005 | Versionamento de plano | Histórico de versões | MVP |
| CAP-006 | Reajuste por IA | Regerar com contexto | MVP |
| CAP-007 | Revisão por profissional | Personal/nutri ajusta plano vinculado | MVP |
| CAP-008 | Ajuste automático semanal | Reajuste proativo por adesão | V1 |

### 6.2 Requisitos funcionais
| ID | Requisito | Prioridade | Critérios de aceite |
|---|---|---|---|
| RF-001 | O sistema deve fornecer formulário de anamnese de treino. | Must | - [ ] Campos: objetivo, nível, idade, sexo, peso, altura, dias/semana, tempo/sessão, local, equipamentos, lesões/limitações, preferências - [ ] Validação de obrigatórios - [ ] Salvar progresso parcial |
| RF-002 | O sistema deve fornecer formulário de anamnese de dieta. | Must | - [ ] Campos: objetivo, idade, sexo, peso, altura, rotina, nº refeições, restrições/alergias, aversões, orçamento/preferência culinária, observações de saúde - [ ] Salvar progresso parcial |
| RF-003 | O sistema deve gerar plano de treino personalizado por IA. | Must | - [ ] Plano com divisão semanal, exercícios, séries, reps, descanso, observações - [ ] Respeita lesões/equipamentos/dias disponíveis - [ ] Geração < 30s p95 |
| RF-004 | O sistema deve gerar plano alimentar personalizado por IA. | Must | - [ ] Plano com refeições/dia, opções e porções orientativas - [ ] Respeita restrições/alergias/aversões - [ ] Inclui meta de água diária (Assunção) |
| RF-005 | O sistema deve permitir editar plano manualmente. | Must | - [ ] Usuário edita itens (exercício/refeição/porção) - [ ] Salva nova versão |
| RF-006 | O sistema deve versionar planos. | Must | - [ ] Cada geração/edição cria versão - [ ] Usuário pode ver histórico e plano vigente |
| RF-007 | O sistema deve permitir solicitar reajuste por IA. | Should | - [ ] Usuário informa motivo - [ ] Nova versão gerada com contexto - [ ] Usuário confirma aplicação |
| RF-008 | O sistema deve permitir revisão por profissional vinculado. | Must | - [ ] Personal edita treino; nutricionista edita dieta - [ ] Aluno visualiza versão revisada - [ ] Auditoria de alteração |
| RF-009 | O sistema deve exibir disclaimers e bloquear recomendações inseguras. | Must | - [ ] Disclaimer visível em anamnese e plano - [ ] Condições de risco disparam alerta e recomendação de procurar profissional - [ ] Sem diagnóstico/prescrição |
| RF-010 | O sistema deve respeitar limites do plano de assinatura. | Must | - [ ] Free tem limite de gerações/reajustes (Assunção: 1 plano ativo por área, 1 reajuste/mês) - [ ] Pro ilimitado (dentro de fair use) |

### 6.3 Regras de negócio
| ID | Regra | Condição | Exceção |
|---|---|---|---|
| RN-001 | Anamnese mínima obrigatória para gerar plano | Campos obrigatórios preenchidos | — |
| RN-002 | Restrição/alergia alimentar é inviolável | Geração de dieta | Nunca incluir item alergênico |
| RN-003 | Lesão/limitação deve restringir exercícios | Geração de treino | Se risco alto, orientar avaliação profissional |
| RN-004 | Plano só é gerado com consentimento LGPD | Consentimento ausente | Bloquear e direcionar para consentimento |
| RN-005 | Uma versão vigente por tipo de plano | Nova versão aplicada | Versões anteriores ficam em histórico |

## 7. Requisitos não funcionais
| ID | Categoria | Requisito | Meta/critério |
|---|---|---|---|
| RNF-001 | Desempenho | Geração de plano | < 30s p95; loading com progresso |
| RNF-002 | Disponibilidade | Motor de IA | 99% sucesso técnico; fallback em falha |
| RNF-003 | Segurança/Privacidade | Dados de saúde criptografados e acesso RBAC | 100% acessos autorizados |
| RNF-004 | Qualidade de IA | Saída estruturada válida (schema) | 100% planos salvos passam por validação de schema/regras |
| RNF-005 | Observabilidade | Log de prompts/saídas com mascaramento | PII/saúde mascarada em logs |
| RNF-006 | Custos | Controle de custo por geração | Limite de tokens/custo por request (Assunção) |

## 8. Dados, integrações e arquitetura (alto nível)
### 8.1 Entidades/dados principais
- **AnamneseTreino / AnamneseDieta:** respostas estruturadas, versão, timestamps (sensível).
- **PlanoTreino:** dias, exercícios, séries/reps/carga/descanso, versão, status.
- **PlanoDieta:** refeições, itens, porções, água, versão, status.
- **PlanoVersao:** referência a origem (IA/manual/profissional), motivo, autor.
- **RegraSeguranca:** flags de risco e restrições.

### 8.2 Integrações
| Sistema | Tipo | Finalidade | Dependência |
|---|---|---|---|
| Provedor LLM/IA | API | Geração/ajuste de planos | Chave/configuração; política de dados |
| Catálogo de exercícios/receitas | Interno | Base para montar planos | PRD Admin/Catálogo |

### 8.3 Restrições técnicas e decisões já tomadas
- Saída da IA deve ser JSON estruturado validado por schema.
- Guardrails: filtro de condições de risco, alergias e limites de escopo.
- pt-BR e unidades métricas.

## 9. Métricas e instrumentação
| KPI | Definição | Meta | Fonte/como medir |
|---|---|---|---|
| Taxa de conclusão anamnese | submissões / iniciadas | ≥ 60% | Funil |
| Sucesso de geração IA | gerações OK / tentativas | ≥ 99% | Logs IA |
| Tempo de geração | p50/p95 | p95 < 30s | APM |
| Taxa de reajuste | usuários que pedem reajuste / ativos | acompanhamento | Eventos |
| Satisfação do plano | thumbs up/down | ≥ 70% positivo | In-app |

## 10. Riscos, premissas e dependências
### 10.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Plano inseguro para condição de saúde | Alto | Média | Guardrails, flags de risco, disclaimer, bloqueio de casos críticos |
| R-002 | Alucinação/saída inválida da IA | Médio | Média | Schema validation, templates fallback, testes de prompt |
| R-003 | Plano percebido como genérico | Médio | Média | Usar todos campos de anamnese, explicar rationale, permitir edição |
| R-004 | Custo de IA acima do esperado | Médio | Média | Limites por plano, caching, otimização de prompt |

### 10.2 Premissas
- **A-001 (Assunção):** 1 plano ativo de treino e 1 de dieta por usuário no MVP.
- **A-002 (Assunção):** Reajuste Pro ilimitado com fair use; Free 1/mês.
- **A-003 (Assunção):** Conteúdo base (exercícios/receitas) curado internamente no MVP.

### 10.3 Dependências
- **D-001:** Conta/Perfis (auth, consentimento, vínculo profissional).
- **D-002:** Assinatura (limites por plano).
- **D-003:** Catálogo (exercícios/receitas) do PRD Admin.

## 11. Escopo de entrega e roadmap
### 11.1 MVP (escopo mínimo)
- Anamneses treino+dieta, geração IA, visualização/edição, versionamento, revisão profissional, disclaimers/guardrails.

### 11.2 Fases
| Fase | Escopo | Resultado esperado |
|---|---|---|
| MVP | CAP-001..007 | Plano personalizado funcional |
| V1 | Ajuste automático semanal por adesão | Maior retenção |
| V2 | Explicabilidade avançada, multimodal | Diferenciação |

### 11.3 Fora de escopo
- Diagnóstico médico, prescrição, wearables.

## 12. Questões em aberto
- **Q-001:** Regras clínicas/fitness exatas para bloqueio (lista de condições de risco).
- **Q-002:** Fonte/licença do catálogo inicial de exercícios e receitas.
- **Q-003:** Política de uso de dados de saúde no provedor de IA (DPA/zero-retention).

## 13. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial |