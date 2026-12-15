---
title: "FitNutri AI — Progresso, Engajamento & Admin"
type: prd-capability
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Design", "Operações/Suporte", "Conteúdo"]
parent_prd: "../PRD-fitnutri-ai-overview.md"
source_idea: "Usuário acompanha progresso e recebe engajamento; plataforma precisa de operação/admin e catálogo."
---

# PRD — Progresso, Engajamento & Admin

## 1. Resumo executivo
Esta capacidade fecha o ciclo de valor: mostra ao aluno seu **progresso** (frequência, streak, peso/medidas, histórico), aumenta a adesão com **notificações e metas**, e provê o **painel administrativo** para operação (usuários, assinaturas, catálogo de exercícios/receitas, auditoria básica). Sem ela, o produto perde retenção e operabilidade.

## 2. Contexto e problema
### 2.1 Problema
- **Dor principal:** usuários perdem motivação sem visibilidade de evolução; operação não consegue suportar o produto sem backoffice.
- **Quem é afetado:** alunos (retenção) e time interno (operação/suporte).
- **Impacto atual:** churn, suporte manual, inconsistência de catálogo.

### 2.2 Situação atual / alternativas
Dashboards simples de atividade, lembretes push e backoffice interno são padrão em apps de fitness.

### 2.3 Oportunidade e proposta de valor
Consolidar dados de execução em progresso claro e acionável, com lembretes oportunos e ferramentas internas para operar o MVP com segurança.

## 3. Objetivos e não-objetivos
### 3.1 Objetivos
- **O1:** Dar visibilidade de progresso e adesão ao aluno.
- **O2:** Aumentar retorno semanal com notificações relevantes.
- **O3:** Permitir operação do MVP via painel admin (usuários, catálogo, assinaturas).
- **O4:** Fornecer indicadores básicos de produto/negócio.

### 3.2 Não-objetivos
- **NO1:** BI avançado/data warehouse no MVP.
- **NO2:** Gamificação complexa (ligas, ranking social).
- **NO3:** Comunidade/feed social.

### 3.3 Critérios de sucesso (negócio)
- D30 ≥ 25% (Assunção).
- Aumento de check-ins/semana em usuários com notificações ativas (comparativo interno).
- 100% das ações administrativas críticas auditadas.

## 4. Usuários, personas e stakeholders
### 4.1 Personas
| Persona | Perfil | Dores/necessidades | Objetivos |
|---|---|---|---|
| Aluno | Usuário final | Perde motivação, esquece rotina | Ver evolução e manter constância |
| Admin/Operador | Time interno | Precisa operar e suportar | Gerir catálogo, usuários e assinaturas |
| Suporte | Atendimento | Resolver dúvidas rápidas | Consultar status de conta/assinatura |

### 4.2 Stakeholders
| Stakeholder | Interesse/responsabilidade |
|---|---|
| Produto/Growth | Retenção e engajamento |
| Operações/Conteúdo | Catálogo e suporte |
| Engenharia | Eventos, agregações, notificações |

### 4.3 Papéis e permissões (alto nível)
| Papel | Pode | Não pode |
|---|---|---|
| Aluno | Ver próprio progresso, configurar notificações | Ver dados de outros |
| Admin | Gerir catálogo, consultar usuários/assinaturas, ver métricas | Editar dados de saúde sem necessidade/auditoria |
| Suporte (perfil admin limitado, Assunção) | Consultar status de conta/assinatura | Alterar catálogo/preços |

## 5. Jornadas e casos de uso
### 5.1 Jornadas principais
- **J1 — Acompanhar progresso:** aluno abre dashboard → vê frequência, streak, peso/medidas e histórico.
- **J2 — Lembrete:** sistema envia push de treino/refeição → aluno abre app e faz check-in.
- **J3 — Operação admin:** admin cadastra exercício/receita, consulta usuário/assinatura, vê métricas.

