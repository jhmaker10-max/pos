
async function cargarLogoPWADesdeFirebase(){
 try{
   if(typeof cloudDB==="undefined") return;

   const doc = await cloudDB.collection("configuracion").doc("tienda").get();

   if(doc.exists && doc.data().logoPWA){
      const img=document.getElementById("logoPWAVista");
      if(img){
        img.src=doc.data().logoPWA;
        img.style.display="block";
      }
   }
 }catch(e){
   console.log("Logo PWA Firebase:",e);
 }
}


async function cargarLogoPWAFirebase(){
 try{
   const doc = await cloudDB.collection("configuracion").doc("tienda").get();
   if(doc.exists){
     const datos=doc.data();
     const vista=document.getElementById("logoPWAVista");
     if(datos.logoPWA && vista){
        vista.src=datos.logoPWA;
        vista.style.display="block";
        localStorage.setItem("logoPWA", datos.logoPWA);
     }
   }
 }catch(e){
   console.error("Error leyendo logo PWA Firebase",e);
 }
}
window.addEventListener("load",()=>{
 setTimeout(cargarLogoPWAFirebase,800);
});
// Logo específico para instalación PWA
let logoPWA="";
window.addEventListener("load",()=>{
 const input=document.getElementById("logoPWAInput");
 const vista=document.getElementById("logoPWAVista");

 if(input){
   input.addEventListener("change",function(){
     const file=this.files[0];
     if(!file) return;

     const reader=new FileReader();
     reader.onload=function(e){
       logoPWA=e.target.result;
       if(vista){
          vista.src=logoPWA;
          vista.style.display="block";
       }
       localStorage.setItem("logoPWA",logoPWA);
       actualizarManifestPWA(logoPWA);
     };
     reader.readAsDataURL(file);

     if(typeof subirLogoPWAFirebase === "function"){
        subirLogoPWAFirebase(file).then(url=>{
          if(vista){
            vista.src=url;
          }
        });
     }
   });
 }

 const guardado=localStorage.getItem("logoPWA");
 if(guardado && vista){
    vista.src=guardado;
    vista.style.display="block";
 }
});

function actualizarManifestPWA(icon){
 if(!icon) return;

 // Guardar el logo elegido como icono real de la PWA
 localStorage.setItem("logoPWA",icon);
 localStorage.setItem("iconoPWA",icon);

 // Actualizar inmediatamente el manifest que usa el navegador al instalar
 if(typeof actualizarManifestDesdeFirebase === "function"){
   actualizarManifestDesdeFirebase();
 }
}

// Si ya existe un Logo PWA guardado, volver a aplicarlo al abrir la tienda.
// Esto evita que el navegador se quede usando icon-tienda.png del manifest fijo.
window.addEventListener("load",()=>{
 const iconoGuardado=localStorage.getItem("logoPWA");
 if(iconoGuardado){
   actualizarManifestPWA(iconoGuardado);
 }
});

// Actualiza el icono usado al instalar la tienda en el celular
function actualizarIconoTienda(){
 let logo = localStorage.getItem("logoTienda") || localStorage.getItem("logoTiendaURL");
 let icon = document.getElementById("iconoTiendaApple");
 if(logo && icon) icon.href = logo;
}
window.addEventListener("load", actualizarIconoTienda);


let logoTienda="";
let imagenProducto="";
let productoEditando=null;

// Al volver del escáner, recuperar el formulario y abrir Productos (no Resumen).
window.addEventListener("load",()=>{
 const c=document.getElementById("codigoProducto");
 const esc=localStorage.getItem("codigoEscaneadoProducto");
 if(!c || (!esc && sessionStorage.getItem("regresoEscanerProducto")!=="1")) return;
 let borrador=null;
 try { borrador=JSON.parse(sessionStorage.getItem("borradorProductoAntesEscaneo")||"null"); } catch(_) {}
 if(borrador){
  for(const id of ["nombreProducto","precioProducto","stockProducto","unidadProducto","categoriaProducto"]){
   const campo=document.getElementById(id);
   if(campo && Object.prototype.hasOwnProperty.call(borrador.campos||{},id)) campo.value=borrador.campos[id];
  }
  if(borrador.editando!==null && borrador.editando!==undefined){
   productoEditando=borrador.editando;
   const btn=document.getElementById("guardarProductoBtn");
   if(btn) btn.textContent="GUARDAR CAMBIOS";
   const cancelar=document.getElementById("cancelarEdicionBtn");
   if(cancelar) cancelar.hidden=false;
  }
  if(borrador.imagen){
   imagenProducto=borrador.imagen;
   const vista=document.getElementById("productoVista");
   if(vista) vista.src=borrador.imagen;
  }
  const stock=document.getElementById("stockProducto");
  if(stock && borrador.stockOriginal!==null) stock.dataset.stockOriginal=borrador.stockOriginal;
 }
 if(esc) c.value=esc;
 localStorage.removeItem("codigoEscaneadoProducto");
 sessionStorage.removeItem("regresoEscanerProducto");
 sessionStorage.removeItem("borradorProductoAntesEscaneo");
 if(typeof mostrarApartadoAdmin==="function") mostrarApartadoAdmin("panelProductos");
});

/* Comprime imágenes antes de guardarlas para evitar que LocalStorage se llene */
function leerImagen(input, callback){

 let archivo=input.files[0];
 if(!archivo) return;

 let lector=new FileReader();

 lector.onload=function(e){

   let img=new Image();

   img.onload=function(){

     let canvas=document.createElement("canvas");

     let max=700;

     let escala=Math.min(max/img.width,max/img.height,1);

     canvas.width=img.width*escala;
     canvas.height=img.height*escala;

     let ctx=canvas.getContext("2d");

     // Mantiene transparencia (sin fondo negro)
     ctx.clearRect(0,0,canvas.width,canvas.height);

     ctx.drawImage(
       img,
       0,
       0,
       canvas.width,
       canvas.height
     );

     // Mantener transparencia para logos PNG/SVG y optimizar JPG normales
     const formatoSalida = /png|svg/i.test(archivo.type || "") ? "image/png" : "image/jpeg";
     callback(
       formatoSalida === "image/png"
         ? canvas.toDataURL("image/png")
         : canvas.toDataURL("image/jpeg",0.85)
     );

   };

   img.src=e.target.result;

 };

 lector.readAsDataURL(archivo);
}

if(document.getElementById("logoInput")){
logoInput.onchange=function(){
 leerImagen(this,function(img){
  logoTienda=img;
  logoVista.src=img;
 });
};
}


