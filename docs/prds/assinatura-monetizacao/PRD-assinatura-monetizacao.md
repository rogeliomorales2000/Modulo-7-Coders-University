---
title: "FitNutri AI — Assinatura & Monetização"
type: prd-capability
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Financeiro", "Marketing/Growth", "Jurídico"]
parent_prd: "../PRD-fitnutri-ai-overview.md"
source_idea: "Plataforma com assinatura válida; cobrança mensal/anual, trial e freemium."
---

# PRD — Assinatura & Monetização

## 1. Resumo executivo
Esta capacidade gerencia os **planos de acesso** (Free, Trial, Pro mensal/anual), o **paywall**, o checkout e a cobrança recorrente (Pix/cartão), além das regras que liberam/bloqueiam funcionalidades conforme a assinatura. É o motor de receita e controle de acesso comercial do produto.

## 2. Contexto e problema
### 2.1 Problema
- **Dor principal:** o produto precisa ser sustentável (receita recorrente) sem bloquear o valor inicial que gera ativação.
- **Quem é afetado:** usuários (decisão de compra) e negócio (receita/risco de churn).
- **Impacto atual:** sem modelo claro, baixo controle de acesso e risco financeiro.

### 2.2 Situação atual / alternativas
Modelos comuns em fitness: freemium + assinatura mensal/anual com trial. Gateways locais (Pix/cartão) aumentam conversão no Brasil.

### 2.3 Oportunidade e proposta de valor
Oferecer entrada grátis com valor real (ativação) e converter para Pro com benefícios claros (ajustes IA, histórico completo, personalização contínua).

## 3. Objetivos e não-objetivos
### 3.1 Objetivos
- **O1:** Implementar cobrança recorrente mensal/anual com Pix e cartão.
- **O2:** Viabilizar Trial Pro de 7 dias sem fricção.
- **O3:** Aplicar regras de acesso por plano de forma consistente em todas as capacidades.
- **O4:** Permitir autogestão da assinatura (status, cancelamento, upgrade).

### 3.2 Não-objetivos
- **NO1:** Programa de afiliados/cuponagem avançada no MVP.
- **NO2:** Venda B2B para academias (contratos corporativos) no MVP.
- **NO3:** Múltiplas moedas/impostos internacionais.

### 3.3 Critérios de sucesso (negócio)
- Conversão Free→Pago ≥ 10% (Assunção).
- Taxa de falha de pagamento < 5% das cobranças recorrentes (Assunção).
- 100% dos acessos premium bloqueados sem assinatura válida.

## 4. Usuários, personas e stakeholders
### 4.1 Personas
| Persona | Perfil | Dores/necessidades | Objetivos |
|---|---|---|---|
| Aluno Free | Avaliando o produto | Quer testar antes de pagar | Entender valor |
| Aluno Pro | Pagante | Quer acesso sem fricção | Manter plano ativo |
| Admin/Financeiro | Operação | Controlar assinaturas/reembolsos | Reduzir inadimplência e suporte |

### 4.2 Stakeholders
| Stakeholder | Interesse/responsabilidade |
|---|---|
| Produto/Growth | Conversão e packaging |
| Engenharia | Integração gateway, webhooks, consistência |
| Financeiro/Jurídico | Preços, impostos, cancelamento, reembolso |

### 4.3 Papéis e permissões (alto nível)
| Papel | Pode | Não pode |
|---|---|---|
| Aluno | Ver plano, assinar, cancelar, atualizar pagamento | Alterar preço/regras |
| Admin | Consultar assinaturas, aplicar cortesias/reembolso manual (com auditoria) | Burlar auditoria |
| Sistema (billing) | Atualizar status por webhook | Conceder acesso sem regra |

## 5. Jornadas e casos de uso
### 5.1 Jornadas principais
- **J1 — Trial/Compra:** usuário atinge valor → inicia trial ou compra Pro → pagamento confirmado → acesso liberado.
- **J2 — Renovação:** cobrança recorrente automática → sucesso mantém acesso; falha inicia período de graça/retry.
- **J3 — Gestão:** usuário vê status, troca plano, cancela.

