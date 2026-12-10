// Boleta para compartir desde el celular. Conserva el flujo de compartir/descargar
// como imagen y replica la estructura visual de boleta-supermercado.js.
const imagenesTicketPOSCache = new Map();
let contextoMedicionTicketPOS = null;
function cargarImagenTicketPOS(src){
  if(!src)return Promise.resolve(null);
  if(imagenesTicketPOSCache.has(src))return imagenesTicketPOSCache.get(src);
  const promesa=new Promise(resolve=>{
    const img=new Image();
    img.decoding='async';
    try{img.fetchPriority='high';}catch(_){}
    let finalizada=false;
    const terminar=resultado=>{
      if(finalizada)return;
      finalizada=true;
      img.onload=null;
      img.onerror=null;
      if(!resultado)imagenesTicketPOSCache.delete(src);
      resolve(resultado);
    };
    img.onload=()=>terminar(img);
    img.onerror=()=>terminar(null);
    if(/^https:\/\//i.test(src))img.crossOrigin='anonymous';
    img.src=src;
    if(img.complete&&img.naturalWidth>0)terminar(img);
  });
  imagenesTicketPOSCache.set(src,promesa);
  return promesa;
}
async function generarBlobTicketCanvasPOS(pedidoSeleccionado){
  let pedido = pedidoSeleccionado;
  if(!pedido){
    try{ pedido = JSON.parse(localStorage.getItem('ultimoPedido') || 'null'); }
    catch(_){ pedido = null; }
  }
  if(!pedido)throw new Error('Primero genera una venta para crear la boleta.');

  const tienda = localStorage.getItem('nombreTienda') || 'MI TIENDA';
  const logo = localStorage.getItem('logoTienda') || '';
  const contacto = localStorage.getItem('contactoTienda') || '';
  const mensajeCierre = localStorage.getItem('mensajeTicket') || '';
  const metodoPago = pedido.metodoPago || document.querySelector('[name="metodoPagoPro"]:checked')?.value || '';
  const qrPago = (metodoPago === 'Yape' || metodoPago === 'Plin')
    ? (localStorage.getItem('qrPago' + metodoPago) || '') : '';

  const ancho = 576; // Equivalente visual de 80 mm a resolución nítida para compartir.
  const margen = 30;
  const anchoContenido = ancho - margen * 2;
  const items = Array.isArray(pedido.items) && pedido.items.length
    ? pedido.items.map(x => ({
        nombre: String(x.nombre || 'Producto'),
        codigo: String(x.codigo || ''),
        cantidad: Math.max(1, Number(x.cantidad) || 1),
        precio: Number(x.precio) || 0
      }))
    : [{
        nombre: String(pedido.producto || 'Producto'),
        codigo: String(pedido.codigo || ''),
        cantidad: Math.max(1, Number(pedido.cantidad) || 1),
        precio: Number(pedido.precio) || 0
      }];
  const total = items.reduce((s, x) => s + x.cantidad * x.precio, 0);
  const unidades = items.reduce((s, x) => s + x.cantidad, 0);
  const fecha = pedido.fechaCreacion ? new Date(pedido.fechaCreacion) : new Date();
  const fechaTexto = Number.isNaN(fecha.getTime())
    ? new Date().toLocaleString('es-PE')
    : fecha.toLocaleString('es-PE', {dateStyle:'short', timeStyle:'short'});
  const nota = String(pedido.mensajePedido || '').trim();
  const codigoNotaVentaRaw = String(pedido.numeroNotaVenta || (window.POSNotaVenta?.codigo ? window.POSNotaVenta.codigo(pedido) : pedido.numero||'')).trim();
  const codigoNotaVentaMatch = codigoNotaVentaRaw.match(/^(?:POS\s+)?B-(\d+)$/i);
  const numeroNotaVenta = codigoNotaVentaMatch ? 'B-'+codigoNotaVentaMatch[1].padStart(6,'0') : codigoNotaVentaRaw;

  if(!contextoMedicionTicketPOS){
    const lienzoMedicion=document.createElement('canvas');
    contextoMedicionTicketPOS=lienzoMedicion.getContext('2d');
  }
  const medir = contextoMedicionTicketPOS;
  const operaciones = [];
  const fuente = (size, bold=false) => `${bold ? '700' : '400'} ${size}px Arial, Helvetica, sans-serif`;

  function partirTexto(texto, size, bold, maxWidth){
    medir.font = fuente(size, bold);
    const palabras = String(texto == null ? '' : texto).split(/\s+/).filter(Boolean);
    if(!palabras.length) return [''];
    const lineas = [];
    let linea = '';
    palabras.forEach(palabra => {
      let prueba = linea ? linea + ' ' + palabra : palabra;
      if(medir.measureText(prueba).width <= maxWidth){
        linea = prueba;
        return;
      }
      if(linea){ lineas.push(linea); linea = ''; }
      if(medir.measureText(palabra).width <= maxWidth){
        linea = palabra;
      }else{
        let fragmento = '';
        for(const caracter of palabra){
          const siguiente = fragmento + caracter;
          if(fragmento && medir.measureText(siguiente).width > maxWidth){
            lineas.push(fragmento);
            fragmento = caracter;
          }else fragmento = siguiente;
        }
        linea = fragmento;
      }
    });
    if(linea) lineas.push(linea);
    return lineas.length ? lineas : [''];
  }

  function agregarTexto(texto, size=23, bold=false, align='left', margenArriba=0, margenAbajo=5){
    const lineas = partirTexto(texto, size, bold, anchoContenido);
    const altoLinea = Math.ceil(size * 1.43);
    operaciones.push({tipo:'texto', texto:String(texto || ''), lineas, size, bold, align,
      margenArriba, margenAbajo, altoLinea,
      alto:margenArriba + lineas.length * altoLinea + margenAbajo});
  }

  function agregarDato(etiqueta, valor, destacado=false){
    if(valor === undefined || valor === null || String(valor).trim() === '') return;
    const size = 23;
    const etiquetaTexto = String(etiqueta) + ': ';
    medir.font = fuente(size, destacado);
    const anchoEtiqueta = medir.measureText(etiquetaTexto).width;
    const primeraLinea = partirTexto(String(valor), size, false, Math.max(80, anchoContenido - anchoEtiqueta));
    const lineas = primeraLinea;
    const altoLinea = Math.ceil(size * 1.43);
    operaciones.push({tipo:'dato', etiquetaTexto, anchoEtiqueta, lineas, size, destacado,
      altoLinea, margenArriba:0, margenAbajo:5,
      alto:lineas.length * altoLinea + 5});
  }

  function agregarSeparador(){
    operaciones.push({tipo:'separador', alto:34});
  }

  function agregarFila(left, right, size=21, bold=false, margenArriba=3, margenAbajo=5){
    medir.font = fuente(size, bold);
    const anchoDerecha = medir.measureText(String(right)).width;
    const lineas = partirTexto(String(left), size, bold, Math.max(100, anchoContenido - anchoDerecha - 16));
    const altoLinea = Math.ceil(size * 1.42);
    operaciones.push({tipo:'fila', lineas, right:String(right), size, bold, altoLinea,
      margenArriba, margenAbajo, alto:margenArriba + lineas.length * altoLinea + margenAbajo});
  }

  // Encabezado equivalente al de la plantilla HTML usada en PC.
  agregarTexto(tienda, 36, true, 'center', 3, 2);
  if(contacto) agregarTexto('Tel: ' + contacto, 21, false, 'center', 0, 3);
  agregarSeparador();
  agregarTexto('NOTA DE VENTA', 27, true, 'center', 0, 1);
  agregarSeparador();

  agregarDato('Nota de venta N°', numeroNotaVenta);
  agregarDato('Fecha', fechaTexto, true);
  agregarDato('Cliente', pedido.cliente || 'Público general', true);
  agregarDato('DNI', pedido.dniCliente, true);
  agregarDato('Teléfono', pedido.telefonoCliente, true);
  agregarDato('Dirección', pedido.direccionCliente, true);
  agregarSeparador();
  agregarTexto('DESCRIPCIÓN / CANT. × P.U.', 19, true, 'left', 0, 1);
  agregarSeparador();

  items.forEach(item => {
    agregarTexto(item.nombre, 23, true, 'left', 4, 0);
    if(item.codigo) agregarTexto('Código: ' + item.codigo, 21, false, 'left', 0, 0);
    agregarFila(`${item.cantidad} × S/ ${item.precio.toFixed(2)}`, 'S/ ' + (item.cantidad * item.precio).toFixed(2), 21, false, 3, 7);
  });

  agregarSeparador();
  agregarFila('ARTÍCULOS', String(unidades), 21, false, 2, 3);
  agregarFila('TOTAL A PAGAR', 'S/ ' + total.toFixed(2), 25, true, 2, 5);

  if(metodoPago){
    agregarSeparador();
    agregarTexto('MÉTODO DE PAGO: ' + metodoPago.toUpperCase(), 23, true, 'center', 2, 5);
    if(qrPago) operaciones.push({tipo:'qr', src:qrPago, size:Math.round(38 * 7.2), alto:Math.round(38 * 7.2) + 44});
  }

  agregarSeparador();
  if(nota) agregarTexto('NOTA: ' + nota, 21, false, 'left', 0, 8);
  if(mensajeCierre) agregarTexto(mensajeCierre, 19, false, 'center', 0, 4);
  agregarTexto('¡GRACIAS POR SU COMPRA!', 21, true, 'center', 4, 1);
  agregarTexto('VUELVA PRONTO', 19, false, 'center', 0, 3);
  agregarTexto('Nota de venta. No es comprobante electrónico SUNAT.', 17, false, 'center', 7, 2);

  let canvas=null;
  let ctx=null;
  let y=28;

  function dibujarOperacion(op){
    y += op.margenArriba || 0;
    if(op.tipo === 'separador'){
      ctx.save();
      ctx.strokeStyle = '#777';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(margen, y + 12);
      ctx.lineTo(ancho - margen, y + 12);
      ctx.stroke();
      ctx.restore();
      y += op.alto;
      return;
    }
    if(op.tipo === 'texto'){
      ctx.font = fuente(op.size, op.bold);
      ctx.fillStyle = '#000';
      ctx.textAlign = op.align;
      const x = op.align === 'center' ? ancho / 2 : (op.align === 'right' ? ancho - margen : margen);
      op.lineas.forEach(linea => { ctx.fillText(linea, x, y + op.size); y += op.altoLinea; });
      y += op.margenAbajo;
      return;
    }
    if(op.tipo === 'dato'){
      ctx.textAlign = 'left';
      ctx.font = fuente(op.size, op.destacado);
      ctx.fillText(op.etiquetaTexto, margen, y + op.size);
      ctx.font = fuente(op.size, false);
      op.lineas.forEach((linea, index) => {
        const x = index === 0 ? margen + op.anchoEtiqueta : margen + 12;
        ctx.fillText(linea, x, y + op.size);
        y += op.altoLinea;
      });
      y += op.margenAbajo;
      return;
    }
    if(op.tipo === 'fila'){
      ctx.font = fuente(op.size, op.bold);
      ctx.textAlign = 'left';
      op.lineas.forEach((linea, index) => {
        ctx.fillText(linea, margen, y + op.size);
        if(index === 0){
          ctx.textAlign = 'right';
          ctx.fillText(op.right, ancho - margen, y + op.size);
          ctx.textAlign = 'left';
        }
        y += op.altoLinea;
      });
      y += op.margenAbajo;
      return;
    }
    if(op.tipo === 'qr'){
      // Se dibuja después de cargar el QR para mantener el mismo orden de la plantilla PC.
      return;
    }
  }

  async function generar(){
    // Logo y QR se cargan en paralelo y se reutilizan si ya fueron decodificados.
    const qrOperacion=operaciones.find(op=>op.tipo==='qr');
    const [logoImg,qrImg]=await Promise.all([
      logo?cargarImagenTicketPOS(logo):Promise.resolve(null),
      qrOperacion?cargarImagenTicketPOS(qrOperacion.src):Promise.resolve(null)
    ]);

    const maxLogo=Math.round(14*7.2);
    let logoAncho=0,logoAlto=0;
    if(logoImg){
      const ratio=Math.min(maxLogo/logoImg.width,maxLogo/logoImg.height,1);
      logoAncho=logoImg.width*ratio;
      logoAlto=logoImg.height*ratio;
    }
    // El alto se calcula con el contenido real. Así se evita crear un segundo
    // canvas solo para recortar la imagen antes de codificarla como PNG.
    const altoOperaciones=operaciones.reduce((s,op)=>s+(op.tipo==='qr'?(qrImg?op.size+40:0):op.alto),0);
    const altoFinal=Math.max(1,Math.ceil(28+(logoImg?logoAlto+10:0)+altoOperaciones+24));
    // OffscreenCanvas permite que el navegador prepare la imagen sin bloquear
    // tanto la interfaz móvil. El lienzo HTML queda como respaldo compatible.
    const usarOffscreen=typeof OffscreenCanvas==='function'&&typeof OffscreenCanvas.prototype.convertToBlob==='function';
    canvas=usarOffscreen?new OffscreenCanvas(ancho,altoFinal):document.createElement('canvas');
    if(!usarOffscreen){canvas.width=ancho;canvas.height=altoFinal;}
    ctx=canvas.getContext('2d',{alpha:false,desynchronized:true})||canvas.getContext('2d');
    if(!ctx)throw new Error('No se pudo preparar el lienzo de la boleta.');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#000';
    y=28;

    if(logoImg){
      ctx.drawImage(logoImg,(ancho-logoAncho)/2,y,logoAncho,logoAlto);
      y+=logoAlto+10;
    }

    for(const op of operaciones){
      if(op.tipo==='qr'){
        if(qrImg){
          const size=op.size;
          ctx.fillStyle='#fff';
          ctx.fillRect((ancho-size)/2,y,size,size);
          ctx.drawImage(qrImg,(ancho-size)/2,y,size,size);
          y+=size+8;
          ctx.font=fuente(19,false);
          ctx.textAlign='center';
          ctx.fillStyle='#000';
          ctx.fillText('Escanea para pagar con '+metodoPago,ancho/2,y+19);
          y+=32;
        }
      }else dibujarOperacion(op);
    }

    if(typeof canvas.convertToBlob==='function'){
      const blob=await canvas.convertToBlob({type:'image/png'});
      if(!blob)throw new Error('No se pudo codificar la boleta.');
      return blob;
    }
    return await new Promise((resolve,reject)=>{
      canvas.toBlob(blob=>{
        if(blob)resolve(blob);
        else reject(new Error('No se pudo codificar la boleta.'));
      },'image/png');
    });
  }

  return generar();
}

// Se conserva una sola boleta PNG preparada en memoria. Al generarse la venta,
// el lienzo se dibuja en segundo plano y el botón del teléfono solo comparte
// el archivo ya preparado, sin volver a medir ni dibujar todos los productos.
let ticketCanvasClavePreparadaPOS='';
let ticketCanvasPromesaPreparadaPOS=null;
let ticketCanvasBlobPreparadoPOS=null;
function claveTicketCanvasPOS(pedido){
  const metodo=pedido.metodoPago||document.querySelector('[name="metodoPagoPro"]:checked')?.value||'';
  const logo=localStorage.getItem('logoTienda')||'';
  const qr=(metodo==='Yape'||metodo==='Plin')?(localStorage.getItem('qrPago'+metodo)||''):'';
  const datos=JSON.stringify({
    id:pedido.identificadorUnicoPOS||pedido.numeroNotaVenta||pedido.numero||pedido.fechaCreacion,
    fecha:pedido.fechaCreacion,items:pedido.items||null,producto:pedido.producto,codigo:pedido.codigo,
    cantidad:pedido.cantidad,precio:pedido.precio,total:pedido.total,subtotal:pedido.subtotal,
    cliente:pedido.cliente,dni:pedido.dniCliente,telefono:pedido.telefonoCliente,direccion:pedido.direccionCliente,
    mensaje:pedido.mensajePedido,metodo,logo:[logo.length,logo.slice(0,32),logo.slice(-32)],
    qr:[qr.length,qr.slice(0,32),qr.slice(-32)],cierre:localStorage.getItem('mensajeTicket')||''
  });
  let hash=2166136261;
  for(let i=0;i<datos.length;i++){hash^=datos.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return (hash>>>0)+'-'+datos.length;
}
function prepararTicketCanvasPOS(pedido){
  if(!pedido)return Promise.resolve(null);
  const clave=claveTicketCanvasPOS(pedido);
  if(clave===ticketCanvasClavePreparadaPOS&&ticketCanvasBlobPreparadoPOS)return Promise.resolve(ticketCanvasBlobPreparadoPOS);
  if(clave===ticketCanvasClavePreparadaPOS&&ticketCanvasPromesaPreparadaPOS)return ticketCanvasPromesaPreparadaPOS;
  ticketCanvasClavePreparadaPOS=clave;
  ticketCanvasBlobPreparadoPOS=null;
  ticketCanvasPromesaPreparadaPOS=generarBlobTicketCanvasPOS(pedido).then(blob=>{
    if(ticketCanvasClavePreparadaPOS===clave)ticketCanvasBlobPreparadoPOS=blob;
    return blob;
  }).catch(error=>{
    if(ticketCanvasClavePreparadaPOS===clave){
      ticketCanvasClavePreparadaPOS='';
      ticketCanvasPromesaPreparadaPOS=null;
      ticketCanvasBlobPreparadoPOS=null;
    }
    throw error;
  });
  return ticketCanvasPromesaPreparadaPOS;
}


// Genera la misma boleta del lienzo, pero con texto vectorial SVG.
// Se usa exclusivamente en el botón PC para evitar la pérdida de nitidez PNG.
async function generarSVGTicketVectorialPOS(pedidoSeleccionado){
  let pedido=pedidoSeleccionado;
  if(!pedido){
    try{pedido=JSON.parse(localStorage.getItem('ultimoPedido')||'null');}
    catch(_){pedido=null;}
  }
  if(!pedido)throw new Error('Primero genera una venta para crear la boleta.');

  const tienda=localStorage.getItem('nombreTienda')||'MI TIENDA';
  const logo=localStorage.getItem('logoTienda')||'';
  const contacto=localStorage.getItem('contactoTienda')||'';
  const mensajeCierre=localStorage.getItem('mensajeTicket')||'';
  const metodoPago=pedido.metodoPago||document.querySelector('[name="metodoPagoPro"]:checked')?.value||'';
  const qrPago=(metodoPago==='Yape'||metodoPago==='Plin')?(localStorage.getItem('qrPago'+metodoPago)||''):'';
  const ancho=576, margen=30, anchoContenido=ancho-margen*2;
  const items=Array.isArray(pedido.items)&&pedido.items.length
    ?pedido.items.map(x=>({nombre:String(x.nombre||'Producto'),codigo:String(x.codigo||''),cantidad:Math.max(1,Number(x.cantidad)||1),precio:Number(x.precio)||0}))
    :[{nombre:String(pedido.producto||'Producto'),codigo:String(pedido.codigo||''),cantidad:Math.max(1,Number(pedido.cantidad)||1),precio:Number(pedido.precio)||0}];
  const total=items.reduce((s,x)=>s+x.cantidad*x.precio,0);
  const unidades=items.reduce((s,x)=>s+x.cantidad,0);
  const fecha=pedido.fechaCreacion?new Date(pedido.fechaCreacion):new Date();
  const fechaTexto=Number.isNaN(fecha.getTime())?new Date().toLocaleString('es-PE'):fecha.toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'});
  const nota=String(pedido.mensajePedido||'').trim();
  const codigoRaw=String(pedido.numeroNotaVenta||(window.POSNotaVenta?.codigo?window.POSNotaVenta.codigo(pedido):pedido.numero||'')).trim();
  const match=codigoRaw.match(/^(?:POS\s+)?B-(\d+)$/i);
  const numeroNotaVenta=match?'B-'+match[1].padStart(6,'0'):codigoRaw;

  if(!contextoMedicionTicketPOS){
    const lienzoMedicion=document.createElement('canvas');
    contextoMedicionTicketPOS=lienzoMedicion.getContext('2d');
  }
  const medir=contextoMedicionTicketPOS;
  const operaciones=[];
  const fuente=(size,bold=false)=>`${bold?'700':'400'} ${size}px Arial, Helvetica, sans-serif`;
  function partirTexto(texto,size,bold,maxWidth){
    medir.font=fuente(size,bold);
    const palabras=String(texto==null?'':texto).split(/\s+/).filter(Boolean);
    if(!palabras.length)return [''];
    const lineas=[];let linea='';
    palabras.forEach(palabra=>{
      const prueba=linea?linea+' '+palabra:palabra;
      if(medir.measureText(prueba).width<=maxWidth){linea=prueba;return;}
      if(linea){lineas.push(linea);linea='';}
      if(medir.measureText(palabra).width<=maxWidth){linea=palabra;return;}
      let fragmento='';
      for(const caracter of palabra){
        const siguiente=fragmento+caracter;
        if(fragmento&&medir.measureText(siguiente).width>maxWidth){lineas.push(fragmento);fragmento=caracter;}
        else fragmento=siguiente;
      }
      linea=fragmento;
    });
    if(linea)lineas.push(linea);
    return lineas.length?lineas:[''];
  }
  function agregarTexto(texto,size=23,bold=false,align='left',margenArriba=0,margenAbajo=5){
    const lineas=partirTexto(texto,size,bold,anchoContenido);
    const altoLinea=Math.ceil(size*1.43);
    operaciones.push({tipo:'texto',lineas,size,bold,align,margenArriba,margenAbajo,altoLinea,alto:margenArriba+lineas.length*altoLinea+margenAbajo});
  }
  function agregarDato(etiqueta,valor,destacado=false){
    if(valor===undefined||valor===null||String(valor).trim()==='')return;
    const size=23,etiquetaTexto=String(etiqueta)+': ';
    medir.font=fuente(size,destacado);
    const anchoEtiqueta=medir.measureText(etiquetaTexto).width;
    const lineas=partirTexto(String(valor),size,false,Math.max(80,anchoContenido-anchoEtiqueta));
    const altoLinea=Math.ceil(size*1.43);
    operaciones.push({tipo:'dato',etiquetaTexto,anchoEtiqueta,lineas,size,destacado,altoLinea,margenArriba:0,margenAbajo:5,alto:lineas.length*altoLinea+5});
  }
  function agregarSeparador(){operaciones.push({tipo:'separador',alto:34});}
  function agregarFila(left,right,size=21,bold=false,margenArriba=3,margenAbajo=5){
    medir.font=fuente(size,bold);
    const anchoDerecha=medir.measureText(String(right)).width;
    const lineas=partirTexto(String(left),size,bold,Math.max(100,anchoContenido-anchoDerecha-16));
    const altoLinea=Math.ceil(size*1.42);
    operaciones.push({tipo:'fila',lineas,right:String(right),size,bold,altoLinea,margenArriba,margenAbajo,alto:margenArriba+lineas.length*altoLinea+margenAbajo});
  }

  agregarTexto(tienda,36,true,'center',3,2);
  if(contacto)agregarTexto('Tel: '+contacto,21,false,'center',0,3);
  agregarSeparador();
  agregarTexto('NOTA DE VENTA',27,true,'center',0,1);
  agregarSeparador();
  agregarDato('Nota de venta N°',numeroNotaVenta);
  agregarDato('Fecha',fechaTexto,true);
  agregarDato('Cliente',pedido.cliente||'Público general',true);
  agregarDato('DNI',pedido.dniCliente,true);
  agregarDato('Teléfono',pedido.telefonoCliente,true);
  agregarDato('Dirección',pedido.direccionCliente,true);
  agregarSeparador();
  agregarTexto('DESCRIPCIÓN / CANT. × P.U.',19,true,'left',0,1);
  agregarSeparador();
  items.forEach(item=>{
    agregarTexto(item.nombre,23,true,'left',4,0);
    if(item.codigo)agregarTexto('Código: '+item.codigo,21,false,'left',0,0);
    agregarFila(`${item.cantidad} × S/ ${item.precio.toFixed(2)}`,'S/ '+(item.cantidad*item.precio).toFixed(2),21,false,3,7);
  });
  agregarSeparador();
  agregarFila('ARTÍCULOS',String(unidades),21,false,2,3);
  agregarFila('TOTAL A PAGAR','S/ '+total.toFixed(2),25,true,2,5);
  if(metodoPago){
    agregarSeparador();
    agregarTexto('MÉTODO DE PAGO: '+metodoPago.toUpperCase(),23,true,'center',2,5);
    if(qrPago)operaciones.push({tipo:'qr',src:qrPago,size:Math.round(38*7.2),alto:Math.round(38*7.2)+44});
  }
  agregarSeparador();
  if(nota)agregarTexto('NOTA: '+nota,21,false,'left',0,8);
  if(mensajeCierre)agregarTexto(mensajeCierre,19,false,'center',0,4);
  agregarTexto('¡GRACIAS POR SU COMPRA!',21,true,'center',4,1);
  agregarTexto('VUELVA PRONTO',19,false,'center',0,3);
  agregarTexto('Nota de venta. No es comprobante electrónico SUNAT.',17,false,'center',7,2);

  const qrOperacion=operaciones.find(op=>op.tipo==='qr');
  const [logoImg,qrImg]=await Promise.all([
    logo?cargarImagenTicketPOS(logo):Promise.resolve(null),
    qrOperacion?cargarImagenTicketPOS(qrOperacion.src):Promise.resolve(null)
  ]);
  const maxLogo=Math.round(14*7.2);
  let logoAncho=0,logoAlto=0;
  if(logoImg){const ratio=Math.min(maxLogo/logoImg.width,maxLogo/logoImg.height,1);logoAncho=logoImg.width*ratio;logoAlto=logoImg.height*ratio;}
  const altoOperaciones=operaciones.reduce((s,op)=>s+(op.tipo==='qr'?(qrImg?op.size+44:0):op.alto),0);
  const altoFinal=Math.max(1,Math.ceil(28+(logoImg?logoAlto+10:0)+altoOperaciones+24));
  const escaparXML=valor=>String(valor??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function imagenComoDataURI(img){
    if(!img)return '';
    try{
      const c=document.createElement('canvas');c.width=img.naturalWidth||img.width;c.height=img.naturalHeight||img.height;
      const cx=c.getContext('2d');cx.drawImage(img,0,0);return c.toDataURL('image/png');
    }catch(_){return img.src||'';}
  }
  const logoHref=imagenComoDataURI(logoImg),qrHref=imagenComoDataURI(qrImg);
  const partes=[];
  const textoSVG=(valor,x,y,size,bold=false,anchor='start')=>partes.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${bold?700:400}" fill="#000">${escaparXML(valor)}</text>`);
  let y=28;
  if(logoImg&&logoHref){
    partes.push(`<image href="${escaparXML(logoHref)}" x="${(ancho-logoAncho)/2}" y="${y}" width="${logoAncho}" height="${logoAlto}" preserveAspectRatio="xMidYMid meet"/>`);
    y+=logoAlto+10;
  }
  for(const op of operaciones){
    y+=op.margenArriba||0;
    if(op.tipo==='separador'){
      partes.push(`<line x1="${margen}" y1="${y+12}" x2="${ancho-margen}" y2="${y+12}" stroke="#777" stroke-width="1.5" stroke-dasharray="7 6"/>`);
      y+=op.alto;
    }else if(op.tipo==='texto'){
      const x=op.align==='center'?ancho/2:(op.align==='right'?ancho-margen:margen);
      const anchor=op.align==='center'?'middle':(op.align==='right'?'end':'start');
      op.lineas.forEach(linea=>{textoSVG(linea,x,y+op.size,op.size,op.bold,anchor);y+=op.altoLinea;});
      y+=op.margenAbajo;
    }else if(op.tipo==='dato'){
      textoSVG(op.etiquetaTexto,margen,y+op.size,op.size,op.destacado,'start');
      op.lineas.forEach((linea,index)=>{textoSVG(linea,index===0?margen+op.anchoEtiqueta:margen+12,y+op.size,op.size,false,'start');y+=op.altoLinea;});
      y+=op.margenAbajo;
    }else if(op.tipo==='fila'){
      op.lineas.forEach((linea,index)=>{
        textoSVG(linea,margen,y+op.size,op.size,op.bold,'start');
        if(index===0)textoSVG(op.right,ancho-margen,y+op.size,op.size,op.bold,'end');
        y+=op.altoLinea;
      });
      y+=op.margenAbajo;
    }else if(op.tipo==='qr'){
      if(qrImg&&qrHref){
        const size=op.size;
        partes.push(`<image href="${escaparXML(qrHref)}" x="${(ancho-size)/2}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" image-rendering="auto"/>`);
        y+=size+8;
        textoSVG('Escanea para pagar con '+metodoPago,ancho/2,y+19,19,false,'middle');
        y+=32;
      }
    }
  }
  const altoMm=altoFinal/8;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="72mm" height="${altoMm}mm" viewBox="0 0 ${ancho} ${altoFinal}" version="1.1" role="img" aria-label="Nota de venta">${partes.join('')}</svg>`;
  return {svg,altoPx:altoFinal,altoMm};
}
window.generarSVGTicketVectorialPOS=generarSVGTicketVectorialPOS;

window.prepararTicketCanvasPOS=prepararTicketCanvasPOS;

function finalizarCompartirTicketCanvasPOS(){
  if(typeof window.mostrarDialogoFinVenta==='function')window.mostrarDialogoFinVenta();
}
function compartirBlobTicketCanvasPOS(blob){
  if(!blob)throw new Error('No se pudo crear la imagen de la boleta.');
  const archivo=new File([blob],'ticket-80mm.png',{type:'image/png'});
  if(navigator.share&&navigator.canShare&&navigator.canShare({files:[archivo]})){
    // Se invoca navigator.share en el mismo gesto del usuario cuando el PNG
    // ya está en memoria, conservando la activación requerida por móviles.
    let resultado;
    try{resultado=navigator.share({files:[archivo]});}
    catch(error){console.log(error);finalizarCompartirTicketCanvasPOS();return;}
    Promise.resolve(resultado).then(finalizarCompartirTicketCanvasPOS).catch(error=>{
      // Cancelar la hoja de compartir no debe abrir el registro del cliente.
      console.log(error);
    });
    return;
  }
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='ticket-80mm.png';a.style.display='none';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  finalizarCompartirTicketCanvasPOS();
}
function imprimirTicketCanvas(pedidoSeleccionado){
  let pedido=pedidoSeleccionado;
  if(!pedido){
    try{pedido=JSON.parse(localStorage.getItem('ultimoPedido')||'null');}
    catch(_){pedido=null;}
  }
  if(!pedido){alert('Primero genera una venta para crear la boleta.');return;}
  let clave='';
  try{clave=claveTicketCanvasPOS(pedido);}catch(_){}
  if(clave&&clave===ticketCanvasClavePreparadaPOS&&ticketCanvasBlobPreparadoPOS){
    try{compartirBlobTicketCanvasPOS(ticketCanvasBlobPreparadoPOS);}
    catch(error){console.error('No se pudo compartir la boleta:',error);alert('No se pudo generar la imagen de la boleta.');}
    return;
  }
  prepararTicketCanvasPOS(pedido).then(blob=>{
    compartirBlobTicketCanvasPOS(blob);
  }).catch(error=>{
    console.error('No se pudo generar la boleta para compartir:',error);
    alert('No se pudo generar la imagen de la boleta.');
  });
}
window.imprimirTicketCanvas=imprimirTicketCanvas;


// Precarga el logotipo y el QR seleccionado mientras el usuario completa la venta.
// No abre ventanas ni comparte archivos; solo prepara recursos que luego reutiliza el ticket.
(function prepararRecursosTicketPOS(){
  if(typeof document==='undefined'||typeof localStorage==='undefined')return;
  const precargar=()=>{
    const logo=localStorage.getItem('logoTienda')||'';
    if(logo)cargarImagenTicketPOS(logo).catch(()=>{});
    const metodo=document.querySelector('[name="metodoPagoPro"]:checked')?.value||'';
    if(metodo==='Yape'||metodo==='Plin'){
      const qr=localStorage.getItem('qrPago'+metodo)||'';
      if(qr)cargarImagenTicketPOS(qr).catch(()=>{});
    }
  };
  const programar=()=>{
    // La precarga de recursos no bloquea la interfaz y evita que Phone espere
    // por primera vez al descargar el logotipo o el QR.
    window.setTimeout(precargar,0);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',programar,{once:true});
  else programar();
  document.addEventListener('change',evento=>{
    if(evento.target?.name==='metodoPagoPro')precargar();
  });
})();
