# Auditoria do frontend Zhivago · 18 de dezembro de 2026

Base local do site em `6191251`. O escopo foi a jornada de busca, a ficha, a vitrine e a operação de contatos, carteira e funil. Não houve publicação, migração, troca de dependências, integração de mensagens ou alteração na API.

## Diagnóstico e escopo

O monorepo `zhivago-web` reúne `apps/web` e `packages/shared`. O servidor Fastify e Prisma está no repositório irmão `hotelapp`. Consultei `apps/web/AGENTS.md`, o README, os guias locais do Next, a revisão de CRM, a área de trabalho das imobiliárias e o diagnóstico de pendências. Conferi no código o que já havia sido corrigido. O README ainda descreve o modelo inicial do Next.

Next 16.2.10 e React 19.2.4 usam App Router e TypeScript estrito. Das 44 páginas, 23 ficam em `(workspace)` e apenas `favoritos` declara diretamente `use client`. Isso não mede o JavaScript entregue pelas subárvores cliente. Os layouts são persistentes. CSS Modules, tokens globais, Geist, ícones Phosphor e componentes próprios formam o sistema visual. Mantive o rosa #e61e4d, azul #0f172a, fundo #f4f5f7, superfícies brancas e texto secundário do CRM em #526177. As fotos, o preço e a localização orientam a busca. No CRM, priorizei a tarefa e os dados visíveis acima da dobra.

Não encontrei Tailwind, shadcn/ui, Redux ou uma dependência direta sem uso comprovado. O estado é dividido entre hooks, contextos de favoritos e chat, cookies, parâmetros da URL e preferências locais. `components/ActionForm`, `Pagination`, `feedback/InlineLoading`, `ListingCard` e `lib/useDialogFocus` atendem a funções recorrentes. Há componentes com muitas responsabilidades em cadastro, chat e catálogo. A separação de formulário, persistência e mídia precisa de testes próprios.

A sessão permanece no servidor. O cookie é usado para confirmar o perfil e o vínculo. Apenas a chave curta é entregue para uso no navegador. O login Google passa por Firebase e o backend. A autorização final continua no servidor. O chat usa Socket.IO, a aplicação usa fetch REST e Server Actions. As leituras privadas mantêm `no-store`. A deduplicação com React.cache vale para uma requisição. Não há cache de autorização entre empresas.

### Mapa de rotas

| Grupo | Endereços e responsabilidade |
| --- | --- |
| Mercado | `/` descoberta, `/imoveis` busca com paginação no banco, `/imovel/[id]` ficha, `/i/[slug]` e `/imobiliaria/[id]` vitrines, `/favoritos` seleção local, `/ficha/[token]` captação |
| Atendimento | `/empresa` resumo, `/empresa/precisa-de-mim` prioridades, `/empresa/contatos` e `/[userId]` registros e histórico, `/empresa/fila` redirecionamento, `/empresa/fichas`, `/empresa/mensagens` e `/empresa/reservas` operação |
| Funil e equipe | `/imobiliaria` Kanban e métricas, `/imobiliaria/leads/[id]` oportunidade, `/equipe` e `/equipe/convite/[token]` membros |
| Imóveis e gestão | `/empresa/imoveis`, `/anuncios`, `/anuncios/novo`, `/anuncios/importar`, `/anuncios/[id]/editar`, `/empresa/vitrine`, `/configuracoes/imobiliaria` |
| Conta | `/dashboard`, `/configuracoes`, `/meus-anuncios`, `/imoveis-comprados`, `/minhas-reservas`, `/inbox` e `/inbox/[id]` |
| Acesso e suporte | `/login`, `/cadastro`, `/entrar-imobiliaria`, `/boas-vindas`, recuperação de senha, `/admin`, ajuda, páginas legais e `/para-imobiliarias` |

## Prioridades e intervenções

Nenhum P0 confirmado nas jornadas examinadas. Referências relativas a `apps/web/src`. As linhas de diagnóstico apontam para a base anterior.

| Nível | Evidência e decisão | Esforço e risco |
| --- | --- | --- |
| P1 | `lib/workspace.ts:22` e `lib/session.ts:56` encadeavam perfil, chave, vínculo e dados. Após o perfil, chave e vínculo agora avançam juntos. O Kanban usa a mesma rotina e conserva a tela própria de acesso restrito. | Médio. Validar sessão expirada, onboarding, conta sem vínculo e escopo do corretor. |
| P1 | `app/(workspace)/loading.tsx:3` usava uma tela fixa sobre a navegação. Reutilizei InlineLoading também no novo anúncio. Em `WorkspaceShell.tsx` o link indica a transição e o menu fechado sai da ordem de Tab. A barra vira gaveta até 900 px. | Baixo. Testar foco, Escape e preferência de recolhimento. |
| P1 | `components/workspace/CompactListings.tsx:20` montava toda a carteira e recarregava o servidor ao trocar o status. Paginação de 20 linhas, busca sem acentos, uma fonte de estado na URL e abas com navegação local. A página ainda busca o conjunto autorizado e o servidor confere cada mutação. | Médio. A troca de filtro não atualiza dados externos. Reabrir a página ou atualizar os dados continua consultando o servidor. |
| P1 | `app/imovel/[id]/page.tsx:286` aguardava as recomendações antes da ficha. A seção opcional agora tem Suspense próprio e mantém o escopo da imobiliária de origem. | Baixo. Erro de recomendações omite somente a seção. |
| P1 | `app/(workspace)/empresa/contatos/page.tsx` convertia erro da fila em zero. Se a contagem falhar, a aba autorizada continua disponível sem número. | Baixo. Permissões e contagens válidas preservadas. |
| P2 | `app/(workspace)/imobiliaria/page.tsx:189` e `:343` usavam GET nativo. Next Form mantém o layout. Corrigi os três links com aria-pressed inadequado, a densidade dos filtros e o contraste. `RegisterLeadForm.tsx:45` usa Link para a aba externa. | Baixo. Verificar a identidade do elemento de navegação após envio. |
| P2 | `components/ListingsExplorer.module.css:915` escondia o nome do seletor móvel. `ListingsExplorer.tsx` tem nome explícito e foco compartilhado. `ListingCard.tsx:226` e `:362` duplicavam o visualizador. A galeria agora é montada e importada sob demanda. Corrigi o selo verificado, o nome do logo e o destaque do preço. | Baixo. A primeira abertura da galeria requer um módulo adicional. |
| P2 | `app/imoveis/page.tsx:25` esperava o perfil antes de consultar a busca pública. Consultas independentes começaram em paralelo. | Baixo. Dados e permissões permanecem separados. |
| P3 | Unificar gradualmente espaçamento e foco nos controles de telas administrativas e decompor `NewListingForm` (1.605 linhas), `ChatConversation` (1.464) e `ListingsExplorer` (965). | Alto. Fazer por fluxo, com testes de cada etapa. |

## Evidências de laboratório

Build de produção isolado, Chromium headless, sem arquivo de ambiente ou dados de produção. API local fictícia com espera de 90 ms por resposta e 420 ms para semelhantes, 60 imóveis na carteira. As fotos são recursos existentes do projeto reutilizados em dados fictícios. As medidas servem para comparar caminhos de execução, sem estimar a latência real do banco. Na referência, 390 e 768 px rodaram juntas. Excluí a contagem de chamadas dessas duas larguras da comparação. A rodada final foi sequencial.

| Medida em 1366 px | Antes | Depois |
| --- | ---: | ---: |
| Clique até o campo de busca de Imóveis, mediana de 3 | 447 ms | 332 ms |
| Clique até a primeira pessoa em Contatos, mediana de 3 | 402 ms | 332 ms |
| Clique até a primeira coluna do Kanban, 1 amostra | 411 ms | 332 ms |
| Primeira indicação no DOM de Contatos, mediana de 3 | 30 ms | 13 ms |
| Chamadas ao servidor por navegação em Imóveis / Contatos / Kanban | 4 / 8 / 7 | 4 / 8 / 7 |
| Linhas montadas na carteira | 60 | 20 |

Os números do clique usam o evento de clique e a primeira observação pelo navegador do seletor disponível. A indicação mede o atributo de espera ou o marcador de link, não a pintura nem o INP. A sobreposição de Imóveis da referência não foi capturada por esse seletor. Não há INP de campo. Em 16 transições do menu o nó da barra permaneceu o mesmo. No teste final, Vendidos, Voltar, seleção e limpeza de status geraram zero chamadas adicionais ao servidor, nas quatro larguras.

| Entrada direta em 1366 px | TTFB em ms | LCP em ms | CLS | JS decodificado em bytes | Recursos |
| --- | --- | --- | --- | --- | --- |
| Catálogo | 156 → 160 | 416 → 436 | 0 → 0 | 1.105.717 → 1.096.601 | 37 → 38 |
| Ficha | 24 → 16 | 652 → 360 | 0 → 0 | 1.078.325 → 1.078.355 | 45 → 46 |
| Vitrine | 19 → 23 | 352 → 364 | 0 → 0 | 1.123.947 → 1.114.831 | 42 → 42 |
| Contatos | 128 → 179 | 620 → 476 | 0,045 → 0,045 | 1.117.720 → 1.119.393 | 73 → 71 |

Uma observação por página e versão, no mesmo roteiro. JavaScript corresponde a entradas de script de Resource Timing e não ao tamanho comprimido do bundle. Recursos incluem prefetch. A variação de TTFB em Contatos e os aumentos de LCP de catálogo e vitrine precisam de repetições sob carga controlada. A ficha teve LCP menor nas quatro larguras. A amostra não comprova ganho geral em produção.

## Validação e limites

- Playwright em 390 × 844, 768 × 1024, 1366 × 768 e 1920 × 1080. Foram 47 verificações aprovadas. Seis telas por largura sem excesso de largura no documento. Há rolagem interna intencional no Kanban e em tabelas. Filtros, galeria, Escape, menu, busca de contatos, validação do diálogo de interesse, paginação, status, histórico e envio do filtro do Kanban foram exercitados.
- O teste de conta sem vínculo provocou o 404 previsto de `/organizations/me`, também registrado no console. Nenhum outro erro inesperado no roteiro final. A simulação de 503 na busca mostrou a mensagem de erro. O Next emitiu aviso de metadataBase com as imagens relativas da simulação. Confirmar a origem canônica usada em produção.
- Axe em catálogo, imóvel, vitrine, contatos, carteira e funil, em 390 e 1366 px. Antes, 9 de 12 estados tinham apontamentos. Depois, zero nesses mesmos estados. Apenas as regras automatizadas selecionadas foram avaliadas. Falta leitura manual com tecnologias assistivas e teste de zoom para avaliar WCAG 2.2 AA.
- Build de produção e lint concluídos. Nove avisos prévios de lint em arquivos fora da alteração. Contrato v2 verificado com a rota Fastify real em loopback. Suíte unitária do servidor com 93 aprovações e teste separado de permissões com cinco papéis e escopo de empresa. Sem executar a suíte que grava no banco.
- Não foram exercitados envio real de leads, transferências, edição de equipes, uploads, pagamentos, autenticação externa ou comunicação com serviços de produção. As rotas administrativas e de cadastro extenso receberam análise estática, sem cobertura visual integral.

## Próximas medições

1. Instrumentar a latência por endpoint e consultas SQL em homologação com dados sintéticos representativos. Em `hotelapp/apps/server/src/controllers/workspace.controller.ts:135–183`, verificar o custo de agrupar usuários e calcular totais. Em `:39` e `:77` há duas etapas de consultas do painel. Não há medida de banco nesta auditoria.
2. Avaliar paginação e filtros de carteira no backend e respostas reduzidas para seletores de imóveis. Hoje `empresa/contatos/page.tsx:117` ainda pede a carteira, os responsáveis, empreendimentos e fila junto da lista. Manter a permissão no servidor e a distinção entre empresa e imóveis atribuídos.
3. Medir a duplicação do perfil e vínculo do chat na entrada autenticada (`ChatSocketProvider.tsx:214–228`), a hidratação do catálogo em `StreamingListingsExplorer` e o custo do chat global. Não remover a revalidação sem definir expiração, troca de conta e renovação da sessão.
4. Coletar p75 de LCP, CLS, INP e latência de navegação por rota e dispositivo. Validar teclado, zoom, leitores de tela e dados de maior comprimento. Não registrar cookies, identificadores de clientes ou termos de busca.

## Skills aplicadas

`frontend-design` orientou hierarquia e identidade. `ui-ux-pro-max` orientou densidade, foco e interação. `vercel-react-best-practices` orientou paralelismo, cache por requisição e importação tardia. `vercel-composition-patterns` orientou o conteúdo composto da carteira, a galeria única e o hook compartilhado. `web-design-guidelines` orientou o exame de semântica, contraste e teclado. `webapp-testing` orientou a inspeção antes da interação e os testes locais com Playwright para Node já instalado.
