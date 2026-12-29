# Comparador de Preços — Obramax Brasília SIA

MVP local com frontend React + TypeScript + Vite e backend Node.js + Express.
Nesta versão, a importação de Excel/CSV é funcional e a pesquisa de concorrentes usa dados demonstrativos. Os conectores reais das lojas ainda precisam ser implementados e validados individualmente.

## Requisitos
- Node.js 20 ou superior
- npm

## Como executar

Abra dois terminais na pasta do projeto.

### 1. Backend
```bash
cd backend
npm install
npm run dev
```
API disponível em `http://localhost:3333`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Abra o endereço mostrado pelo Vite (normalmente `http://localhost:5173`).

## Planilha
A primeira linha deve conter os cabeçalhos:
- `Produto`
- `Categoria`
- `Preço Obramax` (opcional, mas necessário para comparar)

Aceita `.xlsx`, `.xls` e `.csv`. Se não houver preço Obramax, o sistema importa o produto, mas não calcula as cores de comparação.

## O que está implementado
- Importação real de Excel e CSV no backend.
- Validação básica de colunas e linhas.
- Pesquisa demonstrativa de preços em Leroy Merlin, Telhanorte e lojas locais do DF.
- Resultados agrupáveis por categoria, com diferença percentual e sinalização verde/vermelha.
- Exportação dos resultados para CSV.

## O que ainda não está implementado
- Scraping real / APIs das lojas.
- Confirmação de estoque, preço por CEP, frete e condições de pagamento.
- Banco de dados e histórico persistente.
- Login e implantação em servidor.

Os preços demonstrativos não representam cotações reais. Antes de usar em decisões comerciais, é necessário integrar fontes confiáveis e validar cada correspondência de produto.