### 5.2 Casos de uso / fluxos críticos
#### UC-001 — Assinar Pro
- **Ator:** Aluno
- **Pré-condições:** conta criada.
- **Fluxo principal:**
  1. Usuário abre paywall/planos.
  2. Escolhe mensal ou anual (e trial se elegível).
  3. Paga via Pix ou cartão.
  4. Sistema confirma e ativa assinatura.
- **Fluxos alternativos/exceções:** Pix expira; cartão recusado; webhook atrasado (estado pendente).
- **Pós-condições:** assinatura ativa; acesso Pro liberado.

#### UC-002 — Renovação e inadimplência
- **Ator:** Sistema/Gateway
- **Pré-condições:** assinatura ativa.
- **Fluxo principal:**
  1. Gateway tenta cobrança.
  2. Sucesso → renova período.
  3. Falha → retries; notifica usuário.
- **Pós-condições:** status atualizado (ativa, pendente, inadimplente, cancelada).

#### UC-003 — Cancelamento
- **Ator:** Aluno
- **Pré-condições:** assinatura ativa.
- **Fluxo principal:**
  1. Usuário solicita cancelamento.
  2. Sistema confirma e aplica regra (mantém até fim do ciclo, **Assunção**).
  3. Status atualizado.
- **Pós-condições:** cancelamento registrado; acesso conforme regra.

## 6. Escopo funcional
### 6.1 Capacidades / módulos
| ID | Capacidade | Descrição | Prioridade (MVP/V1/V2) |
|---|---|---|---|
| CAP-001 | Catálogo de planos | Free/Trial/Pro mensal/anual | MVP |
| CAP-002 | Paywall | Bloqueio e oferta de upgrade | MVP |
| CAP-003 | Checkout Pix/cartão | Cobrança e confirmação | MVP |
| CAP-004 | Gestão de assinatura | Status, cancelar, trocar | MVP |
| CAP-005 | Webhooks billing | Sincronização de status | MVP |
| CAP-006 | Cupons/cortesias | Promoções | V2 |

### 6.2 Requisitos funcionais
| ID | Requisito | Prioridade | Critérios de aceite |
|---|---|---|---|
| RF-001 | O sistema deve oferecer planos Free, Trial Pro (7 dias) e Pro mensal/anual. | Must | - [ ] Regras e preços configuráveis - [ ] Trial elegível 1x por usuário (Assunção) |
| RF-002 | O sistema deve aplicar paywall quando o usuário exceder limites do Free. | Must | - [ ] Bloqueia ação premium e exibe oferta - [ ] Mensagem clara do benefício |
| RF-003 | O sistema deve processar pagamento via cartão e Pix. | Must | - [ ] Checkout funcional - [ ] Pix com QR/copia-e-cola e expiração - [ ] Confirmação atualiza status |
| RF-004 | O sistema deve gerenciar renovação recorrente. | Must | - [ ] Renovação automática - [ ] Retries em falha (conforme gateway) - [ ] Notificação ao usuário |
| RF-005 | O sistema deve permitir ao usuário consultar e cancelar assinatura. | Must | - [ ] Tela de status (plano, renovação) - [ ] Cancelamento com confirmação - [ ] Acesso segue regra até fim do período (Assunção) |
| RF-006 | O sistema deve sincronizar status via webhooks do gateway. | Must | - [ ] Processamento idempotente - [ ] Log de eventos |
| RF-007 | O sistema deve expor regra de acesso por plano para outras capacidades. | Must | - [ ] API/serviço de entitlement (free/trial/pro) - [ ] Decisão consistente em treino/dieta/IA |
| RF-008 | O sistema deve permitir ao admin consultar e ajustar assinatura manualmente. | Should | - [ ] Ação auditada - [ ] Motivo obrigatório |

### 6.3 Regras de negócio
| ID | Regra | Condição | Exceção |
|---|---|---|---|
| RN-001 | Trial de 7 dias, uma vez por usuário | Usuário sem trial anterior | Cortesia admin (auditada) |
| RN-002 | Sem assinatura válida, aplicar limites Free | Status != ativo/trial | Período de graça por falha de pagamento (Assunção: até 3 dias) |
| RN-003 | Cancelamento mantém acesso até fim do ciclo pago | Assinatura ativa cancelada | Reembolso conforme política (Q-003) |
| RN-004 | Benefícios Pro | Status Pro ativo/trial | Limites técnicos de fair use na IA |

