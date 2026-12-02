/* ════════════════════════════════════════════════════════════════════
   Juego navideño de cartas — checkout de la minorista
   ────────────────────────────────────────────────────────────────────
   Al entrar al checkout, si la compra pasa el minimo, el cliente elige
   una de tres cartas boca abajo y se da vuelta su premio.

     Mas de $40.000 (y menos de $80.000) → 5%, 10%, 15% o seguí participando.
       El descuento se aplica en esta misma compra.
     Desde $80.000 → un vino, la caja dulce, un vale de $10.000 o seguí
       participando. No se suma con los descuentos de arriba.

   Las probabilidades, los minimos y los vinos que quedan se cambian en
   juego-cartas.json sin tocar este archivo. Con "vinosRestantes": 0 el
   vino deja de salir.

   Una jugada por pedido: el resultado queda guardado en el navegador y
   se borra cuando el pedido se manda. Si despues la compra pasa al otro
   nivel, se juega ese nivel (el premio que vale es el del nivel actual).
   La carta que se elige no cambia nada: el premio se sortea al tocarla.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var CARPETA = 'seasonal/christmas/';
  var CFG = {
    activo: true, desde: '', hasta: '',
    minimoA: 40000, minimoB: 80000,
    probA: { d5: 40, d10: 25, d15: 10, segui: 25 },
    probB: { vino: 35, caja: 20, vale: 10, segui: 35 },
    vinosRestantes: 18
  };

  var PREMIOS = {
    d5:  { img: 'descuento-5',  pct: 5,  titulo: '¡Ganaste 5% OFF!',  corto: '5% OFF navideño' },
    d10: { img: 'descuento-10', pct: 10, titulo: '¡Ganaste 10% OFF!', corto: '10% OFF navideño' },
    d15: { img: 'descuento-15', pct: 15, titulo: '¡Ganaste 15% OFF!', corto: '15% OFF navideño' },
    vino: { img: 'vinos', titulo: '¡Ganaste un vino!', corto: 'Vino de regalo',
            sub: 'Va de regalo junto con tu pedido.', msg: 'Un vino de regalo' },
    caja: { img: 'caja-dulce', titulo: '¡Ganaste una caja dulce!', corto: 'Caja dulce de regalo',
            sub: 'Nueces confitadas y maní con chocolate, de regalo junto con tu pedido.',
            msg: 'Caja dulce (nueces confitadas y maní con chocolate)' },
    /* La Gift Card NO se descuenta de esta compra: vale para el proximo pedido.
       Tecnicamente ya era asi (sin `pct`, el descuento es 0), pero el texto no
       lo decia y se podia entender al reves. */
    vale: { img: 'vale-10000', titulo: '¡Ganaste una Gift Card de $10.000!', corto: 'Gift Card de $10.000',
            sub: 'Es para tu próximo pedido: no se descuenta de esta compra.',
            msg: 'Gift Card de $10.000 para su próximo pedido' },
    segui: { img: 'segui-participando', titulo: '¡Seguí participando!',
             sub: 'Esta vez no tocó premio. En tu próxima compra volvés a jugar.' }
  };

  var CLAVE = (typeof window._LS === 'function') ? window._LS('pal_navidad_cartas_v1') : 'pal_navidad_cartas_v1';

  /* El reverso es lo primero que se ve y va en las TRES cartas: si se pide
     recien al abrir el juego, la mesa aparece un instante en blanco. Se baja
     apenas carga la pagina (en segundo plano, sin frenar nada) y se guarda la
     promesa para poder esperarla antes de mostrar la mesa. */
  var dorsoListo = new Promise(function (ok) {
    var i = new Image();
    i.onload = i.onerror = function () { ok(); };
    i.src = CARPETA + 'cartas/reverso.webp?v=4';
  });
  var img = function (n) { return CARPETA + 'cartas/' + n + '.webp?v=4'; };
  var fmt = function (n) { return Math.round(n).toLocaleString('es-AR'); };
  var lento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var esperar = function (ms) { return new Promise(function (r) { setTimeout(r, lento ? Math.min(ms, 120) : ms); }); };

  // ── configuracion ──────────────────────────────────────────────────
  var cfgLista = fetch(CARPETA + 'juego-cartas.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : {}; })
    .then(function (j) { for (var k in j) if (k.charAt(0) !== '_') CFG[k] = j[k]; })
    .catch(function () {});

  function vigente() {
    if (!CFG.activo) return false;
    var hoy = new Date().toISOString().slice(0, 10);
    if (CFG.desde && hoy < CFG.desde) return false;
    if (CFG.hasta && hoy > CFG.hasta) return false;
    return true;
  }
  function nivel(total) {
    if (!vigente()) return null;
    if (total >= CFG.minimoB) return 'B';
    if (total > CFG.minimoA) return 'A';
    return null;
  }

  // ── lo jugado ──────────────────────────────────────────────────────
  function leer() { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; } }
  function guardar(nv, premio) {
    var s = leer(); s[nv] = premio; s.t = Date.now();
    try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch (e) {}
  }

  function pesos(nv) {
    var p = Object.assign({}, nv === 'B' ? CFG.probB : CFG.probA);
    if (nv === 'B' && !(Number(CFG.vinosRestantes) > 0)) p.vino = 0;
    return p;
  }
  function sortear(nv) {
    var p = pesos(nv), suma = 0, k;
    for (k in p) suma += Math.max(0, Number(p[k]) || 0);
    var r = Math.random() * suma;
    for (k in p) { r -= Math.max(0, Number(p[k]) || 0); if (r < 0) return k; }
    return 'segui';
  }

  // base: total a precio de lista 1, el mismo con el que la tienda decide el precio
  // por volumen (desde $80.000). pagado: lo que paga de verdad; el % sale de ahi.
  // null: no hay premio.
  function premio(base, pagado) {
    if (pagado == null) pagado = base;
    var nv = nivel(base);
    if (!nv) return null;
    var k = leer()[nv];
    if (!k || k === 'segui' || !PREMIOS[k]) return null;
    var P = PREMIOS[k];
    return {
      clave: k, nivel: nv, corto: P.corto, pct: P.pct || 0,
      desc: P.pct ? Math.round(pagado * P.pct / 100) : 0,
      msg: P.msg || P.corto
    };
  }

  // ── el juego ───────────────────────────────────────────────────────
  var abierto = false;

  function alAbrirCheckout(venta, base, pagado) {
    if (venta !== 'minorista' || abierto) return;
    cfgLista.then(function () {
      var nv = nivel(base);
      if (!nv || leer()[nv]) return;
      setTimeout(function () { jugar(nv, pagado == null ? base : pagado); }, 380);
    });
  }

  function jugar(nv, total) {
    if (abierto) return;
    abierto = true;
    /* Hay dos cartas de "segui participando": una habla de descuentos (nivel A)
       y la otra de regalos (nivel B). Se elige la que corresponde al nivel. */
    PREMIOS.segui.img = (nv === 'B') ? 'segui-regalos' : 'segui-participando';
    var pool = Object.keys(pesos(nv)).filter(function (k) { return pesos(nv)[k] > 0; });
    /* Los premios se bajan en segundo plano; el reverso ya viene pedido desde
       que cargo la pagina. 'segui' se suma aparte porque ya no se sortea pero
       igual se muestra en alguna de las cartas que no se eligieron. */
    pool.concat(['segui']).forEach(function (k) { if (PREMIOS[k]) new Image().src = img(PREMIOS[k].img); });

    var antes = leer().A, perdes = nv === 'B' && antes && antes !== 'segui';
    var ov = document.createElement('div');
    ov.className = 'pj-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Juego navideño');
    ov.innerHTML =
      '<div class="pj-fuegos" aria-hidden="true"></div>' +
      '<div class="pj-caja">' +
        '<div class="pj-kicker">🎄 Navidad en Paladear</div>' +
        '<h2 class="pj-tit">' + (nv === 'B' ? '¡Tu compra tiene regalo!' : '¡Tu compra tiene premio!') + '</h2>' +
        '<p class="pj-sub">' + (nv === 'B'
          ? 'Superaste los $' + fmt(CFG.minimoB) + '. Elegí una carta y descubrí tu regalo.'
          : 'Superaste los $' + fmt(CFG.minimoA) + '. Elegí una carta y descubrí tu descuento para esta compra.') +
          (perdes ? '<br><small>Los premios no se suman: vale el de esta jugada.</small>' : '') + '</p>' +
        '<div class="pj-mesa"></div>' +
        '<div class="pj-pie"><p class="pj-ayuda" aria-live="polite">Mezclando las cartas…</p>' +
          '<button type="button" class="pj-luego">Ahora no</button></div>' +
      '</div>' +
      '<canvas class="pj-confeti" aria-hidden="true"></canvas>';
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add('pj-on'); });

    /* Los fuegos van inline (no como <img> ni background) para poder animar
       cada explosion por separado: el svg trae 8 grupos .burst y el css los
       hace estallar desfasados. */
    (function () {
      var caja = ov.querySelector('.pj-fuegos');
      fetch(CARPETA + 'fuegos.svg').then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (t) { if (t && caja) caja.innerHTML = t; }).catch(function () {});
    })();
    /* Sin nieve: el fondo son los fuegos. Se deja el objeto para no tocar el
       cierre, que llama a nieve.parar(). */
    var nieve = { parar: function () {} };
    var mesa = ov.querySelector('.pj-mesa');
    var ayuda = ov.querySelector('.pj-ayuda');
    var pie = ov.querySelector('.pj-pie');

    function cerrar() {
      ov.classList.remove('pj-on');
      document.removeEventListener('keydown', alTeclado);
      setTimeout(function () { nieve.parar(); ov.remove(); abierto = false; }, 350);
      if (typeof window._coRefrescarNavidad === 'function') window._coRefrescarNavidad();
    }
    function alTeclado(e) { if (e.key === 'Escape' && !elegida) cerrar(); }
    document.addEventListener('keydown', alTeclado);
    ov.querySelector('.pj-luego').addEventListener('click', cerrar);

    // medidas de la mesa
    var W = mesa.clientWidth || Math.min(560, window.innerWidth - 32);
    var cw = Math.min(150, Math.floor((W - 24) / 3.25)), ch = Math.round(cw * 1.5), gap = Math.round(cw * 0.12);
    var Hm = Math.round(Math.max(ch * 1.25, Math.min(window.innerHeight * 0.5, ch * 1.95)));
    mesa.style.height = Hm + 'px';
    var cx = (W - cw) / 2, cy = (Hm - ch) / 2;
    var grande = Math.max(1.2, Math.min((Hm * 0.96) / ch, (W * 0.62) / cw, 2.1));
    var slotX = [cx - cw - gap, cx, cx + cw + gap], slotR = [-7, 0, 7], slotY = [cy + 6, cy - 4, cy + 6];

    var cartas = [0, 1, 2].map(function (i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pj-carta';
      b.style.width = cw + 'px'; b.style.height = ch + 'px';
      b.setAttribute('aria-label', 'Carta ' + (i + 1));
      b.disabled = true;
      b.innerHTML = '<span class="pj-flota"><span class="pj-in">' +
        '<span class="pj-cara pj-dorso"><img src="' + img('reverso') + '" alt="" draggable="false"></span>' +
        '<span class="pj-cara pj-frente"><img alt="" draggable="false"><span class="pj-brillo"></span></span>' +
        '</span></span>';
      mesa.appendChild(b);
      return b;
    });
    function pos(c, x, y, r, s, dur, curva) {
      c.style.transition = dur ? 'transform ' + (lento ? 0.12 : dur) + 's ' + (curva || 'cubic-bezier(.2,.85,.25,1)') + ', opacity .4s' : 'none';
      c.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg) scale(' + s + ')';
      c._x = x; c._y = y;
    }
    var rnd = function (a, b) { return a + Math.random() * (b - a); };
    var lugar = [0, 1, 2];   // lugar[i] = slot de la carta i
    var elegida = null;

    (async function () {
      /* El reparto espera a que el reverso este bajado. Si no, el mazo cae con
         las cartas en blanco y recien despues aparece el dibujo. Como se pide
         desde que carga la pagina, casi siempre ya esta listo y no se nota. */
      await dorsoListo;
      // el mazo baja desde arriba
      cartas.forEach(function (c, i) { pos(c, cx, -ch - 60 - i * 10, rnd(-25, 25), 0.8, 0); c.style.zIndex = 3 - i; });
      await esperar(80);
      cartas.forEach(function (c, i) { pos(c, cx + i * 2, cy - i * 3, rnd(-4, 4), 1, 0.55); });
      await esperar(650);
      // se reparten
      for (var i = 0; i < 3; i++) { pos(cartas[i], slotX[i], slotY[i], slotR[i], 1, 0.5); await esperar(130); }
      await esperar(500);
      // se mezclan: dos cartas cambian de lugar haciendo un arco
      var vueltas = lento ? 0 : 5;
      for (var v = 0; v < vueltas; v++) {
        var a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
        var ca = cartas[a], cb = cartas[b], sa = lugar[a], sb = lugar[b];
        var mx = (slotX[sa] + slotX[sb]) / 2;
        ca.style.zIndex = 5; cb.style.zIndex = 4;
        pos(ca, mx, cy - ch * 0.32, rnd(-12, 12), 1.04, 0.2, 'ease-in');
        pos(cb, mx, cy + ch * 0.22, rnd(-12, 12), 0.96, 0.2, 'ease-in');
        await esperar(200);
        pos(ca, slotX[sb], slotY[sb], slotR[sb], 1, 0.2, 'ease-out');
        pos(cb, slotX[sa], slotY[sa], slotR[sa], 1, 0.2, 'ease-out');
        lugar[a] = sb; lugar[b] = sa;
        await esperar(240);
      }
      // juntar y volver a abrir, como cortando el mazo
      cartas.forEach(function (c) { pos(c, cx, cy, rnd(-5, 5), 1, 0.3); });
      await esperar(380);
      cartas.forEach(function (c, i) { pos(c, slotX[lugar[i]], slotY[lugar[i]], slotR[lugar[i]], 1, 0.45); c.style.zIndex = 1; });
      await esperar(480);
      ov.classList.add('pj-lista');
      ayuda.textContent = 'Tocá una carta';
      cartas.forEach(function (c) { c.disabled = false; c.addEventListener('click', function () { elegir(c); }); });
      cartas[0].focus({ preventScroll: true });
    })();

    async function elegir(c) {
      if (elegida) return;
      elegida = c;
      var k = sortear(nv);
      guardar(nv, k);   // se guarda ya: recargar la pagina no vuelve a sortear
      ov.classList.remove('pj-lista');
      ov.querySelector('.pj-luego').hidden = true;
      ayuda.textContent = '¡Elegiste!';
      cartas.forEach(function (o) { o.disabled = true; });

      var otras = cartas.filter(function (o) { return o !== c; });
      otras.sort(function (p, q) { return p._x - q._x; });
      var chico = 0.78, ancho = cw * chico;
      pos(otras[0], 4 - (cw - ancho) / 2, cy + ch * 0.12, -8, chico, 0.55);
      pos(otras[1], W - 4 - ancho - (cw - ancho) / 2, cy + ch * 0.12, 8, chico, 0.55);
      otras.forEach(function (o) { o.classList.add('pj-apagada'); o.style.zIndex = 1; });
      c.style.zIndex = 9;
      c.classList.add('pj-elegida');
      pos(c, cx, cy - ch * 0.06, 0, 1.12, 0.35);
      await esperar(330);
      pos(c, cx, cy, 0, grande, 0.6, 'cubic-bezier(.3,1.25,.5,1)');
      c.querySelector('.pj-frente img').src = img(PREMIOS[k].img);
      await esperar(560);
      c.classList.add('pj-girada');
      await esperar(430);
      c.classList.add('pj-brilla');
      if (k !== 'segui') confeti(ov.querySelector('.pj-confeti'));
      await esperar(450);

      var P = PREMIOS[k];
      var sub = P.sub || ('Ya está descontado: ahorrás $' + fmt(Math.round(total * P.pct / 100)) + ' en esta compra.');
      pie.innerHTML = '<div class="pj-res' + (k === 'segui' ? ' pj-res-segui' : '') + '"><b>' + P.titulo + '</b><span>' + sub + '</span></div>' +
        '<button type="button" class="pj-seguir">Seguir con mi pedido</button>';
      var btn = pie.querySelector('.pj-seguir');
      btn.addEventListener('click', cerrar);
      btn.focus({ preventScroll: true });

      // las otras dos muestran lo que tenian
      await esperar(700);
      var resto = pool.filter(function (x) { return x !== k; }).sort(function () { return Math.random() - 0.5; });
      /* 'Segui participando' ya no le toca a ningun cliente (peso 0 en
         juego-cartas.json), pero la carta se sigue viendo: la mitad de las
         veces ocupa uno de los dos lugares que quedaron. */
      if (Math.random() < 0.5) resto[Math.floor(Math.random() * 2)] = 'segui';
      otras.forEach(function (o, i) {
        o.querySelector('.pj-frente img').src = img(PREMIOS[resto[i % resto.length] || 'segui'].img);
        setTimeout(function () { o.classList.add('pj-girada'); }, i * 220);
      });
    }
  }

  // ── nieve de fondo ─────────────────────────────────────────────────
  function copos(cv) {
    var ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), vivo = true, P = [];
    function medir() { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; }
    medir(); window.addEventListener('resize', medir);
    var n = lento ? 0 : Math.round(Math.min(90, cv.clientWidth / 6));
    for (var i = 0; i < n; i++) P.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2, v: 0.0006 + Math.random() * 0.0014, o: Math.random() * 6 });
    (function paso(t) {
      if (!vivo) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      P.forEach(function (p) {
        p.y += p.v; if (p.y > 1.02) { p.y = -0.02; p.x = Math.random(); }
        var x = (p.x + Math.sin(t / 1600 + p.o) * 0.012) * cv.width;
        ctx.beginPath(); ctx.arc(x, p.y * cv.height, p.r * dpr, 0, 6.283); ctx.fill();
      });
      requestAnimationFrame(paso);
    })(0);
    return { parar: function () { vivo = false; window.removeEventListener('resize', medir); } };
  }

  // ── papelitos al ganar ─────────────────────────────────────────────
  function confeti(cv) {
    if (lento) return;
    var ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr;
    var colores = ['#f3d48a', '#e0b44c', '#c8333a', '#ffffff', '#2f7d4f'], P = [];
    var ox = cv.width / 2, oy = cv.height * 0.42;
    for (var i = 0; i < 150; i++) {
      var ang = Math.random() * Math.PI * 2, vel = (4 + Math.random() * 9) * dpr;
      P.push({ x: ox, y: oy, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 5 * dpr, g: 0.22 * dpr,
               w: (5 + Math.random() * 6) * dpr, h: (3 + Math.random() * 4) * dpr, a: Math.random() * 6, va: rnd2(),
               c: colores[i % colores.length] });
    }
    function rnd2() { return (Math.random() - 0.5) * 0.4; }
    var inicio = performance.now();
    (function paso(t) {
      var vida = (t - inicio) / 2600;
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (vida >= 1) return;
      ctx.globalAlpha = 1 - Math.max(0, vida - 0.6) / 0.4;
      P.forEach(function (p) {
        p.vx *= 0.985; p.vy = p.vy * 0.985 + p.g; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.a * 2))); ctx.restore();
      });
      requestAnimationFrame(paso);
    })(inicio);
  }

  window.palJuego = {
    alAbrirCheckout: alAbrirCheckout,
    premio: premio,
    limpiar: function () { try { localStorage.removeItem(CLAVE); } catch (e) {} },
    // para probar desde la consola: palJuego.probar('A' | 'B', total)
    probar: function (nv, total) { cfgLista.then(function () { jugar(nv || 'A', total || 50000); }); }
  };
})();
