/* Horarios especiales de Navidad y Año Nuevo.
   Rellena los lugares marcados con data-fiestas en index.html y catalogo.html.
   Cada fecha deja de mostrarse sola cuando termina ese día en Mendoza, y después
   del 1 de enero no aparece nada. Para cambiar un horario se toca sólo DIAS. */
(function(){
  var DIAS=[
    {fecha:'2026-12-24', dia:'24', mes:'diciembre', abre:'10 a 13'},
    {fecha:'2026-12-25', dia:'25', mes:'diciembre', abre:''},
    {fecha:'2026-12-31', dia:'31', mes:'diciembre', abre:'10 a 13'},
    {fecha:'2027-01-01', dia:'1',  mes:'enero',     abre:''}
  ];

  function unir(a){ return a.length<2 ? a.join('') : a.slice(0,-1).join(', ')+' y '+a[a.length-1]; }
  function fechas(ds){
    // "24 y 31 de diciembre", "25 de diciembre y 1 de enero"
    var meses=[];
    ds.forEach(function(d){
      var m=meses[meses.length-1];
      if(m&&m.mes===d.mes) m.dias.push(d.dia); else meses.push({mes:d.mes,dias:[d.dia]});
    });
    return unir(meses.map(function(m){ return unir(m.dias)+' de '+m.mes; }));
  }
  /* Renglones que siguen vigentes en ese momento: [{cuando, que}] */
  function renglones(ahora){
    var quedan=DIAS.filter(function(d){ return ahora < Date.parse(d.fecha+'T23:59:59.999-03:00'); });
    var out=[], abiertos=quedan.filter(function(d){return d.abre;}), cerrados=quedan.filter(function(d){return !d.abre;});
    if(abiertos.length) out.push({cuando:fechas(abiertos), que:'de '+abiertos[0].abre+' hs'});
    if(cerrados.length) out.push({cuando:fechas(cerrados), que:'cerrado'});
    return out;
  }
  if(typeof module!=='undefined'){ module.exports=renglones; return; }

  var rs=renglones(Date.now());
  if(!rs.length) return;

  var css=document.createElement('style');
  css.textContent=
    '.fiestas-cartel{display:flex;align-items:center;gap:12px;box-sizing:border-box;width:calc(100% - 32px);max-width:640px;margin:18px auto;padding:13px 16px;background:#fff;border:1px solid #c7d9e3;border-radius:14px;color:#123f67;font-family:Montserrat,sans-serif;font-size:14px;line-height:1.45;text-align:left}'+
    '.fiestas-cartel svg{flex:0 0 26px;width:26px;height:26px;color:#285b83}'+
    '.fiestas-cartel strong,.fiestas-aviso strong{display:block;font-weight:800}'+
    '.fiestas-cartel span,.fiestas-aviso span{display:block}'+
    '.fiestas-aviso{display:block;margin:10px 0 14px;padding:11px 13px;background:#fff6e5;border:1px solid #e3c891;border-radius:10px;color:#173f61;font-size:13.5px;line-height:1.45}'+
    '.fiestas-linea{display:block;margin-top:3px}'+
    '@media print{.fiestas-cartel{display:none}}';
  document.head.appendChild(css);

  var filas=rs.map(function(r){ return '<span>'+r.cuando+': <b>'+r.que+'</b></span>'; }).join('');
  var corrido='Fiestas: '+rs.map(function(r){ return r.cuando+', '+r.que; }).join('; ')+'.';
  var reloj='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2"/></svg>';

  document.querySelectorAll('[data-fiestas]').forEach(function(el){
    var tipo=el.getAttribute('data-fiestas');
    if(tipo==='cartel'){ el.className='fiestas-cartel'; el.innerHTML=reloj+'<div><strong>Horarios de las fiestas</strong>'+filas+'</div>'; }
    else if(tipo==='aviso'){ el.className='fiestas-aviso'; el.innerHTML='<strong>Si retirás en las fiestas</strong>'+filas; }
    else { el.className='fiestas-linea'; el.textContent=corrido; }
  });

  /* El asistente del chat contesta con el horario de siempre: se le agrega el de las fiestas. */
  if(typeof window.responderChat==='function'){
    var original=window.responderChat;
    window.responderChat=function(){
      var r=original.apply(this,arguments);
      return /\d\d:00 a \d\d:00/.test(r) ? r+'\n\n🎄 '+corrido : r;
    };
  }
})();
