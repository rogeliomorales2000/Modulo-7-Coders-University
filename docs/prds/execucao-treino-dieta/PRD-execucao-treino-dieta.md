---
title: "FitNutri AI — Execução de Treino & Dieta"
type: prd-capability
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Design", "Conteúdo (exercícios/receitas)"]
parent_prd: "../PRD-fitnutri-ai-overview.md"
source_idea: "Com assinatura válida, o usuário realiza sessões de treino e controle de dieta na plataforma."
---

# PRD — Execução de Treino & Dieta

## 1. Resumo executivo
Esta capacidade permite que o aluno **execute o plano no dia a dia**: iniciar e registrar sessões de treino (séries, repetições, carga, timer, conclusão) e realizar **check-ins de dieta** (refeições, água, substituições/porções). Também provê a biblioteca de exercícios/receitas que suporta a execução. É onde a proposta de valor se transforma em adesão.

## 2. Contexto e problema
### 2.1 Problema
- **Dor principal:** usuários até recebem planos, mas não conseguem seguir consistentemente por falta de ferramenta simples de registro e acompanhamento diário.
- **Quem é afetado:** alunos; indiretamente profissionais que precisam ver adesão.
- **Impacto atual:** abandono do plano, baixa percepção de valor.

### 2.2 Situação atual / alternativas
Apps de treino (registro de séries) e apps de dieta (diário alimentar) separados; planilhas; anotações manuais.

### 2.3 Oportunidade e proposta de valor
Unificar execução de treino e dieta com check-in rápido, conectado ao plano gerado pela IA, gerando histórico para progresso e reajuste.

## 3. Objetivos e não-objetivos
### 3.1 Objetivos
- **O1:** Permitir registrar sessão de treino em fluxo rápido (mobile-first).
- **O2:** Permitir check-in de dieta em < 30 segundos por refeição (**Assunção**).
- **O3:** Manter histórico diário confiável para cálculo de adesão/progresso.
- **O4:** Disponibilizar biblioteca de exercícios/receitas com instruções.

### 3.2 Não-objetivos
- **NO1:** Integração com wearables/sensores no MVP.
- **NO2:** Contagem calórica/macro detalhada por base de alimentos (MVP nível B).
- **NO3:** Rede social/comunidade.

### 3.3 Critérios de sucesso (negócio)
- ≥ 3 check-ins/semana por usuário ativo.
- ≥ 50% dos treinos planejados iniciados são concluídos (Assunção).
- Tempo médio para check-in de refeição < 30s.

## 4. Usuários, personas e stakeholders
### 4.1 Personas
| Persona | Perfil | Dores/necessidades | Objetivos |
|---|---|---|---|
| Aluno | Usuário final | Quer registrar rápido na academia/cozinha | Seguir o plano sem fricção |
| Personal | Profissional | Quer ver adesão ao treino | Ajustar plano com base real |
| Nutricionista | Profissional | Quer ver adesão à dieta | Ajustar plano com base real |

### 4.2 Stakeholders
| Stakeholder | Interesse/responsabilidade |
|---|---|
| Produto/Design | UX mobile-first, retenção |
| Engenharia | Performance offline-friendly (básico), integridade de dados |
| Conteúdo | Qualidade da biblioteca de exercícios/receitas |

### 4.3 Papéis e permissões (alto nível)
| Papel | Pode | Não pode |
|---|---|---|
| Aluno | Registrar/ver próprios treinos e refeições | Ver registros de outros |
| Personal | Ver adesão de treino de alunos vinculados | Editar check-ins do aluno |
| Nutricionista | Ver adesão de dieta de alunos vinculados | Editar check-ins do aluno |
| Admin | Gerir catálogo (exercícios/receitas) | Alterar histórico do usuário sem auditoria |

## 5. Jornadas e casos de uso
### 5.1 Jornadas principais
- **J1 — Sessão de treino:** aluno abre treino do dia → executa exercícios → registra séries/reps/carga → conclui sessão.
- **J2 — Check-in de dieta:** aluno vê refeições do dia → marca refeição feita → registra água/substituição.
- **J3 — Consulta de biblioteca:** aluno abre exercício/receita para ver instruções/mídia.

