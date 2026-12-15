---
title: "FitNutri AI — Overview"
type: prd-overview
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Design", "Marketing/Growth", "Jurídico/LGPD", "Suporte/Operações"]
source_idea: "Plataforma B2C web+mobile para montar treinos e dietas personalizados via anamnese com agentes de IA, com execução de treino/dieta e assinatura."
---

# PRD Overview — FitNutri AI

## 1. Visão geral
**FitNutri AI** é uma plataforma B2C (web e mobile iOS/Android) que permite ao usuário montar **planos de treino** e **planos alimentares** personalizados a partir de formulários de anamnese, usando agentes de IA. Com uma assinatura válida, o aluno executa sessões de treino, registra check-ins de dieta e acompanha seu progresso em um só lugar.

**Problema:** pessoas que querem treinar e se alimentar melhor enfrentam barreiras de custo e acesso a personal trainers e nutricionistas, recebem planos genéricos e usam ferramentas fragmentadas (um app para treino, outro para dieta), o que reduz personalização e adesão.

**Proposta de valor:** “treino + dieta + acompanhamento” personalizados por IA em uma única plataforma, com ajuste contínuo com base em adesão e progresso, a um custo acessível. Profissionais (personal/nutricionista) podem revisar e ajustar planos quando vinculados ao aluno.

**Público e lançamento:** B2C, Brasil, idioma pt-BR (lançamento inicial). Plataforma web responsiva + apps móveis (iOS/Android).

## 2. Objetivos e não-objetivos (globais)
### 2.1 Objetivos
- **O1:** Entregar personalização acessível — gerar plano de treino e plano alimentar personalizados a partir de anamnese em poucos minutos.
- **O2:** Aumentar adesão — facilitar execução diária com registro rápido de treino/dieta e lembretes.
- **O3:** Validar modelo de negócio — converter usuários free/trial em assinantes Pro com proposta de valor clara.
- **O4:** Garantir confiança e segurança — tratar dados de saúde com conformidade LGPD e limites de segurança nas recomendações da IA.

### 2.2 Não-objetivos
- **NO1:** Não substituir avaliação médica, nutricional ou de educação física presencial; a plataforma fornece recomendações informativas com disclaimer.
- **NO2:** Não oferecer marketplace aberto de profissionais nem teleconsulta no MVP.
- **NO3:** Não entregar contagem calórica/macro detalhada por alimento nem integração com wearables no MVP.
- **NO4:** Não suportar múltiplos idiomas/países no lançamento (apenas pt-BR/BR).

### 2.3 KPIs globais
| KPI | Definição | Meta (MVP, 3 meses pós-lançamento) | Fonte |
|---|---|---|---|
| Usuários ativos mensais (MAU) | Usuários com ≥1 sessão/check-in no mês | 500 (Assunção) | Analytics de produto |
| Conversão Free→Pago | % de usuários free/trial que assinam Pro | 10% (Assunção) | Billing/assinaturas |
| Retenção D30 | % de novos usuários ativos no dia 30 | ≥ 25% (Assunção) | Analytics |
| Adesão semanal | Média de check-ins (treino+refeição) por usuário ativo/semana | ≥ 3 (Assunção) | Eventos de produto |
| Conclusão de anamnese | % de cadastros que concluem anamnese e geram 1º plano | ≥ 60% (Assunção) | Funil de onboarding |
| Geração de plano com sucesso | % de solicitações de geração IA concluídas sem erro | ≥ 99% | Logs do motor de IA |

## 3. Personas e jornadas ponta a ponta
### 3.1 Personas
| Persona | Perfil | Necessidades |
|---|---|---|
| Aluno (usuário final) | Adulto 18-45, quer emagrecer/hipertrofia/saúde, usa smartphone, orçamento limitado | Plano personalizado fácil, rotina clara, acompanhar evolução, preço acessível |
| Personal Trainer | Profissional de educação física que atende alunos | Revisar/ajustar treinos gerados pela IA, acompanhar adesão do aluno |
| Nutricionista | Profissional de nutrição que atende alunos | Revisar/ajustar planos alimentares gerados pela IA, respeitar restrições |
| Admin/Operador | Equipe interna do produto | Gerenciar usuários/assinaturas, catálogo, métricas, suporte e conformidade |

### 3.2 Jornadas ponta a ponta
- **J1 — Onboarding e 1º plano (Aluno):** cadastro/login → consentimento LGPD → preenche anamnese treino e dieta → IA gera planos → aluno revisa/aceita → inicia uso (free/trial).
- **J2 — Execução diária (Aluno):** abre app → vê treino/refeições do dia → registra sessão de treino (séries/carga/check) → faz check-in de refeições/água → recebe feedback de progresso.
- **J3 — Ajuste de plano (Aluno/Profissional):** aluno ou profissional solicita ajuste (mudança de objetivo, lesão, aderência baixa) → IA sugere novo plano → profissional/aluno revisa e aplica nova versão.
- **J4 — Assinatura (Aluno):** atinge limite do free → vê paywall → escolhe plano (mensal/anual, trial) → paga via Pix/cartão → acesso Pro liberado.
- **J5 — Acompanhamento profissional (Personal/Nutri):** profissional recebe convite do aluno → acessa perfil/planos → revisa e ajusta treino ou dieta → aluno recebe atualização.

