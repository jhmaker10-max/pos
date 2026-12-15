// Confirmaciones posteriores a la boleta: registro opcional de cliente y limpieza del carrito.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const CLAVE_DIALOGO='pos_ultimo_pedido_con_dialogo_v1';
 let dialogoEnProceso=false;
 let pedidoPostVenta=null;
 let ultimoPedidoConDialogo='';
 try{ultimoPedidoConDialogo=sessionStorage.getItem(CLAVE_DIALOGO)||'';}catch(_){ }

 const esCarrito=()=>new URLSearchParams(location.search).get('desde')==='escaner';
 function ventaGenerada(){
  if(esCarrito())return !!window.pedidoEscaneadoYaGenerado;
  return window.pedidoRegistradoEnPantalla===true;
 }
 function leerUltimoPedido(){
  try{return JSON.parse(localStorage.getItem('ultimoPedido')||'null');}
  catch(_){return null;}
 }
 function identidadPedido(pedido){
  if(!pedido)return '';
  const identificador=pedido.identificadorUnicoPOS||pedido.numero||pedido.numeroNotaVenta;
  if(identificador)return String(identificador);
  return [pedido.fechaCreacion||'',pedido.producto||'',pedido.codigo||'',pedido.total||''].join('|');
 }
 function cerrarRegistro(){
  const fondo=$('dialogoRegistroCliente');
  if(fondo)fondo.hidden=true;
 }
 function cerrarCarrito(){
  const fondo=$('dialogoFinVenta');
  if(fondo)fondo.hidden=true;
  document.body.classList.remove('fin-venta-abierta');
  dialogoEnProceso=false;
  pedidoPostVenta=null;
 }
 function mostrarConfirmacionCarrito(){
  cerrarRegistro();
  const fondo=$('dialogoFinVenta');
  if(!fondo){
   document.body.classList.remove('fin-venta-abierta');
   dialogoEnProceso=false;
   return;
  }
  fondo.hidden=false;
  document.body.classList.add('fin-venta-abierta');
  $('finVentaMantener')?.focus();
 }
 function mostrarPreguntaRegistro(pedido){
  const fondo=$('dialogoRegistroCliente');
  if(!fondo){mostrarConfirmacionCarrito();return;}
  pedidoPostVenta=pedido;
  const nombre=$('registroClienteDatos');
  if(nombre){
   const partes=[pedido.cliente,pedido.dniCliente?'DNI: '+pedido.dniCliente:'',pedido.telefonoCliente?'Tel.: '+pedido.telefonoCliente:''].filter(Boolean);
   nombre.textContent=partes.join(' · ');
  }
  const estado=$('registroClienteEstado');
  if(estado){estado.hidden=true;estado.textContent='';}
  const guardar=$('registroClienteGuardar');
  if(guardar){guardar.disabled=false;guardar.textContent='Registrar cliente';}
  const omitir=$('registroClienteOmitir');
  if(omitir)omitir.disabled=false;
  fondo.hidden=false;
  document.body.classList.add('fin-venta-abierta');
  guardar?.focus();
 }

 window.mostrarDialogoFinVenta=async function(){
  if(dialogoEnProceso||!ventaGenerada())return;
  const pedido=leerUltimoPedido();
  const idPedido=identidadPedido(pedido);
  // Evita abrir el diálogo varias veces por una misma impresión, pero permite
  // volver a mostrarlo cuando se genera una venta distinta en la misma pestaña.
  if(idPedido&&idPedido===ultimoPedidoConDialogo)return;
  if(idPedido){
   ultimoPedidoConDialogo=idPedido;
   try{sessionStorage.setItem(CLAVE_DIALOGO,idPedido);}catch(_){ }
  }
  dialogoEnProceso=true;
  try{
   if(pedido&&window.POSClientes&&typeof window.POSClientes.prepararClientePostVenta==='function'){
    const resultado=await window.POSClientes.prepararClientePostVenta(pedido);
    if(resultado?.requiereRegistro){mostrarPreguntaRegistro(pedido);return;}
   }
  }catch(error){
   console.warn('No se pudo comprobar el registro del cliente:',error);
  }
  mostrarConfirmacionCarrito();
 };

 function limpiarCarritoYVolver(){
  // El carrito de tienda y el del escáner se limpian sin tocar ventas ni stock.
  for(const clave of ['maiteCarritoV1','maitePagoEscaneadoV1','maiteEscaneoMultipleV1']){
   try{sessionStorage.removeItem(clave);}catch(error){console.warn('No se pudo limpiar '+clave,error);}
  }
  cerrarCarrito();
  location.href='inicio.html';
 }

 document.addEventListener('DOMContentLoaded',()=>{
  $('finVentaMantener')?.addEventListener('click',cerrarCarrito);
  $('finVentaVaciar')?.addEventListener('click',limpiarCarritoYVolver);
  $('registroClienteOmitir')?.addEventListener('click',()=>{
   cerrarRegistro();
   mostrarConfirmacionCarrito();
  });
  $('registroClienteGuardar')?.addEventListener('click',async()=>{
   const boton=$('registroClienteGuardar');
   const omitir=$('registroClienteOmitir');
   const estado=$('registroClienteEstado');
   if(!pedidoPostVenta||!window.POSClientes?.registrarClienteDesdeVenta){
    cerrarRegistro();
    mostrarConfirmacionCarrito();
    return;
   }
   boton.disabled=true;
   if(omitir)omitir.disabled=true;
   boton.textContent='Guardando…';
   try{
    const resultado=await window.POSClientes.registrarClienteDesdeVenta(pedidoPostVenta);
    if(!resultado?.ok)throw new Error(resultado?.mensaje||'No se pudo registrar el cliente.');
    if(estado){
     estado.hidden=false;
     estado.textContent=resultado.pendiente
      ?'Cliente guardado en este dispositivo; se sincronizará con Firebase cuando haya conexión.'
      :'Cliente registrado correctamente.';
    }
    boton.textContent='Registrado';
    setTimeout(()=>{
     cerrarRegistro();
     mostrarConfirmacionCarrito();
    },resultado.pendiente?1300:650);
   }catch(error){
    console.error('Registro de cliente:',error);
    if(estado){
     estado.hidden=false;
     estado.textContent='No se pudo completar el registro: '+(error.message||'Inténtalo nuevamente.');
    }
    boton.disabled=false;
    if(omitir)omitir.disabled=false;
    boton.textContent='Reintentar';
   }
  });
 });
})();
