/* POS Clientes V1 — registro opcional al terminar la venta y panel administrativo.
   Los clientes se guardan en Firestore y se mantienen en caché local para consulta offline. */
(function(){
 'use strict';
 const CLAVE_CACHE='pos_clientes_cache_v1';
 const CLAVE_PENDIENTES='pos_clientes_pendientes_v1';
 const CLAVE_ELIMINACIONES='pos_clientes_eliminaciones_v1';
 let clientesActuales=[];
 let estadoPanel='';
 const $=id=>document.getElementById(id);
 const soloNumeros=v=>String(v??'').replace(/\D/g,'');
 const normalizar=v=>String(v??'').trim().toLocaleLowerCase('es');
 const escapar=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function leerLista(clave){try{const x=JSON.parse(localStorage.getItem(clave)||'[]');return Array.isArray(x)?x:[]}catch(_){return []}}
 function guardarLista(clave,lista){try{localStorage.setItem(clave,JSON.stringify(lista));return true}catch(e){console.warn('No se pudo guardar '+clave,e);return false}}
 function leerCache(){return leerLista(CLAVE_CACHE)}
 function leerPendientes(){return leerLista(CLAVE_PENDIENTES)}
 function leerEliminaciones(){return leerLista(CLAVE_ELIMINACIONES)}
 function upsertLocal(cliente){
  const lista=leerCache();
  const i=lista.findIndex(x=>String(x.id)===String(cliente.id));
  if(i>=0)lista[i]={...lista[i],...cliente};else lista.push(cliente);
  guardarLista(CLAVE_CACHE,lista);
  clientesActuales=lista;
 }
 function quitarPendiente(id){guardarLista(CLAVE_PENDIENTES,leerPendientes().filter(x=>String(x.id)!==String(id)))}
 function quitarEliminacionPendiente(id){guardarLista(CLAVE_ELIMINACIONES,leerEliminaciones().filter(x=>String(x)!==String(id)))}
 function ponerPendiente(cliente){
  const lista=leerPendientes();const i=lista.findIndex(x=>String(x.id)===String(cliente.id));
  const dato={...cliente,sincronizacion:'pendiente'};
  if(i>=0)lista[i]=dato;else lista.push(dato);
  guardarLista(CLAVE_PENDIENTES,lista);upsertLocal(dato);
 }
 function extraerDatos(pedido){
  if(!pedido)return null;
  const nombre=String(pedido.cliente||'').trim();
  if(!nombre||/^p[uú]blico general$/i.test(nombre))return null;
  const dni=soloNumeros(pedido.dniCliente);
  const telefono=String(pedido.telefonoCliente||'').trim();
  const telefonoNormalizado=soloNumeros(telefono);
  const direccion=String(pedido.direccionCliente||'').trim();
  return {nombre,dni,telefono,telefonoNormalizado,direccion,nombreNormalizado:normalizar(nombre)};
 }
 function idNuevo(datos){
  if(datos.dni.length===8)return 'dni_'+datos.dni;
  if(datos.telefonoNormalizado.length>=7)return 'tel_'+datos.telefonoNormalizado;
  return 'cli_'+(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():Date.now()+'_'+Math.random().toString(36).slice(2));
 }
 function coincidenciaLocal(datos){
  const lista=leerCache();
  let encontrado=null;
  if(datos.dni.length===8)encontrado=lista.find(x=>soloNumeros(x.dni)===datos.dni)||null;
  if(!encontrado&&datos.telefonoNormalizado.length>=7)encontrado=lista.find(x=>soloNumeros(x.telefonoNormalizado||x.telefono)===datos.telefonoNormalizado)||null;
  if(!encontrado&&!datos.dni.length&&!datos.telefonoNormalizado.length){
   const iguales=lista.filter(x=>normalizar(x.nombreNormalizado||x.nombre)===datos.nombreNormalizado);
   if(iguales.length===1)encontrado=iguales[0];
  }
  return encontrado;
 }
 async function coincidenciaFirebase(datos){
  if(!navigator.onLine||typeof cloudDB==='undefined')return null;
  const col=cloudDB.collection('clientes');
  if(datos.dni.length===8){const s=await col.where('dni','==',datos.dni).limit(1).get();if(!s.empty){const d=s.docs[0];return {id:d.id,...d.data()};}}
  if(datos.telefonoNormalizado.length>=7){const s=await col.where('telefonoNormalizado','==',datos.telefonoNormalizado).limit(1).get();if(!s.empty){const d=s.docs[0];return {id:d.id,...d.data()};}}
  if(!datos.dni.length&&!datos.telefonoNormalizado.length){const s=await col.where('nombreNormalizado','==',datos.nombreNormalizado).limit(2).get();if(s.size===1){const d=s.docs[0];return {id:d.id,...d.data()};}}
  return null;
 }
 async function buscarExistente(datos){
  const local=coincidenciaLocal(datos);if(local)return local;
  try{return await coincidenciaFirebase(datos)}catch(e){console.warn('No se pudo consultar clientes en Firebase:',e);return null;}
 }
 async function buscarPorDni(dni){
  const numero=soloNumeros(dni);
  if(numero.length!==8)return null;
  const local=leerCache().find(c=>soloNumeros(c.dni)===numero)||null;
  if(navigator.onLine&&typeof cloudDB!=='undefined'){
   try{
    const resultado=await cloudDB.collection('clientes').where('dni','==',numero).limit(1).get();
    if(resultado.empty)return null;
    const documento=resultado.docs[0];
    const cliente={id:documento.id,...documento.data()};
    upsertLocal(cliente);
    return cliente;
   }catch(error){
    if(local)return local;
    throw error;
   }
  }
  if(local)return local;
  if(!navigator.onLine)return null;
  throw new Error('No está disponible la conexión con la base de datos.');
 }
 async function guardarEnNube(cliente){
  quitarEliminacionPendiente(cliente.id);
  if(!navigator.onLine||typeof cloudDB==='undefined'){ponerPendiente(cliente);return false;}
  try{
   const confirmado={...cliente,sincronizacion:'confirmada'};
   await cloudDB.collection('clientes').doc(String(cliente.id)).set(confirmado,{merge:true});
   quitarPendiente(cliente.id);upsertLocal(confirmado);return true;
  }catch(e){console.warn('Cliente guardado localmente; Firebase pendiente:',e);ponerPendiente(cliente);return false;}
 }
 async function actualizarCompra(existente,datos,pedido){
  const ahora=Date.now();
  const mismaVenta=String(existente.ultimaVentaNumero||'')===String(pedido.numero||'');
  const actualizado={...existente,
   nombre:datos.nombre||existente.nombre,
   dni:datos.dni||existente.dni||'',
   telefono:datos.telefono||existente.telefono||'',
   telefonoNormalizado:datos.telefonoNormalizado||existente.telefonoNormalizado||'',
   direccion:datos.direccion||existente.direccion||'',
   nombreNormalizado:datos.nombreNormalizado||existente.nombreNormalizado||normalizar(existente.nombre),
   ultimaCompra:Number(pedido.fechaCreacion)||ahora,
   ultimaVentaNumero:String(pedido.numero||existente.ultimaVentaNumero||''),
   numeroVentas:Math.max(0,Number(existente.numeroVentas)||0)+(mismaVenta?0:1),
   actualizado:ahora
  };
  upsertLocal(actualizado);
  await guardarEnNube(actualizado);
  return actualizado;
 }
 async function prepararClientePostVenta(pedido){
  const datos=extraerDatos(pedido);
  if(!datos)return {requiereRegistro:false,razon:'sin-cliente'};
  const existente=await buscarExistente(datos);
  if(existente){await actualizarCompra(existente,datos,pedido);return {requiereRegistro:false,existente:true};}
  return {requiereRegistro:true,datos};
 }
 async function registrarClienteDesdeVenta(pedido){
  const datos=extraerDatos(pedido);
  if(!datos)return {ok:false,mensaje:'No hay datos de cliente para registrar.'};
  const existente=await buscarExistente(datos);
  if(existente){await actualizarCompra(existente,datos,pedido);return {ok:true,existente:true,pendiente:leerPendientes().some(x=>x.id===existente.id)};}
  const ahora=Date.now();
  const cliente={id:idNuevo(datos),...datos,fechaRegistro:ahora,ultimaCompra:Number(pedido.fechaCreacion)||ahora,
   ultimaVentaNumero:String(pedido.numero||''),numeroVentas:1,actualizado:ahora,sincronizacion:'pendiente'};
  upsertLocal(cliente);
  const confirmado=await guardarEnNube(cliente);
  return {ok:true,existente:false,pendiente:!confirmado};
 }
 async function sincronizarPendientes(){
  if(!navigator.onLine||typeof cloudDB==='undefined')return;
  const pendientes=leerPendientes();
  for(const cliente of pendientes){
   try{
    await cloudDB.collection('clientes').doc(String(cliente.id)).set({...cliente,sincronizacion:'confirmada'},{merge:true});
    quitarPendiente(cliente.id);upsertLocal({...cliente,sincronizacion:'confirmada'});
   }catch(e){console.warn('Pendiente de sincronización de cliente:',e);break;}
  }
  await sincronizarEliminacionesPendientes();
 }
 async function sincronizarEliminacionesPendientes(){
  if(!navigator.onLine||typeof cloudDB==='undefined')return;
  for(const id of leerEliminaciones()){
   try{
    await cloudDB.collection('clientes').doc(String(id)).delete();
    quitarEliminacionPendiente(id);
   }catch(e){console.warn('Eliminación de cliente pendiente en Firebase:',e);break;}
  }
 }
 function actualizarEstado(mensaje){
  const estado=$('clientesEstado');
  if(estado){estado.textContent=mensaje;estadoPanel=mensaje;}
 }
 function abrirEditor(id){
  const cliente=clientesActuales.find(c=>String(c.id)===String(id))||leerCache().find(c=>String(c.id)===String(id));
  if(!cliente)return;
  const modal=$('clienteEditarModal');if(!modal)return;
  $('clienteEditarId').value=String(cliente.id);
  $('clienteEditarNombre').value=cliente.nombre||'';
  $('clienteEditarDni').value=cliente.dni||'';
  $('clienteEditarTelefono').value=cliente.telefono||'';
  $('clienteEditarDireccion').value=cliente.direccion||'';
  const estado=$('clienteEditarEstado');if(estado)estado.textContent='';
  modal.hidden=false;
  document.body.classList.add('cliente-modal-abierto');
  setTimeout(()=>$('clienteEditarNombre')?.focus(),40);
 }
 function cerrarEditor(){
  const modal=$('clienteEditarModal');if(modal)modal.hidden=true;
  document.body.classList.remove('cliente-modal-abierto');
 }
 async function guardarEdicion(evento){
  if(evento)evento.preventDefault();
  const id=String($('clienteEditarId')?.value||'');
  const original=clientesActuales.find(c=>String(c.id)===id)||leerCache().find(c=>String(c.id)===id);
  const nombre=String($('clienteEditarNombre')?.value||'').trim();
  const dni=soloNumeros($('clienteEditarDni')?.value||'');
  const telefono=String($('clienteEditarTelefono')?.value||'').trim();
  const direccion=String($('clienteEditarDireccion')?.value||'').trim();
  const estado=$('clienteEditarEstado');
  if(!original){if(estado)estado.textContent='No se encontró el cliente. Actualiza la lista e inténtalo nuevamente.';return;}
  if(!nombre){if(estado)estado.textContent='El nombre del cliente es obligatorio.';$('clienteEditarNombre')?.focus();return;}
  const telefonoNormalizado=soloNumeros(telefono);
  const duplicado=clientesActuales.find(c=>String(c.id)!==id&&((dni.length===8&&soloNumeros(c.dni)===dni)||(telefonoNormalizado.length>=7&&soloNumeros(c.telefonoNormalizado||c.telefono)===telefonoNormalizado)));
  if(duplicado){if(estado)estado.textContent='Ya existe otro cliente con ese DNI o teléfono. Revisa los datos antes de guardar.';return;}
  const actualizado={...original,nombre,dni,telefono,telefonoNormalizado,direccion,nombreNormalizado:normalizar(nombre),actualizado:Date.now()};
  upsertLocal(actualizado);
  renderizarPanel();
  const boton=$('clienteEditarGuardar');if(boton){boton.disabled=true;boton.textContent='Guardando…';}
  const confirmado=await guardarEnNube(actualizado);
  if(boton){boton.disabled=false;boton.textContent='Guardar cambios';}
  cerrarEditor();
  actualizarEstado(confirmado?'Datos del cliente actualizados y sincronizados.':'Datos actualizados en este dispositivo; se sincronizarán cuando vuelva la conexión.');
 }
 async function eliminarCliente(id){
  const cliente=clientesActuales.find(c=>String(c.id)===String(id))||leerCache().find(c=>String(c.id)===String(id));
  if(!cliente)return;
  const confirmar=window.confirm('¿Eliminar este cliente de la lista?\n\n'+(cliente.nombre||'Cliente')+'\nDNI: '+(cliente.dni||'No indicado')+'\n\nEsta acción no se puede deshacer.');
  if(!confirmar)return;
  clientesActuales=clientesActuales.filter(c=>String(c.id)!==String(id));
  guardarLista(CLAVE_CACHE,leerCache().filter(c=>String(c.id)!==String(id)));
  quitarPendiente(id);
  const eliminaciones=leerEliminaciones();if(!eliminaciones.some(x=>String(x)===String(id)))eliminaciones.push(String(id));
  guardarLista(CLAVE_ELIMINACIONES,eliminaciones);
  renderizarPanel();
  if(navigator.onLine&&typeof cloudDB!=='undefined'){
   await sincronizarEliminacionesPendientes();
   actualizarEstado(leerEliminaciones().some(x=>String(x)===String(id))?'Cliente eliminado de este dispositivo; la eliminación quedó pendiente de sincronización.':'Cliente eliminado correctamente.');
  }else actualizarEstado('Cliente eliminado de este dispositivo; se eliminará de Firebase cuando vuelva la conexión.');
 }
 function iniciarBusquedaDni(){
  const campoDni=$('dniCliente');
  if(!campoDni||campoDni.dataset.busquedaClientes==='1')return;
  campoDni.dataset.busquedaClientes='1';
  let secuencia=0;
  let ultimaBusqueda='';
  const estado=$('estadoBusquedaCliente');
  const mostrarEstado=mensaje=>{if(estado)estado.textContent=mensaje;};
  const completarCampo=(id,valor)=>{
   const campo=$(id);if(!campo)return;
   campo.value=String(valor||'');
   if(id==='cliente')return;
   campo.dispatchEvent(new Event('input',{bubbles:true}));
   campo.dispatchEvent(new Event('change',{bubbles:true}));
  };
  const buscar=async()=>{
   const dni=soloNumeros(campoDni.value);
   if(dni.length!==8){secuencia++;ultimaBusqueda='';mostrarEstado('');return;}
   if(dni===ultimaBusqueda)return;
   ultimaBusqueda=dni;
   const turno=++secuencia;
   mostrarEstado('Buscando cliente por DNI…');
   try{
    const cliente=await buscarPorDni(dni);
    if(turno!==secuencia||soloNumeros(campoDni.value)!==dni)return;
    if(cliente){
     completarCampo('cliente',cliente.nombre);
     if(cliente.telefono)completarCampo('telefonoCliente',cliente.telefono);
     if(cliente.direccion)completarCampo('direccionCliente',cliente.direccion);
     mostrarEstado('Cliente encontrado.');
    }else if(!navigator.onLine){
     mostrarEstado('Sin conexión: no se pudo verificar si este DNI está registrado.');
    }else{
     mostrarEstado('DNI no registrado. Completa los datos para poder guardarlo al finalizar la boleta.');
    }
   }catch(error){
    console.warn('No se pudo buscar el cliente por DNI:',error);
    if(turno===secuencia)mostrarEstado('No se pudo consultar el registro. Puedes completar los datos manualmente.');
   }
  };
  campoDni.addEventListener('input',buscar);
  campoDni.addEventListener('change',buscar);
 }
 let cargaClientesSugerencias=null;
 function normalizarNombreBusqueda(valor){
  return String(valor??'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
 }
 function combinarClientesSugerencias(...listas){
  const mapa=new Map();
  for(const lista of listas){
   for(const cliente of (Array.isArray(lista)?lista:[])){
    if(!cliente||typeof cliente!=='object'||!String(cliente.nombre||'').trim())continue;
    const dni=soloNumeros(cliente.dni);
    const telefono=soloNumeros(cliente.telefonoNormalizado||cliente.telefono);
    const clave=String(cliente.id|| (dni?'dni_'+dni:(normalizarNombreBusqueda(cliente.nombre)+'_'+telefono)));
    if(!clave)continue;
    mapa.set(clave,{...(mapa.get(clave)||{}),...cliente});
   }
  }
  const eliminados=new Set(leerEliminaciones().map(String));
  return [...mapa.values()].filter(c=>!c.id||!eliminados.has(String(c.id)));
 }
 async function cargarClientesParaSugerencias(){
  const local=combinarClientesSugerencias(leerCache(),clientesActuales,leerPendientes());
  if(!navigator.onLine||typeof cloudDB==='undefined')return local;
  if(!cargaClientesSugerencias){
   cargaClientesSugerencias=(async()=>{
    const snapshot=await cloudDB.collection('clientes').get();
    const remotos=[];
    snapshot.forEach(doc=>remotos.push({id:doc.id,...doc.data()}));
    const combinados=combinarClientesSugerencias(leerCache(),remotos,leerPendientes());
    clientesActuales=combinados;
    guardarLista(CLAVE_CACHE,combinados);
    return combinados;
   })().catch(error=>{cargaClientesSugerencias=null;throw error;});
  }
  try{return await cargaClientesSugerencias;}catch(error){
   console.warn('No se pudo cargar la lista de clientes para sugerencias:',error);
   return local;
  }
 }
 function distanciaEdicionNombre(a,b){
  if(a===b)return 0;
  if(!a.length)return b.length;
  if(!b.length)return a.length;
  let anterior=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
   const actual=[i];
   for(let j=1;j<=b.length;j++){
    actual[j]=Math.min(actual[j-1]+1,anterior[j]+1,anterior[j-1]+(a[i-1]===b[j-1]?0:1));
   }
   anterior=actual;
  }
  return anterior[b.length];
 }
 function puntuacionNombreCliente(cliente,consulta){
  const nombre=normalizarNombreBusqueda(cliente.nombreNormalizado||cliente.nombre);
  if(!nombre)return Infinity;
  if(nombre===consulta)return 0;
  if(nombre.startsWith(consulta))return 1;
  if(nombre.includes(consulta))return 2;
  const partes=nombre.split(' ');
  if(partes.some(p=>p.startsWith(consulta)))return 3;
  if(partes.some(p=>p.includes(consulta)))return 4;
  const consultaPartes=consulta.split(' ');
  const ultimo=consultaPartes[consultaPartes.length-1]||'';
  if(ultimo.length>=4){
   const limite=ultimo.length>=7?2:1;
   let mejor=Infinity;
   for(const parte of partes){
    if(Math.abs(parte.length-ultimo.length)>limite)continue;
    const distancia=distanciaEdicionNombre(ultimo,parte);
    if(distancia<=limite&&distancia<mejor)mejor=distancia;
   }
   if(mejor!==Infinity)return 5+mejor;
  }
  return Infinity;
 }
 function buscarCoincidenciasNombre(lista,consulta){
  return lista.map(cliente=>({cliente,puntuacion:puntuacionNombreCliente(cliente,consulta)}))
   .filter(x=>Number.isFinite(x.puntuacion))
   .sort((a,b)=>a.puntuacion-b.puntuacion||String(a.cliente.nombre||'').localeCompare(String(b.cliente.nombre||''),'es'))
   .slice(0,7).map(x=>x.cliente);
 }
 function iniciarSugerenciasNombre(){
  const campo=$('cliente');
  const lista=$('sugerenciasClientes');
  if(!campo||!lista||campo.dataset.sugerenciasClientes==='1')return;
  campo.dataset.sugerenciasClientes='1';
  const estadoDni=$('estadoBusquedaCliente');
  let secuencia=0;
  let temporizador=null;
  let sugerenciasVisibles=[];
  let indiceActivo=-1;
  const ocultar=()=>{
   secuencia++;
   if(temporizador){clearTimeout(temporizador);temporizador=null;}
   lista.hidden=true;
   lista.innerHTML='';
   campo.setAttribute('aria-expanded','false');
   campo.removeAttribute('aria-activedescendant');
   sugerenciasVisibles=[];
   indiceActivo=-1;
  };
  const completar=(id,valor,emitir=true)=>{
   const destino=$(id);if(!destino)return;
   destino.value=String(valor||'');
   if(emitir){
    destino.dispatchEvent(new Event('input',{bubbles:true}));
    destino.dispatchEvent(new Event('change',{bubbles:true}));
   }
  };
  const actualizarActivo=()=>{
   lista.querySelectorAll('[data-cliente-sugerencia]').forEach((boton,i)=>{
    const activo=i===indiceActivo;
    boton.classList.toggle('activo',activo);
    boton.setAttribute('aria-selected',activo?'true':'false');
    if(activo){
     const id=boton.id;
     if(id)campo.setAttribute('aria-activedescendant',id);
    }
   });
  };
  const seleccionar=indice=>{
   const cliente=sugerenciasVisibles[indice];if(!cliente)return;
   completar('cliente',cliente.nombre,false);
   completar('dniCliente',cliente.dni||'');
   completar('telefonoCliente',cliente.telefono||'');
   completar('direccionCliente',cliente.direccion||'');
   ocultar();
   if(estadoDni&&!soloNumeros(cliente.dni).length)estadoDni.textContent='Cliente seleccionado.';
  };
  const pintar=(coincidencias,consulta,mensaje='')=>{
   sugerenciasVisibles=coincidencias;
   indiceActivo=-1;
   if(!coincidencias.length){
    lista.innerHTML=`<div class="pedido-clientes-sin-resultados">${escapar(mensaje||'No se encontraron clientes parecidos. Puedes continuar con un cliente nuevo.')}</div>`;
   }else{
    lista.innerHTML=coincidencias.map((cliente,i)=>{
     const detalles=[cliente.dni?'DNI: '+cliente.dni:'',cliente.telefono?'Tel.: '+cliente.telefono:''].filter(Boolean).join(' · ');
     const direccion=String(cliente.direccion||'').trim();
     return `<button type="button" class="pedido-cliente-sugerencia" role="option" aria-selected="false" id="sugerenciaCliente${i}" data-cliente-sugerencia="${i}"><span class="pedido-cliente-sugerencia-texto"><strong>${escapar(cliente.nombre||'Cliente')}</strong><small>${escapar(detalles||'Datos registrados')}</small>${direccion?`<small class="pedido-cliente-sugerencia-direccion">Dirección: ${escapar(direccion)}</small>`:''}</span><span class="pedido-cliente-sugerencia-accion">Seleccionar</span></button>`;
    }).join('');
   }
   lista.hidden=false;
   campo.setAttribute('aria-expanded','true');
  };
  const buscar=()=>{
   const consulta=normalizarNombreBusqueda(campo.value);
   const turno=++secuencia;
   if(temporizador)clearTimeout(temporizador);
   if(consulta.length<2){ocultar();return;}
   const locales=combinarClientesSugerencias(leerCache(),clientesActuales,leerPendientes());
   const coincidenciasLocales=buscarCoincidenciasNombre(locales,consulta);
   if(coincidenciasLocales.length)pintar(coincidenciasLocales,consulta);
   else pintar([],consulta,'Buscando coincidencias registradas…');
   temporizador=setTimeout(async()=>{
    const clientes=await cargarClientesParaSugerencias();
    if(turno!==secuencia||normalizarNombreBusqueda(campo.value)!==consulta)return;
    pintar(buscarCoincidenciasNombre(clientes,consulta),consulta);
   },140);
  };
  campo.addEventListener('input',buscar);
  campo.addEventListener('focus',()=>{if(normalizarNombreBusqueda(campo.value).length>=2)buscar();});
  campo.addEventListener('keydown',evento=>{
   if(lista.hidden)return;
   const botones=lista.querySelectorAll('[data-cliente-sugerencia]');
   if(evento.key==='ArrowDown'&&botones.length){evento.preventDefault();indiceActivo=(indiceActivo+1)%botones.length;actualizarActivo();}
   else if(evento.key==='ArrowUp'&&botones.length){evento.preventDefault();indiceActivo=(indiceActivo<=0?botones.length-1:indiceActivo-1);actualizarActivo();}
   else if(evento.key==='Enter'&&indiceActivo>=0){evento.preventDefault();seleccionar(indiceActivo);}
   else if(evento.key==='Escape')ocultar();
  });
  const conservarFoco=evento=>{if(evento.target.closest('[data-cliente-sugerencia]'))evento.preventDefault();};
  lista.addEventListener('pointerdown',conservarFoco);
  lista.addEventListener('mousedown',conservarFoco);
  lista.addEventListener('click',evento=>{
   const boton=evento.target.closest('[data-cliente-sugerencia]');if(!boton)return;
   seleccionar(Number(boton.getAttribute('data-cliente-sugerencia')));
  });
  campo.addEventListener('blur',()=>{window.setTimeout(()=>{if(!lista.contains(document.activeElement))ocultar();},160);});
  document.addEventListener('click',evento=>{if(!campo.parentElement?.contains(evento.target))ocultar();});
 }
 function iniciarEventos(){
  iniciarBusquedaDni();
  iniciarSugerenciasNombre();
  const lista=$('clientesLista');
  if(lista&&!lista.dataset.eventosClientes){
   lista.dataset.eventosClientes='1';
   lista.addEventListener('click',evento=>{
    const boton=evento.target.closest('[data-cliente-accion]');if(!boton)return;
    const id=boton.getAttribute('data-cliente-id');
    if(boton.dataset.clienteAccion==='editar')abrirEditor(id);
    if(boton.dataset.clienteAccion==='eliminar')eliminarCliente(id);
   });
  }
  const formulario=$('clienteEditarForm');if(formulario&&!formulario.dataset.eventosClientes){formulario.dataset.eventosClientes='1';formulario.addEventListener('submit',guardarEdicion);}
  $('clienteEditarCancelar')?.addEventListener('click',cerrarEditor);
  $('clienteEditarCerrar')?.addEventListener('click',cerrarEditor);
  $('clienteEditarModal')?.addEventListener('click',evento=>{if(evento.target.matches('[data-cliente-modal-cerrar]'))cerrarEditor();});
  document.addEventListener('keydown',evento=>{if(evento.key==='Escape'&&!$('clienteEditarModal')?.hidden)cerrarEditor();});
 }
 function fecha(valor){
  if(!valor)return '—';
  const d=typeof valor==='number'?new Date(valor):new Date(valor);
  return Number.isNaN(d.getTime())?'—':d.toLocaleDateString('es-PE');
 }
 function renderizarPanel(){
  const lista=$('clientesLista');if(!lista)return;
  const q=normalizar($('clientesBuscar')?.value||'');
  const filtrados=[...clientesActuales].sort((a,b)=>String(a.nombre||'').localeCompare(String(b.nombre||''),'es')).filter(c=>
   !q||[c.nombre,c.dni,c.telefono,c.direccion].some(v=>normalizar(v).includes(q))
  );
  const total=$('clientesTotal');if(total)total.textContent=String(clientesActuales.length);
  const conDni=$('clientesConDni');if(conDni)conDni.textContent=String(clientesActuales.filter(c=>String(c.dni||'').length===8).length);
  const conTelefono=$('clientesConTelefono');if(conTelefono)conTelefono.textContent=String(clientesActuales.filter(c=>String(c.telefono||'').trim()).length);
  if(!filtrados.length){lista.innerHTML='<div class="clientes-vacio">'+(q?'No se encontraron clientes con esa búsqueda.':'Todavía no hay clientes registrados.')+'</div>';return;}
  lista.innerHTML=filtrados.map(c=>`<article class="cliente-card">
   <div class="cliente-card-cabecera"><div><h3>${escapar(c.nombre||'Cliente sin nombre')}</h3><small>Registrado: ${fecha(c.fechaRegistro)}</small></div><span class="cliente-sync ${c.sincronizacion==='pendiente'?'pendiente':''}">${c.sincronizacion==='pendiente'?'Pendiente':'Registrado'}</span></div>
   <div class="cliente-card-datos"><span><b>DNI</b>${escapar(c.dni||'No indicado')}</span><span><b>Teléfono</b>${escapar(c.telefono||'No indicado')}</span><span class="cliente-direccion"><b>Dirección</b>${escapar(c.direccion||'No indicada')}</span></div>
   <div class="cliente-card-pie"><span>Última compra: ${fecha(c.ultimaCompra)}</span><strong>${Math.max(0,Number(c.numeroVentas)||0)} venta(s)</strong></div>
   <div class="cliente-card-acciones"><button type="button" class="cliente-accion-editar" data-cliente-accion="editar" data-cliente-id="${escapar(c.id)}">✎ Editar datos</button><button type="button" class="cliente-accion-eliminar" data-cliente-accion="eliminar" data-cliente-id="${escapar(c.id)}">Eliminar</button></div>
  </article>`).join('');
 }
 async function cargarPanel(){
  clientesActuales=leerCache();renderizarPanel();
  const estado=$('clientesEstado');
  if(estado)estado.textContent=navigator.onLine?'Actualizando clientes desde Firebase…':'Sin conexión · mostrando datos guardados en este dispositivo';
  await sincronizarPendientes();
  if(navigator.onLine&&typeof cloudDB!=='undefined'){
   try{
    const snap=await cloudDB.collection('clientes').get();
    const idsEliminados=new Set(leerEliminaciones().map(String));
    const remotos=[];snap.forEach(doc=>{if(!idsEliminados.has(String(doc.id)))remotos.push({id:doc.id,...doc.data()});});
    const mapa=new Map();
    leerCache().forEach(c=>mapa.set(String(c.id),c));
    remotos.forEach(c=>mapa.set(String(c.id),c));
    leerPendientes().forEach(c=>mapa.set(String(c.id),c));
    clientesActuales=[...mapa.values()];guardarLista(CLAVE_CACHE,clientesActuales);
    estadoPanel=leerPendientes().length?'Conectado · hay clientes pendientes de sincronizar':'Conectado a Firebase';
   }catch(e){
    console.warn('No se pudo cargar el panel de clientes:',e);
    estadoPanel='No se pudo consultar Firebase · se muestran los datos guardados localmente';
   }
  }else estadoPanel='Sin conexión · mostrando datos guardados en este dispositivo';
  if(estado)estado.textContent=estadoPanel;
  renderizarPanel();
 }
 iniciarEventos();
 window.POSClientes={
  prepararClientePostVenta,
  registrarClienteDesdeVenta,
  buscarPorDni,
  cargarPanel,
  renderizarPanel,
  sincronizarPendientes,
  editarCliente:abrirEditor,
  eliminarCliente,
  cerrarEditor
 };
 window.addEventListener('online',sincronizarPendientes);
})();