### 5.2 Casos de uso / fluxos críticos
#### UC-001 — Visualizar dashboard
- **Ator:** Aluno
- **Pré-condições:** conta ativa.
- **Fluxo principal:**
  1. Usuário abre aba Progresso.
  2. Sistema exibe métricas (frequência semanal, streak, peso/medidas, check-ins).
  3. Usuário filtra por período.
- **Fluxos alternativos/exceções:** sem dados ainda → estado vazio com CTA para iniciar plano.
- **Pós-condições:** nenhuma alteração de dados.

#### UC-002 — Configurar notificações
- **Ator:** Aluno
- **Pré-condições:** permissão de push concedida (ou solicitar).
- **Fluxo principal:**
  1. Usuário define horários de lembrete (treino/refeições/água).
  2. Sistema agenda e envia notificações.
  3. Usuário pode pausar.
- **Fluxos alternativos/exceções:** permissão negada → orientar ativação no SO.

#### UC-003 — Gerir catálogo (admin)
- **Ator:** Admin
- **Pré-condições:** logado como admin.
- **Fluxo principal:**
  1. Admin cria/edita exercício ou receita.
  2. Sistema valida campos e publica.
  3. Item disponível para planos/execução.
- **Pós-condições:** catálogo atualizado; ação auditada.

## 6. Escopo funcional
### 6.1 Capacidades / módulos
| ID | Capacidade | Descrição | Prioridade (MVP/V1/V2) |
|---|---|---|---|
| CAP-001 | Dashboard de progresso | Métricas e histórico | MVP |
| CAP-002 | Registro de peso/medidas | Evolução corporal básica | MVP |
| CAP-003 | Notificações push | Lembretes de treino/dieta/água | MVP |
| CAP-004 | Painel admin - usuários | Consulta/bloqueio básico | MVP |
| CAP-005 | Painel admin - catálogo | Exercícios e receitas | MVP |
| CAP-006 | Painel admin - assinaturas/métricas | Visão operacional | MVP |
| CAP-007 | Gamificação avançada | Selos/ligas | V2 |

### 6.2 Requisitos funcionais
| ID | Requisito | Prioridade | Critérios de aceite |
|---|---|---|---|
| RF-001 | O sistema deve exibir dashboard de progresso do aluno. | Must | - [ ] Mostra frequência semanal, streak, check-ins, sessões concluídas - [ ] Filtro por período (7/30 dias) |
| RF-002 | O sistema deve permitir registrar peso e medidas. | Should | - [ ] Campos: peso, cintura/quadril (opcionais) - [ ] Histórico com gráfico simples |
| RF-003 | O sistema deve enviar notificações push configuráveis. | Must | - [ ] Lembretes de treino e refeição - [ ] Usuário ativa/desativa e define horário - [ ] Respeita permissão do SO |
| RF-004 | O sistema deve fornecer painel admin para consulta de usuários. | Must | - [ ] Buscar por e-mail/id - [ ] Ver status da conta e assinatura - [ ] Bloquear/desbloquear (auditado) |
| RF-005 | O sistema deve fornecer CRUD de catálogo de exercícios. | Must | - [ ] Campos: nome, grupo muscular, equipamento, instruções, mídia, tags - [ ] Publicar/despublicar |
| RF-006 | O sistema deve fornecer CRUD de receitas/itens alimentares do plano. | Must | - [ ] Campos: nome, tipo refeição, ingredientes/porção, restrições/tags - [ ] Publicar/despublicar |
| RF-007 | O sistema deve exibir métricas operacionais básicas. | Should | - [ ] MAU, novos cadastros, conversão, check-ins, falhas de IA/pagamento - [ ] Atualização diária (mínimo) |
| RF-008 | O sistema deve registrar auditoria de ações admin. | Must | - [ ] Quem, o quê, quando - [ ] Consulta por admin |