## 4. Mapa de capacidades e divisão dos PRDs
Critério de divisão adotado: **capacidade de negócio** (domínios com dados, regras e evolução próprios; a jornada do aluno atravessa as capacidades). Justificativa: separa claramente identidade/acesso, motor de IA/planos, execução diária, monetização e operações, reduzindo sobreposição e permitindo evolução independente.

| PRD | Slug | Escopo/responsabilidade | Fora de escopo | Dependências | Prioridade |
|---|---|---|---|---|---|
| PRD Overview | `fitnutri-ai-overview` | Visão global, personas/jornadas E2E, mapa de capacidades, NFRs transversais, roadmap | — | — | — |
| Conta, Acesso & Perfis | `conta-acesso-perfis` | Cadastro/login (e-mail/Google/Apple), perfis (aluno/personal/nutri/admin), vínculo por convite, consentimentos LGPD, gestão de conta/dados | Marketplace, chat em tempo real | Base para todos | MVP |
| Anamnese & Planos por IA | `anamnese-planos-ia` | Anamnese treino/dieta, motor de IA (geração/ajuste/regeração), planos versionados, edição, revisão por profissional, disclaimers/regras de segurança | Diagnóstico médico, prescrição clínica | Conta/Perfis; Assinatura (limites) | MVP |
| Execução de Treino & Dieta | `execucao-treino-dieta` | Sessão de treino (séries/reps/carga/timer/check), check-in dieta (refeições/água/substituições), biblioteca exercícios/receitas, histórico diário | Wearables, contagem calórica detalhada | Conta; Planos IA; Assinatura (acesso) | MVP |
| Assinatura & Monetização | `assinatura-monetizacao` | Planos Free/Trial/Pro, paywall, checkout Pix+cartão, gestão assinatura, regras de acesso/limites | Afiliados, cupons avançados (V2) | Conta/Perfis | MVP |
| Progresso, Engajamento & Admin | `progresso-engajamento-admin` | Dashboard de progresso (peso/medidas/frequência/streak), notificações push, painel admin (usuários, assinaturas, catálogo, métricas/auditoria) | BI avançado, comunidade/social | Conta; Execução; Assinatura | MVP |

### 4.1 Matriz de dependências
| De | Para | Tipo de dependência | Observação |
|---|---|---|---|
| Conta, Acesso & Perfis | Todos os PRDs | identidade/autorização | Fornece usuário, papel, sessão e consentimentos |
| Assinatura & Monetização | Anamnese & Planos por IA | regra de negócio | Limites de geração/ajuste por plano (free/pro) |
| Assinatura & Monetização | Execução de Treino & Dieta | regra de negócio | Acesso a recursos premium e histórico completo |
| Anamnese & Planos por IA | Execução de Treino & Dieta | dados | Plano vigente (treino/dieta) é insumo da execução diária |
| Execução de Treino & Dieta | Progresso, Engajamento & Admin | dados/eventos | Check-ins e sessões alimentam métricas/progresso |
| Conta, Acesso & Perfis | Progresso, Engajamento & Admin | dados | Perfil/segmento para notificações e admin |

## 5. Arquitetura de alto nível e integrações
- **Canais:** app mobile (iOS/Android) e web responsiva consumindo a mesma API de backend.
- **Módulos (lógicos):** Identidade/Perfis, Anamnese & Motor de IA, Planos, Execução/Tracking, Assinaturas/Billing, Notificações, Admin/Catálogo.
- **Motor de IA:** serviço de geração/ajuste de planos (LLM + regras de segurança/guardrails). Entradas: anamnese + histórico de adesão. Saídas: plano estruturado (treino/dieta) versionado.
- **Dados:** armazenamento relacional para entidades transacionais; armazenamento de objetos para mídias (imagens/gifs de exercícios); trilha de auditoria para ações sensíveis.
- **Integrações externas compartilhadas (MVP):**
  - Autenticação social: Google e Apple (OAuth).
  - Pagamentos: gateway BR com Pix e cartão (ex.: Pagar.me/Stripe — **Q-002**).
  - Push notifications: FCM/APNs.
  - E-mail transacional: provedor (ex.: SES/SendGrid) para confirmação/recuperação.

