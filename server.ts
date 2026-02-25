import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("linguist.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS vocabulary (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    translations TEXT, -- JSON string
    pos TEXT,
    etymology TEXT,
    collocations TEXT, -- JSON string
    examples TEXT, -- JSON string
    notes TEXT,
    mastery INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sentences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original TEXT NOT NULL,
    context TEXT,
    rewritten TEXT,
    corrected TEXT,
    explanation TEXT,
    pronunciation_score REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    template TEXT NOT NULL,
    examples TEXT, -- JSON string
    multilingual TEXT, -- JSON string
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  
  // Vocabulary
  app.get("/api/vocabulary", (req, res) => {
    const rows = db.prepare("SELECT * FROM vocabulary ORDER BY created_at DESC").all();
    res.json(rows.map(row => ({
      ...row,
      translations: JSON.parse(row.translations || "{}"),
      collocations: JSON.parse(row.collocations || "[]"),
      examples: JSON.parse(row.examples || "[]")
    })));
  });

  app.post("/api/vocabulary", (req, res) => {
    const { word, translations, pos, etymology, collocations, examples, notes } = req.body;
    const info = db.prepare(`
      INSERT INTO vocabulary (word, translations, pos, etymology, collocations, examples, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      word,
      JSON.stringify(translations || {}),
      pos,
      etymology,
      JSON.stringify(collocations || []),
      JSON.stringify(examples || []),
      notes
    );
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/vocabulary/:id", (req, res) => {
    db.prepare("DELETE FROM vocabulary WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Sentences
  app.get("/api/sentences", (req, res) => {
    const rows = db.prepare("SELECT * FROM sentences ORDER BY created_at DESC").all();
    res.json(rows);
  });

  app.post("/api/sentences", (req, res) => {
    const { original, context, rewritten, corrected, explanation, pronunciation_score } = req.body;
    const info = db.prepare(`
      INSERT INTO sentences (original, context, rewritten, corrected, explanation, pronunciation_score)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(original, context, rewritten, corrected, explanation, pronunciation_score);
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/sentences/:id", (req, res) => {
    db.prepare("DELETE FROM sentences WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
