---
title: "FitNutri AI — Conta, Acesso & Perfis"
type: prd-capability
status: draft
version: "0.1"
date: "2026-12-15"
owner: "Product Owner (a definir)"
stakeholders: ["Produto", "Engenharia", "Design", "Segurança", "Jurídico/LGPD"]
parent_prd: "../PRD-fitnutri-ai-overview.md"
source_idea: "Plataforma B2C com assinatura para planos de treino/dieta por IA; múltiplos papéis (aluno, personal, nutricionista, admin)."
---

# PRD — Conta, Acesso & Perfis

## 1. Resumo executivo
Esta capacidade provê o **acesso seguro** à plataforma FitNutri AI e a gestão de **identidade, perfis e permissões**. Ela cobre cadastro/login (e-mail e social), perfis de Aluno, Personal, Nutricionista e Admin, vínculo aluno-profissional por convite e os fluxos de consentimento/gestão de dados exigidos pela LGPD. É base para todas as demais capacidades.

## 2. Contexto e problema
### 2.1 Problema
- **Dor principal:** usuários precisam entrar e usar a plataforma com segurança, enquanto o produto lida com dados sensíveis de saúde e diferentes papéis.
- **Quem é afetado:** alunos, profissionais e equipe interna.
- **Impacto atual:** sem identidade/permissões claras, há risco de acesso indevido a dados sensíveis e fricção no onboarding.

### 2.2 Situação atual / alternativas
Apps fitness normalmente oferecem login simples por e-mail/social. Em cenários com profissionais, o vínculo é feito por convite/código ou operação manual. Alternativas sem RBAC adequado aumentam risco LGPD.

### 2.3 Oportunidade e proposta de valor
Onboarding rápido (social login) + confiança (LGPD/controle de acesso) aumentam conversão de cadastro e reduzem risco regulatório.

## 3. Objetivos e não-objetivos
### 3.1 Objetivos
- **O1:** Permitir cadastro/login em < 1 minuto com e-mail ou Google/Apple.
- **O2:** Garantir controle de acesso por papel (RBAC) para dados sensíveis.
- **O3:** Viabilizar vínculo aluno-profissional por convite/código.
- **O4:** Coletar e registrar consentimentos LGPD de forma auditável.

### 3.2 Não-objetivos
- **NO1:** Marketplace aberto para descoberta de profissionais.
- **NO2:** Chat/mensageria em tempo real.
- **NO3:** SSO corporativo (B2B) no MVP.

### 3.3 Critérios de sucesso (negócio)
- ≥ 95% de sucesso nas tentativas de login (sem erro de sistema).
- ≥ 60% dos cadastros concluem onboarding básico (até perfil criado).
- 100% dos usuários com consentimento LGPD registrado antes de coletar anamnese.

## 4. Usuários, personas e stakeholders
### 4.1 Personas
| Persona | Perfil | Dores/necessidades | Objetivos |
|---|---|---|---|
| Aluno | Usuário final B2C | Entrar rápido e com segurança | Começar a usar e gerar plano |
| Personal | Profissional de EF | Acessar apenas alunos vinculados | Revisar treinos com segurança |
| Nutricionista | Profissional de nutrição | Acessar apenas alunos vinculados | Revisar dietas com segurança |
| Admin | Operador interno | Visão/controladoria de contas | Suportar operação e conformidade |

### 4.2 Stakeholders
| Stakeholder | Interesse/responsabilidade |
|---|---|
| Produto | Conversão de onboarding e UX |
| Engenharia/Segurança | Autenticação, RBAC, proteção de dados |
| Jurídico/LGPD | Base legal, consentimento, direitos do titular |

### 4.3 Papéis e permissões (alto nível)
| Papel | Pode | Não pode |
|---|---|---|
| Aluno | Gerir própria conta/perfil, ver/editar próprios dados e planos, vincular profissional por convite | Ver dados de outros alunos |
| Personal | Ver/editar treino de alunos vinculados, ver anamnese de treino | Ver alunos não vinculados; editar dieta |
| Nutricionista | Ver/editar dieta de alunos vinculados, ver anamnese de dieta | Ver alunos não vinculados; editar treino |
| Admin | Gerir usuários, papéis, suportar LGPD (export/remoção), ver auditoria | Alterar conteúdo clínico sem trilha de auditoria |

## 5. Jornadas e casos de uso
### 5.1 Jornadas principais
- **J1 — Cadastro/Login:** usuário cria conta (e-mail ou Google/Apple), confirma dados básicos e entra.
- **J2 — Onboarding LGPD:** usuário lê e aceita termos/privacidade e consentimento para dados de saúde.
- **J3 — Vínculo profissional:** aluno gera/usa código de convite para vincular personal/nutricionista.

### 5.2 Casos de uso / fluxos críticos
#### UC-001 — Cadastro e login
- **Ator:** Aluno/Profissional
- **Pré-condições:** app/web disponível.
- **Fluxo principal:**
  1. Usuário escolhe "Criar conta" ou "Entrar".
  2. Autentica via e-mail+senha ou Google/Apple.
  3. Sistema cria sessão segura e direciona para onboarding/perfil.
