# Roteiro de Elicitação Técnica — PRD → PTD

Use estes blocos como guia. Faça 5–7 perguntas por rodada, apenas sobre o que o PRD não resolve ou que exige decisão técnica. Pule o que já foi respondido ou estiver claro no PRD/codebase.

## Bloco A — Contexto técnico e restrições
> Stack padrão do projeto (assumir se não houver exceção): Turborepo + Bun; React+Vite+Tailwind (front); NestJS (back); PostgreSQL + Storage no Supabase. Ver `docs/stack-decisions.md`.
1. Existe codebase/repositório alvo já inicializado com essa stack? Se sim, qual o caminho e quais convenções já existem?
2. Há alguma exceção à stack padrão ou restrição obrigatória adicional (provedor, compatibilidade, prazo)?
3. Há sistemas/serviços existentes com os quais a solução deve se integrar ou reaproveitar?
4. Qual o modelo de deploy/execução esperado (módulos no NestJS monólito, serviços separados, serverless)?
5. Há padrões obrigatórios do time (lint, CI/CD, observabilidade, autenticação)? Auth será via Supabase Auth/RLS ou tratada no NestJS?

## Bloco B — Arquitetura e componentes
1. Qual abordagem arquitetural é preferida para este escopo (ex.: camada simples no monólito vs. serviço separado)? Por quê?
2. Quais são os limites de responsabilidade entre componentes/módulos?
3. A comunicação principal será síncrona (HTTP/gRPC) ou assíncrona (fila/eventos)? O que justifica?
4. Há necessidade de cache, fila, worker, scheduler ou processamento em lote?
5. Quais componentes são novos vs. extensões de componentes existentes?

## Bloco C — Dados e integrações
1. Qual é o armazenamento de dados alvo (banco/tabelas/coleções existentes vs. novos)?
2. Quais entidades do PRD viram modelos/tabelas e quais campos são críticos?
3. Há necessidade de migração de dados ou compatibilidade com dados legados?
4. Quais integrações externas são necessárias (API, webhook, arquivo)? Há contratos/SLAs conhecidos?
5. Quais garantias são necessárias (idempotência, consistência, retry, ordenação)?

## Bloco D — Segurança, privacidade e acesso
1. Como será autenticação e autorização (papéis/permissões do PRD mapeados para o mecanismo técnico)?
2. Quais dados são sensíveis/PII e como devem ser protegidos (criptografia, mascaramento, minimização)?
3. Há requisitos de LGPD/compliance específicos (consentimento, retenção, exclusão, auditoria)?
4. Como segredos/configurações sensíveis serão gerenciados?
5. Há requisitos de auditoria/trilha de ações?

## Bloco E — Requisitos não funcionais e operação
1. Quais metas de desempenho/escala (latência, throughput, volume, pico) devem orientar o desenho?
2. Qual a disponibilidade esperada e estratégia de tolerância a falhas (retry, circuit breaker, fallback)?
3. Como será observabilidade (logs estruturados, métricas, tracing, alertas)? Há stack padrão?
4. Quais são os requisitos de deploy/ambientes (dev/stage/prod), feature flags e rollback?
5. Há restrições de custo/infra que influenciem decisões (ex.: evitar serviço gerenciado caro)?

## Bloco F — Entrega, riscos e trade-offs
1. Qual é o recorte técnico do MVP (o que entra na primeira entrega técnica)?
2. Há dependências técnicas externas (times, APIs, credenciais, dados) que bloqueiam a entrega?
3. Quais trade-offs você aceita (simplicidade vs. escalabilidade, consistência vs. latência)?
4. Quais riscos técnicos são mais preocupantes (migração, integração, performance, segurança)?
5. Há decisões técnicas já tomadas que o PTD deve respeitar?

## Dicas de condução
- Comece inspecionando o PRD e o codebase (se existir) antes de perguntar.
- Converta respostas em decisões rastreáveis (ex.: "OT-001 / atende RNF-002").
- Quando houver trade-off, apresente 2 opções com recomendação.
- Feche quando for possível preencher o template do PTD sem lacunas críticas (assunções permitidas).
