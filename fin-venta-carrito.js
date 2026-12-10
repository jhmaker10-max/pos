// Confirmaciones posteriores a la boleta: registro opcional de cliente y limpieza del carrito.
(function(){
 'use strict';
 let abiertoUnaVez=false;
 let pedidoPostVenta=null;
 const $=id=>document.getElementById(id);
 const esCarrito=()=>new URLSearchParams(location.search).get('desde')==='escaner';
 function ventaGenerada(){
   if(esCarrito()) return !!window.pedidoEscaneadoYaGenerado;
   return window.pedidoRegistradoEnPantalla===true;
 }
 function cerrarRegistro(){
   const fondo=$('dialogoRegistroCliente');if(fondo)fondo.hidden=true;
 }
 function cerrarCarrito(){
   const fondo=$('dialogoFinVenta');if(!fondo)return;
   fondo.hidden=true;document.body.classList.remove('fin-venta-abierta');
 }
 function mostrarConfirmacionCarrito(){
   cerrarRegistro();
   const fondo=$('dialogoFinVenta');if(!fondo){document.body.classList.remove('fin-venta-abierta');return;}
   fondo.hidden=false;document.body.classList.add('fin-venta-abierta');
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
   const estado=$('registroClienteEstado');if(estado){estado.hidden=true;estado.textContent='';}
   const guardar=$('registroClienteGuardar');if(guardar){guardar.disabled=false;guardar.textContent='Registrar cliente';}
   const omitir=$('registroClienteOmitir');if(omitir)omitir.disabled=false;
   fondo.hidden=false;document.body.classList.add('fin-venta-abierta');
   guardar?.focus();
 }
 window.mostrarDialogoFinVenta=async function(){
   if(abiertoUnaVez||!ventaGenerada())return;
   abiertoUnaVez=true;
   try{
    const pedido=JSON.parse(localStorage.getItem('ultimoPedido')||'null');
    if(pedido&&window.POSClientes&&typeof window.POSClientes.prepararClientePostVenta==='function'){
     const resultado=await window.POSClientes.prepararClientePostVenta(pedido);
     if(resultado?.requiereRegistro){mostrarPreguntaRegistro(pedido);return;}
    }
   }catch(e){console.warn('No se pudo comprobar el registro del cliente:',e);}
   mostrarConfirmacionCarrito();
 };
 document.addEventListener('DOMContentLoaded',()=>{
   $('finVentaMantener')?.addEventListener('click',cerrarCarrito);
   $('finVentaVaciar')?.addEventListener('click',()=>{
     // Tienda y escáner comparten maiteCarritoV1. No afectar los pedidos ni el stock.
     for(const clave of ['maiteCarritoV1','maitePagoEscaneadoV1','maiteEscaneoMultipleV1']){
       try{sessionStorage.removeItem(clave);}catch(e){console.warn('No se pudo limpiar '+clave,e);}
     }
     cerrarCarrito();
     location.href='inicio.html';
   });
   $('registroClienteOmitir')?.addEventListener('click',()=>{
     cerrarRegistro();mostrarConfirmacionCarrito();
   });
   $('registroClienteGuardar')?.addEventListener('click',async()=>{
     const boton=$('registroClienteGuardar');
     const omitir=$('registroClienteOmitir');
     const estado=$('registroClienteEstado');
     if(!pedidoPostVenta||!window.POSClientes?.registrarClienteDesdeVenta){cerrarRegistro();mostrarConfirmacionCarrito();return;}
     boton.disabled=true;if(omitir)omitir.disabled=true;boton.textContent='Guardando…';
     try{
      const resultado=await window.POSClientes.registrarClienteDesdeVenta(pedidoPostVenta);
      if(!resultado?.ok)throw new Error(resultado?.mensaje||'No se pudo registrar el cliente.');
      if(estado){
       estado.hidden=false;
       estado.textContent=resultado.pendiente?'Cliente guardado en este dispositivo; se sincronizará con Firebase cuando haya conexión.':'Cliente registrado correctamente.';
      }
      boton.textContent='Registrado';
      setTimeout(()=>{cerrarRegistro();mostrarConfirmacionCarrito();},resultado.pendiente?1300:650);
     }catch(e){
      console.error('Registro de cliente:',e);
      if(estado){estado.hidden=false;estado.textContent='No se pudo completar el registro: '+(e.message||'Inténtalo nuevamente.');}
      boton.disabled=false;if(omitir)omitir.disabled=false;boton.textContent='Reintentar';
     }
   });
 });
})();