- **Fluxos alternativos/exceções:** e-mail já existe; senha inválida; falha OAuth; conta bloqueada.
- **Pós-condições:** sessão ativa; evento de auditoria registrado.

#### UC-002 — Consentimento LGPD
- **Ator:** Aluno
- **Pré-condições:** conta criada.
- **Fluxo principal:**
  1. Sistema exibe termos, política de privacidade e consentimento para dados sensíveis de saúde.
  2. Usuário aceita (registro de versão/data/hora).
  3. Sistema libera coleta de anamnese.
- **Fluxos alternativos/exceções:** usuário recusa (não pode prosseguir para anamnese; pode usar conta sem dados de saúde, limitado).
- **Pós-condições:** consentimento versionado armazenado.

#### UC-003 — Vínculo aluno-profissional
- **Ator:** Aluno e Personal/Nutricionista
- **Pré-condições:** ambos com conta.
- **Fluxo principal:**
  1. Aluno gera convite (código/link) para personal ou nutricionista.
  2. Profissional aceita convite.
  3. Sistema cria vínculo com escopo (treino ou dieta) e permissões.
- **Fluxos alternativos/exceções:** convite expirado; revogação pelo aluno; profissional já vinculado.
- **Pós-condições:** vínculo ativo e auditável.

#### UC-004 — Exclusão/portabilidade de dados
- **Ator:** Aluno; Admin
- **Pré-condições:** conta existente.
- **Fluxo principal:**
  1. Usuário solicita exportação ou exclusão de conta/dados.
  2. Sistema confirma identidade e executa (ou enfileira) solicitação.
  3. Sistema notifica conclusão.
- **Pós-condições:** dados exportados/excluídos conforme política LGPD.

## 6. Escopo funcional
### 6.1 Capacidades / módulos
| ID | Capacidade | Descrição | Prioridade (MVP/V1/V2) |
|---|---|---|---|
| CAP-001 | Cadastro/Login | E-mail/senha e social (Google/Apple) | MVP |
| CAP-002 | Perfil do usuário | Dados básicos, papel, preferências | MVP |
| CAP-003 | RBAC | Permissões por papel e vínculo | MVP |
| CAP-004 | Vínculo por convite | Código/link para personal/nutri | MVP |
| CAP-005 | Consentimentos LGPD | Termos, privacidade, consentimento saúde | MVP |
| CAP-006 | Gestão de conta/dados | Exportar/excluir conta | MVP |
| CAP-007 | MFA | Autenticação multifator opcional | V2 |

### 6.2 Requisitos funcionais
| ID | Requisito | Prioridade | Critérios de aceite |
|---|---|---|---|
| RF-001 | O sistema deve permitir cadastro com e-mail e senha. | Must | - [ ] Valida formato de e-mail e senha mínima (8 chars, **Assunção**) - [ ] E-mail duplicado exibe erro claro - [ ] Cria conta e sessão |
| RF-002 | O sistema deve permitir login/cadastro via Google e Apple. | Must | - [ ] OAuth funcional web/iOS/Android - [ ] Conta vinculada ao e-mail do provedor - [ ] Falha exibe mensagem e permite retry |
| RF-003 | O sistema deve permitir recuperação de senha por e-mail. | Must | - [ ] Envia link/token com expiração - [ ] Permite definir nova senha |
| RF-004 | O sistema deve suportar papéis: aluno, personal, nutricionista, admin. | Must | - [ ] Papel atribuído no perfil - [ ] Acessos restritos conforme papel |
| RF-005 | O sistema deve permitir que o aluno gerencie seu perfil básico. | Must | - [ ] Edita nome, foto (opcional), idioma, unidades - [ ] Salva com confirmação |
| RF-006 | O sistema deve implementar vínculo aluno-profissional por convite. | Must | - [ ] Aluno gera código/link - [ ] Profissional aceita e vínculo fica ativo - [ ] Aluno pode revogar - [ ] Escopo por tipo (treino/dieta) |
| RF-007 | O sistema deve registrar consentimentos LGPD versionados. | Must | - [ ] Exibe termos/privacidade antes de anamnese - [ ] Armazena versão, data/hora, usuário - [ ] Bloqueia coleta de dados de saúde sem consentimento |
| RF-008 | O sistema deve permitir solicitar exportação e exclusão de dados/conta. | Must | - [ ] Solicitação autenticada - [ ] Confirmação explícita para exclusão - [ ] Registro de auditoria |
| RF-009 | O sistema deve permitir logout e gestão de sessões. | Should | - [ ] Logout encerra sessão atual - [ ] Sessões expiradas exigem novo login |
| RF-010 | O sistema deve bloquear acesso a dados de aluno não vinculado. | Must | - [ ] Tentativa retorna acesso negado e loga evento |

