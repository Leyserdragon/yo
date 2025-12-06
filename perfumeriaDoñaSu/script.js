
// Número de contacto para enviar pedidos por WhatsApp (sin '+', con código país)
const contactNumber = '50589434792'; // número nicaragüense (sin '+')

// Estado del carrito
let cart = [];

// Lista de productos (se inicializa a partir del DOM la primera vez)
let products = [];

// Intentar cargar desde la API (/api/products). Si falla, caerá al DOM/local storage.
async function loadProducts(){
	try{
		const res = await fetch('/api/products');
		if(res.ok){ products = await res.json(); return; }
	}catch(e){ console.warn('No se pudo conectar con la API, usando fallback local.', e); }
	// fallback: si no hay conexión al servidor, usar el DOM inicial
	const raw = localStorage.getItem('catalogProducts');
	if(raw){
		try{ products = JSON.parse(raw); return; }catch(e){ products = []; }
	}
	const figs = document.querySelectorAll('.catalog figure');
	products = Array.from(figs).map((f, idx) => {
		const img = f.querySelector('img');
		const caption = f.querySelector('.caption');
		const title = caption ? caption.childNodes[0].textContent.trim() : (img?.alt || 'Producto');
		const priceText = caption ? (caption.querySelector('.price')?.textContent || '') : '';
		const price = parseFloat(priceText.replace(/[^0-9.,]/g,'').replace(',','.')) || 0;
		return { id: 'p' + Date.now() + '_' + idx, img: img?.getAttribute('src') || '', title, price, qty: 1 };
	});
}

// Asegurar que cada producto tenga id y qty (para versiones viejas en storage)
function ensureProductIds(){
	let changed = false;
	products.forEach((p,i)=>{
		if(!p.id){ p.id = 'p' + Date.now() + '_' + i; changed = true; }
		if(typeof p.qty === 'undefined'){ p.qty = (p.qty === 0 ? 0 : (p.qty || 1)); changed = true; }
	});
	if(changed){ saveProducts(); }
}

function saveProducts(){ localStorage.setItem('catalogProducts', JSON.stringify(products)); }

// Renderizar catálogo desde `products` (reemplaza contenido de .catalog)
function renderCatalog(){
	const container = document.querySelector('.catalog');
	container.innerHTML = '';
	products.forEach(p => {
		const fig = document.createElement('figure');
		// colocar data attributes para id y qty
		fig.setAttribute('data-id', p.id);
		fig.setAttribute('data-qty', String(p.qty || 0));
		// mostrar disponible / agotado
		const stockHtml = (p.qty && p.qty > 0) ? `<div class="stock">Disponible: ${p.qty}</div>` : `<div class="sold-out">AGOTADO</div>`;
		fig.innerHTML = `<img src="${escapeHtml(p.img)}" alt="${escapeHtml(p.title)}"><figcaption class="caption">${escapeHtml(p.title)} <br><span class="price">${p.price? '$'+Number(p.price).toFixed(2): '$'}</span>${stockHtml}</figcaption>`;
		container.appendChild(fig);
	});
	// después de render, agregar botones y listeners
	setupAddButtons();
}

function formatPrice(n){
	return '$' + Number(n || 0).toFixed(2);
}

// Añadir botones 'Añadir al carrito' a cada figura
function setupAddButtons(){
	const figures = document.querySelectorAll('.catalog figure');
	figures.forEach(f => {
		// evitar duplicados
		if (f.querySelector('.add-cart')) return;
		const btn = document.createElement('button');
		// determinar disponibilidad y ajustar estado inicial del botón
		const available = Number(f.getAttribute('data-qty') || 0);
		btn.className = 'add-cart';
		btn.type = 'button';
		if(available <= 0){
			btn.textContent = '⛔ Agotado';
			btn.disabled = true;
		} else {
			btn.innerHTML = '🛒 Añadir al carrito';
			btn.disabled = false;
		}
		btn.addEventListener('click', function(e){
			e.stopPropagation();
			const title = f.querySelector('.caption') ? f.querySelector('.caption').childNodes[0].textContent.trim() : (f.querySelector('img')?.alt || 'Producto');
			const priceText = f.querySelector('.price') ? f.querySelector('.price').textContent.replace(/[^0-9.,]/g,'').replace(',','.') : '';
			const price = parseFloat(priceText) || 0;
			const pid = f.getAttribute('data-id');
			// comprobar stock disponible vs ya en carrito
			const availableNow = Number(f.getAttribute('data-qty') || 0);
			const alreadyInCart = getCartCountForProduct(pid);
			if(alreadyInCart >= availableNow){ alert('No hay más unidades disponibles de este producto.'); return; }
			addToCart({ title, price, productId: pid });
		});
		// colocarlo dentro de la caption para que tenga el mismo estilo que en la plantilla
		const captionEl = f.querySelector('.caption') || f;
		captionEl.appendChild(btn);
	});
}

function addToCart(item){
	cart.push(item);
	renderCart();
	// pequeña animación de confirmación
	const cb = document.getElementById('cart-button');
	cb.classList.add('bump');
	setTimeout(()=> cb.classList.remove('bump'),300);
}

function getCartCountForProduct(pid){
	return cart.reduce((s,it) => (it.productId === pid ? s+1 : s), 0);
}

function removeFromCart(i){ cart.splice(i,1); renderCart(); }

function clearCart(){ cart = []; renderCart(); }

function renderCart(){
	const count = document.getElementById('cart-count');
	count.textContent = cart.length;
	const list = document.getElementById('cart-items');
	list.innerHTML = '';
	let total = 0;
	cart.forEach((it, idx) => {
		const li = document.createElement('li');
		li.innerHTML = `<div class="ci-left"><strong>${escapeHtml(it.title)}</strong><div class="small">${formatPrice(it.price)}</div></div><div class="ci-right"><button data-idx="${idx}" class="remove">Quitar</button></div>`;
		list.appendChild(li);
		total += Number(it.price || 0);
	});
	document.getElementById('cart-total').textContent = formatPrice(total);
	// actualizar carrito vacío
	document.getElementById('clear-cart').disabled = cart.length === 0;
	document.getElementById('checkout-btn').disabled = cart.length === 0;
}

function escapeHtml(s){ return (s+'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// Modales
function openModal(id){
	const m = document.getElementById(id);
	if(!m) return;
	m.setAttribute('aria-hidden','false');
	m.classList.add('open');
}
function closeModal(id){
	const m = document.getElementById(id);
	if(!m) return;
	m.setAttribute('aria-hidden','true');
	m.classList.remove('open');
}

// Manejo de eventos global
window.addEventListener('load', async function(){
	// inicializar productos y catálogo (traer del servidor si está disponible)
	await loadProducts();
	// inicializar IDs/qty por defecto (si corresponde) y renderizar
	ensureProductIds();
	renderCatalog();
	renderCart();

	// abrir/cerrar carrito
	document.getElementById('cart-button').addEventListener('click', function(){ openModal('cart-modal'); });
	// cerrar modales mediante cualquier elemento con data-action="close" dentro de esos modales
	document.querySelectorAll('#cart-modal [data-action], #checkout-modal [data-action], #admin-modal [data-action]').forEach(btn => {
		btn.addEventListener('click', function(){
			const p = this.closest('.modal');
			if(p) p.setAttribute('aria-hidden','true');
			if(p) p.classList.remove('open');
			// Si se cerró el panel de administración, redirigir a la página principal del catálogo
			if(p && p.id === 'admin-modal'){
				// usar navegación relativa para volver a la vista de perfumes
				window.location.href = 'index.html';
			}
		});
	});

	// eventos dentro del carrito
	document.getElementById('cart-items').addEventListener('click', function(e){
		const rem = e.target.closest('.remove');
		if(rem){ removeFromCart(Number(rem.dataset.idx)); }
	});
	document.getElementById('clear-cart').addEventListener('click', function(){ clearCart(); });
	document.getElementById('checkout-btn').addEventListener('click', function(){
		closeModal('cart-modal');
		openModal('checkout-modal');
	});

	// submit del formulario de checkout
	document.getElementById('checkout-form').addEventListener('submit', function(e){
		e.preventDefault();
		const form = e.target;
		const data = {
			name: form.name.value.trim(),
			address: form.address.value.trim(),
			phone: form.phone.value.trim()
		};
		if(!data.name || !data.address || !data.phone){ alert('Por favor completa todos los campos.'); return; }
		sendOrder(data);
	});

	// --- Entrada: cliente o admin ---
	const entry = document.getElementById('entry-overlay');
	document.getElementById('as-client').addEventListener('click', function(){ entry.style.display='none'; entry.setAttribute('aria-hidden','true'); document.body.style.overflow = ''; });
	document.getElementById('as-admin').addEventListener('click', function(){ document.getElementById('admin-pass').style.display='block'; });
	document.getElementById('cancel-admin').addEventListener('click', function(){ document.getElementById('admin-pass').style.display='none'; });
	document.getElementById('submit-admin').addEventListener('click', function(){
		const val = document.getElementById('admin-password').value || '';
		if(val === '1256'){
			// mostrar panel admin
			entry.style.display='none'; entry.setAttribute('aria-hidden','true');
			document.body.style.overflow = '';
			openModal('admin-modal');
			populateAdminList();
		} else {
			alert('Contraseña incorrecta.');
		}
	});

	// --- Admin panel actions ---
	document.getElementById('admin-add').addEventListener('click', function(){
		openModal('admin-form-modal');
		const f = document.getElementById('admin-form'); f.reset(); f.index.value = -1; document.getElementById('admin-form-title').textContent = 'Agregar producto';
	});
	// llenar la lista admin
	function populateAdminList(){
		const list = document.getElementById('admin-items'); list.innerHTML='';
		products.forEach((p,i)=>{
			const li = document.createElement('li');
			li.style.display='flex'; li.style.justifyContent='space-between'; li.style.alignItems='center'; li.style.padding='8px 0';
			li.innerHTML = `<div><strong>${escapeHtml(p.title)}</strong><div class="small">${formatPrice(p.price)}</div></div><div style="display:flex;gap:8px"><button class="muted admin-edit" data-idx="${i}">Editar</button><button class="remove admin-del" data-idx="${i}">Eliminar</button></div>`;
			list.appendChild(li);
		});
		// delegado
		list.querySelectorAll('.admin-edit').forEach(b => b.addEventListener('click', function(){
			const idx = Number(this.dataset.idx);
			const p = products[idx];
			openModal('admin-form-modal');
			// mostrar preview de la imagen existente (si es dataURL o ruta)
			if(adminImgPreview){
				if(p.img){ adminImgPreview.src = p.img; adminImgPreview.style.display = 'block'; } else { adminImgPreview.style.display = 'none'; adminImgPreview.src = ''; }
			}
			document.getElementById('admin-form').title.value = p.title || '';
			document.getElementById('admin-form').price.value = p.price || '';
			document.getElementById('admin-form').index.value = idx;
			document.getElementById('admin-form-title').textContent = 'Editar producto';
		}));
		list.querySelectorAll('.admin-del').forEach(b => b.addEventListener('click', async function(){
			const idx = Number(this.dataset.idx);
			if(!confirm('Eliminar producto?')) return;
			const id = products[idx] && products[idx].id;
			try{
				const res = await fetch('/api/products/' + encodeURIComponent(id), { method: 'DELETE' });
				if(!res.ok) throw new Error('Error al eliminar');
				// el servidor emitirá la actualización y el socket la manejará en clientes
			}catch(err){
				// fallback local
				products.splice(idx,1); saveProducts(); renderCatalog(); populateAdminList();
			}
		}));
	}

	// submit formulario admin
	// helper: procesar imagen: leer, redimensionar y comprimir hasta un tamaño objetivo
	async function processImageFile(file, maxWidth = 1024, maxHeight = 1024, targetBytes = 1024 * 1024){
		// leer como dataURL inicial
		function readFile(f){
			return new Promise((res, rej) => {
				const r = new FileReader();
				r.onload = () => res(r.result);
				r.onerror = () => rej(new Error('Error leyendo el archivo'));
				r.readAsDataURL(f);
			});
		}

		const dataUrl = await readFile(file);
		// crear imagen
		const img = await new Promise((res, rej) => {
			const i = new Image();
			i.onload = () => res(i);
			i.onerror = () => rej(new Error('No se pudo cargar la imagen')); 
			i.src = dataUrl;
		});

		// calcular dimensiones manteniendo relación de aspecto
		let { width, height } = img;
		if(width > maxWidth || height > maxHeight){
			const ratio = Math.min(maxWidth / width, maxHeight / height);
			width = Math.round(width * ratio);
			height = Math.round(height * ratio);
		}

		// dibujar en canvas y obtener dataURL con compresión
		const canvas = document.createElement('canvas');
		canvas.width = width; canvas.height = height;
		const ctx = canvas.getContext('2d');
		ctx.drawImage(img, 0, 0, width, height);

		// intentar con calidad decremental hasta targetBytes o hasta calidad mínima
		let quality = 0.92;
		let mime = 'image/jpeg';
		let result = canvas.toDataURL(mime, quality);
		const approxBytes = (s) => Math.ceil((s.length - 'data:image/jpeg;base64,'.length) * 3 / 4);
		let bytes = approxBytes(result);
		while(bytes > targetBytes && quality > 0.35){
			quality -= 0.08;
			result = canvas.toDataURL(mime, Math.max(0.1, quality));
			bytes = approxBytes(result);
		}

		// si aún es muy grande, devolver dataURL pero advertir en consola
		if(bytes > targetBytes) console.warn('Imagen resultante aún mayor al límite:', bytes);
		return result;
	}

	// manejar vista previa del input de imagen en el admin-form
	const adminImgFile = document.getElementById('admin-img-file');
	const adminImgPreview = document.getElementById('admin-img-preview');
	if(adminImgFile){
		adminImgFile.addEventListener('change', function(){
			const f = this.files && this.files[0];
			if(f){
				readFileAsDataURL(f).then(data => {
					adminImgPreview.src = data; adminImgPreview.style.display = 'block';
				}).catch(()=>{ adminImgPreview.style.display = 'none'; adminImgPreview.src = ''; });
			} else { adminImgPreview.style.display = 'none'; adminImgPreview.src = ''; }
		});
	}

	document.getElementById('admin-form').addEventListener('submit', async function(e){
		e.preventDefault();
		const f = e.target;
		const idx = Number(f.index.value);
		// si estamos editando, conservar la img actual si no se selecciona nueva
		let imgData = '';
		if(idx >= 0 && products[idx]){ imgData = products[idx].img || ''; }
		// si se seleccionó un archivo, leerlo como dataURL
		const fileInput = f.querySelector('input[name="imgFile"]');
		if(fileInput && fileInput.files && fileInput.files[0]){
			try{
				imgData = await readFileAsDataURL(fileInput.files[0]);
			}catch(err){ console.warn('No se pudo leer la imagen seleccionada', err); }
		}

		const obj = { id: (idx >= 0 && products[idx] ? products[idx].id : 'p' + Date.now()), img: imgData, title: f.title.value.trim(), price: parseFloat(f.price.value) || 0, qty: parseInt(f.qty.value) || 0 };
		if(idx >= 0){ products[idx] = obj; } else { products.push(obj); }
		saveProducts();
		renderCatalog();
			try {
				if(idx >= 0){
					await fetch('/api/products/' + encodeURIComponent(obj.id), { method: 'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(obj) });
				} else {
					await fetch('/api/products', { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(obj) });
				}
				// servidor emitirá la lista actualizada vía socket
			} catch(err) {
				// fallback local si el servidor no está disponible
				if(idx >= 0){ products[idx] = obj; } else { products.push(obj); }
				saveProducts();
				renderCatalog();
				populateAdminList();
			}
		closeModal('admin-form-modal');
		// limpiar input file para siguientes usos
		if(fileInput) fileInput.value = '';
		if(adminImgPreview){ adminImgPreview.style.display = 'none'; adminImgPreview.src = ''; }
	});

	// cerrar modales con backdrop (ya existe listener para [data-action])
});

// Componer mensaje y abrir WhatsApp
function sendOrder(customer){
	if(cart.length === 0){ alert('El carrito está vacío.'); return; }
	let msg = 'Nuevo pedido desde el catálogo:%0A';
	cart.forEach((it, i) => { msg += `${i+1}. ${it.title} - ${formatPrice(it.price)}%0A`; });
	const total = cart.reduce((s,it)=> s + Number(it.price||0), 0).toFixed(2);
	msg += `%0ATotal: ${formatPrice(total)}%0A%0A`;
	msg += `Cliente: ${encodeURIComponent(customer.name)}%0A`;
	msg += `Dirección: ${encodeURIComponent(customer.address)}%0A`;
	msg += `Teléfono: ${encodeURIComponent(customer.phone)}%0A`;

	// Abrir WhatsApp web / app
	const wa = `https://wa.me/${contactNumber}?text=` + msg;
	window.open(wa, '_blank');

	// Enviar orden al servidor para que actualice stock y notifique a todos
	(async ()=>{
		try{
			const res = await fetch('/api/order', { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ items: cart, customer }) });
			if(res.ok){
				const data = await res.json();
				if(data.products){ products = data.products; }
			} else {
				console.warn('Order API responded with error');
			}
		}catch(err){
			console.warn('No se pudo enviar la orden al servidor, actualizando localmente', err);
			// fallback local: decrementar stock local
			const counts = {};
			cart.forEach(it => { if(it.productId){ counts[it.productId] = (counts[it.productId]||0) + 1; } });
			Object.keys(counts).forEach(pid => { const p = products.find(x=> x.id===pid); if(p) p.qty = Math.max(0, (Number(p.qty)||0) - counts[pid]); });
			saveProducts();
		}
		// cerrar y limpiar
		closeModal('checkout-modal');
		clearCart();
		renderCatalog();
		alert('Se abrirá WhatsApp para enviar tu pedido. Stock actualizado.');
	})();
}

// conectar socket.io para recibir actualizaciones en tiempo real
if(typeof io === 'function'){
	try{
		const socket = io();
		socket.on('products', (rows) => {
			products = rows;
			ensureProductIds();
			renderCatalog();
			renderCart();
			if(typeof populateAdminList === 'function') try{ populateAdminList(); } catch(e){}
		});
	}catch(e){ console.warn('No se pudo conectar via socket.io', e); }
}