if(document.getElementById("productoInput")){
productoInput.onchange=function(){
 const archivo=this.files[0];
 if(!archivo) return;

 const lector=new FileReader();
 lector.onload=function(e){
  const img=new Image();
  img.onload=function(){
   const canvas=document.createElement("canvas");
   const max=450;
   const escala=Math.min(max/img.width,max/img.height,1);
   canvas.width=Math.max(1,Math.round(img.width*escala));
   canvas.height=Math.max(1,Math.round(img.height*escala));
   const ctx=canvas.getContext("2d",{willReadFrequently:true});
   // No rellenar el lienzo: así se conserva el canal alfa de PNG y SVG.
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);

   let tieneTransparencia=false;
   try{
    const pixeles=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    for(let i=3;i<pixeles.length;i+=4){
     if(pixeles[i]<255){tieneTransparencia=true;break;}
    }
   }catch(error){
    console.error("No se pudo comprobar la transparencia de la imagen:",error);
    alert("No se pudo procesar la imagen. Intenta subirla nuevamente en PNG o JPG.");
    return;
   }

   if(tieneTransparencia){
    // PNG conserva la transparencia. Reducirlo solo si hace falta para
    // mantenerse dentro del límite seguro del documento de Firestore.
    let lienzo=canvas;
    let png=lienzo.toDataURL("image/png");
    while(png.length>850000 && Math.max(lienzo.width,lienzo.height)>240){
     const reducido=document.createElement("canvas");
     reducido.width=Math.max(1,Math.round(lienzo.width*0.85));
     reducido.height=Math.max(1,Math.round(lienzo.height*0.85));
     const ctxReducido=reducido.getContext("2d");
     ctxReducido.clearRect(0,0,reducido.width,reducido.height);
     ctxReducido.drawImage(lienzo,0,0,reducido.width,reducido.height);
     lienzo=reducido;
     png=lienzo.toDataURL("image/png");
    }
    if(png.length>850000){
     alert("La imagen transparente es demasiado pesada. Usa una imagen más sencilla o reduce sus dimensiones antes de subirla.");
     return;
    }
    imagenProducto=png;
   }else{
    // Las fotografías opacas continúan optimizándose como JPG.
    imagenProducto=canvas.toDataURL("image/jpeg",0.65);
   }

   const vista=document.getElementById("productoVista");
   if(vista) vista.src=imagenProducto;
  };
  img.onerror=function(){alert("No se pudo abrir la imagen seleccionada. Prueba con un archivo PNG o JPG válido.");};
  img.src=e.target.result;
 };
 lector.onerror=function(){alert("No se pudo leer el archivo seleccionado.");};
 lector.readAsDataURL(archivo);
};
}


async function guardarTienda(){
actualizarIconoTienda();
if(!confirm("¿Está seguro de guardar los cambios de la tienda?")){
 return;
}
if(document.getElementById('claveAdmin')) localStorage.setItem('claveAdmin', claveAdmin.value || '1234');

try{

 if(typeof guardarQrPagosTienda === "function") guardarQrPagosTienda();
 // Guardar ambos colores junto a la configuración de la tienda.
 if(typeof guardarColoresLocalmente==="function") guardarColoresLocalmente();
 localStorage.setItem("nombreTienda", nombreTienda.value);
if(document.getElementById("mensajeTicket")) localStorage.setItem("mensajeTicket", mensajeTicket.value);

 // Mantener logo anterior si no se selecciona una nueva imagen
 if(logoTienda){
   localStorage.setItem("logoTienda", logoTienda);
 }

 localStorage.setItem("contactoTienda", contactoTienda.value);
 if(document.getElementById("mensajeTienda")) localStorage.setItem("mensajeTienda", document.getElementById("mensajeTienda").value);
// Primero subir logo para obtener la URL antes de guardar la tienda
if(logoTienda && typeof subirLogoFirebase==="function"){
   const logoURL = await subirLogoFirebase(logoTienda);
   if(logoURL) {
      localStorage.setItem("logoURL", logoURL);
      localStorage.setItem("logoTiendaURL", logoURL);
   }
}
// Mantener logo PWA actual antes de sincronizar
if(localStorage.getItem("logoPWA")){
   console.log("Logo PWA preparado para Firebase");
}

if(typeof sincronizarTiendaFirebase==="function"){
   await sincronizarTiendaFirebase();
}

 const aviso = document.getElementById("estadoColores");
 if (aviso) aviso.textContent = "✓ Colores guardados y publicados en Firebase.";
 alert("Tienda y colores guardados correctamente en Firebase");

}catch(e){

 alert("Error guardando logo en Firebase Storage: " + e.message);
 console.error("Logo Storage:", e);

}

}


function generarCodigo(){
 let productos=catalogoProductosAdmin();
 let codigo="";
 const caracteres="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

 do {
   let aleatorio="";
   const valores=new Uint32Array(6);
   crypto.getRandomValues(valores);

   for(let i=0;i<6;i++){
     aleatorio+=caracteres[valores[i]%caracteres.length];
   }

   codigo="JH-"+aleatorio;

 } while(productos.some(p=>String(p.codigo||"").toUpperCase()===codigo));

 return codigo;
}




function abrirEscanerProducto(){
 const campos={};
 for(const id of ["nombreProducto","precioProducto","stockProducto","unidadProducto","categoriaProducto"]){
  campos[id]=document.getElementById(id)?.value||"";
 }
 const borrador={campos,editando:productoEditando,imagen:imagenProducto,
  stockOriginal:document.getElementById("stockProducto")?.dataset.stockOriginal??null};
 try {sessionStorage.setItem("borradorProductoAntesEscaneo",JSON.stringify(borrador));}
 catch(e){console.warn("No se pudo conservar la imagen del formulario",e);
  borrador.imagen="";
  try {sessionStorage.setItem("borradorProductoAntesEscaneo",JSON.stringify(borrador));}catch(_){}
 }
 localStorage.removeItem("modoEscaneoProducto");
 window.location.href="scanner-producto.html";
}

// Un campo vacío conserva el comportamiento de stock no configurado.
function leerStockFormulario(){
 const valor=document.getElementById('stockProducto')?.value.trim()||'';
 if(valor==='') return {valido:true, definido:false};
 const numero=Number(valor);
 if(!Number.isSafeInteger(numero)||numero<0) {
  alert('El stock debe ser un número entero igual o mayor a cero.');
  return {valido:false};
 }
 return {valido:true, definido:true, numero};
}

// Unidad de venta: etiqueta informativa del stock, sin conversiones automáticas.
function unidadVentaFormulario(){
 const campo=document.getElementById('unidadProducto');
 const permitidas=['und','doc','ciento','par','caja','paq','bolsa','kg','g','L','m','rollo','juego'];
 return campo&&permitidas.includes(campo.value)?campo.value:'und';
}

async function crearProducto(){

if(productoEditando){ guardarEdicionProducto(); return; }
const stockIngresado=leerStockFormulario();
if(!stockIngresado.valido)return;

let productos=catalogoProductosAdmin();

let codigoIngresado=(document.getElementById("codigoProducto")?.value.trim() || "");
let codigoFinal=codigoIngresado || generarCodigo();

// Evita códigos repetidos
if(productos.some(p=>p.codigo===codigoFinal)){
 alert("Este código ya existe. Use otro código.");
 return;
}

let nuevo={
 id:Date.now(),
 codigo:codigoFinal,
 nombre:nombreProducto.value,
 precio:precioProducto.value,
 imagen:imagenProducto,
 categoria:String(document.getElementById("categoriaProducto")?.value||"General").trim()||"General",
 unidadMedida:unidadVentaFormulario()
};
if(stockIngresado.definido)nuevo.stock=stockIngresado.numero;

try{

if(typeof sincronizarProductoFirebase!=="function") throw new Error("Firebase no se ha inicializado");
await sincronizarProductoFirebase(nuevo);
// Actualizar el catálogo de esta sesión sin duplicarlo en localStorage.
const catalogoActual=catalogoProductosAdmin();
const actualizados=catalogoActual.some(p=>String(p.id)===String(nuevo.id))
 ? catalogoActual
 : [...catalogoActual,nuevo];
if(typeof productosVigentesFirebase!=="undefined") productosVigentesFirebase=actualizados;
window.catalogoOfflineActual=actualizados;
if(typeof window.catalogoOfflineGuardar==="function") window.catalogoOfflineGuardar(actualizados);

alert("Producto creado "+nuevo.codigo);

cargarProductos();

}catch(e){

alert("La imagen es demasiado grande");

}

}


