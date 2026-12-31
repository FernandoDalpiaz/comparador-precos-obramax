import express from "express";
import cors from "cors";
import multer from "multer";
import XLSX from "xlsx";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseObramaxPrice } from "./services/manual-price.js";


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
    let workbook;
    if (ext === "csv") {
      // Preserva acentos e decimais brasileiros; CSV do Excel pode ser UTF-8 ou Windows-1252.
      let csv;
      try { csv = new TextDecoder("utf-8", {fatal:true}).decode(req.file.buffer); }
      catch { csv = new TextDecoder("windows-1252").decode(req.file.buffer); }
      workbook = XLSX.read(csv, {type:"string",raw:true});
    } else {
      workbook = XLSX.read(req.file.buffer, {type:"buffer"});
    }
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const headers = XLSX.utils.sheet_to_json(sheet, {header:1, defval:"", blankrows:true})[0] || [];
    const productAliases = ["produto", "products", "item", "descricao"];
    const categoryAliases = ["categoria", "category", "grupo"];
    const priceAliases = ["preco obramax", "obramax", "preco"];
    const normalized = headers.map(norm);
    if (![productAliases, categoryAliases, priceAliases].every(aliases => aliases.some(a=>normalized.includes(a)))) {
      return res.status(400).json({error:"A planilha deve conter os cabeçalhos Produto, Categoria e Preço Obramax."});
    }
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    if (!rows.length) return res.status(400).json({ error: "A planilha está vazia." });

    const products = rows.map((row, index) => {
      const product = pick(row, productAliases);
      const category = pick(row, categoryAliases);
      const price = parseObramaxPrice(pick(row, priceAliases));
      return { id: index + 1, name: String(product ?? "").trim(), category: String(category ?? "Sem categoria").trim() || "Sem categoria", obramax: price };
    }).filter(p => p.name);

    if (!products.length) return res.status(400).json({ error: "Não encontrei produtos. Confira a coluna Produto." });
    res.json({ products, count: products.length, missingPrices: products.filter(p => p.obramax === null).length, fileName: req.file.originalname });
  } catch (error) {
    res.status(400).json({ error: `Não foi possível ler a planilha: ${error.message}` });
  }
});

// A coleta agora é manual: não há consultas externas pelo servidor.
app.post(["/api/research", "/api/index-search"], (_req,res)=>res.status(410).json({error:"Pesquisa automática desativada. Utilize a coleta manual."}));
app.get("/api/stores", (_req,res)=>res.json({mode:"manual",indexedEnabled:false}));

app.use((error, _req, res, next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({error:error.code === "LIMIT_FILE_SIZE" ? "O arquivo excede 10 MB." : "Não foi possível receber a planilha."});
  next(error);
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