### 6.3 Regras de negócio
| ID | Regra | Condição | Exceção |
|---|---|---|---|
| RN-001 | Coleta de anamnese exige consentimento de dados sensíveis | Antes de salvar anamnese | Admin pode ver status, não conteúdo, sem base legal registrada |
| RN-002 | Profissional só acessa aluno vinculado | Acesso a plano/anamnese | Admin para suporte com auditoria |
| RN-003 | Convite tem expiração | Convite gerado | 7 dias (Assunção); pode ser regerado |
| RN-004 | Exclusão de conta remove/anonimiza dados pessoais | Solicitação confirmada | Dados fiscais/legais retidos pelo prazo exigido (Assunção) |

## 7. Requisitos não funcionais
| ID | Categoria | Requisito | Meta/critério |
|---|---|---|---|
| RNF-001 | Segurança | Senhas armazenadas com hash forte | bcrypt/argon2 (Assunção) |
| RNF-002 | Segurança | Proteção de sessão/tokens | Tokens com expiração; HTTPS obrigatório |
| RNF-003 | Privacidade/LGPD | Registro de consentimento e auditoria | 100% dos consentimentos versionados |
| RNF-004 | Desempenho | Login/cadastro | Resposta < 2s p95 |
| RNF-005 | Disponibilidade | Serviço de autenticação | 99,5% mensal (MVP) |
| RNF-006 | Acessibilidade | Fluxos de login/onboarding | WCAG 2.1 AA (alvo) |

## 8. Dados, integrações e arquitetura (alto nível)
### 8.1 Entidades/dados principais
- **User:** id, email, nome, papel, status, created_at (PII).
- **AuthIdentity:** provider (email/google/apple), provider_id, hash_senha.
- **Profile:** foto, preferências, unidades, idioma.
- **Consent:** user_id, tipo, versão, aceito_em, ip/device (auditoria).
- **ProfessionalLink:** aluno_id, profissional_id, escopo (treino/dieta), status, criado_em.
- **Invite:** código, escopo, expira_em, status.

### 8.2 Integrações
| Sistema | Tipo | Finalidade | Dependência |
|---|---|---|---|
| Google OAuth | API | Login social | Console Google configurado |
| Apple Sign-In | API | Login social | Conta Apple Developer |
| Provedor e-mail | API | Recuperação/confirmação | SES/SendGrid (a definir) |

### 8.3 Restrições técnicas e decisões já tomadas
- Web + iOS + Android.
- pt-BR, BR.
- RBAC obrigatório para dados de saúde.

## 9. Métricas e instrumentação
| KPI | Definição | Meta | Fonte/como medir |
|---|---|---|---|
| Taxa de conclusão de cadastro | cadastros concluídos / iniciados | ≥ 70% | Funil analytics |
| Taxa de sucesso de login | logins OK / tentativas | ≥ 95% | Logs auth |
| Taxa de consentimento | usuários com consentimento / cadastros | 100% antes da anamnese | DB consent |
| Vínculos ativos | nº de vínculos aluno-profissional | acompanhamento | DB |

## 10. Riscos, premissas e dependências
### 10.1 Riscos
| ID | Risco | Impacto | Prob. | Mitigação |
|---|---|---|---|---|
| R-001 | Vazamento de dados de conta/saúde | Alto | Baixa | RBAC, criptografia, auditoria, mínimo privilégio |
| R-002 | Fricção no onboarding reduz conversão | Médio | Média | Social login, poucos passos, salvar progresso |
| R-003 | Falha OAuth Apple/Google | Médio | Baixa | Fallback e-mail/senha, monitoramento |

### 10.2 Premissas
- **A-001 (Assunção):** Menores de 18 fora do MVP (exige consentimento parental — Q-006).
- **A-002 (Assunção):** MFA opcional fica para V2.
- **A-003 (Assunção):** Convite expira em 7 dias.

### 10.3 Dependências
- **D-001:** Configuração de apps OAuth (Google/Apple).
- **D-002:** Definição jurídica de termos/privacidade e base legal LGPD.
- **D-003:** PRD de Assinatura para estado do plano do usuário (exibição no perfil).

## 11. Escopo de entrega e roadmap
### 11.1 MVP (escopo mínimo)
- Cadastro/login e-mail + Google/Apple, recuperação de senha.
- Perfis e RBAC 4 papéis.
- Vínculo por convite.
- Consentimentos LGPD e exclusão/exportação.

### 11.2 Fases
| Fase | Escopo | Resultado esperado |
|---|---|---|
| MVP | RF-001..RF-010 | Acesso seguro e conforme |
| V2 | MFA, gestão avançada de sessões | Maior segurança |

### 11.3 Fora de escopo
- SSO corporativo, marketplace, chat.

## 12. Questões em aberto
- **Q-001:** Idade mínima e tratamento de menores.
- **Q-002:** Política de retenção pós-exclusão para dados fiscais.
- **Q-003:** Necessidade de verificação de credencial profissional (CREF/CRN) no cadastro.

## 13. Histórico de versões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 0.1 | 2026-12-15 | AI Assistant (a validar) | Criação inicial |