### 5.2 Casos de uso / fluxos críticos
#### UC-001 — Registrar sessão de treino
- **Ator:** Aluno
- **Pré-condições:** plano de treino vigente; assinatura válida (ou dentro do limite free).
- **Fluxo principal:**
  1. Usuário abre "Treino de hoje".
  2. Inicia sessão (timer geral).
  3. Para cada exercício: registra séries/reps/carga e marca concluído.
  4. Usa timer de descanso entre séries.
  5. Finaliza sessão (resumo).
- **Fluxos alternativos/exceções:** pular exercício; substituir exercício (lista equivalente, **Assunção**); sessão interrompida (salvar rascunho).
- **Pós-condições:** sessão salva no histórico; eventos de adesão emitidos.

#### UC-002 — Check-in de refeição
- **Ator:** Aluno
- **Pré-condições:** plano alimentar vigente.
- **Fluxo principal:**
  1. Usuário abre "Dieta de hoje".
  2. Marca refeição como "concluída" (ou "parcial"/"não fiz").
  3. Opcional: registra substituição/porção e água.
  4. Salva.
- **Fluxos alternativos/exceções:** refeição fora do plano (registro livre simples, **Assunção**); editar check-in do mesmo dia.
- **Pós-condições:** check-in salvo; métricas atualizadas.

#### UC-003 — Consultar biblioteca
- **Ator:** Aluno
- **Pré-condições:** conteúdo disponível.
- **Fluxo principal:**
  1. Usuário abre item (exercício/receita).
  2. Visualiza instruções, mídia, dicas.
- **Pós-condições:** nenhum dado sensível; evento de visualização opcional.

## 6. Escopo funcional
### 6.1 Capacidades / módulos
| ID | Capacidade | Descrição | Prioridade (MVP/V1/V2) |
|---|---|---|---|
| CAP-001 | Sessão de treino | Execução e registro de treino | MVP |
| CAP-002 | Timer de descanso | Timer por série/exercício | MVP |
| CAP-003 | Check-in de dieta | Registro de refeições e água | MVP |
| CAP-004 | Substituições/porções | Ajuste simples no check-in | MVP |
| CAP-005 | Biblioteca exercícios | Lista com instruções/mídia | MVP |
| CAP-006 | Biblioteca receitas | Itens/receitas do plano | MVP |
| CAP-007 | Registro livre de alimento | Fora do plano | V1 |
| CAP-008 | Integração wearables | Apple Health/Google Fit | V2 |

### 6.2 Requisitos funcionais
| ID | Requisito | Prioridade | Critérios de aceite |
|---|---|---|---|
| RF-001 | O sistema deve exibir o treino do dia com base no plano vigente. | Must | - [ ] Mostra exercícios, séries, reps, carga sugerida - [ ] Indica progresso da sessão |
| RF-002 | O sistema deve permitir registrar séries/reps/carga e marcar exercício concluído. | Must | - [ ] Salva por série - [ ] Permite editar antes de finalizar - [ ] Funciona em mobile/web |
| RF-003 | O sistema deve fornecer timer de descanso. | Should | - [ ] Iniciar/pausar/resetar - [ ] Tempo padrão configurável |
| RF-004 | O sistema deve permitir finalizar/abandonar sessão com resumo. | Must | - [ ] Resumo mostra duração e exercícios concluídos - [ ] Sessão interrompida fica como parcial |
| RF-005 | O sistema deve exibir refeições do dia do plano alimentar. | Must | - [ ] Lista refeições e itens/porções orientativas - [ ] Mostra meta de água |
| RF-006 | O sistema deve permitir check-in de refeição (feito/parcial/não feito). | Must | - [ ] Um toque para marcar - [ ] Permite desfazer/editar no mesmo dia |
| RF-007 | O sistema deve permitir registro de água diária. | Must | - [ ] Incremento rápido (ex.: +250ml) - [ ] Exibe total vs meta |
| RF-008 | O sistema deve permitir substituição/ajuste simples de porção no check-in. | Should | - [ ] Usuário registra substituição textual/selecionada - [ ] Não altera plano vigente automaticamente (a menos que solicitado) |
| RF-009 | O sistema deve fornecer biblioteca de exercícios com instruções. | Must | - [ ] Nome, grupo muscular, instrução, mídia (imagem/gif) - [ ] Busca/filtro básico |
| RF-010 | O sistema deve restringir acesso a execução/histórico completo conforme assinatura. | Must | - [ ] Sem assinatura válida: apenas limite free (Assunção: 7 dias de histórico) - [ ] Assinante: acesso completo |

