// Ticket térmico estilo supermercado (80 mm). Es un comprobante de pedido,
// no una boleta electrónica autorizada por SUNAT.
(function(){
'use strict';
const escapeHtml = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const soles = n => 'S/ ' + (Number(n)||0).toFixed(2);
const numeroNotaVenta = v => { let raw=v&&typeof v==='object'?(v.numeroNotaVenta||(window.POSNotaVenta?.codigo?window.POSNotaVenta.codigo(v):v.numero||'')):v; raw=String(raw??'').trim(); const pos=raw.match(/^(?:POS\s+)?B-(\d+)$/i); return pos?'B-'+pos[1].padStart(6,'0'):raw; };
const fila = (etiqueta,valor,destacado=false) => valor ? `<div class="dato${destacado?' dato-destacado':''}"><span>${escapeHtml(etiqueta)}</span><span>${escapeHtml(valor)}</span></div>` : '';
function productos(p){
 if(Array.isArray(p.items)&&p.items.length) return p.items.map(x=>({nombre:String(x.nombre||'Producto'),codigo:String(x.codigo||''),cantidad:Math.max(1,Number(x.cantidad)||1),precio:Number(x.precio)||0}));
 return [{nombre:String(p.producto||'Producto'),codigo:String(p.codigo||''),cantidad:Math.max(1,Number(p.cantidad)||1),precio:Number(p.precio)||0}];
}
function contenido(p){
 const items=productos(p), total=items.reduce((s,x)=>s+x.cantidad*x.precio,0);
 const tienda=localStorage.getItem('nombreTienda')||'MI TIENDA';
 const tel=localStorage.getItem('contactoTienda')||'';
 const logo=localStorage.getItem('logoTienda')||'';
 const logoSeguro=/^(data:image\/(?:png|jpeg|gif|webp);base64,|https:\/\/)/i.test(logo) ? logo : '';
 const fecha=p.fechaCreacion?new Date(p.fechaCreacion):new Date();
 const fechaTexto=Number.isNaN(fecha.getTime())?new Date().toLocaleString('es-PE'):fecha.toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'});
 const listado=items.map(item=>`<div class="item"><div class="producto producto-destacado">${escapeHtml(item.nombre)}</div>${item.codigo?`<div class="codigo">Código: ${escapeHtml(item.codigo)}</div>`:''}<div class="linea-producto"><span>${item.cantidad} × ${soles(item.precio)}</span><strong class="subtotal-item">${soles(item.cantidad*item.precio)}</strong></div></div>`).join('');
 const mensaje=String(p.mensajePedido||'').trim();
 const cierre=localStorage.getItem('mensajeTicket')||'';
 const metodo=p.metodoPago || document.querySelector('input[name="metodoPagoPro"]:checked')?.value || '';
 const qr=(metodo==='Yape'||metodo==='Plin')?localStorage.getItem('qrPago'+metodo)||'':'';
 const qrSeguro=/^(data:image\/(?:png|jpeg|webp);base64,|https:\/\/)/i.test(qr)?qr:'';
 const seccionPago=metodo?`<div class="separador"></div><div class="pago-ticket"><strong>MÉTODO DE PAGO: ${escapeHtml(metodo)}</strong>${qrSeguro?`<img class="qr-ticket" src="${escapeHtml(qrSeguro)}" alt="QR ${escapeHtml(metodo)}" loading="eager" decoding="sync" fetchpriority="high"><small>Escanea para pagar con ${escapeHtml(metodo)}</small>`:''}</div>`:'';
 return `<div class="cabecera">${logoSeguro?`<img class="logo-ticket" src="${escapeHtml(logoSeguro)}" alt="Logo de tienda" loading="eager" decoding="sync" fetchpriority="high">`:''}<div class="nombre-tienda">${escapeHtml(tienda)}</div>${tel?`<div class="contacto">Tel: ${escapeHtml(tel)}</div>`:''}</div>
 <div class="separador"></div>
 <div class="cabecera"><div class="tipo">NOTA DE VENTA</div></div>
 <div class="separador"></div>
 <section class="datos-ticket">${fila('Nota de venta N°:',numeroNotaVenta(p))}${fila('Fecha:',fechaTexto,true)}${fila('Cliente:',p.cliente||'Público general',true)}${fila('DNI:',p.dniCliente,true)}${fila('Teléfono:',p.telefonoCliente,true)}${fila('Dirección:',p.direccionCliente,true)}</section>
 <div class="separador"></div>
 <div class="titulos">DESCRIPCIÓN / CANT. × P.U.</div>
 <div class="separador"></div>
 <section class="articulos-ticket">${listado}</section>
 <div class="separador"></div>
 <div class="resumen"><span>ARTÍCULOS</span><strong>${items.reduce((s,x)=>s+x.cantidad,0)}</strong></div>
 <div class="total"><span>TOTAL A PAGAR</span><strong>${soles(total)}</strong></div>
 ${seccionPago}
 <div class="separador"></div>
 ${mensaje?`<div class="nota"><strong>NOTA:</strong> ${escapeHtml(mensaje)}</div>`:''}
 <div class="pie">${cierre?`<div>${escapeHtml(cierre)}</div>`:''}<strong>¡GRACIAS POR SU COMPRA!</strong><div>VUELVA PRONTO</div><small>Nota de venta. No es comprobante electrónico SUNAT.</small></div>`;
}
const estilo=`
@page{size:80mm auto;margin:0}
.boleta-supermercado,.boleta-supermercado *{box-sizing:border-box!important}
.boleta-supermercado{width:80mm!important;max-width:100%!important;padding:4mm!important;margin:0 auto!important;background:white!important;color:#000!important;font:12px/1.45 Arial,Helvetica,sans-serif!important;text-align:left!important;overflow-wrap:anywhere!important;box-shadow:none!important;border:0!important}
.boleta-supermercado *{color:#000!important;background:transparent!important;text-shadow:none!important;box-shadow:none!important;letter-spacing:normal!important;border-radius:0!important}
.boleta-supermercado .cabecera{text-align:center!important}
.boleta-supermercado .logo-ticket{display:block!important;width:auto!important;height:auto!important;max-width:14mm!important;max-height:14mm!important;object-fit:contain!important;margin:0 auto 2mm!important;padding:0!important;border:0!important}
.boleta-supermercado .nombre-tienda{font-size:19px!important;font-weight:800!important;line-height:1.2!important;margin:2px 0!important}
.boleta-supermercado .contacto{font-size:11px!important}
.boleta-supermercado .tipo{font-size:14px!important;font-weight:800!important;line-height:1.2!important}
.boleta-supermercado .subtipo{display:none!important}
.boleta-supermercado .separador{height:0!important;border-top:1px dashed #777!important;font-size:0!important;line-height:0!important;margin:9px 0!important;display:block!important;overflow:hidden!important}
.boleta-supermercado .datos-ticket .dato{display:block!important;margin:4px 0!important;font-size:13px!important;line-height:1.5!important}
.boleta-supermercado .datos-ticket .dato span:first-child{font-weight:400!important;margin-right:4px!important}
.boleta-supermercado .datos-ticket .dato span:last-child{text-align:left!important;font-weight:400!important}
.boleta-supermercado .datos-ticket .dato-destacado span:first-child{font-weight:700!important}
.boleta-supermercado .datos-ticket .dato-destacado span:last-child{font-weight:400!important}
.boleta-supermercado .titulos{font-size:10px!important;font-weight:700!important;display:block!important}
.boleta-supermercado .item{padding:5px 0!important;border-bottom:0!important;margin:0!important}
.boleta-supermercado .producto{display:block!important;width:auto!important;height:auto!important;font-size:12px!important;font-weight:400!important;padding:0!important;margin:0!important;border:0!important;min-height:0!important}
.boleta-supermercado .producto-destacado{font-weight:700!important}
.boleta-supermercado .codigo{display:block!important;font-size:11px!important;margin:1px 0!important;padding:0!important;border:0!important;min-height:0!important}
.boleta-supermercado .linea-producto{display:flex!important;justify-content:space-between!important;gap:6px!important;font-size:11px!important;margin:3px 0 0!important}
.boleta-supermercado .linea-producto strong{white-space:nowrap!important;font-weight:700!important}
.boleta-supermercado .resumen{display:flex!important;justify-content:space-between!important;font-size:11px!important;margin:6px 0!important;font-weight:400!important}
.boleta-supermercado .total{display:flex!important;justify-content:space-between!important;gap:6px!important;font-size:13px!important;font-weight:800!important;margin:4px 0!important;padding:2px 0!important}
.boleta-supermercado .total strong{white-space:nowrap!important}
.boleta-supermercado .pago-ticket{text-align:center!important;padding:5px 0!important}
.boleta-supermercado .pago-ticket strong{display:block!important;font-size:12px!important}
.boleta-supermercado .pago-ticket small{display:block!important;font-size:10px!important;margin-top:4px!important}
.boleta-supermercado .qr-ticket{display:block!important;width:38mm!important;height:38mm!important;max-width:100%!important;object-fit:contain!important;margin:7px auto 0!important;image-rendering:auto!important}
.boleta-supermercado .pie{text-align:center!important;padding:4px 0 2px!important;font-size:10px!important}
.boleta-supermercado .pie strong{display:block!important;font-size:11px!important;margin:7px 0 3px!important}
.boleta-supermercado .pie small{display:block!important;font-size:9px!important;line-height:1.35!important;margin-top:10px!important}
@media screen{.boleta-supermercado{box-shadow:0 1px 8px #0002!important}}
@media print{html,body{margin:0!important;padding:0!important;background:#fff!important;width:80mm!important}.boleta-supermercado{margin:0!important;width:80mm!important;max-width:80mm!important;box-shadow:none!important}.boleta-supermercado .item{break-inside:avoid!important}}
`;


// Precarga el logotipo y el QR mientras se completa la venta para que la
// ventana de impresión móvil no tenga que iniciar esas descargas al pulsar.
const imagenesBoletaCache=new Map();
function precargarImagenBoletaPOS(src){
 if(!src)return Promise.resolve(null);
 if(imagenesBoletaCache.has(src))return imagenesBoletaCache.get(src);
 const promesa=new Promise(resolve=>{
  const img=new Image();let finalizada=false;
  const terminar=ok=>{
   if(finalizada)return;finalizada=true;
   img.onload=null;img.onerror=null;
   resolve(ok?img:null);
  };
  img.decoding='async';
  try{img.fetchPriority='high';}catch(_){}
  img.onload=()=>terminar(true);
  img.onerror=()=>terminar(false);
  img.src=src;
  if(img.complete)terminar(img.naturalWidth>0);
 });
 imagenesBoletaCache.set(src,promesa);
 promesa.then(resultado=>{if(!resultado)imagenesBoletaCache.delete(src);});
 return promesa;
}
function precargarRecursosBoletaPOS(p){
 const logo=localStorage.getItem('logoTienda')||'';
 const metodo=p?.metodoPago||document.querySelector('input[name="metodoPagoPro"]:checked')?.value||'';
 const qr=(metodo==='Yape'||metodo==='Plin')?(localStorage.getItem('qrPago'+metodo)||''):'';
 return Promise.all([logo?precargarImagenBoletaPOS(logo):null,qr?precargarImagenBoletaPOS(qr):null]);
}
(function prepararRecursosBoletaPOS(){
 const preparar=()=>{
  const logo=localStorage.getItem('logoTienda')||'';
  if(logo)precargarImagenBoletaPOS(logo);
  const metodo=document.querySelector('input[name="metodoPagoPro"]:checked')?.value||'';
  if(metodo==='Yape'||metodo==='Plin'){
   const qr=localStorage.getItem('qrPago'+metodo)||'';
   if(qr)precargarImagenBoletaPOS(qr);
  }
 };
 const programar=()=>{
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(preparar,{timeout:900});
  else window.setTimeout(preparar,150);
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',programar,{once:true});
 else programar();
 document.addEventListener('change',e=>{
  if(e.target?.name==='metodoPagoPro')programar();
 });
})();

function obtenerPedido(){try{return JSON.parse(localStorage.getItem('ultimoPedido')||'null')}catch(_){return null}}
function actualizarVista(p, contenidoPreparado=null){
 const previo=document.getElementById('ticket');
 if(!previo)return;
 previo.className='ticket-vista-supermercado';
 previo.innerHTML='<style>'+estilo+'</style><div class="boleta-supermercado">'+(contenidoPreparado===null?contenido(p):contenidoPreparado)+'</div>';
 previo.style.display='block';
}
window.vistaPreviaBoletaSupermercado=function(){
 let p=obtenerPedido();
 // Vista preliminar, sin guardar aún un pedido ni duplicar registros
 if(new URLSearchParams(location.search).get('desde')==='escaner'){
   try{const list=JSON.parse(sessionStorage.getItem('maitePagoEscaneadoV1')||'[]');
     if(Array.isArray(list)&&list.length){p={numero:'VISTA PREVIA',fechaCreacion:Date.now(),items:list,
       cliente:document.getElementById('cliente')?.value||'',dniCliente:document.getElementById('dniCliente')?.value||'',
       telefonoCliente:document.getElementById('telefonoCliente')?.value||'',direccionCliente:document.getElementById('direccionCliente')?.value||'',
       mensajePedido:document.getElementById('mensajePedido')?.value||'',metodoPago:document.querySelector('[name="metodoPagoPro"]:checked')?.value||'Efectivo'};}
   }catch(_){/* opcional */}
 } else {
   try{const x=JSON.parse(localStorage.getItem('productoActualPedido')||'null');
     if(x){p={numero:'VISTA PREVIA',fechaCreacion:Date.now(),producto:x.nombre,codigo:x.codigo,precio:x.precio,cantidad:1,
       cliente:document.getElementById('cliente')?.value||'',dniCliente:document.getElementById('dniCliente')?.value||'',
       telefonoCliente:document.getElementById('telefonoCliente')?.value||'',direccionCliente:document.getElementById('direccionCliente')?.value||'',
       mensajePedido:document.getElementById('mensajePedido')?.value||'',metodoPago:document.querySelector('[name="metodoPagoPro"]:checked')?.value||'Efectivo'};}
   }catch(_){/* opcional */}
 }
 if(!p){alert('Selecciona primero un producto para ver su boleta.');return;}
 actualizarVista(p);
 document.getElementById('ticket')?.scrollIntoView({behavior:'smooth',block:'start'});
};
// Impresión A4 para PC/PDF, o papel continuo de 80 mm para impresoras térmicas.
// Ambas opciones utilizan el mismo HTML de la vista previa.
window.mostrarVistaBoletaHistorica=function(p){ if(p) actualizarVista(p); };
window.mostrarBoletaSupermercado=function(modo='termica', pedidoElegido=null, ventanaPreparada=null){
 const p=pedidoElegido||obtenerPedido();
 if(!p){if(ventanaPreparada&&!ventanaPreparada.closed)ventanaPreparada.close();alert('Primero selecciona productos para generar la boleta.');return;}
 const termica=(modo==='termica');
 // Abrir la ventana en el mismo gesto del usuario; en móviles evita que
 // el navegador retrase o bloquee la impresión después de una operación async.
 const v=(ventanaPreparada&&!ventanaPreparada.closed)?ventanaPreparada:window.open('','_blank','width=560,height=850');
 if(!v){alert('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes e inténtalo nuevamente.');return;}
 const html=contenido(p);
 const recursosListos=precargarRecursosBoletaPOS(p);
 // En PC el papel predeterminado es A4 para que un ticket corto no se reparta en hojas.
 // Para térmica se fija el tamaño del rollo a la altura real del contenido.
 const cssPagina = termica
  ? '@page{size:80mm 200mm;margin:0}'
  : '@page{size:A4 portrait;margin:12mm}';
 // Se quita el @page de 80 mm del estilo compartido: entraba en conflicto con A4.
 const estiloVentana=estilo.replace('@page{size:80mm auto;margin:0}', '')
  .replace('@media print{html,body{margin:0!important;padding:0!important;background:#fff!important;width:80mm!important}.boleta-supermercado{margin:0!important;width:80mm!important;max-width:80mm!important;box-shadow:none!important}.boleta-supermercado .item{break-inside:avoid!important}}','');
 const estiloTermica = termica ? `
  /* Impresora de recibos: ancho físico fijo, sin transform ni scale */
  @media screen,print {
    html,body{width:80mm!important;min-width:80mm!important;max-width:80mm!important;height:auto!important;overflow:visible!important;margin:0!important;padding:0!important}
    #hoja-impresion{width:80mm!important;min-width:80mm!important;max-width:80mm!important;margin:0!important;padding:0!important;transform:none!important;zoom:1!important}
    #hoja-impresion .boleta-supermercado{width:80mm!important;min-width:80mm!important;max-width:80mm!important;padding:3mm 4mm!important;margin:0!important;font-size:13px!important;transform:none!important;zoom:1!important}
    #hoja-impresion .nombre-tienda{font-size:21px!important}
    #hoja-impresion .tipo{font-size:15px!important}
    #hoja-impresion .datos-ticket .dato,#hoja-impresion .linea-producto,#hoja-impresion .resumen{font-size:13px!important}
    #hoja-impresion .producto{font-size:14px!important}
    #hoja-impresion .total{font-size:14px!important}
  }
  @media print {
    html,body{print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}
    #hoja-impresion .boleta-supermercado .item{break-inside:avoid!important;page-break-inside:avoid!important}
  }` : '';
 const estiloA4 = termica ? '' : `
  /* Vista para hoja A4: vertical y a tamaño legible, no miniaturizada. */
  @media screen, print {
   #hoja-impresion {width:120mm!important;max-width:120mm!important;margin:0 auto!important}
   #hoja-impresion .boleta-supermercado {width:120mm!important;max-width:120mm!important;padding:8mm!important;font-size:16px!important;line-height:1.45!important}
   #hoja-impresion .nombre-tienda{font-size:28px!important}
   #hoja-impresion .logo-ticket{max-width:21mm!important;max-height:21mm!important}
   #hoja-impresion .contacto,#hoja-impresion .subtipo,#hoja-impresion .codigo,#hoja-impresion .titulos,#hoja-impresion .pie{font-size:14px!important}
   #hoja-impresion .tipo{font-size:20px!important}
   #hoja-impresion .datos-ticket .dato,#hoja-impresion .linea-producto,#hoja-impresion .resumen{font-size:16px!important}
   #hoja-impresion .producto{font-size:17px!important}
   #hoja-impresion .total{font-size:19px!important}
   #hoja-impresion .pie strong{font-size:16px!important}
   #hoja-impresion .pie small{font-size:11px!important}
  }
  @media print {
   html,body{width:auto!important;max-width:none!important;margin:0!important;padding:0!important;overflow:visible!important}
   #hoja-impresion{break-inside:auto!important;page-break-inside:auto!important}
   .boleta-supermercado{break-inside:auto!important;page-break-inside:auto!important}
   .boleta-supermercado .item{break-inside:avoid!important}
  }`;
 v.document.open();
 v.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nota de venta - ${escapeHtml(numeroNotaVenta(p))}</title><style>${estiloVentana}
 ${cssPagina}
 html,body{background:#fff!important;margin:0!important;padding:0!important}
 #hoja-impresion{width:80mm;max-width:100%;margin:0 auto;display:block}
 #hoja-impresion .boleta-supermercado{width:80mm!important;max-width:80mm!important;margin:0 auto!important;box-shadow:none!important}
 ${estiloA4}
 ${estiloTermica}
 </style></head><body><div id="hoja-impresion"><main class="boleta-supermercado">${html}</main></div></body></html>`);
 v.document.close();
 const imprimir=async()=>{
  try{
   const imagenes=Array.from(v.document.images);
   const decodificaciones=imagenes.map(img=>{
    if(img.complete&&img.naturalWidth>0)return Promise.resolve();
    if(typeof img.decode==='function')return img.decode().catch(()=>{});
    return new Promise(resolve=>{
     let fin=false;
     const terminar=()=>{if(fin)return;fin=true;img.removeEventListener('load',terminar);img.removeEventListener('error',terminar);resolve();};
     img.addEventListener('load',terminar,{once:true});
     img.addEventListener('error',terminar,{once:true});
     setTimeout(terminar,650);
    });
   });
   if(imagenes.length)await Promise.race([
    Promise.all([recursosListos,...decodificaciones]),
    new Promise(resolve=>setTimeout(resolve,850))
   ]);
  }catch(_){}
  const recibo=v.document.querySelector('.boleta-supermercado');
  if(!recibo)return;
  if(termica){
   const altoMm=Math.max(100,Math.ceil((recibo.scrollHeight/96*25.4)+12));
   const regla=v.document.createElement('style');
   regla.textContent='@page{size:80mm '+altoMm+'mm;margin:0}';
   v.document.head.appendChild(regla);
  }
  const lanzar=()=>{
   if(v.closed)return;
   v.focus();v.print();
   if(typeof window.mostrarDialogoFinVenta==='function')window.mostrarDialogoFinVenta();
   const actualizar=()=>actualizarVista(p,html);
   if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(actualizar,{timeout:700});
   else window.setTimeout(actualizar,0);
  };
  if(typeof v.requestAnimationFrame==='function')v.requestAnimationFrame(lanzar);
  else window.setTimeout(lanzar,0);
 };

 // No esperamos el evento load completo: podía quedar pendiente por imágenes
 // lentas y retrasar la impresión en teléfonos.
 if(typeof v.requestAnimationFrame==='function')v.requestAnimationFrame(imprimir);
 else window.setTimeout(imprimir,0);
};

// Generador PDF vectorial: no depende de html2canvas ni de capturar elementos
// ocultos. Esto evita que la descarga produzca páginas blancas.
function pdfNumero(n){return (Math.round(Number(n)*100)/100).toFixed(2).replace(/\.00$/,'');}
const pdfColoresCache=new WeakMap();
function pdfColor(rgb){
 let valor=pdfColoresCache.get(rgb);
 if(!valor){valor=rgb.map(v=>(v/255).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')).join(' ');pdfColoresCache.set(rgb,valor);}
 return valor;
}
const pdfEspeciales={'€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,'ˆ':0x88,'‰':0x89,'Š':0x8a,'‹':0x8b,'Œ':0x8c,'Ž':0x8e,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,'–':0x96,'—':0x97,'˜':0x98,'™':0x99,'š':0x9a,'›':0x9b,'œ':0x9c,'ž':0x9e,'Ÿ':0x9f};
const pdfHexCache=new Map();
const pdfMedirCache=new Map();
const pdfEnvolverCache=new Map();
function guardarCachePDF(cache,clave,valor,maximo=900){
 if(cache.size>=maximo)cache.delete(cache.keys().next().value);
 cache.set(clave,valor);
 return valor;
}
function pdfHex(texto){
 const original=String(texto??'');
 if(pdfHexCache.has(original))return pdfHexCache.get(original);
 let out='';
 for(const ch of String(texto??'')){
  const cp=ch.codePointAt(0);
  let b=pdfEspeciales[ch]??(cp<=255?cp:63);
  out+=b.toString(16).padStart(2,'0');
 }
 return guardarCachePDF(pdfHexCache,original,'<'+out.toUpperCase()+'>');
}
function pdfMedir(texto,tamano){
 const original=String(texto??'');
 const clave=String(tamano)+'|'+original;
 if(pdfMedirCache.has(clave))return pdfMedirCache.get(clave);
 let unidades=0;
 for(const c of original){
  if(' il.,:;!|\'`'.includes(c))unidades+=.25;
  else if('mwMW@%&'.includes(c))unidades+=.82;
  else if('ABCDEFGHKNOPQRSTUVXYZ'.includes(c))unidades+=.64;
  else unidades+=.51;
 }
 return guardarCachePDF(pdfMedirCache,clave,unidades*tamano);
}
function pdfAjustar(texto,maximo,tamano,minimo=7){
 let size=tamano;
 while(size>minimo&&pdfMedir(texto,size)>maximo)size-=.5;
 return size;
}
function pdfEnvolver(texto,maxChars=38,maxLineas=3){
 const original=String(texto??'').replace(/\s+/g,' ').trim();
 const clave=maxChars+'|'+maxLineas+'|'+original;
 if(pdfEnvolverCache.has(clave))return pdfEnvolverCache.get(clave);
 const palabras=original.split(' ').filter(Boolean);
 if(!palabras.length)return guardarCachePDF(pdfEnvolverCache,clave,['—']);
 const lineas=[];let linea='';
 for(let palabra of palabras){
  while(palabra.length>maxChars){
   const parte=palabra.slice(0,maxChars);palabra=palabra.slice(maxChars);
   if(linea){lineas.push(linea);linea='';}
   lineas.push(parte);
   if(lineas.length>=maxLineas)break;
  }
  if(lineas.length>=maxLineas)break;
  const prueba=linea?linea+' '+palabra:palabra;
  if(prueba.length>maxChars&&linea){lineas.push(linea);linea=palabra;}
  else linea=prueba;
 }
 if(linea&&lineas.length<maxLineas)lineas.push(linea);
 const textoCompleto=palabras.join(' ');
 if(lineas.join(' ').length<textoCompleto.length&&lineas.length){
  let ultima=lineas[lineas.length-1];
  lineas[lineas.length-1]=ultima.slice(0,Math.max(1,maxChars-3))+'...';
 }
 return guardarCachePDF(pdfEnvolverCache,clave,lineas.length?lineas:['—']);
}
function crearPDFNotaVentaVectorial(p){
 const W=595.28,H=841.89;
 const colores={navy:[24,50,75],gold:[240,179,35],ink:[30,41,59],muted:[100,116,139],line:[216,224,232],light:[248,250,252],white:[255,255,255]};
 const paginas=[];let comandos=[];
 const n=pdfNumero;
 function rect(x,top,w,h,fill,stroke=null,lineWidth=.7){
  const y=H-top-h;
  if(fill&&stroke)comandos.push(`q ${pdfColor(fill)} rg ${pdfColor(stroke)} RG ${n(lineWidth)} w ${n(x)} ${n(y)} ${n(w)} ${n(h)} re B Q`);
  else if(fill)comandos.push(`q ${pdfColor(fill)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f Q`);
  else if(stroke)comandos.push(`q ${pdfColor(stroke)} RG ${n(lineWidth)} w ${n(x)} ${n(y)} ${n(w)} ${n(h)} re S Q`);
 }
 function linea(x1,top1,x2,top2,color=colores.line,grosor=.7){
  comandos.push(`q ${pdfColor(color)} RG ${n(grosor)} w ${n(x1)} ${n(H-top1)} m ${n(x2)} ${n(H-top2)} l S Q`);
 }
 function texto(valor,x,top,size=9,bold=false,color=colores.ink,align='left'){
  const s=String(valor??'');let xx=x;const width=pdfMedir(s,size);
  if(align==='right')xx-=width;else if(align==='center')xx-=width/2;
  comandos.push(`BT /${bold?'F2':'F1'} ${n(size)} Tf ${pdfColor(color)} rg 1 0 0 1 ${n(xx)} ${n(H-top)} Tm ${pdfHex(s)} Tj ET`);
 }
 function textoAjustado(valor,x,top,maxWidth,size=9,bold=false,color=colores.ink){
  const s=String(valor??'');const fitted=pdfAjustar(s,maxWidth,size,6.5);texto(s,x,top,fitted,bold,color);
 }
 function centrar(valor,centro,top,size=9,bold=false,color=colores.ink){texto(valor,centro,top,size,bold,color,'center');}
 const tienda=String(localStorage.getItem('nombreTienda')||'MI TIENDA');
 const tel=String(localStorage.getItem('contactoTienda')||'').trim();
 const numero=numeroNotaVenta(p)||'—';
 const fecha=p.fechaCreacion?new Date(p.fechaCreacion):new Date();
 const fechaTexto=Number.isNaN(fecha.getTime())?new Date().toLocaleString('es-PE'):fecha.toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'});
 const items=productos(p);
 if(!items.length)throw new Error('La nota de venta no contiene productos.');
 const total=items.reduce((s,x)=>s+x.cantidad*x.precio,0);
 const unidades=items.reduce((s,x)=>s+x.cantidad,0);
 const metodo=String(p.metodoPago||document.querySelector('input[name="metodoPagoPro"]:checked')?.value||'No especificado');
 const observacion=String(p.mensajePedido||'').trim()||'Productos y cantidades correspondientes a esta venta.';
 const cliente=String(p.cliente||'Público general');
 const documento=String(p.dniCliente||'—');
 const telefono=String(p.telefonoCliente||'—');
 const direccion=String(p.direccionCliente||'—');
 function tituloTabla(top){
  rect(40,top,515,27,colores.navy);
  texto('N°',54,top+17,8,true,colores.white);
  texto('DESCRIPCIÓN',76,top+17,8,true,colores.white);
  centrar('CANT.',306,top+17,8,true,colores.white);
  texto('P. UNITARIO',414,top+17,8,true,colores.white,'right');
  texto('IMPORTE',544,top+17,8,true,colores.white,'right');
 }
 function cabecera(pagina){
  if(pagina===1){
   texto('PUNTO DE VENTA',40,43,8,true,colores.muted);
   const nombre=pdfEnvolver(tienda,25,2);
   nombre.forEach((l,i)=>texto(l,40,70+i*22,19,true,colores.navy));
   if(tel)textoAjustado('Teléfono: '+tel,40,119,260,9,false,colores.muted);
   rect(365,36,190,96,colores.light,colores.navy,1);
   rect(365,36,190,5,colores.gold);
   centrar('DOCUMENTO DE VENTA',460,57,7.5,true,colores.muted);
   centrar('NOTA DE VENTA',460,80,15,true,colores.navy);
   centrar(numero,460,101,13,true,colores.navy);
   centrar('Fecha de emisión: '+fechaTexto,460,119,7.5,false,colores.muted);
   rect(40,145,515,4,colores.gold);
   rect(40,168,16,16,colores.gold);
   centrar('01',48,179,7,true,colores.navy);
   texto('DATOS DEL CLIENTE',64,180,10,true,colores.navy);
   rect(40,190,515,69,colores.light,colores.line,.8);
   texto('CLIENTE',51,207,7,true,colores.muted);
   textoAjustado(cliente,51,222,490,10,true,colores.ink);
   texto('DOCUMENTO',51,241,6.8,true,colores.muted);
   textoAjustado(documento,51,253,120,8.5,true,colores.ink);
   texto('TELÉFONO',218,241,6.8,true,colores.muted);
   textoAjustado(telefono,218,253,125,8.5,true,colores.ink);
   texto('DIRECCIÓN',382,241,6.8,true,colores.muted);
   textoAjustado(direccion,382,253,160,8.5,true,colores.ink);
   rect(40,278,16,16,colores.gold);
   centrar('02',48,289,7,true,colores.navy);
   texto('DETALLE DE PRODUCTOS',64,290,10,true,colores.navy);
   tituloTabla(301);
   return 328;
  }
  texto(tienda,40,43,11,true,colores.navy);
  texto('NOTA DE VENTA '+numero,555,43,10,true,colores.navy,'right');
  texto('Continuación del detalle · '+fechaTexto,40,61,8,false,colores.muted);
  linea(40,76,555,76,colores.gold,2);
  texto('DETALLE DE PRODUCTOS',40,99,10,true,colores.navy);
  tituloTabla(111);
  return 138;
 }
 function filaTabla(item,numeroFila,top,alternada,nombre,codigo,alto){
  rect(40,top,515,alto,alternada?colores.light:colores.white);
  linea(40,top+alto,555,top+alto,colores.line,.55);
  centrar(String(numeroFila).padStart(2,'0'),54,top+18,8,false,colores.muted);
  nombre.forEach((l,i)=>texto(l,76,top+15+i*11,9.2,true,colores.navy));
  codigo.forEach((l,i)=>texto(l,76,top+15+nombre.length*11+i*9,7.2,false,colores.muted));
  centrar(String(item.cantidad),306,top+18,9,true,colores.ink);
  texto(soles(item.precio),414,top+18,8.5,false,colores.ink,'right');
  texto(soles(item.cantidad*item.precio),544,top+18,8.5,true,colores.ink,'right');
  return top+alto;
 }
 function paginaNueva(){
  paginas.push(comandos.join('\n')+'\n');
  comandos=[];
  return cabecera(paginas.length+1);
 }
 let cursor=cabecera(1);
 // Preparar saltos de línea una sola vez por producto: reduce trabajo en móviles
 // y conserva exactamente las mismas líneas, tamaños y posiciones del PDF.
 const filasPreparadas=items.map(item=>{
  const lineasNombre=pdfEnvolver(item.nombre,38,3);
  const lineasCodigo=item.codigo?pdfEnvolver('Código: '+item.codigo,42,2):[];
  return {item,lineasNombre,lineasCodigo,alto:Math.max(32,12+lineasNombre.length*11+lineasCodigo.length*9)};
 });
 filasPreparadas.forEach((fila,i)=>{
  if(cursor+fila.alto>620)cursor=paginaNueva();
  cursor=filaTabla(fila.item,i+1,cursor,i%2===1,fila.lineasNombre,fila.lineasCodigo,fila.alto);
 });
 // Resumen, forma de pago y pie quedan juntos en la última página.
 let resumenY=cursor+15;
 if(resumenY+145>805){cursor=paginaNueva();resumenY=cursor+15;}
 rect(40,resumenY,295,65,colores.light,colores.line,.8);
 rect(40,resumenY,3,65,colores.gold);
 texto('OBSERVACIONES',53,resumenY+17,7.5,true,colores.navy);
 pdfEnvolver(observacion,57,3).forEach((l,i)=>texto(l,53,resumenY+33+i*11,8,false,colores.muted));
 rect(345,resumenY,210,65,colores.white,colores.line,.8);
 texto('UNIDADES',357,resumenY+18,8,false,colores.muted);
 texto(String(unidades),543,resumenY+18,9,true,colores.ink,'right');
 rect(345,resumenY+29,210,36,colores.navy);
 texto('TOTAL A PAGAR',357,resumenY+51,8,true,colores.white);
 texto(soles(total),543,resumenY+53,15,true,colores.gold,'right');
 const pagoY=resumenY+76;
 rect(40,pagoY,515,35,colores.light,colores.line,.8);
 texto('MEDIO DE PAGO',53,pagoY+14,7,true,colores.muted);
 textoAjustado(metodo,53,pagoY+27,480,9,true,colores.navy);
 const pieY=pagoY+52;
 linea(40,pieY-10,555,pieY-10,colores.navy,1);
 textoAjustado(localStorage.getItem('mensajeTicket')||'Gracias por su preferencia.',40,pieY+5,330,8.5,true,colores.navy);
 texto('Conserve esta nota como constancia de su compra.',40,pieY+18,7.5,false,colores.muted);
 texto('Nota de venta. No es comprobante electrónico SUNAT.',555,pieY+18,7,false,colores.muted,'right');
 texto('Página '+(paginas.length+1),555,824,7,false,colores.muted,'right');
 paginas.push(comandos.join('\n')+'\n');

 const objetos=[];
 objetos[1]='<< /Type /Catalog /Pages 2 0 R >>';
 objetos[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
 objetos[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
 const referencias=[];
 paginas.forEach((stream,i)=>{
  const contenidoId=5+i*2;
  const paginaId=contenidoId+1;
  objetos[contenidoId]=`<< /Length ${stream.length} >>\nstream\n${stream}endstream`;
  objetos[paginaId]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contenidoId} 0 R >>`;
  referencias.push(`${paginaId} 0 R`);
 });
 objetos[2]=`<< /Type /Pages /Kids [${referencias.join(' ')}] /Count ${paginas.length} >>`;
 const partes=['%PDF-1.4\n'];
 let longitud=partes[0].length;
 const offsets=[0];
 for(let id=1;id<objetos.length;id++){
  const pieza=`${id} 0 obj\n${objetos[id]}\nendobj\n`;
  offsets[id]=longitud;
  partes.push(pieza);
  longitud+=pieza.length;
 }
 const inicioXref=longitud;
 const referenciasXref=[`xref\n0 ${objetos.length}\n0000000000 65535 f \n`];
 for(let id=1;id<objetos.length;id++)referenciasXref.push(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
 referenciasXref.push(`trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF`);
 partes.push(referenciasXref.join(''));
 return new Blob(partes,{type:'application/pdf'});
}

function nombreArchivoNotaVentaPDF(p){
 const tienda=String(localStorage.getItem('nombreTienda')||'Tienda')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'');
 const numero=String(numeroNotaVenta(p)||'B-000000').replace(/[^a-z0-9-]/gi,'-');
 return `${tienda||'Tienda'}-Nota-de-venta-${numero}.pdf`;
}
function descargarPDFNotaVentaPOS(blob,nombre){
 const url=URL.createObjectURL(blob);
 const enlace=document.createElement('a');
 enlace.href=url;enlace.download=nombre;enlace.style.display='none';
 document.body.appendChild(enlace);enlace.click();enlace.remove();
 // Algunos navegadores móviles tardan más en iniciar la lectura del Blob.
 // Mantener viva la URL evita que la descarga quede esperando o se interrumpa.
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
let clavePDFPreparadoPOS='';
let blobPDFPreparadoPOS=null;
function clavePDFNotaVentaPOS(p){
 const metodo=p.metodoPago||document.querySelector('input[name="metodoPagoPro"]:checked')?.value||'No especificado';
 const datos=JSON.stringify({
  id:p.identificadorUnicoPOS||p.numeroNotaVenta||p.numero||p.fechaCreacion,
  fecha:p.fechaCreacion,items:productos(p),cliente:p.cliente,dni:p.dniCliente,
  telefono:p.telefonoCliente,direccion:p.direccionCliente,mensaje:p.mensajePedido,metodo,
  tienda:localStorage.getItem('nombreTienda')||'MI TIENDA',
  telefonoTienda:localStorage.getItem('contactoTienda')||'',
  cierre:localStorage.getItem('mensajeTicket')||''
 });
 let hash=2166136261;
 for(let i=0;i<datos.length;i++){hash^=datos.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return (hash>>>0)+'-'+datos.length;
}
function prepararPDFNotaVentaPOS(p){
 if(!p)throw new Error('Primero genera la nota de venta.');
 const clave=clavePDFNotaVentaPOS(p);
 if(clave===clavePDFPreparadoPOS&&blobPDFPreparadoPOS)return blobPDFPreparadoPOS;
 // La generación se puede adelantar después de registrar la venta. Si el usuario
 // pulsa antes, se genera aquí de forma síncrona para conservar la descarga directa.
 const blob=crearPDFNotaVentaVectorial(p);
 clavePDFPreparadoPOS=clave;
 blobPDFPreparadoPOS=blob;
 return blob;
}
window.prepararPDFNotaVentaPOS=prepararPDFNotaVentaPOS;
window.mostrarPDFNotaVentaFerreteria=function(pedidoElegido=null){
 const p=pedidoElegido||obtenerPedido();
 if(!p){alert('Primero genera la nota de venta.');return;}
 try{
  const pdf=prepararPDFNotaVentaPOS(p);
  descargarPDFNotaVentaPOS(pdf,nombreArchivoNotaVentaPDF(p));
  if(typeof window.mostrarDialogoFinVenta==='function')window.mostrarDialogoFinVenta();
 }catch(error){
  console.error('Error al descargar la nota de venta en PDF:',error);
  alert(error&&error.message?error.message:'No se pudo descargar el PDF. Inténtalo nuevamente.');
 }
};

// Enfoque suave exclusivo de la imagen del botón PC.
// Mantiene la resolución, las dimensiones y el tamaño físico de la boleta.
// Primero conserva el ajuste tonal suave existente y luego aplica una máscara
// de enfoque de baja intensidad (radio de 1 píxel) solo en los bordes.
// No cambia la fuente, el tamaño de letra ni aplica negrita.
async function mejorarNitidezSuaveSoloPC(blobOriginal){
 const urlOriginal = URL.createObjectURL(blobOriginal);
 try{
  const imagen = new Image();
  imagen.decoding = 'async';
  imagen.src = urlOriginal;
  if(typeof imagen.decode === 'function'){
   await imagen.decode();
  }else{
   await new Promise((resolve,reject)=>{
    imagen.onload = resolve;
    imagen.onerror = ()=>reject(new Error('No se pudo procesar la imagen de la boleta.'));
   });
  }
  const lienzo = document.createElement('canvas');
  lienzo.width = imagen.naturalWidth;
  lienzo.height = imagen.naturalHeight;
  const contexto = lienzo.getContext('2d', {willReadFrequently:true});
  if(!contexto)throw new Error('No se pudo mejorar la nitidez de la boleta.');
  contexto.fillStyle = '#fff';
  contexto.fillRect(0,0,lienzo.width,lienzo.height);
  contexto.drawImage(imagen,0,0,lienzo.width,lienzo.height);

  const ancho = lienzo.width;
  const alto = lienzo.height;
  const pixeles = contexto.getImageData(0,0,ancho,alto);
  const datos = pixeles.data;
  const tonos = new Uint8ClampedArray(ancho * alto);

  // Mantiene el realce tonal moderado de la versión anterior.
  const gamma = 1.12;
  for(let p=0, i=0; p<tonos.length; p++, i+=4){
   const luminancia = 0.2126*datos[i] + 0.7152*datos[i+1] + 0.0722*datos[i+2];
   tonos[p] = Math.round(255 * Math.pow(luminancia / 255, gamma));
  }

  // Máscara de enfoque gaussiana 3x3, intensidad baja.
  // Al trabajar sobre luminancia no introduce halos de color ni altera el tamaño.
  const intensidad = 0.32;
  for(let y=0; y<alto; y++){
   const y0 = Math.max(0,y-1), y1 = y, y2 = Math.min(alto-1,y+1);
   for(let x=0; x<ancho; x++){
    const x0 = Math.max(0,x-1), x1 = x, x2 = Math.min(ancho-1,x+1);
    const centro = tonos[y1*ancho+x1];
    // Kernel gaussiano: 1 2 1 / 2 4 2 / 1 2 1.
    const suavizado = (
      tonos[y0*ancho+x0] + 2*tonos[y0*ancho+x1] + tonos[y0*ancho+x2] +
      2*tonos[y1*ancho+x0] + 4*centro + 2*tonos[y1*ancho+x2] +
      tonos[y2*ancho+x0] + 2*tonos[y2*ancho+x1] + tonos[y2*ancho+x2]
    ) / 16;
    const detalle = centro - suavizado;
    // Evita amplificar ruido y conserva intactos blancos y negros puros.
    let resultado = centro;
    if(Math.abs(detalle) >= 2 && centro > 3 && centro < 252){
     resultado = Math.max(0,Math.min(255,Math.round(centro + detalle*intensidad)));
    }
    const i = (y*ancho+x)*4;
    datos[i] = resultado;
    datos[i+1] = resultado;
    datos[i+2] = resultado;
    datos[i+3] = 255;
   }
  }
  contexto.putImageData(pixeles,0,0);
  return await new Promise((resolve,reject)=>{
   lienzo.toBlob(blob=>blob?resolve(blob):reject(new Error('No se pudo generar la imagen nítida para imprimir.')),'image/png');
  });
 }finally{
  URL.revokeObjectURL(urlOriginal);
 }
}

// Impresión exclusiva del botón PC en pedidos.html.
// Usa texto vectorial SVG con el mismo tamaño y composición de la boleta de 576 px,
// a 72 mm imprimibles (rollo físico de 80 mm). Phone y PDF conservan sus rutas actuales.
window.imprimirBoletaPC80 = async function(pedidoElegido = null, ventanaPreparada = null){
 const pedido=pedidoElegido||obtenerPedido();
 if(!pedido){
  if(ventanaPreparada&&!ventanaPreparada.closed)ventanaPreparada.close();
  alert('Primero genera una venta para crear la boleta.');
  return;
 }
 const ventana=(ventanaPreparada&&!ventanaPreparada.closed)
  ?ventanaPreparada
  :window.open('','_blank','width=480,height=720');
 if(!ventana){
  alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo nuevamente.');
  return;
 }
 try{
  if(typeof window.generarSVGTicketVectorialPOS!=='function'){
   throw new Error('No se encontró el generador vectorial de la boleta para PC.');
  }
  const resultado=await window.generarSVGTicketVectorialPOS(pedido);
  if(!resultado||!resultado.svg||!resultado.altoMm)throw new Error('No se pudo preparar la boleta vectorial.');
  const altoPaginaMm=Math.max(50,Math.ceil(resultado.altoMm+1));
  ventana.document.open();
  ventana.document.write(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nota de venta - impresión PC</title>
<style>
@page{size:72mm ${altoPaginaMm}mm;margin:0}
html,body{width:72mm!important;min-width:72mm!important;max-width:72mm!important;margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important}
body{display:block!important;text-align:left!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
#boleta-pc80{display:block!important;position:static!important;float:none!important;width:72mm!important;min-width:72mm!important;max-width:72mm!important;height:${resultado.altoMm}mm!important;margin:0!important;padding:0!important;border:0!important;transform:none!important;zoom:1!important;overflow:visible!important}
@media print{
 html,body{width:72mm!important;min-width:72mm!important;max-width:72mm!important;margin:0!important;padding:0!important}
 #boleta-pc80{width:72mm!important;min-width:72mm!important;max-width:72mm!important;height:${resultado.altoMm}mm!important;margin:0!important;padding:0!important;break-inside:avoid!important;page-break-inside:avoid!important}
}
</style>
</head>
<body>${resultado.svg.replace('<svg ','<svg id="boleta-pc80" ')}</body>
</html>`);
  ventana.document.close();
  const lanzarImpresion=async()=>{
   if(ventana.closed)return;
   try{if(ventana.document.fonts&&ventana.document.fonts.ready)await ventana.document.fonts.ready;}catch(_){}
   if(ventana.closed)return;
   ventana.focus();
   ventana.print();
   if(typeof window.mostrarDialogoFinVenta==='function')window.mostrarDialogoFinVenta();
   if(typeof actualizarVista==='function')actualizarVista(pedido);
  };
  if(typeof ventana.requestAnimationFrame==='function')ventana.requestAnimationFrame(()=>ventana.requestAnimationFrame(lanzarImpresion));
  else window.setTimeout(lanzarImpresion,80);
 }catch(error){
  console.error('Error en impresión vectorial PC de 80 mm:',error);
  if(!ventana.closed)ventana.close();
  alert(error&&error.message?error.message:'No se pudo preparar la boleta vectorial para imprimir en PC.');
 }
};

})();