## 6. Requisitos globais (transversais)
Requisitos que se aplicam a todos os PRDs filhos.
- **Segurança/LGPD:** consentimento explícito para dados sensíveis de saúde; minimização de dados; criptografia em trânsito (TLS) e em repouso; controle de acesso por papel (RBAC); registro de auditoria; direito de acesso/portabilidade/exclusão (LGPD). Retenção e descarte definidos.
- **Autenticação/autorização:** login por e-mail/senha e social (Google/Apple); sessões seguras; MFA opcional (V2, **Assunção**); RBAC (aluno, personal, nutricionista, admin).
- **Observabilidade:** logs estruturados, métricas de uso/erro, tracing básico, alertas para falhas de pagamento e geração de IA; painel admin com indicadores-chave.
- **Desempenho/disponibilidade:** geração de plano IA com feedback em até 30s (p95, **Assunção**); telas principais < 2s p95; disponibilidade alvo 99,5% mensal (MVP, **Assunção**).
- **Acessibilidade/localização:** pt-BR; unidades métricas (kg, cm); acessibilidade WCAG 2.1 AA para fluxos críticos (alvo).
- **Segurança de conteúdo de saúde:** disclaimers claros; guardrails para não emitir diagnóstico/prescrição; sinalização de risco (ex.: gravidez, cardiopatia, menor de idade) para recomendação de procurar profissional/médico.

## 7. Roadmap e priorização
| Fase | Capacidades/PRDs incluídos | Objetivo da fase |
|---|---|---|
| MVP (0–12 sem) | Conta/Perfis, Anamnese & Planos IA, Execução Treino/Dieta, Assinatura, Progresso/Engajamento/Admin | Lançar produto utilizável ponta-a-ponta; validar adesão e conversão |
| V1 (3–6 meses) | Ajustes de IA por histórico (automação maior), biblioteca de mídia ampliada, relatórios para profissional, cupons | Aumentar retenção e valor percebido |
| V2 (6–12 meses) | Contagem calórica/macro detalhada, integrações wearables (Apple Health/Google Fit), marketplace de profissionais, comunidade | Escala e diferenciação |

## 8. Riscos, premissas e questões em aberto (globais)
### 8.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Recomendação de treino/dieta inadequada ou insegura | Alto | Média | Guardrails de IA, regras de segurança (lesões/condições), disclaimer, flag de risco, revisão por profissional |
| R-002 | Baixa adesão/retenção após 1ª semana | Alto | Média | UX de check-in rápido, notificações, metas semanais, planos realistas |
| R-003 | Não conformidade com LGPD/dados sensíveis | Alto | Baixa/Média | Consentimento explícito, DPO/assessoria jurídica, minimização, trilha de auditoria, processo de exclusão |
| R-004 | Custo/latência do motor de IA | Médio | Média | Cache de templates, limites por plano, monitoramento de custo, fallback |
| R-005 | Baixa conversão free→pago | Alto | Média | Proposta de valor clara, trial 7 dias, paywall bem posicionado, onboarding forte |
| R-006 | Conteúdo de exercícios/receitas insuficiente ou incorreto | Médio | Média | Curadoria inicial, revisão por especialistas, feedback de usuários |

### 8.2 Premissas
- **A-001 (Assunção):** Lançamento B2C no Brasil, idioma pt-BR, moeda BRL.
- **A-002 (Assunção):** MVP entregue em 12 semanas com time enxuto (produto/design/engenharia).
- **A-003 (Assunção):** Metas iniciais: 500 MAU, 10% conversão free→pago, D30 ≥ 25%.
- **A-004 (Assunção):** Nível de dieta MVP = check-in de refeições + água + substituições/porções (sem contagem calórica detalhada).
- **A-005 (Assunção):** Vínculo aluno-profissional por convite/código; sem marketplace no MVP.
- **A-006 (Assunção):** Pagamento via gateway BR com Pix e cartão (gateway a definir).
- **A-007 (Assunção):** Geração de plano em até 30s p95; disponibilidade 99,5% no MVP.
- **A-008 (Assunção):** Sem revisão humana obrigatória; IA gera com guardrails + disclaimer.

### 8.3 Questões em aberto
- **Q-001:** Nome/branding final do produto.
- **Q-002:** Gateway de pagamento definitivo (Pagar.me, Stripe, Mercado Pago, outro) e política de antifraude.
- **Q-003:** Política de reembolso, cancelamento e renovação automática (regras comerciais/jurídicas).
- **Q-004:** Necessidade de responsável técnico (CREF/CRN) para curadoria/revisão de conteúdo e limites legais da recomendação.
- **Q-005:** Estratégia de conteúdo inicial da biblioteca (própria/licenciada/parceiro).
- **Q-006:** Faixa etária permitida (menores de 18 exigem fluxo específico?).

## 9. Índice de PRDs filhos
- `./conta-acesso-perfis/PRD-conta-acesso-perfis.md` — Cadastro, autenticação, perfis, vínculo profissional e LGPD de conta.
- `./anamnese-planos-ia/PRD-anamnese-planos-ia.md` — Anamnese, geração/ajuste por IA e gestão de planos de treino/dieta.
- `./execucao-treino-dieta/PRD-execucao-treino-dieta.md` — Execução diária de sessões de treino e check-ins de dieta.
- `./assinatura-monetizacao/PRD-assinatura-monetizacao.md` — Planos, trial, paywall, cobrança Pix/cartão e controle de acesso.
- `./progresso-engajamento-admin/PRD-progresso-engajamento-admin.md` — Progresso, notificações, painel admin e catálogo.

## 10. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial a partir de elicitação da ideia |