/* Numeración visible de notas de venta. Conserva numero como ID interno de Firebase. */
(function(){
 'use strict';
 const CLAVE_CONTADOR='pos_contador_nota_venta_v1';
 const FORMATO=/^POS B-(\d{1,})$/i;
 const codigo=n=>'POS B-'+String(n).padStart(6,'0');
 const numeroDeCodigo=v=>{const m=String(v||'').trim().match(FORMATO);return m?Number(m[1]):0;};
 const leerLocal=()=>{try{const x=JSON.parse(localStorage.getItem('pedidos')||'[]');return Array.isArray(x)?x:[]}catch(_){return [];}};
 const leerContadorLocal=()=>{try{const n=Number(localStorage.getItem(CLAVE_CONTADOR)||0);return Number.isFinite(n)?Math.max(0,n):0;}catch(_){return 0;}};
 const guardarContadorLocal=n=>{try{localStorage.setItem(CLAVE_CONTADOR,String(n));}catch(e){console.warn('No se pudo guardar el contador local de notas:',e);}};
 const clavePedido=p=>String(p?.numero||p?.identificadorUnicoPOS||'')+'|'+String(p?.fechaCreacion||'');
 const fechaPedido=p=>{const n=Number(p?.fechaCreacion||0);if(n>0&&Number.isFinite(n))return n;const s=String(p?.fechaPedido||'');const d=new Date(s);return Number.isNaN(d.getTime())?0:d.getTime();};
 const maximo=lista=>lista.reduce((m,p)=>Math.max(m,numeroDeCodigo(p?.numeroNotaVenta)),0);
 function unirPedidos(locales,remotos){
  const mapa=new Map();
  locales.forEach(p=>{if(p&&typeof p==='object')mapa.set(clavePedido(p),p)});
  remotos.forEach(p=>{if(!p||typeof p!=='object')return;const k=clavePedido(p),anterior=mapa.get(k)||{};mapa.set(k,{...anterior,...p,numeroNotaVenta:p.numeroNotaVenta||anterior.numeroNotaVenta||''});});
  return [...mapa.values()];
 }
 async function normalizarPedidos(lista,idsRemotos=[]){
  const pedidos=(Array.isArray(lista)?lista:[]).filter(p=>p&&typeof p==='object');
  const codigosAnteriores=new Map(pedidos.map(p=>[clavePedido(p),String(p.numeroNotaVenta||'')]));
  const ordenados=pedidos.slice().sort((a,b)=>fechaPedido(a)-fechaPedido(b)||String(a.numero||'').localeCompare(String(b.numero||'')));
  const usados=new Set();
  // Conservar los números ya asignados y resolver cualquier duplicado heredado.
  ordenados.forEach(p=>{
   const n=numeroDeCodigo(p.numeroNotaVenta);
   if(n>0&&!usados.has(n)){p.numeroNotaVenta=codigo(n);usados.add(n);}
   else p.numeroNotaVenta='';
  });
  // Asignar números correlativos a las ventas antiguas que aún no tienen código visible.
  let siguiente=1;
  ordenados.forEach(p=>{
   if(p.numeroNotaVenta)return;
   while(usados.has(siguiente))siguiente++;
   p.numeroNotaVenta=codigo(siguiente);usados.add(siguiente);siguiente++;
  });
  try{localStorage.setItem('pedidos',JSON.stringify(pedidos));}catch(e){console.warn('No se pudo guardar la numeración local de ventas:',e);}
  const ids=new Set((idsRemotos||[]).map(String));
  if(ids.size&&typeof cloudDB!=='undefined'&&navigator.onLine){
   const cambios=pedidos.filter(p=>p.numero&&ids.has(String(p.numero))&&codigosAnteriores.get(clavePedido(p))!==String(p.numeroNotaVenta||''));
   await Promise.all(cambios.map(p=>cloudDB.collection('pedidos').doc(String(p.numero)).set({numeroNotaVenta:p.numeroNotaVenta},{merge:true}).catch(e=>console.warn('No se pudo sincronizar el número de nota:',e))));
  }
  const max=maximo(pedidos);
  guardarContadorLocal(Math.max(leerContadorLocal(),max));
  return pedidos;
 }
 async function cargarYNormalizar(){
  let remotos=[],ids=[];
  if(typeof cloudDB!=='undefined'&&navigator.onLine){
   try{const snap=await cloudDB.collection('pedidos').get();snap.forEach(d=>{remotos.push(d.data());ids.push(d.id);});}
   catch(e){console.warn('No se pudieron consultar ventas remotas para numeración:',e);}
  }
  // Releer el historial local después de la consulta remota para no pisar una
  // venta que otra pestaña haya registrado mientras Firestore respondía.
  const locales=leerLocal();
  const unificados=unirPedidos(locales,remotos);
  return normalizarPedidos(unificados,ids);
 }

 /*
  * Reserva rápida: el contador de Firestore es la fuente atómica de verdad.
  * Antes se descargaba y normalizaba TODA la colección de pedidos en cada
  * apertura de la pantalla. Esa lectura completa era la espera repetida.
  * Solo se consulta el historial remoto una vez si el documento contador
  * todavía no existe (migración de instalaciones antiguas).
  */
 async function reservarSiguiente(){
  const locales=leerLocal();
  const maxLocal=Math.max(maximo(locales),leerContadorLocal());
  if(typeof cloudDB!=='undefined'&&navigator.onLine){
   const ref=cloudDB.collection('configuracion').doc('contadorNotaVentaPOS');
   try{
    // Caso habitual: el contador ya fue inicializado. Una sola transacción,
    // sin leer el historial completo de ventas.
    const resultado=await cloudDB.runTransaction(async tx=>{
     const snap=await tx.get(ref);
     const actual=Number(snap.exists&&snap.data()?.ultimoNumero||0);
     if(!Number.isFinite(actual)||actual<=0)return {migrar:true};
     const nuevo=Math.max(actual,maxLocal)+1;
     tx.set(ref,{ultimoNumero:nuevo,actualizado:Date.now(),inicializado:true},{merge:true});
     return {numero:nuevo};
    });
    if(resultado&&resultado.numero){
     guardarContadorLocal(resultado.numero);
     return codigo(resultado.numero);
    }

    // Migración única: si aún no hay contador, calcular el máximo histórico.
    // La transacción posterior vuelve a leer el contador para evitar que dos
    // dispositivos inicialicen el mismo número simultáneamente.
    const snapPedidos=await cloudDB.collection('pedidos').get();
    const remotos=[],idsRemotos=[];
    snapPedidos.forEach(d=>{remotos.push(d.data());idsRemotos.push(d.id);});
    // En instalaciones antiguas puede haber ventas sin número visible.
    // Se normalizan solo durante esta migración inicial, nunca en cada apertura.
    const historialMigrado=await normalizarPedidos(unirPedidos(leerLocal(),remotos),idsRemotos);
    const maxRemoto=maximo(historialMigrado);
    const siguiente=await cloudDB.runTransaction(async tx=>{
     const snap=await tx.get(ref);
     const actual=Number(snap.exists&&snap.data()?.ultimoNumero||0);
     const nuevo=Math.max(Number.isFinite(actual)?actual:0,maxRemoto,maxLocal)+1;
     tx.set(ref,{ultimoNumero:nuevo,actualizado:Date.now(),inicializado:true},{merge:true});
     return nuevo;
    });
    guardarContadorLocal(siguiente);
    return codigo(siguiente);
   }catch(e){
    console.warn('No se pudo reservar el consecutivo en Firebase; se usará el contador local:',e);
   }
  }
  // Modo sin conexión: conserva el comportamiento local anterior.
  const siguiente=maxLocal+1;
  guardarContadorLocal(siguiente);
  return codigo(siguiente);
 }
 function codigoDePedido(p){
  if(p&&typeof p==='object'){
   const existente=String(p.numeroNotaVenta||'').trim();
   if(FORMATO.test(existente))return codigo(numeroDeCodigo(existente));
   return codigoDesdeLegado(p.numero||'');
  }
  return codigoDesdeLegado(p||'');
 }
 function codigoDesdeLegado(valor){
  const raw=String(valor||'').trim();
  const n=numeroDeCodigo(raw);
  if(n)return codigo(n);
  return raw||'Sin número';
 }
 // No se descarga ni normaliza el historial al abrir pedidos.html. La reserva
 // anticipada la inicia app.js y ahora solo necesita la transacción del contador.
 window.POSNotaVenta={reservarSiguiente,normalizarPedidos,cargarYNormalizar,codigo:codigoDePedido,maximo};
})();
