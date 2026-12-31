# Comparador de Preços — Obramax Brasília SIA v3.1

Pesquisa de preços **assistida e manual**, com React/TypeScript/Vite + Node.js/Express. A aplicação não acessa automaticamente os sites concorrentes, não usa a SerpApi e não depende de proxies, APIs pagas ou credenciais das lojas.

## Identidade visual e tutorial

A interface usa azul-marinho (#002A5B) e laranja (#EF7F00) da Obramax. Os arquivos de logotipo e ícone são locais em `frontend/public`, extraídos do SVG original presente no HAR do site fornecido pelo usuário; nenhum dado de sessão do HAR foi incluído. Verde/vermelho permanecem indicadores de comparação. A aplicação é uma ferramenta de pesquisa, não uma reprodução da loja virtual oficial.

Na primeira abertura após instalar esta versão, o tutorial em cinco etapas mostra como importar, escolher lojas, pesquisar, concluir e exportar. É possível navegar para trás, pular, fechar pelo X ou Escape. O menu **Como usar / Tutorial** reabre o guia a qualquer momento. A preferência de exibição é salva separadamente da pesquisa, sem apagar trabalho anterior. Em navegador com armazenamento desabilitado, o tutorial poderá aparecer novamente. Confirme com a empresa a autorização de uso da marca antes de publicar externamente.

## Fluxo

1. Importe o Excel (XLSX/XLS) ou CSV de até 10 MB. Cabeçalhos: **Produto**, **Categoria**, **Preço Obramax**. A primeira aba do Excel é utilizada. O preço Obramax continua sendo a referência fornecida na planilha; valores ausentes ou inválidos ficam sem comparação.
2. Escolha quais concorrentes pesquisar. Todas as sete opções são pré-selecionadas, mas podem ser desmarcadas. Liven Casa (e-commerce Grupo Só Reparos) é uma opção distinta da Só Reparos física.
3. Clique em **Iniciar pesquisa**. A tela de coleta organiza os produtos por loja e permite filtrar categoria, descrição e situação. Cada produto tem:
   - **Buscar produto**: abre uma busca do Google restrita ao domínio da loja, com termos de Brasília/DF (exceto Liven online).
   - **Busca na loja / Site da loja**: abre a busca pública conhecida da Coqueiro ou o site da loja. Não há promessa de que outros sites aceitem URLs de busca direta.
   - Botão para copiar a descrição.
   - Campo do preço, botão **Salvar** (ou Enter), fonte e observação opcionais. Valide marca, modelo, unidade, condições comerciais, disponibilidade e região na página oficial antes de preencher.
   - **Não encontrado**, **Sem preço**, **Não equivalente** encerram a consulta sem inventar preço. Todas as situações podem ser reabertas em Concluídos/Todos.
4. Acompanhe o progresso por loja e no total. O botão **Finalizar pesquisa** fica habilitado somente quando todos os produtos das lojas escolhidas têm uma situação registrada.
5. O resultado agrupa produtos por categoria, com uma coluna Obramax e uma coluna por cada concorrente selecionado. Verde = menor preço, vermelho = maior preço; iguais ou ausências permanecem neutros. Permite revisar a coleta e finalizar novamente.
6. Exporte CSV compatível com Excel (separador ponto e vírgula, UTF-8 BOM). O modo simples traz as colunas de preços e situações sem preço; o modo detalhado inclui status, links informados, notas e horário. O arquivo exporta todos os produtos, mesmo com filtros ativos.

### Armazenamento e privacidade

A pesquisa atual, inclusive rascunhos, é salva no localStorage do navegador, no próprio domínio da aplicação, permitindo retomar após recarregar ou fechar a aba. Não há sincronização entre computadores ou usuários, banco de dados ou armazenamento persistente no servidor. A planilha é processada em memória pelo backend no momento da importação. Abrir outra aba do comparador e editar simultaneamente pode causar sobrescrita do rascunho local. Use uma aba de trabalho por vez; em computador compartilhado, exporte e clique em **Apagar pesquisa / nova pesquisa** ao terminar. Se o navegador impedir o armazenamento, a interface mostra um aviso. Não envie arquivos comerciais sem autorização/controle de acesso adequado.

### Links de pesquisa

As páginas de pesquisa são abertas somente quando o usuário clica. Os links são pesquisas assistidas e não garantem um resultado de produto nem um preço específico de Brasília; selecione a região/unidade no site. Nenhum preço de terceiros é coletado automaticamente. O código dos conectores antigos permanece como referência e testes, mas as rotas automáticas respondem HTTP 410 e não executam nenhuma consulta.

## Publicação no Render

Substitua os arquivos na raiz do repositório GitHub (incluindo frontend e backend, sem node_modules). Faça commit e no serviço existente escolha **Manual Deploy → Deploy latest commit**. Não crie outro serviço.

- Root Directory: vazio.
- Build Command: `npm install --prefix backend && npm install --include=dev --prefix frontend && npm run build --prefix frontend`
- Start Command: `npm start --prefix backend`
- Health Check Path: `/api/health`
- NODE_ENV: production

As variáveis SERPAPI_KEY e SEARCH_ACCESS_CODE não são necessárias e podem ser removidas do Render. Nunca compartilhe a chave.

## Testes e desenvolvimento

Node.js 22+:
```sh
npm install --prefix backend
npm install --include=dev --prefix frontend
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
npm start --prefix backend
```

O servidor Express entrega o frontend compilado no mesmo domínio. O arquivo exemplo.csv tem preços Obramax fictícios de teste. O leitor XLSX legado já usado pelo projeto permanece; antes de disponibilizar amplamente, revise dependências e controle de acesso.
