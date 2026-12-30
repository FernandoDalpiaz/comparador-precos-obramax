import express from "express";
import cors from "cors";
import multer from "multer";
import XLSX from "xlsx";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Permite chamadas sem Origin (health checks e ferramentas locais) e
    // chamadas do próprio domínio. Em produção, FRONTEND_URL pode listar
    // domínios adicionais separados por vírgula.
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin) || origin.startsWith("http://localhost:")) {
      return callback(null, true);
    }
    return callback(new Error("Origem não autorizada pelo CORS."));
  }
}));
app.use(express.json());

const demoPrices = [
  { leroy: 34.90, telhanorte: 39.90, local: 35.50 },
  { leroy: 44.90, telhanorte: 40.90, local: null },
  { leroy: 34.50, telhanorte: 37.90, local: 33.90 },
  { leroy: 32.90, telhanorte: 27.90, local: 28.50 },
  { leroy: 18.90, telhanorte: null, local: 21.50 },
  { leroy: 36.90, telhanorte: 32.90, local: 35.90 },
  { leroy: 1.35, telhanorte: 1.10, local: 1.15 },
  { leroy: 2.30, telhanorte: 2.05, local: 2.20 },
  { leroy: 3.50, telhanorte: 4.10, local: null },
  { leroy: 5.50, telhanorte: 4.95, local: 5.10 },
  { leroy: 179.90, telhanorte: 199.90, local: 185.00 },
  { leroy: 164.90, telhanorte: 155.90, local: null },
  { leroy: 145.90, telhanorte: 149.90, local: 135.00 },
  { leroy: 69.90, telhanorte: 64.90, local: null },
  { leroy: 94.90, telhanorte: 91.90, local: 89.90 },
  { leroy: 31.90, telhanorte: 28.90, local: 27.90 },
  { leroy: 27.90, telhanorte: 24.90, local: null },
  { leroy: 22.90, telhanorte: 25.90, local: 23.50 },
  { leroy: 82.90, telhanorte: 76.90, local: 79.90 },
  { leroy: 41.90, telhanorte: 38.90, local: 40.50 }
];

const norm = (s) => String(s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
const pick = (row, names) => {
  const key = Object.keys(row).find(k => names.includes(norm(k)));
  return key ? row[key] : undefined;
};

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "comparador-obramax-api" }));

app.post("/api/import", upload.single("file"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Envie um arquivo Excel ou CSV." });
    const ext = req.file.originalname.toLowerCase().split(".").pop();
    if (!["xlsx", "xls", "csv"].includes(ext)) return res.status(400).json({ error: "Formato inválido. Use XLSX, XLS ou CSV." });
    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    if (!rows.length) return res.status(400).json({ error: "A planilha está vazia." });

    const products = rows.map((row, index) => {
      const product = pick(row, ["produto", "products", "item", "descricao", "descrição"]);
      const category = pick(row, ["categoria", "category", "grupo"]);
      const priceRaw = pick(row, ["preco obramax", "preço obramax", "obramax", "preco", "preço"]);
      let price = null;
      if (priceRaw !== undefined && priceRaw !== "") {
        if (typeof priceRaw === "number") price = priceRaw;
        else {
          const parsed = Number(String(priceRaw).replace(/[R$\s]/g, "").replace(/\.(?=\d{3}(?:,|$))/g, "").replace(",", "."));
          if (Number.isFinite(parsed)) price = parsed;
        }
      }
      return { id: index + 1, name: String(product ?? "").trim(), category: String(category ?? "Sem categoria").trim() || "Sem categoria", obramax: price };
    }).filter(p => p.name);

    if (!products.length) return res.status(400).json({ error: "Não encontrei produtos. Confira a coluna Produto." });
    res.json({ products, count: products.length, fileName: req.file.originalname });
  } catch (error) {
    res.status(400).json({ error: `Não foi possível ler a planilha: ${error.message}` });
  }
});

app.post("/api/research", (req, res) => {
  const products = Array.isArray(req.body.products) ? req.body.products : [];
  const results = products.map((p, i) => ({
    ...p,
    prices: demoPrices[i % demoPrices.length],
    source: "Dados demonstrativos",
    researchedAt: new Date().toISOString()
  }));
  res.json({ results, mode: "demo", message: "Pesquisa demonstrativa: os preços não são cotações reais." });
});

// Em produção, o Render fornece PORT automaticamente. O frontend compilado
// é servido pelo próprio Express para que a aplicação use um único domínio.
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(currentDir, "../../frontend/dist");
app.use(express.static(frontendDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(frontendDist, "index.html"), (error) => {
    if (error) next(error);
  });
});

const PORT = Number(process.env.PORT) || 3333;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Comparador Obramax disponível na porta ${PORT}`);
});
