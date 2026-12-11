/* Códigos QR oficiales de cobro de la tienda: solo imágenes proporcionadas por el administrador. */
(()=>{'use strict';
 const methods=['Yape','Plin'];
 const key=m=>'qrPago'+m;
 const $=id=>document.getElementById(id);
 const valid=s=>typeof s==='string' && (/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(s)||/^https:\/\//i.test(s));
 const changed={};
 function preview(m){const img=$('qr'+m+'Vista');if(!img)return;const url=changed[m]!==undefined?changed[m]:localStorage.getItem(key(m));img.hidden=!valid(url);if(valid(url))img.src=url;else img.removeAttribute('src');const empty=$('qr'+m+'Vacio'),state=$('qr'+m+'Estado');if(empty)empty.hidden=valid(url);if(state){state.textContent=valid(url)?'Configurado':'Sin configurar';state.classList.toggle('qr-ready',valid(url));}const btn=$('qr'+m+'Quitar');if(btn)btn.disabled=!valid(url);}
 function compress(file){return new Promise((resolve,reject)=>{
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)){reject(Error('Selecciona una imagen PNG, JPG o WebP.'));return;}
  if(file.size>10*1024*1024){reject(Error('La imagen supera 10 MB.'));return;}
  const reader=new FileReader();reader.onerror=()=>reject(Error('No se pudo leer la imagen.'));
  reader.onload=()=>{const im=new Image();im.onerror=()=>reject(Error('Imagen no válida.'));im.onload=()=>{
   const max=700,scale=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.imageSmoothingEnabled=true;ctx.drawImage(im,0,0,c.width,c.height);
   let data=c.toDataURL('image/png');if(data.length>320000)data=c.toDataURL('image/jpeg',.9);
   if(data.length>320000){reject(Error('El QR es muy pesado. Recorta la imagen alrededor del código y vuelve a subirla.'));return;}resolve(data);
  };im.src=reader.result;};reader.readAsDataURL(file);
 });}
 function initAdmin(){for(const m of methods){preview(m);$('qr'+m+'Input')?.addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{changed[m]=await compress(f);preview(m)}catch(err){alert(err.message);e.target.value='';}});$('qr'+m+'Quitar')?.addEventListener('click',()=>{changed[m]='';if($('qr'+m+'Input'))$('qr'+m+'Input').value='';preview(m);});}}
 window.guardarQrPagosTienda=function(){for(const m of methods){if(changed[m]!==undefined){if(changed[m])localStorage.setItem(key(m),changed[m]);else localStorage.removeItem(key(m));delete changed[m];}}};
 window.refrescarQrPagosAdmin=function(){for(const m of methods)if(changed[m]===undefined)preview(m)};
 function paymentAmount(){const v=$('totalPedido')?.textContent||'';const m=v.match(/(?:S\/?\.?\s*)?([\d.,]+)\s*$/);return m?Number(m[1].replace(/,/g,''))||0:0;}
 const isMobile=()=>window.matchMedia('(max-width:760px)').matches;
 let modalOpen=false,lastTrigger=null;
 function placeQr(){
  const section=$('posQrCobro'),panel=$('proPanelPagos'),content=$('posQrModalContent'),modal=$('posQrModal'),vuelto=$('proCalculoVuelto');
  if(!section||!panel||!content||!modal)return;
  if(isMobile()){
   if(section.parentElement!==content)content.appendChild(section);
  }else{
   if(section.parentElement!==panel)panel.insertBefore(section,vuelto||null);
   modal.hidden=true;modalOpen=false;
  }
 }
 function closeModal(){
  const modal=$('posQrModal');if(!modal)return;
  modalOpen=false;modal.hidden=true;
  document.body.classList.remove('pos-qr-modal-abierto');
  if(lastTrigger&&typeof lastTrigger.focus==='function')lastTrigger.focus();
 }
 function update(openRequested=false){
  const section=$('posQrCobro');if(!section)return;
  const m=document.querySelector('[name="metodoPagoPro"]:checked')?.value;
  const active=methods.includes(m);
  const panel=$('proPanelPagos'),modal=$('posQrModal');
  section.hidden=!active;
  if(!active){modalOpen=false;if(modal){modal.hidden=true;delete modal.dataset.metodo;modal.setAttribute('aria-label','Código QR de pago');}document.body.classList.remove('pos-qr-modal-abierto');return;}
  const storedUrl=localStorage.getItem(key(m));
  const url=valid(storedUrl)?storedUrl:'';
  const ok=!!url,img=$('posQrCobroImagen'),empty=$('posQrCobroVacio');
  /* El visor usa una sola imagen y consulta exclusivamente la clave del método seleccionado. */
  section.dataset.metodo=m.toLowerCase();
  section.dataset.qrConfigurado=ok?'true':'false';
  if(modal){modal.dataset.metodo=m.toLowerCase();modal.setAttribute('aria-label','Código QR de pago de '+m);}
  $('posQrCobroTitulo').textContent='Pagar con '+m;$('posQrCobroMarca').textContent=m==='Yape'?'Y':'P';
  $('posQrCobroMonto').textContent='S/ '+paymentAmount().toFixed(2);$('posQrCobroEstado').textContent=ok?'QR disponible':'Sin configurar';$('posQrCobroEstado').classList.toggle('qr-missing',!ok);
  /* Limpiar primero evita que quede visible el QR del método anterior. */
  img.hidden=true;img.removeAttribute('src');delete img.dataset.metodo;
  if(ok){img.alt='Código QR exclusivo de '+m;img.dataset.metodo=m.toLowerCase();img.src=url;img.hidden=false;}
  if(empty){empty.hidden=ok;empty.setAttribute('aria-hidden',ok?'true':'false');}
  $('posQrCobroNota').textContent=ok?'Pide al cliente que escanee este código desde '+m+'.':'Configura el QR en Admin → Datos de la tienda.';
  if(isMobile()){
   if(openRequested){
    modalOpen=true;lastTrigger=document.querySelector('[name="metodoPagoPro"]:checked');
   }
   if(modal){modal.hidden=!modalOpen;}
   document.body.classList.toggle('pos-qr-modal-abierto',modalOpen);
   if(openRequested)requestAnimationFrame(()=>{if(modal&&!modal.hidden)$('posQrModalClose')?.focus({preventScroll:true});});
  }else{
   modalOpen=false;if(modal)modal.hidden=true;
   document.body.classList.remove('pos-qr-modal-abierto');
  }
 }
 document.addEventListener('DOMContentLoaded',()=>{
  initAdmin();
  if(!$('posQrCobro'))return;
  placeQr();
  const radios=[...document.querySelectorAll('[name="metodoPagoPro"]')];
  radios.forEach(r=>{
   r.addEventListener('change',()=>update(true));
   r.addEventListener('click',()=>{if(r.checked&&methods.includes(r.value))update(true);});
  });
  const modal=$('posQrModal'),close=$('posQrModalClose');
  if(close)close.addEventListener('click',closeModal);
  if(modal)modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!modal.hidden)closeModal();});
  window.addEventListener('resize',()=>{const wasMobile=isMobile();placeQr();if(!wasMobile)closeModal();});
  update(false);
  window.addEventListener('storage',()=>update(false));
  const total=$('totalPedido');if(total)new MutationObserver(()=>update(false)).observe(total,{childList:true,subtree:true,characterData:true});
 });
 window.actualizarQrCobro=()=>update(false);
})();
