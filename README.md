# Comparador de Preços — Obramax Brasília SIA (v2.1)

Aplicação web React/TypeScript/Vite + Node.js/Express, publicada em um único Web Service no Render. Nesta versão o preço da Obramax é informado pela planilha; a consulta automática à API Obramax está desativada devido às restrições verificadas no Render e CORS no frontend. Nenhum preço fictício é apresentado.

## Uso

1. Abra **Importar planilha**. Aceita XLSX, XLS e CSV, até 10 MB.
2. A primeira linha deve conter três cabeçalhos: **Produto**, **Categoria**, **Preço Obramax**.
3. Preencha o preço praticado pela Obramax Brasília SIA. Exemplos de formato: 32,99; R$ 32,99; 1.234,56; 32.99; ou célula numérica no Excel.
4. A tabela exibe o preço importado como referência principal imediatamente, agrupado por categoria. Preços ausentes ou inválidos aparecem sem valor e são contabilizados, sem comparação.
5. Exporte o CSV, com valores decimais brasileiros e identificação da fonte como planilha.

Os concorrentes permanecem com indicação "A integrar". As cores de comparação continuam preparadas: verde para preço inferior à referência Obramax, vermelho para superior e neutro para igual ou ausente. Não há pesquisa automática de concorrentes nesta versão. O endpoint /api/research retorna 501, sem consultar qualquer site.

## Publicar no Render

Substitua os arquivos do repositório no GitHub, mantendo as pastas backend e frontend na raiz. Faça commit e acesse o serviço Render existente. Clique em **Manual Deploy → Deploy latest commit**. Não é necessário criar outro serviço ou alterar variáveis de ambiente.

Configuração existente (render.yaml):
- Root Directory: vazio (raiz)
- Build Command: `npm install --prefix backend && npm install --include=dev --prefix frontend && npm run build --prefix frontend`
- Start Command: `npm start --prefix backend`
- Health Check Path: `/api/health`
- NODE_ENV: production

## Conector preservado

`backend/src/services/obramax.js` permanece no projeto apenas para uma futura integração autorizada. Utiliza seller lojaobramax1027, CEP 71200-100 e sessões independentes. Não é importado nem executado pelo servidor desta versão. Não é necessário fornecer tokens ou HAR.

## Testes e desenvolvimento

Node.js 22 ou superior recomendado.
```sh
npm install --prefix backend
npm install --include=dev --prefix frontend
npm test --prefix backend
npm run build --prefix frontend
npm start --prefix backend
```

Para desenvolvimento, em terminais separados: `npm run dev --prefix backend` e `npm run dev --prefix frontend`.

Próximo passo: após verificar acesso permitido pelas lojas concorrentes, integrar seus preços reais individualmente. O serviço ainda não tem login: não envie dados confidenciais e revise as dependências antes de uma publicação ampla (especialmente o leitor XLSX legado).
