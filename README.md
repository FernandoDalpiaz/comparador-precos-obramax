# Comparador de Preços — Obramax Brasília SIA

Aplicação web com frontend React + TypeScript + Vite e backend Node.js + Express. O Express serve também os arquivos compilados do frontend, permitindo publicar tudo em um único Web Service no Render.

> A pesquisa de concorrentes continua demonstrativa nesta versão. Os preços exibidos não são cotações reais.

## Executar localmente

Requisitos: Node.js 20 ou superior e npm.

### Backend
```bash
cd backend
npm install
npm run dev
```

### Frontend
Em outro terminal:
```bash
cd frontend
npm install
npm run dev
```

O Vite inicia normalmente em `http://localhost:5173` e a API em `http://localhost:3333`. Para desenvolvimento local, configure `VITE_API_URL=http://localhost:3333/api` em `frontend/.env.local` se necessário. Sem essa variável, a aplicação usa `/api`, apropriado para a publicação unificada.

## Publicar no Render (recomendado: Blueprint)

1. Envie todos os arquivos deste projeto para a raiz do repositório GitHub.
2. No Render, escolha **New +** → **Blueprint**.
3. Conecte o repositório `comparador-precos-obramax`.
4. O Render encontrará o arquivo `render.yaml` e apresentará o serviço `comparador-precos-obramax`.
5. Confirme a criação. O Render instalará as dependências, compilará o frontend e iniciará o backend.
6. Ao terminar, abra a URL `https://<nome-do-servico>.onrender.com`.
7. Teste `https://<nome-do-servico>.onrender.com/api/health`. A resposta esperada contém `ok: true`.

### Configuração manual (se não usar Blueprint)

Crie um **Web Service** com:
- Runtime: Node
- Build Command: `npm install --prefix backend && npm install --prefix frontend && npm run build --prefix frontend`
- Start Command: `npm start --prefix backend`
- Health Check Path: `/api/health`

Não é necessário criar um Static Site separado: o backend Express serve o frontend compilado. O Render injeta a variável `PORT` automaticamente.

## Planilha

A primeira linha deve conter cabeçalhos `Produto` e `Categoria`. A coluna `Preço Obramax` é opcional, mas necessária para comparar e colorir os preços. Aceita `.xlsx`, `.xls` e `.csv`, até 10 MB.

## Estado atual

- Importação de Excel e CSV no backend.
- Validação básica de colunas e linhas.
- Organização por categoria, comparação visual e exportação CSV.
- Pesquisa demonstrativa de preços em Leroy Merlin, Telhanorte e lojas locais do DF.

Ainda não implementados: conectores reais de lojas, confirmação de estoque/preço por CEP, banco de dados, histórico e autenticação.