### 6.3 Regras de negócio
| ID | Regra | Condição | Exceção |
|---|---|---|---|
| RN-001 | Métricas de progresso são calculadas a partir de eventos de execução | Check-in/sessão registrada | Ajustes administrativos não alteram histórico do aluno |
| RN-002 | Notificação só enviada com opt-in/permissão | Push habilitado | Mensagens transacionais críticas (ex.: cobrança) por e-mail |
| RN-003 | Ação admin crítica exige auditoria | Bloqueio, alteração de assinatura, edição catálogo | — |

## 7. Requisitos não funcionais
| ID | Categoria | Requisito | Meta/critério |
|---|---|---|---|
| RNF-001 | Desempenho | Dashboard carrega rápido | < 2s p95 |
| RNF-002 | Confiabilidade | Entrega de push best-effort | Monitorar taxa de entrega |
| RNF-003 | Segurança | Admin protegido por RBAC | Apenas papel admin |
| RNF-004 | Privacidade | Dados agregados no admin sem exposição desnecessária | Mínimo privilégio |
| RNF-005 | Observabilidade | Eventos de produto rastreados | Eventos chave definidos e versionados |

## 8. Dados, integrações e arquitetura (alto nível)
### 8.1 Entidades/dados principais
- **ProgressMetric:** agregados por usuário/período (frequência, streak).
- **BodyMeasurement:** peso, medidas, data.
- **NotificationPreference:** horários, canais, opt-in.
- **AdminAuditLog:** ator, ação, alvo, timestamp.
- **Exercise/Recipe (catálogo):** conteúdo operacional.

### 8.2 Integrações
| Sistema | Tipo | Finalidade | Dependência |
|---|---|---|---|
| FCM/APNs | Push | Notificações mobile | Config apps |
| Analytics | Eventos | KPIs de produto | Ferramenta (a definir) |

### 8.3 Restrições técnicas e decisões já tomadas
- Admin web (desktop) é suficiente no MVP.
- Métricas calculadas por eventos de execução.

## 9. Métricas e instrumentação
| KPI | Definição | Meta | Fonte/como medir |
|---|---|---|---|
| Retenção D7/D30 | usuários ativos D7/D30 | D30 ≥ 25% | Analytics |
| Usuários com push ativo | % com opt-in | ≥ 40% (Assunção) | Config notificações |
| Check-ins/semana | média por ativo | ≥ 3 | Eventos |
| Tempo de resolução suporte | tempo médio | acompanhamento | Ferramenta suporte |

## 10. Riscos, premissas e dependências
### 10.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Notificações excessivas causam opt-out | Médio | Média | Frequência controlada, preferências, relevância |
| R-002 | Métricas inconsistentes | Médio | Média | Definição única de eventos, testes |
| R-003 | Ação admin incorreta | Alto | Baixa | RBAC, confirmação, auditoria |

### 10.2 Premissas
- **A-001 (Assunção):** Painel admin web-only no MVP.
- **A-002 (Assunção):** Push via FCM/APNs; sem WhatsApp no MVP.
- **A-003 (Assunção):** Métricas operacionais básicas (sem BI dedicado).

### 10.3 Dependências
- **D-001:** Eventos de execução (PRD Execução Treino & Dieta).
- **D-002:** Dados de conta/assinatura (PRDs Conta e Assinatura).
- **D-003:** Configuração FCM/APNs.

## 11. Escopo de entrega e roadmap
### 11.1 MVP (escopo mínimo)
- Dashboard progresso, peso/medidas básico, push lembretes, admin (usuários, catálogo, assinaturas, métricas básicas).

### 11.2 Fases
| Fase | Escopo | Resultado esperado |
|---|---|---|
| MVP | CAP-001..006 | Retenção e operação básica |
| V1 | Metas personalizadas, relatórios profissional | Maior engajamento |
| V2 | Gamificação/comunidade | Diferenciação |

### 11.3 Fora de escopo
- BI avançado, comunidade, gamificação complexa.

## 12. Questões em aberto
- **Q-001:** Ferramenta de analytics (Amplitude, Mixpanel, GA4, etc.).
- **Q-002:** Política de frequência/quiet hours para notificações.
- **Q-003:** Perfil de suporte separado do admin completo?

## 13. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial |