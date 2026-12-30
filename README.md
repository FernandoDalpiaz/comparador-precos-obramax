# Comparador de Preços — Obramax Brasília SIA (v2.0)

Frontend React/TypeScript/Vite + backend Node.js/Express, publicado como um único Web Service no Render. Nesta versão a Obramax está integrada; as colunas de concorrentes permanecem como "A integrar", sem qualquer preço fictício.

## Como utilizar

1. Abra o painel e clique em **Importar planilha**. São aceitos XLSX, XLS e CSV (máximo 10 MB).
2. Cabeçalhos: **Produto**, **Categoria** e, opcionalmente, **Preço Obramax**. A terceira coluna é uma referência manual identificada separadamente, nunca substitui uma cotação online.
3. Informe o nome completo com marca, modelo, quantidade, peso ou dimensões. Alternativamente, informe o SKU numérico VTEX na coluna Produto (ex.: 36707).
4. Clique em **Pesquisar preços reais**. A consulta segue linha por linha, com progresso e resultados parciais. Um erro não apaga os resultados anteriores.
5. Confira o produto encontrado, unidade, multiplicador, horário e link. Se houver opções ambíguas, use o SKU desejado na planilha e importe novamente.
6. Exporte o CSV com preços, status e fontes.

## Conector

Arquivo: `backend/src/services/obramax.js`. Não requer API key, conta, HAR ou cookies pessoais.
- Consulta região pública para CEP **71200-100** e verifica o seller **lojaobramax1027**.
- Abre sessão própria em memória e configura país, CEP e região. A região contém também Taguatinga; a confirmação do seller é feita em cada cotação.
- Busca candidatos no catálogo público VTEX (por nome ou SKU); compara tokens de descrição, marca e medidas. Não escolhe automaticamente um SKU quando há vários candidatos elegíveis.
- Solicita uma simulação de preço de uma unidade ao endpoint público de checkout, com seller explícito. A simulação é só consulta, não cria pedido nem compra.
- Aceita somente preço positivo retornado para o mesmo SKU, seller Brasília SIA e disponibilidade "available". Preço informado sem estoque aparece separado.
- Erros, limites do site ou respostas inesperadas não geram preços inventados. Nenhum mecanismo de contorno de bloqueios: se a consulta falhar, informa falha e segue.

Limitações: o catálogo público retorna um conjunto limitado de candidatos; a correspondência por texto é heurística, não uma garantia de equivalência. Use SKU e confira as descrições. Preço online para quantidade 1, sem frete; pode divergir de ofertas por volume, modalidade de pagamento ou loja física. O site pode modificar/limitar APIs; em produção a resposta pode diferir conforme infraestrutura. O serviço ainda não tem login; não exponha planilhas confidenciais nem use em produção ampla sem controle de acesso, monitoramento e revisão de dependências (especialmente o leitor XLSX legado). A consulta pública tem limite básico de duas solicitações simultâneas por processo.

## Publicação no Render

Substitua os arquivos da raiz do GitHub pelos arquivos deste ZIP (preserve a estrutura backend/frontend).
O Blueprint existente usa `render.yaml`; caso esteja configurado manualmente, confirme:

- Root Directory: vazio (raiz do repositório)
- Build Command: `npm install --prefix backend && npm install --include=dev --prefix frontend && npm run build --prefix frontend`
- Start Command: `npm start --prefix backend`
- Health Check Path: `/api/health`
- NODE_ENV: production

Use **Manual Deploy → Deploy latest commit** no serviço existente. Não é necessário criar outro serviço. O Render injeta PORT. O frontend usa /api no mesmo domínio.

## Testes

Node.js 22 ou superior recomendado. Instalar dependências:
```sh
npm install --prefix backend
npm install --include=dev --prefix frontend
npm test --prefix backend
npm run build --prefix frontend
npm run test:live --prefix backend
```
O último comando faz consultas reais (não é um teste automatizado determinístico). Para consultar SKU específico: `npm run test:live --prefix backend -- 36707`.

## Desenvolvimento

Em um terminal: `npm run dev --prefix backend`. Em outro: `npm run dev --prefix frontend`. O Vite redireciona /api para a porta 3333. Para testar a versão de produção localmente: `npm run build --prefix frontend && npm start --prefix backend`.

## Próxima etapa

Integrar os catálogos de concorrentes individualmente e validar seller/região/unidade e equivalência. Nenhum concorrente nesta versão tem preço real ou simulado.
