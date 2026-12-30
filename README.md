# Comparador de Preços — Obramax Brasília SIA (v2.4)

React/TypeScript/Vite + Node.js/Express, no mesmo Web Service do Render. O preço Obramax continua sendo importado da planilha e nunca é substituído pela pesquisa de concorrentes.

## Uso

1. Importe XLSX, XLS ou CSV (até 10 MB) com os cabeçalhos **Produto**, **Categoria**, **Preço Obramax**.
2. Clique em **Pesquisar concorrentes**. Coqueiro, Liven Casa e Casa Forte são consultadas automaticamente. As consultas são realizadas linha a linha.
3. Preços públicos encontrados com descrição correspondente são comparados à referência. Verde se abaixo; vermelho se acima. Confira marca, peso, unidade, condições e disponibilidade.
4. Se o produto é ambíguo, a busca tenta termos mais curtos e mostra candidatos com o preço público anunciado (quando disponível), sem cor comparativa. Clique em **Conferir e usar preço** para validar manualmente, ou **Registrar alternativa** para registrar outra marca/especificação sem misturá-la ao comparativo direto. Se o preço não está disponível, clique nos links para conferir. Campeão, Leroy, Demacol e Só Reparos têm links de busca específicos do produto no Google, além do link oficial.
5. Clique em **Informar preço conferido** após validar o produto, preço, loja e forma de pagamento. Valores manuais identificados não são sobrescritos pela pesquisa e podem ser removidos.
6. Exporte CSV: preço, situação, produto, condição, URL, horário e candidatos. O app não possui persistência; exporte antes de fechar ou recarregar.

O arquivo `exemplo.csv` contém preços Obramax fictícios apenas para testar o programa — substitua pelos valores reais.

## Fontes e limitações

| Loja | Fonte |
|---|---|
| Lojas Coqueiro | Busca pública HTML; preço online à vista visível. Validado em ambiente de desenvolvimento. |
| Liven Casa (Grupo Só Reparos) | Sitemap público de produtos e página do produto; preço Pix anunciado quando botão de compra disponível. Rejunte Acrílico 1kg Marfim Quartzolit retornou R$ 52,81 no teste de 30/12/2026. Não representa preço da filial física Só Reparos. |
| Casa Forte DF | Catálogo público WooCommerce Store API; somente produtos de preço BRL positivo, compráveis, disponíveis e quantidade mínima 1. Cimento Todas as Obras Tocantins 50kg encontrado sem preço público. |
| Campeão da Construção | Acesso direto recusado (403). Links de busca e índice opcional. |
| Leroy Merlin | Acesso direto recusado (403). Links de busca e índice opcional. |
| Demacol | Acesso direto recusado (406). Links de busca e índice opcional. |
| Só Reparos | Preço físico não validado. Links de busca e índice opcional; Liven Casa em coluna distinta. |

Nenhum preço é simulado. Estoque local, frete e disponibilidade/preço específico na filial não são confirmados. O nome da planilha precisa corresponder aos termos normalizados do catálogo para preencher automaticamente o preço. A busca tenta até três expressões por catálogo, preserva medidas e peso na seleção de candidatos, evita conflitos de material e classe, e separa alternativas de marca identificadas; candidatos não exatos exigem conferência. Valores de alternativas confirmadas têm coluna própria no CSV. O sistema não contorna bloqueios ou reutiliza cookies de usuários. Uma resposta 401/403/406/429 suspende novas consultas da fonte por 15 minutos. Resultados de catálogo são armazenados em memória por 5 minutos; o sitemap Liven tem cache de 24 horas e a primeira consulta pode ser mais lenta. Observe os termos de cada fonte.

## Validação com produtos de sacaria e blocos (30/12/2026)

Consultas reais aos três catálogos públicos:
- Argamassa para porcelanato 20kg: Coqueiro, Quartzolit cinza 20kg, R$ 19,90 anunciado. Candidato a conferir.
- Cimento CP II 50kg Votoran / Campeão: Coqueiro, Ciplan CP-II 50kg (login exigido) e Universal CKG 50kg (R$ 31,79 anunciado, classe não confirmada); Casa Forte DF, Tocantins 50kg (sem preço). Alternativas, não são os produtos exatos.
- Blocos de concreto 14x19x39 e 19x19x39: Coqueiro, produtos de vedação sem fundo; login para preço.
- Cimento Votoran CP II 25kg, argamassa pronta para assentamento e revestimento Votoran 20kg e blocos cerâmicos 9x19x19 e 9x19x29: não encontrados nos três catálogos consultados.

As pesquisas foram feitas no ambiente de desenvolvimento. O aplicativo não pode inventar preços, nem confirmar disponibilidade/preço das lojas físicas. Os demais concorrentes dependem da busca indexada opcional ou de uma fonte autorizada.

## Busca indexada opcional (SerpApi)

Sem configuração, os links de busca do Google funcionam normalmente e não há consumo de API.
Se quiser fazer a busca complementar automaticamente:

1. Crie uma conta em https://serpapi.com/ e consulte os limites e o plano vigente. Não é necessário contratar um plano pago para testar se a cota gratuita estiver disponível.
2. Em Render > serviço existente > Environment, adicione variáveis **SERPAPI_KEY** (chave da conta SerpApi) e **SEARCH_ACCESS_CODE** (um código forte que você escolher, exclusivo para a função). Não coloque nenhuma chave no GitHub.
3. Depois do deploy, marque **Buscar também fontes indexadas**, informe o código escolhido e execute a busca. Apenas descrições dos produtos e domínios são enviados ao serviço externo; o preço Obramax não é enviado.
4. O índice fornece links e trechos de resultados, que podem conter preços antigos, diferentes embalagens ou valores de outras regiões. Nenhum valor indexado é considerado preço confirmado nem recebe a cor de comparação. Abra a fonte e informe o preço validado manualmente.

Cada produto consome até quatro consultas no SerpApi (Campeão, Leroy, Demacol e Só Reparos), salvo cache. Com 250 buscas, seriam até 62 produtos com quatro buscas cada. O app limita localmente 50 chamadas por hora e 250 em 30 dias em memória, mas reiniciar a instância reinicia o contador; confira o limite real no painel do provedor e mantenha o plano sem cobrança automática caso queira evitar custos. Cache de resultados indexados: 24 horas. O acesso à função é protegido pelo código configurado, mas a aplicação geral continua sem login. A integração opcional foi testada com respostas simuladas, não com uma chave real.

## Publicação no Render

Substitua os arquivos na raiz do GitHub mantendo frontend e backend. Faça commit, abra o serviço existente e selecione **Manual Deploy → Deploy latest commit**. Não precisa criar serviço novo.

- Root Directory: vazio.
- Build Command: `npm install --prefix backend && npm install --include=dev --prefix frontend && npm run build --prefix frontend`
- Start Command: `npm start --prefix backend`
- Health Check Path: `/api/health`
- NODE_ENV: production

Os testes reais foram feitos no ambiente de desenvolvimento, não no Render. O IP do Render pode receber respostas diferentes das lojas.

## Testes

Node.js 22+:
```sh
npm install --prefix backend
npm install --include=dev --prefix frontend
npm test --prefix backend
npm run build --prefix frontend
npm start --prefix backend
```

O antigo conector Obramax permanece no código, desativado. A aplicação não tem login nem persistência. Não envie dados comerciais confidenciais sem controle de acesso aprovado. Revise dependências, especialmente o leitor XLSX legado, antes de disponibilizar amplamente.
