const express = require('express');
const http = require('http');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server);

app.use(cors());
app.use(express.json({ limit: '8mb' }));

// servir archivos estáticos (cliente)
app.use(express.static(path.join(__dirname)));

// sqlite DB
const DB_FILE = path.join(__dirname, 'data.db');
const db = new sqlite3.Database(DB_FILE);

function initDb(){
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      img TEXT,
      title TEXT,
      price REAL,
      qty INTEGER
    )`);
    // seed minimal data if empty
    db.get('SELECT COUNT(*) as c FROM products', (err,row)=>{
      if(!err && row && row.c === 0){
        const stmt = db.prepare('INSERT INTO products (id,img,title,price,qty) VALUES (?,?,?,?,?)');
        const seed = [
          ['p_seed_1','1.jpeg','Alhambra Glacier Bold',0,10],
          ['p_seed_2','2.jpeg','Armaf Club de Nuit Urban',22,10],
          ['p_seed_3','3.jpeg','Alhambra Salvo Intense',0,10]
        ];
        seed.forEach(s => stmt.run(s));
        stmt.finalize(()=> emitProducts());
      } else {
        emitProducts();
      }
    });
  });
}

function emitProducts(){
  db.all('SELECT id,img,title,price,qty FROM products', (err, rows) => {
    if(err) return console.error('DB read error', err);
    io.emit('products', rows);
  });
}

// API
app.get('/api/products', (req,res) => {
  db.all('SELECT id,img,title,price,qty FROM products', (err, rows) => {
    if(err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/products', (req,res) => {
  const p = req.body;
  if(!p.id) p.id = 'p' + Date.now();
  db.run('INSERT INTO products (id,img,title,price,qty) VALUES (?,?,?,?,?)', [p.id, p.img || '', p.title || '', Number(p.price)||0, Number(p.qty)||0], function(err){
    if(err) return res.status(500).json({ error: err.message });
    emitProducts();
    res.json({ ok: true, id: p.id });
  });
});

app.put('/api/products/:id', (req,res) => {
  const id = req.params.id;
  const p = req.body;
  db.run('UPDATE products SET img = ?, title = ?, price = ?, qty = ? WHERE id = ?', [p.img||'', p.title||'', Number(p.price)||0, Number(p.qty)||0, id], function(err){
    if(err) return res.status(500).json({ error: err.message });
    emitProducts();
    res.json({ ok: true });
  });
});

app.delete('/api/products/:id', (req,res) => {
  const id = req.params.id;
  db.run('DELETE FROM products WHERE id = ?', [id], function(err){
    if(err) return res.status(500).json({ error: err.message });
    emitProducts();
    res.json({ ok: true });
  });
});

// Procesar orden: recibir items, decrementar stock
app.post('/api/order', (req,res) => {
  const { items, customer } = req.body || {};
  if(!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'No items' });

  // contar por productId
  const counts = {};
  items.forEach(it => { counts[it.productId] = (counts[it.productId]||0) + 1; });

  db.serialize(()=>{
    const stmt = db.prepare('UPDATE products SET qty = max(0, qty - ?) WHERE id = ?');
    Object.keys(counts).forEach(pid => stmt.run(counts[pid], pid));
    stmt.finalize(err => {
      if(err) return res.status(500).json({ error: err.message });
      db.all('SELECT id,img,title,price,qty FROM products', (err, rows) => {
        if(err) return res.status(500).json({ error: err.message });
        emitProducts();
        res.json({ ok: true, products: rows });
      });
    });
  });
});

// socket
io.on('connection', socket => {
  console.log('client connected');
  // send current products on connect
  db.all('SELECT id,img,title,price,qty FROM products', (err, rows) => { if(!err) socket.emit('products', rows); });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => { console.log('Server listening on', PORT); initDb(); });