### 6.3 Regras de negócio
| ID | Regra | Condição | Exceção |
|---|---|---|---|
| RN-001 | Check-in/sessão só para usuário autenticado e dono dos dados | Toda escrita | Admin não edita histórico |
| RN-002 | Sessão concluída gera registro imutável de resumo | Finalização | Edição cria evento de correção (auditoria) |
| RN-003 | Plano vigente é a referência do dia | Exibição diária | Se não houver plano, direcionar para anamnese/geração |
| RN-004 | Limites do free aplicam-se a histórico/recursos | Usuário free | Trial/Pro remove limites conforme plano |

## 7. Requisitos não funcionais
| ID | Categoria | Requisito | Meta/critério |
|---|---|---|---|
| RNF-001 | Desempenho | Abertura de treino/dieta do dia | < 2s p95 |
| RNF-002 | Usabilidade | Check-in rápido | ≤ 3 toques para marcar refeição |
| RNF-003 | Confiabilidade | Não perder registro em interrupção | Autosave de sessão/check-in |
| RNF-004 | Disponibilidade | Funcionalidade principal | 99,5% (MVP) |
| RNF-005 | Acessibilidade | Componentes interativos | WCAG 2.1 AA alvo |
| RNF-006 | Privacidade | Dados de saúde/aderência protegidos | RBAC + criptografia |

## 8. Dados, integrações e arquitetura (alto nível)
### 8.1 Entidades/dados principais
- **WorkoutSession:** user_id, plano_versao_id, data, duração, status (em_andamento/concluída/parcial).
- **WorkoutSetLog:** exercício, série, reps, carga, concluído.
- **MealCheckin:** user_id, data, refeição, status, substituição, porção.
- **WaterLog:** user_id, data, quantidade_ml.
- **Exercise / Recipe:** catálogo, mídia, metadados.

### 8.2 Integrações
| Sistema | Tipo | Finalidade | Dependência |
|---|---|---|---|
| Storage de mídia | CDN/Storage | Imagens/gifs de exercícios | Infra cloud |
| Push (FCM/APNs) | via PRD Engajamento | Lembretes | Config mobile |

### 8.3 Restrições técnicas e decisões já tomadas
- Mobile-first; uso em academia com conexão instável (autosave/local cache básico **Assunção**).
- Sem wearables no MVP.

## 9. Métricas e instrumentação
| KPI | Definição | Meta | Fonte/como medir |
|---|---|---|---|
| Check-ins por usuário ativo/semana | média semanal | ≥ 3 | Eventos |
| Taxa de conclusão de treino | sessões concluídas / iniciadas | ≥ 50% | Eventos |
| Adesão alimentar | refeições marcadas / planejadas | ≥ 60% (Assunção) | Eventos |
| Tempo de check-in | tempo da interação | < 30s | Analytics |

## 10. Riscos, premissas e dependências
### 10.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Registro trabalhoso demais | Alto | Média | UX de 1 toque, autosave, defaults |
| R-002 | Perda de dados offline | Médio | Média | Cache local e sincronização |
| R-003 | Biblioteca incompleta | Médio | Média | Catálogo MVP curado + backoffice |

### 10.2 Premissas
- **A-001 (Assunção):** Nível B de dieta (sem calorias/macros detalhados).
- **A-002 (Assunção):** Histórico completo no Pro; free limitado a 7 dias.
- **A-003 (Assunção):** Sem vídeos longos no MVP.

### 10.3 Dependências
- **D-001:** Planos vigentes (PRD Anamnese & Planos IA).
- **D-002:** Autenticação (PRD Conta).
- **D-003:** Regras de acesso (PRD Assinatura).
- **D-004:** Catálogo administrável (PRD Admin).

## 11. Escopo de entrega e roadmap
### 11.1 MVP (escopo mínimo)
- Treino do dia, registro séries/carga, timer, check-in refeição/água, biblioteca básica.

### 11.2 Fases
| Fase | Escopo | Resultado esperado |
|---|---|---|
| MVP | CAP-001..006 | Execução diária completa |
| V1 | Registro livre, substituições inteligentes | Mais flexibilidade |
| V2 | Wearables | Dados automáticos |

### 11.3 Fora de escopo
- Wearables, contagem calórica detalhada, social.

## 12. Questões em aberto
- **Q-001:** Catálogo inicial: quantos exercícios/receitas no lançamento?
- **Q-002:** Modo offline completo ou apenas autosave local?

## 13. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial |