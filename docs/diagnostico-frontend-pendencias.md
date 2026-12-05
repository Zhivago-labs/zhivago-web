# Diagnóstico do frontend — pendências

**Criado em 05/12/2026** a partir do diagnóstico de usabilidade do site (39 rotas; Edge em 1440 × 900 e 390 × 844, como visitante, e leitura do código para as áreas logadas).
Tema central: **confiança no que a tela afirma** — o site não pode dizer "não existe" quando na verdade "não conseguiu consultar", nem oferecer o que já não está disponível.

Ordem de execução: os três problemas de maior impacto primeiro, depois os demais **Altos**, **Médios** e **Baixos**.
Cada item marcado `[x]` diz onde ficou a correção. Publicação: push na `main` (Netlify); se mexer no servidor, ver `hotelapp/docs/runbook-atualizacoes.md`.

---

## 1. Os três primeiros (maior impacto)

- [x] **1.1 Minhas reservas: falha de consulta virando "nenhuma reserva".** `app/minhas-reservas/page.tsx` (~15) transforma qualquer erro HTTP ou de rede em lista vazia e afirma "Você ainda não realizou nenhuma solicitação", com contador zero. Quem tem estadia pode achar que perdeu a reserva ou pedir de novo. **Correção:** separar erro de vazio — estado de erro com "Tentar novamente", sem contador; o vazio só quando a API respondeu com sucesso. Referência de redação: `/empresa/reservas`. _Feito em 05/12 (local):_ a consulta devolve "não foi possível carregar" separado de "lista vazia"; erro mostra cartão de alerta com "Tentar novamente" e sem contador. Conferido no navegador derrubando só a consulta de reservas.
- [x] **1.2 Filtro "Imobiliária" escondendo anúncios de imobiliária.** `components/ListingsExplorer.tsx` (~214) só olha `organizationId`; o cartão também reconhece conta do tipo imobiliária (`owner.accountType === "AGENCY"`) sem organização. Resultado: 2 cartões de imobiliária → 0 ao filtrar. **Correção:** uma única regra "é imobiliária" usada pelo cartão e pelo filtro. _Feito em 05/12 (local):_ `lib/advertiser.ts` (`isAgencyListing`, `advertiserName`) usado pelo cartão e pelo filtro; teste em `lib/advertiser.test.ts`. Conferido em 1440 e 390 px.
- [x] **1.3 Imóvel vendido/alugado ainda convidando a negociar.** `app/imovel/[id]/page.tsx` (~328 cartão de preço, ~697 barra mobile) testa sessão antes do estado do anúncio: visitante com link antigo vai ao login para só depois saber que acabou. **Correção:** o estado do imóvel decide a ação primeiro (encerrado → aviso, sem botão de contato/reserva), para visitante e logado. _Feito em 05/12 (local):_ o estado decide primeiro (cartão de preço, aba Anunciante e barra mobile; WhatsApp da barra some quando encerrado). Corrigido junto: `isOwner` não é mais verdadeiro para visitante em imóvel de imobiliária. Conferido como visitante em 1440 e 390 px.

## 2. Demais problemas de prioridade alta

- [x] **2.1 "Criar conta de imobiliária" abre o cadastro de Pessoa Física.** `app/para-imobiliarias/page.tsx` (~33) e `components/landing/CrmSection.tsx` apontam para `/cadastro`; `components/auth/RegisterForm.tsx` (~14) sempre começa em PF. **Correção:** link com `?tipo=imobiliaria` e formulário iniciando no perfil pedido. _Feito em 05/12 (local):_ `/cadastro?tipo=imobiliaria` nos dois links da página comercial; `RegisterForm` recebe `initialType`. Conferido no navegador (390 px).

## 3. Prioridade média

- [x] **3.1 Busca por localização sensível a acento** (`ListingsExplorer.tsx` ~183): "sao paulo" não encontra "São Paulo". Normalizar (remover acentos) dos dois lados. _Feito em 05/12 (local):_ `searchText` (sem acentos, minúsculo) na busca e nas sugestões de localização do catálogo. Conferido: "sao paulo" encontra "São Paulo".
- [x] **3.2 Painel mobile "Escolher datas" sem comportamento de diálogo** (`components/listing/MobileRentTrigger.tsx`): sem `role="dialog"`, foco não entra nem fica contido, Escape não fecha. _Feito em 05/12 (local):_ `lib/useDialogFocus.ts` (foco entra, fica contido no Tab/Shift+Tab, Escape fecha e devolve o foco ao botão); painel com `role="dialog"` e título. Conferido em 390 px.
- [x] **3.3 "Mostrar senha" fora do Tab** (`components/auth/LoginForm.tsx` e os dois campos de `RegisterForm.tsx`, `tabIndex={-1}`). _Feito em 05/12 (local):_ `tabIndex={-1}` removido nos três botões e contorno de foco visível. Conferido: o Tab chega em "Mostrar senha".
- [x] **3.4 Exemplos de preenchimento com pouco contraste e rótulos de 10 px** (`components/auth/AuthForm.module.css` ~85): instrução essencial (mínimo da senha) em texto persistente; rótulo maior. Mantendo as cores. _Feito em 05/12 (local):_ rótulos de 10 → 12 px e dica persistente "Mínimo de 6 caracteres." abaixo da senha, cores mantidas.
- [x] **3.5 Senha validada só no envio** (`RegisterForm.tsx`, `lib/actions/auth.ts` ~86): mínimo e coincidência avisados junto ao campo. _Feito em 05/12 (local):_ ao sair do campo avisa "Senha curta: faltam N caracteres."; a confirmação avisa "As senhas não conferem." junto ao campo. Conferido no navegador.
- [x] **3.6 "Falar com a imobiliária" abre o primeiro anúncio** (`app/imobiliaria/[id]/page.tsx` ~36) quando não há WhatsApp/telefone/e-mail; com carteira vazia, "Contato disponível nos anúncios" sem anúncio. Rótulo e orientação devem refletir o destino real. _Feito em 05/12 (local):_ o botão só aparece com canal direto e diz qual é (WhatsApp, Ligar ou E-mail); sem canal, orientação para usar o anúncio (ou aviso de que não há imóveis nem contato). Conferido nas duas situações.
- [x] **3.7 Favoritos dá erro sem favoritos salvos** (`app/favoritos/page.tsx` ~22): busca o catálogo inteiro antes de ver os IDs locais. Sem IDs → vazio com orientação, sem consulta. _Feito em 05/12 (local):_ sem favoritos salvos mostra o vazio com orientação e não consulta o catálogo. Conferido (zero consultas).
- [x] **3.8 Portfólio interno: aba e filtro de status em conflito** (`app/(workspace)/empresa/imoveis/page.tsx`, `components/workspace/CompactListings.tsx` ~18): dentro de "Vendidos" o seletor mostra outros status com a aba ainda marcada. Aba, endereço e lista precisam descrever o mesmo conjunto. _Feito em 05/12 (local):_ o filtro de status fica no endereço (`?status=`), a aba "Vendidos" só fica marcada com status Vendido e os nomes dos status vêm de um lugar só. Conferido: em Vendidos, escolher Publicado muda endereço, aba e lista juntos.
- [x] **3.9 Admin: contador de denúncias com falha vira zero** (`app/admin/page.tsx` ~86): mostrar "indisponível" em vez de 0. _Feito em 05/12 (local):_ falha na contagem mostra selo cinza "?" ("contagem indisponível") em vez de 0. Conferido derrubando só a consulta de estatísticas.

## 4. Prioridade baixa

- [x] **4.1 Filtros rápidos cortados no celular e botão de filtros só com ícone** (`ListingsExplorer.tsx` ~565). _Feito em 05/12 (local):_ no celular os atalhos quebram linha (catálogo e vitrine), nada fica cortado na borda; o botão de filtros mostra a palavra "Filtros". Conferido em 390 px.
- [x] **4.2 Capa vazia da vitrine ocupa muito espaço** (`app/imobiliaria/[id]/page.tsx` ~47): altura menor sem imagem. _Feito em 05/12 (local):_ sem imagem, a capa vira uma faixa de 72 px (56 px no celular) em vez de 160/112 px.
- [x] **4.3 Início: preço desabilitado em "Todos" sem explicação visível** (`components/landing/HomeHero.tsx`). _Feito em 05/12 (local):_ com "Todos" o campo desabilitado mostra "Escolha a operação antes"; ao escolher a operação volta a "Qualquer valor" com as faixas.
- [x] **4.4 Código de 6 dígitos sem teclado numérico e sem checagem de dígitos** (`components/auth/ResetPasswordForm.tsx`). _Feito em 05/12 (local):_ teclado numérico (`inputMode`), preenchimento automático do código, só aceita dígitos (colar "123 45-6" vira "123456") e o envio confere 6 dígitos.
- [x] **4.5 "Salvar rascunho" só com ícone no celular** (`components/listings/NewListingForm.tsx` ~1569). _Feito em 05/12 (local):_ no celular o botão mostra "Salvar" ao lado do ícone (no computador continua "Salvar rascunho").
- [x] **4.6 Ajuda cita chat mas só oferece e-mail** em "Ainda precisa de ajuda?" (`app/ajuda/page.tsx`). _Feito em 05/12 (local):_ o texto não promete mais chat com o suporte (não existe); orienta usar "Conversar com o anunciante" para dúvidas de imóvel e o e-mail para o resto.

---

## Como verificar cada correção

1. `npx tsc --noEmit -p .` e `npx eslint .` em `apps/web` (zero erros).
2. Rodar o site local contra a API local (`localhost:3333`, banco `localhost:5433`) e conferir no navegador, em 1440 px e 390 px, o cenário que o diagnóstico descreve (inclusive o de falha: API desligada ou resposta de erro).
3. Apagar os dados de teste e conferir que nenhum servidor ficou rodando.
