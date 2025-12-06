
-- Esquema para la tabla de productos usada por server.js (SQLite)
CREATE TABLE IF NOT EXISTS products (
	id TEXT PRIMARY KEY,
	img TEXT,
	title TEXT,
	price REAL,
	qty INTEGER
);

-- Ejemplo de datos (opcional)
INSERT OR IGNORE INTO products (id,img,title,price,qty) VALUES ('p_seed_1','1.jpeg','Alhambra Glacier Bold',0,10);
INSERT OR IGNORE INTO products (id,img,title,price,qty) VALUES ('p_seed_2','2.jpeg','Armaf Club de Nuit Urban',22,10);
INSERT OR IGNORE INTO products (id,img,title,price,qty) VALUES ('p_seed_3','3.jpeg','Alhambra Salvo Intense',0,10);

