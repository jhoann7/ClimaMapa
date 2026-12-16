const express = require('express');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync('climamapa.db');
db.exec(`CREATE TABLE IF NOT EXISTS locais (
  id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL,
  latitude REAL NOT NULL, longitude REAL NOT NULL, temperatura REAL NOT NULL,
  criado_em TEXT DEFAULT CURRENT_TIMESTAMP)`);

const app = express();
app.use(express.json());
const buscar = id => db.prepare('SELECT * FROM locais WHERE id = ?').get(id);

// API externa: temperatura estimada (Open-Meteo)
app.get('/temperatura', async (req, res) => {
  const { latitude, longitude } = req.query;
  if (!latitude || !longitude) return res.status(400).json({ erro: 'Informe as coordenadas.' });
  const url = 'https://api.open-meteo.com/v1/forecast?' +
    new URLSearchParams({ latitude, longitude, current: 'temperature_2m' });
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const dados = await r.json();
    res.json({ temperatura: dados.current.temperature_2m });
  } catch (e) {
    console.error(e);
    res.status(502).json({ erro: 'Não foi possível consultar a temperatura.' });
  }
});

// Listagem com filtros
app.get('/locais', (req, res) => {
  const { nome, minima } = req.query;
  const onde = [], args = [];
  if (nome) { onde.push('nome LIKE ?'); args.push(`%${nome}%`); }
  const min = Number(String(minima ?? '').replace(',', '.'));
  if (minima && Number.isFinite(min)) { onde.push('temperatura >= ?'); args.push(min); }
  const where = onde.length ? `WHERE ${onde.join(' AND ')}` : '';
  res.json(db.prepare(`SELECT * FROM locais ${where} ORDER BY id DESC`).all(...args));
});

// Cadastro
app.post('/locais', (req, res) => {
  const { nome, latitude, longitude, temperatura } = req.body;
  if (!nome || ![latitude, longitude, temperatura].every(Number.isFinite))
    return res.status(400).json({ erro: 'Dados incompletos.' });
  const r = db.prepare('INSERT INTO locais (nome,latitude,longitude,temperatura) VALUES (?,?,?,?)')
    .run(nome, latitude, longitude, temperatura);
  res.status(201).json(buscar(r.lastInsertRowid));
});

// Atualização
app.put('/locais/:id', (req, res) => {
  const antigo = buscar(req.params.id);
  if (!antigo) return res.status(404).json({ erro: 'Local não encontrado.' });
  const { nome, temperatura } = { ...antigo, ...req.body };
  if (!nome || !Number.isFinite(temperatura)) return res.status(400).json({ erro: 'Dados incompletos.' });
  db.prepare('UPDATE locais SET nome=?, temperatura=? WHERE id=?').run(nome, temperatura, antigo.id);
  res.json(buscar(antigo.id));
});

app.listen(3000, () => console.log('API em http://localhost:3000'));