async function cargarAdmin(){

// Mostrar primero la copia offline completa desde IndexedDB, si existe.
if(window.catalogoOfflineListo) await window.catalogoOfflineListo;
if(Array.isArray(window.catalogoOfflineActual)) cargarProductos();

// Primero sincroniza desde Firebase para evitar sobrescribir datos con caché local
if(typeof cargarTiendaDesdeFirebase==="function"){
 await cargarTiendaDesdeFirebase();
}

if(typeof cargarSelectoresColores==="function") cargarSelectoresColores();
if(typeof refrescarQrPagosAdmin==="function") refrescarQrPagosAdmin();

if(document.getElementById("nombreTienda"))
nombreTienda.value=localStorage.getItem("nombreTienda")||"";
if(document.getElementById("mensajeTicket")) mensajeTicket.value=localStorage.getItem("mensajeTicket")||"";

if(document.getElementById("contactoTienda"))
contactoTienda.value=localStorage.getItem("contactoTienda")||"";

if(document.getElementById("claveAdmin"))
claveAdmin.value=localStorage.getItem("claveAdmin")||"1234";
 if(document.getElementById("mensajeTienda"))
 mensajeTienda.value=localStorage.getItem("mensajeTienda")||"";

if(localStorage.getItem("logoTienda") && document.getElementById("logoVista"))
logoVista.src=localStorage.getItem("logoTienda");

// Mostrar inmediatamente el último catálogo confirmado, sin importar datos locales antiguos.
if(typeof catalogoVerificadoDisponible!=="undefined" && catalogoVerificadoDisponible) cargarProductos();
if(typeof cargarProductosDesdeFirebase === "function"){
 const ok = await cargarProductosDesdeFirebase();
 if(!ok && !(typeof catalogoVerificadoDisponible!=="undefined" && catalogoVerificadoDisponible)){
  const lista=document.getElementById("listaProductos");
  if(lista) lista.textContent=typeof mensajeErrorProductosFirebase==="function" ? mensajeErrorProductosFirebase() : "No se pudieron cargar los productos desde Firebase.";
 }
}

}


// Mostrar primero los productos más recientes sin alterar su almacenamiento.
function productosMasRecientesPrimero(lista){
 return [...lista].sort((a,b)=>{
  const ta=Number(a.id), tb=Number(b.id);
  return (Number.isFinite(tb)?tb:0)-(Number.isFinite(ta)?ta:0);
 });
}