**Limites Free (Assunção, MVP):** 1 plano ativo de treino e 1 de dieta; 1 reajuste IA/mês; histórico de 7 dias; notificações básicas.

## 7. Requisitos não funcionais
| ID | Categoria | Requisito | Meta/critério |
|---|---|---|---|
| RNF-001 | Segurança | Não armazenar dados sensíveis de cartão | PCI via gateway (tokenização) |
| RNF-002 | Confiabilidade | Processamento idempotente de webhooks | 0 duplicidade de ativação |
| RNF-003 | Consistência | Status de assinatura consistente | Atualização < 2 min após webhook (Assunção) |
| RNF-004 | Auditoria | Log de mudanças de assinatura | 100% eventos auditados |
| RNF-005 | Disponibilidade | Checkout | 99,5% |

## 8. Dados, integrações e arquitetura (alto nível)
### 8.1 Entidades/dados principais
- **Plan:** id, nome, preço, período, limites.
- **Subscription:** user_id, plan_id, status, início, fim, renovação.
- **Payment/Invoice:** valor, método, status, gateway_id.
- **Entitlement:** user_id, features/limites efetivos.

### 8.2 Integrações
| Sistema | Tipo | Finalidade | Dependência |
|---|---|---|---|
| Gateway pagamento (Pagar.me/Stripe/MP) | API + Webhook | Pix/cartão, recorrência | Definição Q-002 |
| E-mail transacional | API | Recibos/avisos de cobrança | Provedor e-mail |

### 8.3 Restrições técnicas e decisões já tomadas
- BRL, Pix + cartão.
- Sem armazenar PAN; usar tokenização do gateway.

## 9. Métricas e instrumentação
| KPI | Definição | Meta | Fonte/como medir |
|---|---|---|---|
| Conversão Free→Pago | assinaturas / usuários elegíveis | ≥ 10% | Billing + analytics |
| Início de trial | trials iniciados / novos usuários | acompanhamento | Eventos |
| Churn mensal | cancelamentos / base ativa | < 8% (Assunção) | Billing |
| Falha de cobrança | falhas / tentativas | < 5% | Gateway |
| Receita recorrente (MRR) | soma mensal recorrente | acompanhamento | Billing |

## 10. Riscos, premissas e dependências
### 10.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Baixa conversão | Alto | Média | Paywall claro, trial, onboarding de valor |
| R-002 | Falhas de webhook geram acesso incorreto | Alto | Média | Idempotência, reconciliação, alertas |
| R-003 | Chargeback/fraude | Médio | Média | Antifraude do gateway, regras Pix |
| R-004 | Regras fiscais/legais de assinatura | Médio | Média | Assessoria jurídica, termos claros |

### 10.2 Premissas
- **A-001 (Assunção):** Preços definidos por Growth (placeholder no produto).
- **A-002 (Assunção):** Trial 7 dias, 1x por usuário.
- **A-003 (Assunção):** Cancelamento com acesso até fim do período.

### 10.3 Dependências
- **D-001:** PRD Conta (identidade do usuário).
- **D-002:** Gateway de pagamento escolhido e contrato.
- **D-003:** Integração com capacidades que consomem entitlements.

## 11. Escopo de entrega e roadmap
### 11.1 MVP (escopo mínimo)
- Planos Free/Trial/Pro, checkout Pix/cartão, webhooks, gestão/cancelamento, entitlements.

### 11.2 Fases
| Fase | Escopo | Resultado esperado |
|---|---|---|
| MVP | CAP-001..005, RF-007 | Monetização funcional |
| V1 | Dunning avançado, cupons | Melhor recuperação |
| V2 | Afiliados, B2B | Novas receitas |

### 11.3 Fora de escopo
- Afiliados, múltiplas moedas, B2B enterprise.

## 12. Questões em aberto
- **Q-001:** Gateway definitivo e taxas.
- **Q-002:** Política de reembolso/cancelamento e textos legais.
- **Q-003:** Valores de preço (mensal/anual) e oferta de lançamento.
- **Q-004:** Limites exatos do Free/Pro (números finais).

## 13. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial |