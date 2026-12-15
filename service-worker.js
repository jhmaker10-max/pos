
const CACHE_NAME = "pos-profesional-2-v147";

const APP_FILES = [
  "./",
  "inicio.html",
  "index.html",
  "estilos.css?v=78",
  "estilos.css?v=90",
  "estilos.css?v=92",
  "estilos.css?v=93",
  "estilos.css?v=94",
  "estilos.css?v=95",
  "estilos.css?v=96",
  "estilos.css?v=97",
  "estilos.css?v=98",
  "estilos.css?v=99",
  "estilos.css?v=100",
  "estilos.css?v=102",
  "estilos.css?v=103",
  "estilos.css?v=104",
  "estilos.css?v=105",
  "estilos.css?v=107",
  "estilos.css?v=108",
  "estilos.css?v=109",
  "estilos.css?v=110",
  "mobile-input-zoom.js?v=1",
  "stock-alertas.js?v=88",
  "seguridad-pos-v25.js?v=69",
  "respaldo-pos-v25.js?v=56",
  "app.js?v=101",
  "app.js?v=102",
  "app.js?v=90",
  "numeracion-nota-venta.js?v=3",
  "scanner.html",
  "scanner-producto.html",
  "scanner-producto.js?v=1",
  "carrito.js?v=50",
  "scanner-multiple.js?v=105",
  "pedidos.html",
  "control_pedidos.html",
  "historial-ventas.js?v=60",
  "ventas-reportes-v24.js?v=58",
  "inventario.js?v=56",
  "pago-escaneado.js?v=63",
  "pago-escaneado.js?v=57",
  "qr-pagos.js?v=3",
  "qr-pagos.js?v=4",
  "qr-pagos.js?v=5",
  "qr-pagos.js?v=6",
  "ticket_canvas.js?v=79",
  "ticket_canvas.js?v=80",
  "ticket_canvas.js?v=71",
  "boleta-supermercado.js?v=81",
  "boleta-supermercado.js?v=84",
  "boleta-supermercado.js?v=85",
  "boleta-supermercado.js?v=86",
  "boleta-supermercado.js?v=87",
  "boleta-supermercado.js?v=88",
  "fin-venta-carrito.js?v=51",
  "fin-venta-carrito.js?v=52",
  "clientes.js?v=2",
  "clientes.js?v=3",
  "clientes.js?v=4",
  "clientes.js?v=5",
  "clientes.js?v=6",
  "clientes.js?v=7",
  "transparencia-productos.js?v=6",
  "tema.js?v=67",
  "firebase-cloud.js?v=71",
  "offline-catalog.js?v=2",
  "acceso-panel-moderno.js?v=57",
  "manifest.json",
  "pos-profesional.js?v=67",
  "icon-tienda.png"
];

// Guardar interfaz básica sin bloquear si un archivo falla
self.addEventListener("install", event=>{
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(APP_FILES.map(file=>cache.add(file).catch(()=>{})))
    )
  );
  self.skipWaiting();
});

// Activar nueva versión y eliminar cachés viejas
self.addEventListener("activate", event=>{
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k))
      )
    ).then(()=>self.clients.claim())
  );
});

// HTML primero actualizado, recursos rápidos desde caché
self.addEventListener("fetch", event=>{
  const request=event.request;

  if(request.method!=="GET") return;

  const url=new URL(request.url);

  // Firebase siempre debe ir a red para tener datos actuales
  if(url.hostname.includes("firebase") || url.pathname.includes("firestore")){
    return;
  }

  // HTML y scripts propios: red primero; evita ejecutar versiones viejas.
  if(url.origin === self.location.origin && (url.pathname.endsWith(".js") || url.pathname.endsWith(".html"))){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(c=>c.put(request,copy));}
      return response;
    }).catch(()=>caches.match(request)));
    return;
  }

  // HTML: red primero, si falla usa caché
  if(request.headers.get("accept")?.includes("text/html")){
    event.respondWith(
      fetch(request)
      .then(response=>{
        const clone=response.clone();
        caches.open(CACHE_NAME).then(c=>c.put(request,clone));
        return response;
      })
      .catch(()=>caches.match(request))
    );
    return;
  }

  // JS/CSS/iconos: caché primero y actualiza detrás
  event.respondWith(
    caches.match(request).then(cached=>{
      const network=fetch(request).then(response=>{
        if(response && response.status===200){
          caches.open(CACHE_NAME).then(c=>c.put(request,response.clone()));
        }
        return response;
      }).catch(()=>cached);

      return cached || network;
    })
  );
});