// La fuente visible del catálogo también es la fuente de edición y eliminación.
function catalogoProductosAdmin(){
 // La respuesta confirmada del servidor siempre tiene prioridad.
 if(typeof productosConfirmadosPorServidor!=="undefined" && productosConfirmadosPorServidor &&
    typeof productosVigentesFirebase!=="undefined" && Array.isArray(productosVigentesFirebase)) return productosVigentesFirebase;
 // Antes de recibir Firebase, preferir la copia completa de IndexedDB (incluye imágenes).
 if(Array.isArray(window.catalogoOfflineActual)) return window.catalogoOfflineActual;
 if(typeof productosVigentesFirebase!=="undefined" && Array.isArray(productosVigentesFirebase)) return productosVigentesFirebase;
 // Compatibilidad temporal con instalaciones antiguas que aún no tengan IndexedDB.
 try {
  const copia=JSON.parse(localStorage.getItem("detallesmaite_catalogo_confirmado_v1")||"null");
  if(Array.isArray(copia?.productos)) return copia.productos;
 }catch(e){}
 return [];
}
function buscarProductoAdmin(id){
 return catalogoProductosAdmin().find(p=>String(p.id)===String(id));
}
function htmlSeguroProducto(valor){
 return String(valor??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function tarjetaProductoAdmin(p){
 const id=encodeURIComponent(String(p.id));
 return `<div class="producto ${window.StockPOS?.claseTarjetaInicio?.(p)||""}">
 <img src="${htmlSeguroProducto(p.imagen||"")}" loading="lazy" decoding="async" alt="">
 <h3>${htmlSeguroProducto(p.nombre)}</h3>
 <p class="dato-producto">Código: ${htmlSeguroProducto(p.codigo)}</p>
 <p class="dato-producto">Precio: S/. ${htmlSeguroProducto(p.precio)}</p>
 ${window.StockPOS?.etiquetaInicio?.(p)||""}
 <div class="producto-admin-acciones">
 <button type="button" data-producto-id="${id}" onclick="editarProducto(decodeURIComponent(this.dataset.productoId))">✏️ Editar</button>
 <button type="button" data-producto-id="${id}" onclick="eliminarProducto(decodeURIComponent(this.dataset.productoId))">🗑 Eliminar</button>
 </div></div>`;
}
function cargarProductos(){
 const div=document.getElementById("listaProductos");
 if(!div)return;
 const buscador=document.getElementById("buscadorAdmin");
 const texto=(buscador?.value||"").trim().toLowerCase();
 const productos=productosMasRecientesPrimero(catalogoProductosAdmin()).filter(p=>
  !texto||String(p.nombre||"").toLowerCase().includes(texto)||String(p.codigo||"").toLowerCase().includes(texto));
 div.innerHTML=productos.map(tarjetaProductoAdmin).join("");
}
function editarProducto(id){
 const p=buscarProductoAdmin(id);
 if(!p){alert("No se encontró el producto. Actualice el catálogo e inténtelo nuevamente.");return;}
 productoEditando=p.id;
 nombreProducto.value=p.nombre||"";
 document.getElementById("codigoProducto").value=p.codigo||"";
 precioProducto.value=p.precio??"";
 const campoCategoria=document.getElementById("categoriaProducto");if(campoCategoria)campoCategoria.value=p.categoria||"";
 const unidad=document.getElementById("unidadProducto");
 if(unidad)unidad.value=Array.from(unidad.options).some(op=>op.value===p.unidadMedida)?p.unidadMedida:"und";
 const campoStock=document.getElementById("stockProducto");
 if(campoStock){
  campoStock.value=Number.isSafeInteger(Number(p.stock))&&p.stock!==undefined&&p.stock!==null&&String(p.stock)!==""?String(p.stock):"";
  campoStock.dataset.stockOriginal=campoStock.value;
 }
 imagenProducto=p.imagen||"";
 productoVista.src=imagenProducto;
 const boton=document.getElementById("guardarProductoBtn");
 if(boton){boton.textContent="GUARDAR CAMBIOS";boton.setAttribute("onclick","guardarEdicionProducto()");}
 const cancelar=document.getElementById("cancelarEdicionBtn");if(cancelar)cancelar.hidden=false;
 document.getElementById("nombreProducto")?.closest(".tarjeta")?.scrollIntoView({behavior:"smooth",block:"start"});
}
async function guardarEdicionProducto(){
 const stockIngresado=leerStockFormulario();
 if(!stockIngresado.valido)return;
 const original=buscarProductoAdmin(productoEditando);
 if(!original){alert("No se encontró el producto para editar. Recargue el catálogo.");return;}
 const nuevoCodigo=(document.getElementById("codigoProducto")?.value.trim()||original.codigo);
 if(catalogoProductosAdmin().some(x=>String(x.id)!==String(original.id)&&x.codigo===nuevoCodigo)){
  alert("Este código ya pertenece a otro producto.");return;
 }
 const p={...original,nombre:nombreProducto.value,codigo:nuevoCodigo,precio:precioProducto.value,
  categoria:String(document.getElementById("categoriaProducto")?.value||"General").trim()||"General",
  unidadMedida:unidadVentaFormulario()};
 // Sólo actualizar stock si realmente cambió, para no sobrescribir ventas simultáneas.
 const campoStock=document.getElementById("stockProducto");
 if(stockIngresado.definido&&String(stockIngresado.numero)!==String(campoStock?.dataset.stockOriginal??"")) p.stock=stockIngresado.numero;
 else delete p.stock;
 if(imagenProducto)p.imagen=imagenProducto;
 const boton=document.getElementById("guardarProductoBtn");
 if(boton)boton.disabled=true;
 try{
  if(typeof actualizarProductoFirebase!=="function")throw new Error("Servicio de productos no disponible");
  await actualizarProductoFirebase(p);
  // Los snapshots de Firestore actualizarán la lista; no restaurar datos locales antiguos.
  productoEditando=null;
  if(boton){boton.textContent="CREAR PRODUCTO";boton.setAttribute("onclick","crearProducto()");}
  const cancelar=document.getElementById("cancelarEdicionBtn");if(cancelar)cancelar.hidden=true;
  document.getElementById("codigoProducto").value="";
  if(campoStock){campoStock.value="";delete campoStock.dataset.stockOriginal;}
  const unidad=document.getElementById("unidadProducto");if(unidad)unidad.value="und";
  alert("Producto actualizado correctamente");
 }catch(e){console.error("Error al editar producto",e);alert("No se pudo actualizar el producto. Revise la conexión e inténtelo nuevamente.");}
 finally{if(boton)boton.disabled=false;}
}
async function eliminarProducto(id){
 const producto=buscarProductoAdmin(id);
 if(!producto){alert("No se encontró el producto. Actualice el catálogo e inténtelo nuevamente.");return;}
 const confirmar=confirm("⚠️ ¿Está seguro de eliminar este producto?\n\nProducto: "+producto.nombre+"\nCódigo: "+producto.codigo+"\n\nEsta acción no se puede deshacer.");
 if(!confirmar)return;
 try{
  if(typeof eliminarProductoFirebase!=="function")throw new Error("Servicio de productos no disponible");
  await eliminarProductoFirebase(producto.id);
  if(String(productoEditando)===String(producto.id)&&typeof cancelarEdicionProducto==="function")cancelarEdicionProducto();
  // La lista se actualiza al confirmarse la eliminación en Firestore.
 }catch(e){console.error("Error al eliminar producto",e);alert("No se pudo eliminar el producto. Revise la conexión e inténtelo nuevamente.");}
}


function renderizarInicioCache(){
 let nombre=localStorage.getItem("nombreTienda");
 let logo=localStorage.getItem("logoTienda");

 if(nombre && document.getElementById("titulo"))
   document.getElementById("titulo").innerHTML=nombre;

 if(logo && document.getElementById("logoTienda"))
   document.getElementById("logoTienda").src=logo;

 let div=document.getElementById("productosInicio");
 if(!div)return;

 let productos=productosMasRecientesPrimero(catalogoProductosAdmin());

 div.innerHTML=productos.map(p=>`
   <div class="producto ${window.StockPOS?.claseTarjetaInicio?.(p)||""}">
     <img src="${p.imagen||''}" class="imagen" loading="lazy" decoding="async">
     <h3>${p.nombre||''}</h3>
     <p class="dato-producto codigo-producto">${p.codigo||''}</p>
     <p class="dato-producto precio-producto">S/. ${p.precio||0}</p>
     <div class="producto-pie">
       ${window.StockPOS?.etiquetaInicio(p)||''}
       <button class="producto-agregar-icono" type="button" onclick="seleccionarProducto('${p.id}')" title="Agregar al carrito" aria-label="Agregar al carrito"><span class="producto-agregar-dibujo" aria-hidden="true">🛒</span><span class="producto-agregar-texto">Agregar</span></button>
     </div>
   </div>`).join("");
}

let cargandoInicioFirebase = false;

async function cargarInicio(){
 // Mostrar de inmediato solo la última lista confirmada por Firestore.
 const div=document.getElementById("productosInicio");
 // Consultar la copia persistida en IndexedDB sin esperar una respuesta remota.
 const catalogoGuardado = await (window.catalogoOfflineListo || Promise.resolve(null));
 const hayCatalogo = (typeof catalogoVerificadoDisponible!=="undefined" && catalogoVerificadoDisponible) || Array.isArray(catalogoGuardado);
 if(hayCatalogo) renderizarInicioCache();
 else if(div) div.textContent="Cargando productos desde Firebase...";
 // Configuración y productos son independientes: no bloquear la lista por el logo.
 if(typeof cargarTiendaDesdeFirebase === "function") cargarTiendaDesdeFirebase().then(()=>{
  const titulo=document.getElementById("titulo");
  const nombre=localStorage.getItem("nombreTienda");
  if(titulo && nombre) titulo.textContent=nombre;
  const logo=document.getElementById("logoTienda");
  const imagen=localStorage.getItem("logoTienda");
  if(logo && imagen) logo.src=imagen;
 });
 if(typeof cargarProductosDesdeFirebase !== "function"){
  if(div && !hayCatalogo) div.textContent="No hay catálogo offline guardado. Conéctate a internet una vez.";
  return;
 }
 const ok=await cargarProductosDesdeFirebase();
 if(!ok && !hayCatalogo){
  if(div) div.textContent=typeof mensajeErrorProductosFirebase==="function" ? mensajeErrorProductosFirebase() : "No se pudieron cargar los productos desde Firebase.";
  return;
 }
 // El listener actualiza la lista al recibir cambios confirmados.
}


function mostrarProductosInicio(lista){

let div=document.getElementById("productosInicio");
if(!div)return;

div.innerHTML=productosMasRecientesPrimero(lista).map(p=>`
<div class="producto ${window.StockPOS?.claseTarjetaInicio?.(p)||""}">
<img src="${p.imagen}" loading="lazy" decoding="async">
<h3>${p.nombre}</h3>
<p class="dato-producto codigo-producto">${p.codigo}</p>
<p class="dato-producto precio-producto">S/. ${p.precio}</p>
<div class="producto-pie">
${window.StockPOS?.etiquetaInicio(p)||''}
<button class="producto-agregar-icono" type="button" onclick="seleccionarProducto('${p.id}')" title="Agregar al carrito" aria-label="Agregar al carrito"><span class="producto-agregar-dibujo" aria-hidden="true">🛒</span><span class="producto-agregar-texto">Agregar</span></button>
</div>
</div>`).join("");
}


function buscarInicio(){

let texto=document.getElementById("buscadorInicio").value.toLowerCase();

let productos=catalogoProductosAdmin();

let categoria=document.getElementById("categoriaInicioPro")?.value||"todas";
let filtrados=productos.filter(p=>(categoria==="todas"||(p.categoria||"General")===categoria)&& (
String(p.nombre||"").toLowerCase().includes(texto) ||
String(p.codigo||"").toLowerCase().includes(texto)
));

mostrarProductosInicio(productosMasRecientesPrimero(filtrados));

}


function buscarAdmin(){
 cargarProductos();
}


function seleccionarProducto(id){
if(typeof window.agregarAlCarrito === "function") { window.agregarAlCarrito(id); return; }
localStorage.setItem("productoPedido",id);
// Usar el catálogo que aparece en pantalla, no una lista local desactualizada.
const catalogo=catalogoProductosAdmin();
const seleccionado=catalogo.find(p=>String(p.id)===String(id));
if(seleccionado) localStorage.setItem("productoSeleccionadoPedido",JSON.stringify(seleccionado));
else localStorage.removeItem("productoSeleccionadoPedido");
window.location.href="pedidos.html";
}


async function cargarPedido(){

let id=localStorage.getItem("productoPedido");
// Priorizar los datos exactos del producto pulsado (incluido su código).
let seleccionado=JSON.parse(localStorage.getItem("productoSeleccionadoPedido")||"null");
if(!seleccionado && window.catalogoOfflineListo) await window.catalogoOfflineListo;
let productos=catalogoProductosAdmin();
let p=seleccionado && String(seleccionado.id)===String(id)
  ? seleccionado : productos.find(x=>String(x.id)===String(id));

if(!p)return;
// La reserva atómica empieza antes de que el usuario termine de completar
// cliente y pago; se reutiliza al pulsar Phone o PDF.
prepararReservaNumeroNotaVentaPOS();

localStorage.setItem("productoActualPedido",JSON.stringify(p));

document.getElementById("productoPedido").innerHTML=`

<img src="${p.imagen}" style="width:120px;height:120px;object-fit:contain">

<h3>${p.nombre}</h3>

<p class="dato-producto">Código: ${p.codigo}</p>

<p class="dato-producto">Precio: S/. ${p.precio}</p>

`;
activarPreparacionBoletasBorradorPOS();
programarPreparacionBoletasBorradorPOS(0);

}


function fechaActual(){

let hoy=new Date();

return hoy.toLocaleDateString("es-PE");

}




function obtenerCantidadPedido(){
 let c=document.getElementById("cantidadPedido");
 return Math.max(1, Number(c ? c.value : 1));
}

function cambiarCantidad(valor){
 let c=document.getElementById("cantidadPedido");
 if(!c) return;
 c.value=Math.max(1, Number(c.value||1)+valor);
 actualizarSubtotalPedido();
}

function actualizarSubtotalPedido(){
 let p=JSON.parse(localStorage.getItem("productoActualPedido")||"{}");
 let cantidad=obtenerCantidadPedido();
 let subtotal=Number(p.precio||0)*cantidad;
 let s=document.getElementById("subtotalPedido");
 let t=document.getElementById("totalPedido");
 if(s) s.innerHTML="Subtotal: S/. "+subtotal.toFixed(2);
 if(t) t.innerHTML="Total: S/. "+subtotal.toFixed(2);
 if(typeof programarPreparacionBoletasBorradorPOS==='function')programarPreparacionBoletasBorradorPOS(120);
}


function obtenerDatosClientePedido(){
 const valor=id=>String(document.getElementById(id)?.value||'').trim();
 return {cliente:valor('cliente'),dniCliente:valor('dniCliente'),
   telefonoCliente:valor('telefonoCliente'),direccionCliente:valor('direccionCliente')};
}

function formatearNumeroNotaVentaPOS(valor){
 let raw='';
 if(valor && typeof valor==='object'){
  raw=valor.numeroNotaVenta || (window.POSNotaVenta?.codigo ? window.POSNotaVenta.codigo(valor) : valor.numero||'');
 }else raw=valor??'';
 raw=String(raw??'').trim();
 const actual=raw.match(/^(?:POS\s+)?B-(\d+)$/i);
 return actual?'B-'+actual[1].padStart(6,'0'):raw;
}
const CLAVE_RESERVA_NUMERO_NOTA_POS='pos_nota_venta_reserva_pendiente_v1';
let numeroNotaVentaReservadoPOS='';
let promesaReservaNumeroNotaVentaPOS=null;
let baseBorradorVentaPOS=null;
let borradorHoraFijadaPOS=false;
let temporizadorPreparacionBoletasPOS=null;

function reservarNumeroNotaVentaPOS(){
 if(numeroNotaVentaReservadoPOS)return Promise.resolve(numeroNotaVentaReservadoPOS);
 if(promesaReservaNumeroNotaVentaPOS)return promesaReservaNumeroNotaVentaPOS;
 try{
  const guardado=sessionStorage.getItem(CLAVE_RESERVA_NUMERO_NOTA_POS);
  if(guardado){
   numeroNotaVentaReservadoPOS=guardado;
   programarPreparacionBoletasBorradorPOS(0);
   return Promise.resolve(guardado);
  }
 }catch(_){}
 promesaReservaNumeroNotaVentaPOS=Promise.resolve().then(async()=>{
  if(window.POSNotaVenta?.reservarSiguiente)return await window.POSNotaVenta.reservarSiguiente();
  const clave='pos_contador_nota_venta_v1';
  let max=Number(localStorage.getItem(clave)||0);
  try{for(const p of JSON.parse(localStorage.getItem('pedidos')||'[]')){const m=String(p.numeroNotaVenta||'').match(/^(?:POS\s+)?B-(\d+)$/i);if(m)max=Math.max(max,Number(m[1]));}}catch(_){}
  const siguiente=max+1;localStorage.setItem(clave,String(siguiente));return 'POS B-'+String(siguiente).padStart(6,'0');
 }).then(numero=>{
  numeroNotaVentaReservadoPOS=numero;
  try{sessionStorage.setItem(CLAVE_RESERVA_NUMERO_NOTA_POS,numero);}catch(_){}
  programarPreparacionBoletasBorradorPOS(0);
  return numero;
 }).catch(error=>{
  promesaReservaNumeroNotaVentaPOS=null;
  throw error;
 });
 return promesaReservaNumeroNotaVentaPOS;
}
function prepararReservaNumeroNotaVentaPOS(){
 return reservarNumeroNotaVentaPOS().catch(error=>{
  console.warn('No se pudo preparar anticipadamente la numeración:',error);
  return null;
 });
}
window.reservarNumeroNotaVentaPOS=reservarNumeroNotaVentaPOS;
window.prepararReservaNumeroNotaVentaPOS=prepararReservaNumeroNotaVentaPOS;

function obtenerBaseBorradorVentaPOS(p){
 const clave=String(p?.id||p?.codigo||p?.nombre||'producto');
 if(!baseBorradorVentaPOS||baseBorradorVentaPOS.clave!==clave){
  const ahora=Date.now();
  baseBorradorVentaPOS={
   clave,
   fechaCreacion:ahora,
   numero:'POS B-'+ahora+Math.floor(Math.random()*100000).toString().padStart(5,'0'),
   identificadorUnicoPOS:typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():ahora+'-'+Math.random()
  };
 }
 return baseBorradorVentaPOS;
}
function construirPedidoDesdeFormularioPOS(numeroVisible){
 const p=JSON.parse(localStorage.getItem('productoActualPedido')||'null');
 if(!p)return null;
 const cantidad=obtenerCantidadPedido();
 const base=obtenerBaseBorradorVentaPOS(p);
 return {
  fechaCreacion:base.fechaCreacion,
  numero:base.numero,
  numeroNotaVenta:numeroVisible,
  identificadorUnicoPOS:base.identificadorUnicoPOS,
  producto:p.nombre,
  codigo:p.codigo,
  precio:p.precio,
  cantidad,
  total:Number(p.precio||0)*cantidad,
  subtotal:Number(p.precio||0)*cantidad,
  fechaPedido:fechaActual(),
  anticipo:0,
  saldo:Number(p.precio||0)*cantidad,
  fechaEntrega:'',
  ...obtenerDatosClientePedido(),
  ...((typeof window.obtenerPagoPOSProfesional==='function')?window.obtenerPagoPOSProfesional():{}),
  mensajePedido:document.getElementById('mensajePedido')?document.getElementById('mensajePedido').value:'',
  estado:'Pendiente'
 };
}
function prepararBoletasBorradorPOS(){
 if(window.pedidoRegistradoEnPantalla||!numeroNotaVentaReservadoPOS)return;
 const pedido=construirPedidoDesdeFormularioPOS(numeroNotaVentaReservadoPOS);
 if(!pedido)return;
 if(typeof window.prepararPDFNotaVentaPOS==='function'){
  try{window.prepararPDFNotaVentaPOS(pedido);}catch(error){console.warn('No se pudo preparar anticipadamente el PDF:',error);}
 }
 if(typeof window.prepararTicketCanvasPOS==='function'){
  window.prepararTicketCanvasPOS(pedido).catch(error=>console.warn('No se pudo preparar anticipadamente la boleta móvil:',error));
 }
}
function programarPreparacionBoletasBorradorPOS(retardo=160){
 if(temporizadorPreparacionBoletasPOS)clearTimeout(temporizadorPreparacionBoletasPOS);
 temporizadorPreparacionBoletasPOS=setTimeout(()=>{
  temporizadorPreparacionBoletasPOS=null;
  prepararBoletasBorradorPOS();
 },retardo);
}
function activarPreparacionBoletasBorradorPOS(){
 if(window.__posPreparacionBorradorActivada)return;
 window.__posPreparacionBorradorActivada=true;
 const actualizar=()=>programarPreparacionBoletasBorradorPOS(120);
 const confirmar=()=>{
  if(temporizadorPreparacionBoletasPOS)clearTimeout(temporizadorPreparacionBoletasPOS);
  temporizadorPreparacionBoletasPOS=null;
  prepararBoletasBorradorPOS();
 };
 ['cliente','dniCliente','telefonoCliente','direccionCliente','mensajePedido','cantidadPedido'].forEach(id=>{
  const campo=document.getElementById(id);
  if(campo){campo.addEventListener('input',actualizar);campo.addEventListener('change',confirmar);}
 });
 document.querySelectorAll('input[name="metodoPagoPro"]').forEach(campo=>campo.addEventListener('change',confirmar));
 // Al iniciar la pulsación, actualiza la hora del comprobante y prepara la
 // versión definitiva antes del evento click de Phone/PDF.
 document.querySelectorAll('.acciones-pedido button[aria-label*="teléfono"], .acciones-pedido button[aria-label*="PDF"]').forEach(boton=>{
  boton.addEventListener('pointerdown',()=>{
   if(window.pedidoRegistradoEnPantalla||!numeroNotaVentaReservadoPOS)return;
   if(baseBorradorVentaPOS)baseBorradorVentaPOS.fechaCreacion=Date.now();
   borradorHoraFijadaPOS=true;
   prepararBoletasBorradorPOS();
  },{passive:true});
 });
}
function consumirReservaNumeroNotaVentaPOS(){
 numeroNotaVentaReservadoPOS='';
 promesaReservaNumeroNotaVentaPOS=null;
 try{sessionStorage.removeItem(CLAVE_RESERVA_NUMERO_NOTA_POS);}catch(_){}
}

async function generarPedido(silencioso=false){
 if(window.pedidoRegistradoEnPantalla)return JSON.parse(localStorage.getItem("ultimoPedido")||"null");
 let p=JSON.parse(localStorage.getItem("productoActualPedido")||"null");
 if(!p)return null;
 const cantidad=obtenerCantidadPedido();
 if(typeof verificarStockVenta==='function' && !verificarStockVenta([{codigo:p.codigo,cantidad}])) return null;
 let numeroVisible=numeroNotaVentaReservadoPOS;
 if(!numeroVisible)numeroVisible=await reservarNumeroNotaVentaPOS();
 if(baseBorradorVentaPOS&&!borradorHoraFijadaPOS)baseBorradorVentaPOS.fechaCreacion=Date.now();
 borradorHoraFijadaPOS=false;
 let pedido=construirPedidoDesdeFormularioPOS(numeroVisible);
 if(!pedido)return null;
 let pedidos=JSON.parse(localStorage.getItem("pedidos")||"[]");
 pedidos.push(pedido);
 localStorage.setItem("pedidos",JSON.stringify(pedidos));
 window.pedidoRegistradoEnPantalla=true;
 consumirReservaNumeroNotaVentaPOS();
 if(typeof registrarSalidaStockVenta==='function') registrarSalidaStockVenta(pedido);
 localStorage.setItem("ultimoPedido",JSON.stringify(pedido));
 // El PDF vectorial se prepara antes de mostrar el cierre de venta para que
 // el botón PDF solo tenga que iniciar la descarga. El PNG móvil se dibuja
 // en segundo plano y se reutiliza al compartir.
 if(typeof window.prepararPDFNotaVentaPOS==='function'){
  try{window.prepararPDFNotaVentaPOS(pedido);}
  catch(error){console.warn('No se pudo precargar el PDF:',error);}
 }
 if(typeof window.prepararTicketCanvasPOS==='function'){
  window.prepararTicketCanvasPOS(pedido).catch(error=>console.warn('No se pudo precargar la boleta móvil:',error));
 }
 // Confirmación Firebase y descuento se realizan juntos desde registrarSalidaStockVenta.
 const ticket=document.getElementById("ticket");
 if(ticket)ticket.innerHTML=`
 <h2>${localStorage.getItem("nombreTienda")||"Tienda"}</h2>
 NOTA DE VENTA N°: ${formatearNumeroNotaVentaPOS(pedido)}<br>
 Cliente: ${pedido.cliente}<br>
 DNI: ${pedido.dniCliente||""}<br>
 Teléfono: ${pedido.telefonoCliente||""}<br>
 Dirección: ${pedido.direccionCliente||""}<br>
 Producto: ${pedido.producto}<br>
 Código: ${pedido.codigo}<br>
 Fecha: ${pedido.fechaPedido}<br>
 Total: S/. ${pedido.total}`;
 if(!silencioso)alert("Pedido generado correctamente");
 return pedido;
}

let asegurarPedidoEnCursoPOS=null;
async function asegurarPedido(silencioso=true){
 if(window.pedidoRegistradoEnPantalla)return true;
 if(!asegurarPedidoEnCursoPOS){
  asegurarPedidoEnCursoPOS=generarPedido(silencioso).finally(()=>{asegurarPedidoEnCursoPOS=null;});
 }
 const pedido=await asegurarPedidoEnCursoPOS;
 return !!pedido&&!!window.pedidoRegistradoEnPantalla;
}
// Camino síncrono para los botones: si la reserva se completó mientras el
// usuario llenaba el formulario, registra localmente la venta en este mismo clic.
window.generarPedidoInmediatoPOS=function(){
 if(window.pedidoRegistradoEnPantalla){
  try{return JSON.parse(localStorage.getItem('ultimoPedido')||'null');}catch(_){return null;}
 }
 if(!numeroNotaVentaReservadoPOS||asegurarPedidoEnCursoPOS)return null;
 try{
  const proceso=generarPedido(true);
  if(proceso&&typeof proceso.catch==='function')proceso.catch(error=>console.error('No se pudo completar la venta:',error));
  if(window.pedidoRegistradoEnPantalla)return JSON.parse(localStorage.getItem('ultimoPedido')||'null');
 }catch(error){console.error('No se pudo registrar la venta inmediata:',error);}
 return null;
};

function abrirVentanaPreparadaPOS(ancho=560,alto=850){
 const ventana=window.open('','_blank',`width=${ancho},height=${alto}`);
 if(ventana){
  try{
   ventana.document.open();
   ventana.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Preparando nota de venta</title></head><body></body></html>');
   ventana.document.close();
  }catch(_){}
 }
 return ventana;
}
function ejecutarImpresionPendientePOS(modo='termica'){
 // La ventana se abre antes del await para conservar la activación del clic
 // en Chrome/Safari móvil mientras se reserva el número de venta.
 const ventana=abrirVentanaPreparadaPOS(560,850);
 return asegurarPedido().then(ok=>{
  if(!ok){if(ventana&&!ventana.closed)ventana.close();return;}
  if(typeof window.mostrarBoletaSupermercado==='function')
   return window.mostrarBoletaSupermercado(modo,null,ventana);
  if(ventana&&!ventana.closed)ventana.close();
  alert('No se pudo cargar el formato de boleta.');
 }).catch(error=>{
  if(ventana&&!ventana.closed)ventana.close();
  console.error('No se pudo preparar la impresión:',error);
  alert('No se pudo preparar la impresión. Inténtalo nuevamente.');
 });
}
function imprimirTicket(){
 if(window.pedidoRegistradoEnPantalla){
  if(typeof mostrarBoletaSupermercado==='function')return mostrarBoletaSupermercado('termica');
  alert('No se pudo cargar el formato de boleta.');return;
 }
 return ejecutarImpresionPendientePOS('termica');
}
function imprimirTicketPC80(){
 const ventana=abrirVentanaPreparadaPOS(480,720);
 if(!ventana){alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes e inténtalo nuevamente.');return;}
 const imprimir=pedido=>{
  if(typeof window.imprimirBoletaPC80==='function')return window.imprimirBoletaPC80(pedido,ventana);
  if(!ventana.closed)ventana.close();
  alert('No se pudo cargar el formato de impresión PC de 80 mm.');
 };
 if(window.pedidoRegistradoEnPantalla){
  let pedido=null;
  try{pedido=JSON.parse(localStorage.getItem('ultimoPedido')||'null');}catch(_){pedido=null;}
  return imprimir(pedido);
 }
 return asegurarPedido().then(ok=>{
  if(!ok){if(!ventana.closed)ventana.close();return;}
  let pedido=null;
  try{pedido=JSON.parse(localStorage.getItem('ultimoPedido')||'null');}catch(_){pedido=null;}
  return imprimir(pedido);
 }).catch(error=>{
  if(!ventana.closed)ventana.close();
  console.error('No se pudo preparar la impresión PC de 80 mm:',error);
  alert('No se pudo preparar la boleta para imprimir. Inténtalo nuevamente.');
 });
}
window.imprimirTicketPC80=imprimirTicketPC80;
function imprimirTicketTermico(){return imprimirTicket();}
function imprimirTicketA4(){
 if(window.pedidoRegistradoEnPantalla){
  if(typeof mostrarBoletaSupermercado==='function')return mostrarBoletaSupermercado('a4');
  alert('No se pudo cargar el formato de boleta.');return;
 }
 return ejecutarImpresionPendientePOS('a4');
}
function guardarPDF(){
 if(window.pedidoRegistradoEnPantalla){
  if(typeof window.mostrarPDFNotaVentaFerreteria==='function')return window.mostrarPDFNotaVentaFerreteria();
  alert('No se pudo cargar el formato PDF de la nota de venta.');return;
 }
 const pedidoInmediato=window.generarPedidoInmediatoPOS?.();
 if(pedidoInmediato){
  if(typeof window.mostrarPDFNotaVentaFerreteria==='function')return window.mostrarPDFNotaVentaFerreteria(pedidoInmediato);
  alert('No se pudo cargar el formato PDF de la nota de venta.');return;
 }
 return asegurarPedido().then(ok=>{
  if(!ok)return;
  if(typeof window.mostrarPDFNotaVentaFerreteria==='function')window.mostrarPDFNotaVentaFerreteria();
  else alert('No se pudo cargar el formato PDF de la nota de venta.');
 });
}


function generarTicket80(){

let producto = JSON.parse(localStorage.getItem("productoActual") || "{}");

let nombreTienda = localStorage.getItem("nombreTienda") || "TIENDA";
let logo = localStorage.getItem("logoTienda") || "";

let anticipo = document.getElementById("anticipo") ? document.getElementById("anticipo").value : "0";
let entrega = document.getElementById("fechaEntrega") ? document.getElementById("fechaEntrega").value : "";

let fecha = new Date().toLocaleDateString();

let ticket = `
<div class="ticket">

<div class="centro">
${logo ? `<img src="${logo}" class="ticketLogo">`:""}
<h2>${nombreTienda}</h2>
<p>NOTA DE VENTA</p>
</div>

--------------------------------

Nota de venta N°: ${Date.now()}

Fecha:
${fecha}

Producto:
${producto.nombre || ""}

Código:
${producto.codigo || ""}

Precio final:
S/. ${producto.precio || "0"}

--------------------------------

Gracias por su compra

</div>
`;

let ventana=window.open("","","width=320,height=600");

ventana.document.write(`
<html>
<head>
<style>
@page{size:80mm auto;margin:5mm}
body{transform:translateX(0);transform-origin:top left;overflow-x:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact;font-family:monospace;width:302px; max-width:302px; min-width:302px; margin:0;font-size:13px}
.ticket{text-align:left}
.centro{text-align:center}
.ticketLogo{max-width:60px;max-height:60px}
</style>
</head>
<body>${ticket}</body>
</html>
`);

ventana.document.close();


// Esperar que el logo termine de cargar antes de imprimir
let imagenes = ventana.document.images;

if(imagenes.length > 0){
    let img = imagenes[0];

    img.onload = function(){
        ventana.print();
    };

    // Si ya estaba cargado
    if(img.complete){
        ventana.print();
    }

}else{
    ventana.print();
}

}



function imprimirTicketOrdenado(){

let pedido = JSON.parse(localStorage.getItem("ultimoPedido") || "{}");

let tienda = localStorage.getItem("nombreTienda") || "TIENDA";
let logo = localStorage.getItem("logoTienda") || "";
let contacto = localStorage.getItem("contactoTienda") || "";
let mensaje = localStorage.getItem("mensajeTicket") || "";

let ventana = window.open("", "", "width=320,height=700");

ventana.document.write(`
<html>
<head>
<style>
@page{size:80mm auto;margin:0;padding:0}
body{transform:translateX(0);transform-origin:top left;overflow-x:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact;
 width:302px; max-width:302px; min-width:302px; margin:0;
 font-family:monospace;
 font-size:15px;
 text-align:left; margin:0;
}
.cabecera{text-align:center;}.logo{
 max-width:70px;
 max-height:70px;
 object-fit:contain;
}
.linea{
border-top:1px dashed #000;
margin:4px 0;
}
.dato{text-align:left; margin:0;}
</style>
</head>
<body>

${logo ? `<img class="logo" id="logoTicket" src="${logo}">` : ""}

<h2>${tienda}</h2>

<div class="linea"></div>
<h3>NOTA DE VENTA</h3>

<div class="dato">
NOTA DE VENTA N°:<br>${formatearNumeroNotaVentaPOS(pedido)}<br><br>
CLIENTE:<br>${pedido.cliente || ""}<br><br>
DNI:<br>${pedido.dniCliente || ""}<br><br>
TELÉFONO:<br>${pedido.telefonoCliente || ""}<br><br>
DIRECCIÓN:<br>${pedido.direccionCliente || ""}<br><br>
PRODUCTO:<br>${pedido.producto || ""}<br><br>
CODIGO:<br>${pedido.codigo || ""}<br><br>
PRECIO:<br>S/. ${pedido.precio || "0"}<br><br>
FECHA:<br>${pedido.fechaPedido || ""}<br><br>
TOTAL:<br>S/. ${pedido.total || pedido.precio || "0"}
</div>

<div class="linea"></div>

${pedido.mensajePedido ? `<b>${pedido.mensajePedido}</b><br><br>` : ""}
${mensaje ? `<b>${mensaje}</b><br><br>` : ""}

CONTACTO:<br>${contacto}

<br><br>
<b>GRACIAS POR SU COMPRA</b><br>
<b>VUELVA PRONTO</b>

</body>
</html>
`);

ventana.document.close();

let imagenes = Array.from(ventana.document.images);

function imprimirCuandoEsteListo(){

    ventana.focus();
    ventana.print();

}

if(imagenes.length){

    let pendientes = imagenes.length;

    imagenes.forEach(img=>{

        const lista = () => {
            pendientes--;
            if(pendientes <= 0){
                setTimeout(imprimirCuandoEsteListo, 300);
            }
        };

        if(img.complete && img.naturalWidth > 0){
            lista();
        }else{
            img.onload = lista;
            img.onerror = lista;
        }

    });

}else{

    setTimeout(imprimirCuandoEsteListo,300);

}

}

function obtenerMensajePedido(){
 let campo=document.getElementById("mensajePedido");
 return campo ? campo.value : "";
}

function guardarMensajeEnPedido(){
 let pedido=JSON.parse(localStorage.getItem("ultimoPedido") || "{}");
 pedido.mensajePedido=obtenerMensajePedido();
 localStorage.setItem("ultimoPedido", JSON.stringify(pedido));
}


// Campo disponible para el ticket:
function mostrarMensajePedidoTicket(){
 let pedido=JSON.parse(localStorage.getItem("ultimoPedido") || "{}");
 return pedido.mensajePedido || "";
}


async function cargarControlPedidos(filtro=""){
if(typeof cargarPedidosFirebase==="function"){
 await cargarPedidosFirebase();
}
let div=document.getElementById("listaPedidos");
if(!div)return;

let pedidos=JSON.parse(localStorage.getItem("pedidos")||"[]");

// Mostrar siempre el último pedido creado arriba
pedidos = pedidos.map((p,i)=>({ ...p, _indice:i }));

pedidos.sort((a,b)=>{
 let fa = Number(a.fechaCreacion || 0);
 let fb = Number(b.fechaCreacion || 0);
 return fb - fa;
});

pedidos=pedidos.filter(p=>String(p.numero||"").toLowerCase().includes(String(filtro||"").toLowerCase()) || formatearNumeroNotaVentaPOS(p).toLowerCase().includes(String(filtro||"").toLowerCase()));

div.innerHTML="";

if(pedidos.length===0){
div.innerHTML="<p>No hay pedidos registrados</p>";
return;
}

pedidos.forEach((p)=>{
 let indice=p._indice;

 div.innerHTML+=`
 <div class="card">
 <h3>🧾 Nota de venta N° ${formatearNumeroNotaVentaPOS(p)}</h3>
 <p><b>👤 Cliente:</b> ${p.cliente||"No registrado"}</p>
 <p><b>🪪 DNI:</b> ${p.dniCliente||"No registrado"}</p>
 <p><b>📞 Teléfono:</b> ${p.telefonoCliente||"No registrado"}</p>
 <p><b>📍 Dirección:</b> ${p.direccionCliente||"No registrada"}</p>
 <p><b>🕒 Fecha de creación:</b> ${p.fechaCreacion ? new Date(Number(p.fechaCreacion)).toLocaleString() : (p.fechaPedido||"")}</p>
 <p><b>📦 Producto:</b> ${p.producto||""}</p>
 <p><b>🏷️ Código:</b> ${p.codigoProducto||p.codigo||""}</p>
 <p><b>💵 Precio del producto:</b> S/. ${p.precioProducto||p.precio||"0"}</p>
 <p><b>🔢 Cantidad:</b> ${p.cantidad||"1"}</p>
 <p><b>🧮 Subtotal:</b> S/. ${p.subtotal||p.precioProducto||p.precio||"0"}</p>
 <p><b>💰 Anticipo recibido:</b> S/. ${p.anticipo||"0"}</p>
 <p><b>💳 Saldo pendiente:</b> S/. ${((Number(p.precioProducto||p.precio||0)*Number(p.cantidad||1))-Number(p.anticipo||0)).toFixed(2)}</p>
 <p><b>📅 Fecha de entrega:</b> ${p.fechaEntrega||""}</p>
 <p><b>📝 Mensaje:</b> ${p.mensajePedido||""}</p>
 <p><b>Estado:</b> ${p.estado||"Pendiente"}</p>
 ${p.estado!=="Entregado" && p.estado!=="Cancelado"?`
 <button onclick="marcarEntregado(${indice})">✅ Marcar entregado</button>
 <button onclick="cancelarPedido(${indice})">❌ Cancelar pedido</button>
 `:
 p.estado==="Cancelado"?`<strong>❌ Cancelado</strong>`:`<strong>✅ Entregado</strong>`}
 </div>`;
 });
}

function filtrarPedidos(){
let campo=document.getElementById("buscadorPedidos");
cargarControlPedidos(campo.value.trim());
}


async function cancelarPedido(i){
let pedidos=JSON.parse(localStorage.getItem("pedidos")||"[]");
if(pedidos[i]){
 pedidos[i].estado="Cancelado";
 localStorage.setItem("pedidos",JSON.stringify(pedidos));

 if(typeof actualizarEstadoPedidoFirebase==="function"){
    await actualizarEstadoPedidoFirebase(pedidos[i]);
 }

 cargarControlPedidos();
}
}

async function marcarEntregado(i){
let pedidos=JSON.parse(localStorage.getItem("pedidos")||"[]");
if(pedidos[i]){
 pedidos[i].estado="Entregado";
 localStorage.setItem("pedidos",JSON.stringify(pedidos));

 if(typeof actualizarEstadoPedidoFirebase==="function"){
    await actualizarEstadoPedidoFirebase(pedidos[i]);
 }

 cargarControlPedidos();
}
}


// ESCANER DE PRODUCTOS
function buscarCodigo(codigo){

 let productos=catalogoProductosAdmin();

 let producto=productos.find(p=>p.codigo.toLowerCase()===codigo.toLowerCase());

 let div=document.getElementById("resultado");

 if(!div)return;

 if(producto){

   div.innerHTML=`
   <h2>✅ Producto encontrado</h2>
   <img class="preview" src="${producto.imagen||''}">
   <h3>${producto.nombre}</h3>
   <p class="dato-producto">Código: ${producto.codigo}</p>
   <p class="dato-producto">Precio: S/. ${producto.precio}</p>
   <button onclick="seleccionarProducto('${producto.id}')">
   🛒 Crear pedido
   </button>
   `;

 }else{

   div.innerHTML=`
   <h2>❌ Producto no encontrado</h2>
   <p>Código escaneado:</p>
   <strong>${codigo}</strong>
   `;
 }

}


async function entrarAdmin(){
 if(window.POSAcceso?.entrarAdmin) return window.POSAcceso.entrarAdmin();
 if(typeof cargarTiendaDesdeFirebase==='function'){
   await cargarTiendaDesdeFirebase();
 }
 let clave=localStorage.getItem("claveAdmin")||"1234";
 let ingreso=prompt("🔐 Ingrese contraseña de administrador:");
 if(ingreso===clave){
   sessionStorage.setItem("adminOK","1");
   location="administracion.html";
 }else{
   alert("Contraseña incorrecta");
 }
}

async function verificarAccesoAdmin(){
 if(window.POSAcceso?.verificarAccesoAdmin) return window.POSAcceso.verificarAccesoAdmin();
 if(typeof cargarTiendaDesdeFirebase==="function"){
   await cargarTiendaDesdeFirebase();
 }

 let clave=localStorage.getItem("claveAdmin");
 if(!clave){
   localStorage.setItem("claveAdmin","1234");
   clave="1234";
 }
 if(sessionStorage.getItem("adminOK")!=="1"){
   let ingreso=prompt("🔐 Ingrese contraseña de administrador:");
   if(ingreso!==clave){
     alert("Acceso denegado");
     location="inicio.html";
   }else{
     sessionStorage.setItem("adminOK","1");
   }
 }
}

window.addEventListener('load',()=>{ setTimeout(cargarLogoPWADesdeFirebase,500); });
