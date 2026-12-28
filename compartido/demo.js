/* Comportamiento del prototipo. Los datos se guardan solo en este navegador (localStorage).
   Para volver a los datos iniciales: agregar ?reiniciar=1 a la dirección de cualquier pantalla. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pagina = document.body.dataset.pagina;
  const params = new URLSearchParams(location.search);
  const esChofer = pagina.startsWith('chofer_');
  const HOY = '24/06';
  const PRE = 'arellano.';

  // ---------- utilidades ----------
  const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? def; } catch { return def; } };
  const guardar = (k, v) => {
    try { localStorage.setItem(PRE + k, JSON.stringify(v)); return true; }
    catch { avisar('No se pudo guardar en este navegador', true); return false; }
  };
  const agregar = (k, v) => guardar(k, [...leer(k, []), v]);
  if (params.has('reiniciar')) {
    try { Object.keys(localStorage).filter(k => k.startsWith(PRE)).forEach(k => localStorage.removeItem(k)); } catch { /* sin almacenamiento */ }
    location.replace(location.pathname);
    return;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (n, d = 0) => n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pesos = n => '$' + nf(Math.round(n));
  const millones = n => n ? '$' + nf(n / 1e6, 1) + ' M' : '$0';

  // Formato argentino: coma decimal, punto de miles. NaN si no es un número válido.
  const numero = txt => {
    const t = String(txt).trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return parseFloat(t.replace(/\./g, '').replace(',', '.'));
    if (/^\d+([.,]\d+)?$/.test(t)) return parseFloat(t.replace(',', '.'));
    return NaN;
  };
  // En toneladas el punto nunca es de miles: 30.16 y 30,16 valen lo mismo.
  const toneladas = txt => /^\d+([.,]\d+)?$/.test(String(txt).trim()) ? parseFloat(String(txt).trim().replace(',', '.')) : NaN;

  function avisar(texto, error) {
    let t = $('#demo-aviso');
    if (!t) { t = document.createElement('div'); t.id = 'demo-aviso'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = texto;
    t.className = error ? 'visible error' : 'visible';
    clearTimeout(avisar.t);
    avisar.t = setTimeout(() => { t.className = ''; }, 3500);
  }
  // Aviso que se muestra en la pantalla siguiente, después de navegar.
  const avisarLuego = t => { try { sessionStorage.setItem(PRE + 'aviso', t); } catch { /* opcional */ } };
  try {
    const p = sessionStorage.getItem(PRE + 'aviso');
    if (p) { sessionStorage.removeItem(PRE + 'aviso'); avisar(p); }
  } catch { /* opcional */ }

  function ventana(titulo, html, alEnviar, textoBoton, textoCerrar = alEnviar ? 'Cancelar' : 'Cerrar') {
    const d = document.createElement('dialog');
    d.className = 'demo-ventana';
    d.innerHTML = `<form novalidate><h2>${esc(titulo)}</h2>${html}<p class="demo-error" role="alert"></p>
      <div class="demo-acciones"><button type="button" data-cerrar>${textoCerrar}</button>
      ${alEnviar ? `<button type="submit" class="principal">${esc(textoBoton)}</button>` : ''}</div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    const cerrar = () => { d.close(); d.remove(); };       // sin esperar al evento: no quedan dos ventanas juntas
    $('[data-cerrar]', d).onclick = cerrar;
    $('form', d).onsubmit = e => {
      e.preventDefault();
      if (!alEnviar) return cerrar();
      const error = alEnviar(Object.fromEntries(new FormData(e.target)));
      if (error) $('.demo-error', d).textContent = error; else cerrar();
    };
    d.showModal();
    return d;
  }
  const campo = (nombre, rotulo, extra = '') => `<label>${rotulo}<input name="${nombre}" ${extra}></label>`;
  // ops: textos sueltos o pares [valor, texto]
  const opcionesHtml = (ops, elegido) => ops.map(o => Array.isArray(o) ? o : [o, o]).map(([v, x]) => `<option value="${esc(v)}" ${v === elegido ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const lista = (nombre, rotulo, ops, elegido) => `<label>${rotulo}<select name="${nombre}">${opcionesHtml(ops, elegido)}</select></label>`;
  const ficha = filas => `<dl>${filas.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;

  async function copiar(texto, ok) {
    let listo = false;
    try { await navigator.clipboard.writeText(texto); listo = true; } catch {
      const ta = document.createElement('textarea');
      ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.append(ta); ta.select();
      try { listo = document.execCommand('copy'); } catch { /* se muestra abajo */ }
      ta.remove();
    }
    if (listo) avisar(ok);
    else ventana('Copiá este mensaje', `<textarea rows="6" readonly>${esc(texto)}</textarea>`);
  }

  // ---------- datos maestros: se editan en Ajustes ----------
  const catalogo = () => { const ini = JSON.parse(JSON.stringify(window.DATOS_INICIALES)), g = leer('ajustes', {}); return { ...ini, ...g, general: { ...ini.general, ...g.general }, modulos: { ...ini.modulos, ...g.modulos } }; };
  const guardarCatalogo = c => guardar('ajustes', c);
  const CAT = catalogo(), GRAL = CAT.general;
  // ---------- módulos: se prenden y apagan en Ajustes ----------
  // Apagar no borra datos. El CSS oculta lo que lleva data-mod y los enlaces a la pantalla del módulo (demo.css).
  const MODULOS = {
    zafra: { titulo: 'Zafra', icono: 'agriculture', tema: 'ruta', ayuda: 'Seguimiento de la cosecha de caña y las vueltas por día.', paginas: ['zafra'] },
    combustible: { titulo: 'Combustible', icono: 'local_gas_station', tema: 'gasoil', ayuda: 'Cargas de gasoil, consumo por camión y el botón "Cargar gasoil" del chofer.', paginas: ['combustible', 'chofer_cargar_gasoil'] },
    cisterna: { titulo: 'Cisterna propia', icono: 'propane_tank', tema: 'gasoil', ayuda: 'Stock del tanque, entregas y pedidos de gasoil.', necesita: 'combustible', paginas: [] },
    flota: { titulo: 'Flota', icono: 'local_shipping', tema: 'flota', ayuda: 'Estado de cada equipo y rentabilidad. Si lo apagás, el panel deja de avisar los vencimientos.', paginas: ['flota'] },
    liquidacion: { titulo: 'Liquidación', icono: 'description', tema: 'plata', ayuda: 'Liquidaciones a clientes. Si la apagás, los viajes nuevos no suman a la deuda en Cobranzas.', paginas: ['liquidaci_n'] },
    cobranzas: { titulo: 'Cobranzas', icono: 'payments', tema: 'plata', ayuda: 'Deuda por empresa, cobros y flujo de caja.', paginas: ['cobranzas'] },
    cheques: { titulo: 'Cartera de cheques', icono: 'account_balance_wallet', tema: 'plata', ayuda: 'Cheques y eCheqs en mano, depositados y rechazados.', necesita: 'cobranzas', paginas: [] },
  };
  const usa = k => CAT.modulos[k] !== false && (!MODULOS[k].necesita || usa(MODULOS[k].necesita));
  document.documentElement.dataset.sin = Object.keys(MODULOS).filter(k => !usa(k)).join(' ');
  const apagado = Object.keys(MODULOS).find(k => MODULOS[k].paginas.includes(pagina) && !usa(k));
  if (apagado) {
    avisarLuego(esChofer ? 'La carga de gasoil está desactivada' : `${MODULOS[apagado].titulo} está desactivado. Se activa en Ajustes, Módulos.`);
    location.replace(`../${esChofer ? 'chofer_inicio' : matchMedia('(max-width: 767px)').matches ? 'panel_celular_del_due_o' : 'panel_escritorio'}/code.html`);
    return;
  }
  const activos = k => CAT[k].filter(x => !x.baja).map(x => [x.id, x.nombre || x.id]);
  const buscar = (k, id) => CAT[k].find(x => x.id === id);
  const nom = id => { const c = catalogo(); for (const k of ['empresas', 'choferes', 'cargas', 'proveedores']) { const x = c[k].find(y => y.id === id); if (x) return x.nombre; } return id; };
  const CORTO = { 'Cereales Don Luis': 'Don Luis', 'Acopio El Ceibal': 'El Ceibal' };
  const corto = id => nom(id) === id ? CORTO[id] || id : nom(id);

  const fecha = iso => new Date(iso + 'T00:00:00'), HOY_ISO = '2026-06-24';
  const fechaCorta = iso => { const [a, m, d] = iso.split('-'); return `${d}/${m}${a === '2026' ? '' : '/' + a}`; };
  function venceEn(iso) {
    const dias = Math.round((fecha(iso) - fecha(HOY_ISO)) / 864e5), g = catalogo().general, nivel = dias <= g.diasUrgente ? 'rojo' : dias <= g.diasAviso ? 'amarillo' : '';
    const plural = n => `${n} día${n === 1 ? '' : 's'}`;
    return { dias, nivel, texto: dias < 0 ? `hace ${plural(-dias)}` : dias ? plural(dias) : 'hoy', clase: nivel === 'rojo' ? 'font-semibold text-status-red' : nivel ? 'font-semibold text-status-amber' : '' };
  }

  // Si se cambió el nombre de una empresa o un chofer, se corrige en los textos fijos de la pantalla.
  // Va antes de dibujar nada: lo que se dibuja después ya usa el nombre actual.
  (() => {
    const cambios = {};
    [...CAT.empresas, ...CAT.choferes, ...CAT.proveedores].filter(x => x.nombre !== x.id).forEach(x => { cambios[x.id] = x.nombre; if (CORTO[x.id]) cambios[CORTO[x.id]] = x.nombre; });
    const claves = Object.keys(cambios).sort((a, b) => b.length - a.length);
    if (!claves.length) return;
    const re = new RegExp(claves.map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (w.currentNode.parentNode.nodeName !== 'SCRIPT') w.currentNode.data = w.currentNode.data.replace(re, m => cambios[m]);
  })();

  // ---------- viajes: en viaje hasta que el chofer confirma la descarga ----------
  // Nada se pisa: una corrección se agrega al final y vale la última versión. Así, mientras una corrección
  // espera señal en el teléfono, la oficina sigue viendo la anterior. conCola: incluir lo que falta enviar.
  const idDe = { viajes: x => x.n, descargas: x => x.n ?? 1484, gasoil: (x, i) => x.id ?? 'g' + i, cobros: (x, i) => x.id ?? 'c' + i, entregas: x => x.id };
  const ultimas = (k, conCola) => {
    const m = new Map();
    leer(k, []).forEach((x, i) => { if (conCola || !x.enCola) m.set(idDe[k](x, i), { ...x, id: idDe[k](x, i) }); });
    return m;
  };
  const vigentes = (k, conCola) => [...ultimas(k, conCola).values()].filter(x => !x.anulado);
  // Viajes de ejemplo que todavía no se liquidaron. Se editan igual que los nuevos: vale la última versión guardada.
  const FIJOS = [
    { n: 1482, fecha: '23/06', empresa: 'Cereales Don Luis', carga: 'Soja', origen: 'Lote Las Toscas', camion: 'C-07', batea: 'B-06', chofer: 'P. Nieva', toneladas: 30.10, tarifa: 32000 },
    { n: 1483, fecha: HOY, empresa: 'Áridos del Valle', carga: 'Ripio', origen: 'Cantera Río Seco', camion: 'C-03', batea: 'B-02', chofer: 'L. Ferreyra', toneladas: 29.80, tarifa: 8250 },
    { n: 1484, fecha: HOY, empresa: 'Acopio El Ceibal', carga: 'Soja', origen: 'Campo San José', camion: 'C-06', batea: 'B-04', chofer: 'D. Rojas', toneladas: 30.20, tarifa: 32000 },
    { n: 1485, fecha: HOY, empresa: 'Ingenio Norte', carga: 'Caña', origen: 'Finca La Cruz', camion: 'C-01', batea: 'B-01', chofer: 'M. Gómez', toneladas: 28.40, tarifa: 9000 },
  ];
  const BALANZA = { 1482: 29.46, 1483: 29.78 };          // descargas de ejemplo
  const HISTORICOS = 180;                               // viajes del mes anteriores a estos
  const todosLosViajes = conCola => {
    const m = new Map(FIJOS.map(v => [v.n, { ...v, id: v.n }]));
    ultimas('viajes', conCola).forEach((v, n) => m.set(n, v));
    return [...m.values()].sort((a, b) => a.n - b.n);
  };
  const viajes = conCola => todosLosViajes(conCola).filter(v => !v.anulado);
  const descargaDe = (n, conCola) => {                  // la diferencia se calcula siempre: así sigue bien si se corrige el peso de origen
    const d = ultimas('descargas', conCola).get(n) || (BALANZA[n] && { n, destino: BALANZA[n] });
    if (!d || d.anulado) return null;
    const v = todosLosViajes(conCola).find(x => x.n === n);
    return { ...d, kg: v ? Math.round((d.destino - v.toneladas) * 1000) : d.kg };
  };
  const periodoDe = v => parseInt(v.fecha, 10) <= 15 ? '1' : '2';
  const TOLERANCIA = GRAL.tolerancia, VALOR_KG = GRAL.valorKg;   // $ por kg faltante
  const kilos = n => (n > 0 ? '+' : '') + nf(n) + ' kg';
  const liquidados = () => new Set(Object.values(leer('emitidas', {})).filter(e => !e.anulada).flatMap(e => e.viajes));
  const estadoDe = n => { const d = descargaDe(n); return liquidados().has(n) ? 'Liquidado' : !d ? 'En viaje' : d.kg < -TOLERANCIA ? 'Revisar dif.' : 'Descargado'; };
  const CHIP = { 'En viaje': 'bg-status-amber-bg text-status-amber', 'Descargado': 'bg-primary-tint text-primary', 'Revisar dif.': 'bg-status-red-bg text-status-red', 'Liquidado': 'bg-dark-surface-subtle text-dark-on-surface', 'Anulado': 'bg-dark-surface-subtle text-dark-on-surface-muted' };
  // ---------- liquidaciones: datos ----------
  // Lotes de caña: viajes que promedian exactamente 28 t (suman 1.176 t y 784 t, igual que en Zafra).
  function lote(cant, dias, n0, n1, fijos = []) {
    const libres = cant - fijos.length, out = fijos.slice();
    for (let i = 0; i < libres; i++) {
      const p = libres === 1 ? 0 : i / (libres - 1);
      let n = Math.round(n1 - p * (n1 - n0));
      while (out.some(v => v.n === n)) n--;
      const par = i - (i % 2), delta = ((par * 7) % 9) / 10;       // cada par se compensa: +d y -d
      out.push({ n, dia: Math.round(dias[1] - p * (dias[1] - dias[0])), t: 28 + (i % 2 ? -delta : delta) });
    }
    return out.sort((a, b) => b.n - a.n);
  }
  // Viajes ya cargados, con la tarifa que tenían al cargarse.
  const LOTES = {
    'Ingenio Norte': { carga: 'Caña', tarifa: 9000, concepto: 'Flete de caña a ingenio', viajes: {
      1: lote(42, [1, 15], 1303, 1413, [{ n: 1414, dia: 15, t: 28 }, { n: 1407, dia: 14, t: 28.4 }, { n: 1392, dia: 12, t: 27.6 }, { n: 1376, dia: 10, t: 28 }]),
      2: lote(28, [16, 23], 1418, 1478) } },
    'Acopio El Ceibal': { carga: 'Soja', tarifa: 32000, concepto: 'Flete de soja a acopio', viajes: { 1: [], 2: [] } },
    'Áridos del Valle': { carga: 'Ripio', tarifa: 8250, concepto: 'Flete de áridos', viajes: { 1: [], 2: [] } },
    'Cereales Don Luis': { carga: 'Soja', tarifa: 32000, concepto: 'Flete de soja a acopio', viajes: { 1: [], 2: [] } },
  };
  // Un viaje se puede liquidar cuando está descargado y tiene tarifa.
  const descargados = id => viajes().filter(v => v.empresa === id && descargaDe(v.n));
  const CLIENTES = Object.fromEntries(CAT.empresas.filter(e => LOTES[e.id] || !e.baja || descargados(e.id).length).map(e => {
    const l = LOTES[e.id] || { carga: e.carga, tarifa: e.tarifa, viajes: { 1: [], 2: [] } };
    const sueltos = descargados(e.id).filter(v => v.tarifa).reverse().map(v => ({ n: v.n, dia: parseInt(v.fecha, 10), t: descargaDe(v.n).destino, tarifa: v.tarifa, carga: v.carga, per: periodoDe(v) }));
    const de = per => [...sueltos.filter(v => v.per === per), ...l.viajes[per]];
    return [e.id, { ...l, razon: e.razon, plazo: e.plazo, viajes: { 1: de('1'), 2: de('2') } }];
  }));
  const sumarDias = (iso, n) => { const d = fecha(iso); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const vencePagoIso = (per, plazo) => sumarDias(per === '1' ? '2026-06-15' : HOY_ISO, plazo), vencePago = (per, plazo) => fechaCorta(vencePagoIso(per, plazo));
  const YA_EMITIDAS = { 'Ingenio Norte|1': { numero: '0014-00089', fecha: '16/06', viajes: LOTES['Ingenio Norte'].viajes[1].map(v => v.n) } };
  // Una liquidación anulada no cuenta para nada, pero su número no se vuelve a usar
  const emitidas = () => Object.fromEntries(Object.entries({ ...YA_EMITIDAS, ...leer('emitidas', {}) }).filter(([, e]) => !e.anulada));
  function deCliente(cli, per) {                        // lo emitido y lo pendiente de un cliente en un período
    const k = cli + '|' + per, todas = emitidas(), del = CLIENTES[cli].viajes[per];
    const hechas = Object.keys(todas).filter(x => x === k || x.startsWith(k + '|')), ya = new Set(Object.values(todas).flatMap(e => e.viajes));
    const suyos = viajes().filter(v => v.empresa === cli && periodoDe(v) === per);
    return { k, todas, del, hechas, pend: del.filter(v => !ya.has(v.n)), sinTarifa: suyos.filter(v => !v.tarifa && descargaDe(v.n)), enCamino: suyos.filter(v => !descargaDe(v.n)) };
  }
  const plural = n => `${n} viaje${n === 1 ? '' : 's'}`;
  const tarifaEn = c => v => v.tarifa || c.tarifa, importeEn = c => v => Math.round(v.t * tarifaEn(c)(v));
  const sumar = (l, f) => l.reduce((a, v) => a + f(v), 0), sumarT = l => Math.round(sumar(l, v => v.t) * 1000) / 1000;
  // Todo lo que falta liquidar, de mayor a menor importe
  const porLiquidar = () => Object.keys(CLIENTES).flatMap(cli => ['1', '2'].map(per => { const x = deCliente(cli, per); return { cli, per, ...x, total: sumar(x.pend, importeEn(CLIENTES[cli])) }; }))
    .filter(x => x.pend.length || x.sinTarifa.length).sort((a, b) => b.total - a.total);

  // ---------- cisterna: menú lateral, panel y Combustible ----------
  // Stock = última medición de Ajustes, más las entregas y menos las cargas posteriores a esa medición.
  const TANQUE = 'Cisterna propia', delTanque = () => vigentes('gasoil').filter(g => g.lugar === TANQUE), entregas = () => vigentes('entregas');
  const idsTanque = () => [...delTanque(), ...entregas()].map(x => x.id);
  function stockActual() {
    const g = catalogo().general, ya = new Set(g.medidos || []), suma = l => l.filter(x => !ya.has(x.id)).reduce((a, x) => a + x.litros, 0);
    return Math.max(0, Math.round(g.stock + suma(entregas()) - suma(delTanque())));
  }
  GRAL.stock = stockActual();
  (() => {
    const { stock, capacidad } = GRAL, pct = Math.min(100, Math.round(stock / capacidad * 100)), bajo = pct <= GRAL.avisoStock, color = bajo ? 'amber' : 'green';
    const caja = $('aside > div:last-child');
    if (caja) caja.innerHTML = `<div class="flex items-center justify-between text-label-sm text-dark-on-surface"><span>Cisterna propia</span><span class="inline-flex items-center gap-1 text-status-${color} font-mono">${bajo ? '<span class="material-symbols-outlined text-[14px]">warning</span>' : ''}<span>${pct}%</span></span></div>
      <div class="mt-2 w-full h-2 rounded-full bg-dark-surface-card border border-dark-outline overflow-hidden"><div class="h-full bg-status-${color}" style="width: ${pct}%;"></div></div>
      <div class="mt-1.5 text-body-sm text-dark-on-surface-muted font-mono tabular-nums">${nf(stock)} / ${nf(capacidad)} L</div>`;
    const dias = Math.floor(stock / 440);               // consumo promedio de la cisterna, en litros por día
    const txt = { pct: pct + '%', litros: `${nf(stock)} de ${nf(capacidad)} L`, resumen: `Cisterna al ${pct}% (${nf(stock)} de ${nf(capacidad)} L)`, grande: `${nf(stock)} / ${nf(capacidad)} litros`, estado: `${bajo ? 'Stock bajo' : 'Stock normal'} (${pct}%)`, autonomia: `Autonomía estimada: ${dias} día${dias === 1 ? '' : 's'}`, pedido: `Copiar pedido ${nf(GRAL.pedido)} L` };
    $$('[data-cist]').forEach(el => { el.textContent = txt[el.dataset.cist]; });
    $$('[data-cist-fila]').forEach(el => { el.hidden = !bajo; });
    $$('[data-cist-barra]').forEach(el => { el.style.width = pct + '%'; el.className = 'h-full bg-status-' + color; });
    $$('[data-cist-chip]').forEach(el => { el.classList.toggle('text-status-amber', bajo); el.classList.toggle('text-status-green', !bajo); el.firstElementChild.hidden = !bajo; });
  })();

  // ---------- cobranzas y KPIs (también se ven en los paneles) ----------
  const DEUDA = {
    'Ingenio Norte': { alDia: 18.4e6, vencido: 0 },
    'Acopio El Ceibal': { alDia: 14.2e6, vencido: 0 },
    'Áridos del Valle': { alDia: 9.5e6, vencido: 4.1e6 },
    'Agro Las Lomas': { alDia: 5.2e6, vencido: 1.9e6 },
    'Cereales Don Luis': { alDia: 3.6e6, vencido: 2.8e6 },
  };
  const CHEQUES = [
    { id: 'q1', vence: '2026-06-26', tipo: 'eCheq', banco: 'Macro', numero: '8841209', empresa: 'Ingenio Norte', importe: 6.4e6, estado: 'cartera' },
    { id: 'q2', vence: '2026-06-30', tipo: 'Cheque físico', banco: 'Nación', numero: '4109283', empresa: 'Acopio El Ceibal', importe: 5.12e6, estado: 'cartera' },
    { id: 'q3', vence: '2026-07-05', tipo: 'eCheq', banco: 'Galicia', numero: '9920144', empresa: 'Agro Las Lomas', importe: 4.32e6, estado: 'cartera' },
    { id: 'q4', vence: '2026-06-21', tipo: 'eCheq', banco: 'Santander', numero: '7721004', empresa: 'Ingenio Norte', importe: 4.85e6, estado: 'depositado' },
    { id: 'q5', vence: '2026-06-18', tipo: 'Cheque físico', banco: 'Macro', numero: '5501928', empresa: 'Áridos del Valle', importe: 1.15e6, estado: 'rechazado' },
  ];
  // Los de ejemplo más los que entraron por Registrar cobro, con su estado actual
  function cheques() {
    const est = Object.fromEntries(leer('cheques', []).map(x => [x.id, x.estado]));
    return [...CHEQUES, ...vigentes('cobros').filter(c => c.numero).map(c => ({ id: c.id, vence: c.vence, tipo: c.medio, banco: c.banco, numero: c.numero, empresa: c.empresa, importe: c.importe, estado: 'cartera' }))]
      .map(q => ({ ...q, inicial: q.estado, estado: est[q.id] || q.estado }));
  }
  // Deuda = saldo inicial + liquidaciones emitidas - cobros + cheques rechazados
  function cuentas() {
    const d = JSON.parse(JSON.stringify(DEUDA)), de = e => d[e] ||= { alDia: 0, vencido: 0 };
    let usado = 0;                                      // parte de los cobros que canceló deuda todavía no vencida
    const nuevas = Object.entries(leer('emitidas', {})).filter(([, e]) => !e.anulada).map(([k, e]) => {
      const [cli, per] = k.split('|'), c = CLIENTES[cli] || { tarifa: 0 };
      return { cli, vence: vencePagoIso(per, e.plazo ?? c.plazo ?? 0), total: sumar(e.detalle || CLIENTES[cli]?.viajes[per].filter(v => e.viajes.includes(v.n)) || [], importeEn(c)) };
    });
    nuevas.forEach(x => { de(x.cli)[x.vence < HOY_ISO ? 'vencido' : 'alDia'] += x.total; });
    vigentes('cobros').forEach(c => {                   // primero se cancela lo vencido
      const e = de(c.empresa), v = Math.min(e.vencido, c.importe);
      e.vencido -= v; e.alDia -= c.importe - v; usado += c.importe - v;
    });
    cheques().forEach(q => {                            // un cheque rechazado vuelve a deberse, ya vencido
      const cambio = (q.estado === 'rechazado') - (q.inicial === 'rechazado');
      if (cambio) de(q.empresa).vencido = Math.max(0, de(q.empresa).vencido + cambio * q.importe);
    });
    return { d, usado, nuevas };
  }
  const deudaActual = () => cuentas().d;
  const deudaDe = emp => { const e = deudaActual()[emp] || { alDia: 0, vencido: 0 }; return { ...e, total: Math.round(e.alDia + e.vencido) }; };
  // Ingresos previstos: lo que ya estaba, más lo que se liquida y los cheques a cobrar, menos lo que ya se cobró
  const SEMANAS = ['2026-06-30', '2026-07-07', '2026-07-14', '2026-07-24'], EGRESOS = [8.9e6, 7.4e6, 6.8e6, 7.2e6];
  function pintarFlujo() {
    const s = [16.3e6, 13.8e6, 9.6e6, 11.2e6], { usado, nuevas } = cuentas(), en = iso => SEMANAS.findIndex(x => iso <= x);
    nuevas.filter(x => x.vence >= HOY_ISO && en(x.vence) >= 0).forEach(x => { s[en(x.vence)] += x.total; });
    let queda = usado;
    s.forEach((v, i) => { const x = Math.min(v, queda); s[i] -= x; queda -= x; });
    cheques().filter(q => q.numero && q.estado === 'cartera' && !CHEQUES.some(x => x.id === q.id)).forEach(q => { const i = q.vence < HOY_ISO ? 0 : en(q.vence); if (i >= 0) s[i] += q.importe; });
    const max = Math.max(...s, ...EGRESOS);
    $$('[data-flujo]').forEach(el => {
      const k = el.dataset.flujo, v = k === 'total' ? s.reduce((a, x) => a + x, 0) : s[k];
      if (!el.children.length) { el.textContent = millones(v); return; }
      const eg = EGRESOS[k], saldo = v - eg, [b1, b2] = $$('.h-2\\.5', el);
      b1.style.width = v / max * 100 + '%'; b2.style.width = eg / max * 100 + '%';
      $('[data-ingreso]', el).textContent = '+' + millones(v);
      const x = $('[data-saldo]', el);
      x.textContent = `Saldo: ${saldo < 0 ? '-' : '+'}${millones(Math.abs(saldo))}`; x.classList.toggle('text-status-red', saldo < 0); x.classList.toggle('text-status-green', saldo >= 0);
    });
    $$('[data-cobrado-hoy]').forEach(el => { el.textContent = millones(vigentes('cobros').filter(c => c.fecha === HOY).reduce((a, c) => a + c.importe, 2.1e6)); });
  }
  if (pagina === 'cobranzas') {                         // plazos de Ajustes y empresas nuevas, que arrancan sin deuda
    const cuerpo = $('[data-deuda]').parentElement;
    CAT.empresas.forEach(e => {
      let tr = $$('[data-deuda]').find(x => x.dataset.deuda === e.id);
      if (!tr) {
        if (e.baja && !deudaDe(e.id).total) return;
        tr = $('[data-deuda="Ingenio Norte"]').cloneNode(true);
        tr.dataset.deuda = e.id; tr.cells[0].textContent = e.nombre; tr.cells[2].textContent = '—';
        cuerpo.append(tr);
      }
      tr.cells[1].textContent = `${e.plazo} días`;
    });
  }
  function pintarDeuda() {
    const d = deudaActual(), suma = k => Object.values(d).reduce((a, e) => a + e[k], 0);
    const kpi = { aldia: suma('alDia'), vencido: suma('vencido') };
    kpi.porcobrar = kpi.aldia + kpi.vencido;
    $$('[data-kpi]').forEach(el => { el.textContent = millones(kpi[el.dataset.kpi]); });
    $$('[data-barra]').forEach(el => { el.style.width = (kpi.porcobrar ? kpi[el.dataset.barra] / kpi.porcobrar * 100 : 0) + '%'; });
    $$('[data-deuda]').forEach(tr => {
      const e = d[tr.dataset.deuda] || { alDia: 0, vencido: 0 }, td = tr.cells;
      td[3].textContent = millones(e.alDia); td[4].textContent = millones(e.vencido); td[5].textContent = millones(e.alDia + e.vencido);
      td[6].innerHTML = e.vencido ? `<button type="button" data-accion="whatsapp" data-empresa="${esc(tr.dataset.deuda)}" class="px-2.5 py-1 rounded border border-dark-outline bg-dark-surface-card text-label-sm text-primary hover:border-primary">Copiar WhatsApp</button>` : `<span class="text-label-sm text-dark-on-surface-muted">${e.alDia ? 'Al día' : 'Sin deuda'}</span>`;
      td[4].classList.toggle('text-status-red', !!e.vencido); td[4].classList.toggle('font-bold', !!e.vencido); td[4].classList.toggle('text-dark-on-surface-muted', !e.vencido);
      const at = $('[data-atraso]', tr); if (at) at.hidden = !e.vencido;
      if (!e.vencido) tr.className = ''; else if (!tr.className) tr.className = 'bg-status-red-bg/40';
    });
    $$('[data-atrasadas]').forEach(el => { el.textContent = Object.values(d).filter(e => e.vencido > 0).length; });
    $$('[data-pendiente]').forEach(el => {
      const v = d[el.dataset.pendiente].vencido;
      el.hidden = !v; $('[data-monto]', el).textContent = millones(v);
    });
  }
  pintarDeuda(); pintarFlujo();

  function pintarVencimientos() {                       // VTV, RTO y licencias por vencer, un renglón por cada una
    const base = $('[data-venc]');
    const urgentes = [['camiones', 'VTV', 'la VTV'], ['bateas', 'RTO', 'la RTO'], ['choferes', 'Licencia', 'la licencia']]
      .flatMap(([k, doc, art]) => CAT[k].filter(x => !x.baja && x.vence).map(x => ({ doc, art, quien: x.nombre || x.id, ...venceEn(x.vence), dia: fechaCorta(x.vence) })))
      .filter(v => v.nivel === 'rojo').sort((a, b) => a.dias - b.dias);
    urgentes.forEach(v => {
      const f = base.cloneNode(true), verbo = v.dias < 0 ? 'Venció' : 'Vence', cuando = v.dias > 0 ? 'en ' + v.texto : v.texto;
      const txt = { doc: v.doc, titulo: `${verbo} ${v.doc}`, frase: `${verbo} ${v.art} de ${v.quien} ${cuando} (${v.dia})`, quien: `${v.quien} (${v.dia})`, dias: v.texto };
      $$('[data-v]', f).forEach(el => { el.textContent = txt[el.dataset.v]; });
      Object.assign(f.dataset, { clave: `venc|${v.doc}|${v.quien}|${v.dia}`, titulo: txt.frase, tope: sumarDias(HOY_ISO, Math.max(v.dias, 0)) });
      base.before(f);
    });
    base.remove();
  }
  // ---------- "Para resolver hoy": resolver o posponer ----------
  // La clave incluye el dato (kilos, importe, fecha): si la situación cambia, el tema vuelve a aparecer.
  const SOLO = { venc: 'Se cierra solo cuando cargás la fecha nueva en Ajustes.', atraso: 'Se cierra solo cuando registrás el cobro.', cisterna: 'Se cierra solo cuando cargás la entrega de gasoil.', liquidar: 'Se cierra solo cuando emitís las liquidaciones.' };
  const PLAZOS = [['2026-06-25', 'Hasta mañana (25/06)'], ['2026-06-29', 'Hasta el lunes (29/06)'], ['2026-07-01', 'Una semana (01/07)']];
  function pintarTemas(lista) {
    const temas = leer('temas', {}), apartados = [];
    let n = 0;
    [...lista.children].filter(el => !el.hidden).forEach(el => {
      const { clave, titulo } = el.dataset, x = temas[clave], caja = document.createElement('div');
      caja.className = 'tema'; el.replaceWith(caja); caja.append(el);
      if (x && (x.resuelto || x.hasta > HOY_ISO)) { caja.hidden = true; apartados.push({ clave, titulo, ...x }); return; }
      n++;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tema-boton'; b.title = 'Resolver o posponer'; b.setAttribute('aria-label', `Resolver o posponer: ${titulo}`);
      b.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">task_alt</span>'; b.onclick = () => apartar(el.dataset);
      caja.append(b);
    });
    $('[data-pendientes]').textContent = n;
    if (!n) lista.insertAdjacentHTML('beforeend', '<p class="tema-vacio">No queda nada para resolver hoy.</p>');
    if (!apartados.length) return;
    const v = document.createElement('button');
    v.type = 'button'; v.className = 'tema-apartados'; v.textContent = `Ver ${apartados.length} ${apartados.length === 1 ? 'tema apartado' : 'temas apartados'}`;
    v.onclick = () => {
      const d = ventana('Temas apartados', `<div class="tema-lista">${apartados.map(x => `<div><span><b>${esc(x.titulo)}</b><small>${x.resuelto ? `Resuelto el ${esc(x.fecha)}` : `Pospuesto hasta el ${fechaCorta(x.hasta)}`}${x.nota ? `. ${esc(x.nota)}` : ''}</small></span><button type="button" data-volver="${esc(x.clave)}">Volver a mostrar</button></div>`).join('')}</div>`);
      $$('[data-volver]', d).forEach(b => { b.onclick = () => { const { [b.dataset.volver]: _, ...resto } = leer('temas', {}); if (guardar('temas', resto)) location.reload(); }; });
    };
    lista.after(v);
  }
  function apartar({ clave, titulo, tope }) {
    const solo = SOLO[clave.split('|')[0]], ops = PLAZOS.filter(([iso], i) => !i || !tope || iso <= tope);
    ventana(titulo, (solo ? `<p>${solo} Mientras tanto lo podés posponer.</p>` : '') + lista('que', 'Qué hacemos', [...(solo ? [] : [['resuelto', 'Ya está resuelto']]), ...ops.map(([iso, x]) => [iso, 'Posponer: ' + x.toLowerCase()])]) + campo('nota', 'Nota (opcional)', 'maxlength="120" autocomplete="off"'), f => {
      const x = { fecha: HOY, nota: f.nota.trim(), ...(f.que === 'resuelto' ? { resuelto: true } : { hasta: f.que }) };
      if (!guardar('temas', { ...leer('temas', {}), [clave]: x })) return 'No se pudo guardar.';
      avisarLuego(x.resuelto ? 'Tema resuelto' : `Tema pospuesto hasta el ${fechaCorta(x.hasta)}`); location.reload();
    }, 'Guardar');
  }
  function pintarPanel() {
    pintarVencimientos();
    $$('[data-camiones]').forEach(el => { const n = activos('camiones').length; el.textContent = `${n} ${n === 1 ? 'camión' : 'camiones'}`; });
    const falta = porLiquidar().filter(x => x.pend.length), pend = falta.flatMap(x => x.pend), monto = sumar(falta, x => x.total);
    $$('[data-liq="viajes"]').forEach(el => { el.textContent = `${pend.length} viaje${pend.length === 1 ? '' : 's'}`; });
    $$('[data-liq="clientes"]').forEach(el => { el.textContent = `${falta.length} cliente${falta.length === 1 ? '' : 's'}`; });
    $$('[data-liq="monto"]').forEach(el => { el.textContent = pesos(monto); });
    $$('[data-liq-link]').forEach(a => {
      if (pend.length) a.href = `../liquidaci_n/code.html?cliente=${encodeURIComponent(falta[0].cli)}&periodo=${falta[0].per}`;
    });
    const lista = $('[data-pendientes]').closest('section').querySelector('.divide-y');
    const marcar = (el, clave, titulo, tope) => Object.assign(el.dataset, { clave, titulo, ...(tope && { tope }) });
    lista.lastElementChild.hidden = !pend.length;
    marcar(lista.lastElementChild, `liquidar|${pend.length}|${monto}`, `${plural(pend.length)} sin liquidar`);
    const moldeCheque = $('[data-cheque]', lista);
    cheques().filter(q => q.estado === 'rechazado').forEach(q => {
      const f = moldeCheque.cloneNode(true), txt = { frase: `Cheque rechazado · ${nom(q.empresa)} (${pesos(q.importe)})`, cliente: nom(q.empresa), importe: pesos(q.importe) };
      $$('[data-q]', f).forEach(el => { el.textContent = txt[el.dataset.q]; });
      marcar(f, `cheque|${q.id}`, `Cheque rechazado de ${nom(q.empresa)}`); moldeCheque.before(f);
    });
    moldeCheque.remove();
    $$('[data-pendiente]', lista).forEach(el => { const e = el.dataset.pendiente; marcar(el, `atraso|${e}|${Math.round(deudaDe(e).vencido)}`, `Atraso de ${nom(e)}`); });
    marcar($('[data-cist-fila]', lista), `cisterna|${entregas().length}`, `Cisterna con ${nf(GRAL.stock)} L`, sumarDias(HOY_ISO, Math.floor(GRAL.stock / 440)));
    const conFaltante = viajes().map(v => ({ ...v, d: descargaDe(v.n) })).filter(v => v.d && v.d.kg < -TOLERANCIA);
    const base = [...lista.children].find(x => x.textContent.includes('1482'));
    const molde = base.cloneNode(true);
    if (!conFaltante.some(v => v.n === 1482)) base.remove();
    conFaltante.forEach(v => {                          // mismo formato que el renglón del 1482; los demás van arriba de todo
      const fila = v.n === 1482 ? base : molde.cloneNode(true);
      const cambiar = nodo => nodo.childNodes.forEach(h => {
        if (h.nodeType !== 3) return cambiar(h);
        h.textContent = h.textContent.replace('1482', v.n).replace(corto('Cereales Don Luis'), () => corto(v.empresa)).replace('-640 kg', kilos(v.d.kg)).replace('640 kg', `${nf(-v.d.kg)} kg`);
      });
      cambiar(fila);
      (fila.matches('a') ? fila : $('a', fila)).href = v.n === 1484 ? '../detalle_de_viaje_1484/code.html' : `../viajes/code.html?viaje=${v.n}`;
      marcar(fila, `faltante|${v.n}|${v.d.kg}`, `Faltan ${nf(-v.d.kg)} kg en el viaje ${v.n}`);
      if (fila !== base) lista.prepend(fila);
    });
    const DE = { cheque: 'cheques', atraso: 'cobranzas', venc: 'flota', consumo: 'combustible', cisterna: 'cisterna', liquidar: 'liquidacion' };
    [...lista.children].forEach(el => { const m = DE[(el.dataset.clave || '').split('|')[0]]; if (m && !usa(m)) el.remove(); });
    pintarTemas(lista);
    if (!$('[data-fugas]')) return;
    const pon = (k, v) => { $(k).textContent = v; }, merma = 57600 + conFaltante.reduce((a, v) => a - v.d.kg * VALOR_KG, 0);
    // Dos faltantes ya cerrados del mes ($57.600) más los que siguen abiertos
    pon('[data-fugas="faltantes"]', `${2 + conFaltante.length} viajes con merma anormal${conFaltante.length ? ' · incluye ' + conFaltante.slice(-2).reverse().map(v => `#${v.n} (${kilos(v.d.kg)})`).join(' y ') : ''}`);
    pon('[data-fugas="faltantes-monto"]', pesos(merma));
    pon('[data-fugas="total"]', pesos((usa('combustible') ? 680000 : 0) + merma));
    const donde = { 'C-02': 'viaje', 'C-05': 'viaje', 'C-08': 'viaje', 'C-04': 'descarga', 'C-07': 'descarga' };
    const enTaller = 'C-03';                             // el taller no depende de los viajes
    viajes().forEach((v, i, todos) => { if (v.camion !== enTaller) donde[v.camion] = todos.some(x => x.camion === v.camion && !descargaDe(x.n)) ? 'viaje' : 'descarga'; });
    [['viaje', 'En viaje'], ['descarga', 'En descarga']].forEach(([k, rotulo]) => {
      const l = Object.keys(donde).filter(c => donde[c] === k).sort(), c = $(`[data-ruta="${k}"]`);
      pon(`[data-ruta="${k}-n"]`, `${rotulo} (${l.length})`);
      c.innerHTML = l.map(x => `<span class="camion">${esc(x)}</span>`).join(''); c.parentElement.style.setProperty('--n', Math.max(l.length, 1));
    });
  }
  if (pagina.startsWith('panel_')) pintarPanel();

  if (pagina === 'detalle_de_viaje_1484') {
    const v = viajes().find(x => x.n === 1484);
    if (!v) { avisarLuego('El viaje #1484 está anulado'); location.replace('../viajes/code.html'); return; }
    const pon = (id, x) => { $('#d-' + id).textContent = x; }, est = estadoDe(1484), descarga = descargaDe(1484), t = nf(v.toneladas, 2) + ' t';
    const importe = Math.round((descarga ? descarga.destino : v.toneladas) * (v.tarifa || 0)), faltante = !!descarga && descarga.kg < -TOLERANCIA;
    const comision = Math.round(importe * .16 / 100) * 100, directo = importe - 444000 - 18000 - comision, neto = directo - 190000;
    const pct = n => importe ? `${pesos(n)} (${Math.round(n / importe * 100)}%)` : '—';
    pon('titulo', `Viaje #1484 · ${nom(v.empresa)}`); pon('carga', nom(v.carga)); pon('equipo', `${v.camion} / ${v.batea} · ${nom(v.chofer)}`); pon('origen', `${v.origen} (${v.fecha})`); pon('peso', t); pon('chofer', nom(v.chofer));
    pon('estado', est); $('#d-estado').className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-label-sm ' + CHIP[est];
    pon('rotulo', !v.tarifa ? 'Falta la tarifa' : descarga ? 'Facturado' : 'Estimado con peso de origen');
    pon('importe', v.tarifa ? pesos(importe) : 'A tarifar'); pon('comision', '-' + pesos(comision)); pon('directo', pct(directo)); pon('neto', pct(neto));
    $('#d-liquidar').hidden = !descarga || !v.tarifa || est === 'Liquidado'; $('#d-editar').hidden = est === 'Liquidado';
    $('#d-liquidar').href = `../liquidaci_n/code.html?cliente=${encodeURIComponent(v.empresa)}&periodo=${periodoDe(v)}`;
    pon('llegada', `${nom(v.empresa)} (${descarga ? descarga.fecha || v.fecha : 'en camino'})`);
    pon('destino', descarga ? nf(descarga.destino, 2) + ' t' : '—'); pon('dif', descarga ? kilos(descarga.kg) : '—');
    $('#d-caja').className = 'p-2.5 rounded ' + (!descarga ? 'bg-dark-surface-subtle' : faltante ? 'bg-status-red-bg text-status-red' : descarga.kg > TOLERANCIA ? 'bg-status-amber-bg text-status-amber' : 'bg-status-green-bg text-status-green');
    const conEjemplo = descarga?.destino === 30.16;     // el ticket dibujado solo vale para ese peso
    $('#d-ticket').hidden = !conEjemplo; $('#d-ticket-n').hidden = !conEjemplo; $('#d-ticket-nota').hidden = conEjemplo;
    pon('ticket-nota', !descarga ? 'Todavía no hay ticket: el camión está en viaje.' : descarga.foto ? `El chofer adjuntó la foto ${descarga.foto}. En esta demostración la imagen no se guarda.` : 'La descarga se confirmó sin adjuntar la foto del ticket.');
    if (v.toneladas !== 30.2) pon('carta', `La carta de porte dice 30,20 t y el viaje tiene cargadas ${t} en origen.`);
    else if (faltante) pon('carta', `La carta de porte dice 30,20 t y la balanza de destino ${nf(descarga.destino, 2)} t: faltan ${nf(-descarga.kg)} kg.`);
  }

  // Si el chofer carga algo en otra pestaña del mismo navegador, la oficina se actualiza sola.
  if (!esChofer) addEventListener('storage', e => {
    if (!['viajes', 'gasoil', 'descargas', 'cobros', 'cheques', 'entregas', 'temas', 'emitidas', 'ajustes'].some(k => e.key === PRE + k) || $('dialog[open]')) return;
    if (pagina === 'ajustes' && e.key !== PRE + 'ajustes') return;   // no perder lo que se está escribiendo
    let ult = null;
    try { ult = JSON.parse(e.newValue)?.pop(); } catch { /* sin detalle */ }
    if (ult?.por === 'chofer' && !ult.enCola) {
      const verbo = ult.anulado ? 'anuló' : ult.corrige ? 'corrigió' : '';
      if (e.key === PRE + 'descargas') avisarLuego(`El chofer ${verbo ? verbo + ' la descarga del' : 'descargó el'} viaje #${ult.n}: ${kilos(ult.kg)}`);
      else if (e.key === PRE + 'viajes') avisarLuego(`El chofer ${verbo || 'cargó'} el viaje #${ult.n}`);
      else if (e.key === PRE + 'gasoil') avisarLuego(`El chofer ${verbo ? verbo + ' una carga:' : 'cargó'} ${nf(ult.litros)} L de gasoil`);
    }
    location.reload();
  });

  // ---------- acciones de los botones ----------
  const acciones = {
    whatsapp(b) {
      const emp = b.dataset.empresa, v = deudaActual()[emp].vencido;
      if (!v) return avisar(`${nom(emp)} no tiene deuda vencida`);
      const quien = buscar('empresas', emp)?.contacto;
      copiar(`Hola${quien ? ' ' + quien : ''}, ¿cómo están? Les escribo de Transporte Arellano. Al ${HOY} figura un saldo vencido de ${pesos(v)} a nombre de ${nom(emp)}. ¿Nos confirman la fecha de pago? Muchas gracias.`,
        'Mensaje copiado. Pegalo en WhatsApp.');
    },
    'pedir-gasoil'() {
      const p = buscar('proveedores', GRAL.proveedor);
      copiar(`Hola${p?.contacto ? ' ' + p.contacto : ''}, necesitamos reponer ${nf(GRAL.pedido)} L de gasoil en la cisterna de Transporte Arellano. Stock actual: ${nf(GRAL.stock)} L de ${nf(GRAL.capacidad)} L. ¿Nos confirman precio y día de entrega? Gracias.`,
        `Pedido copiado. Pegalo en WhatsApp o en un mail a ${p ? p.nombre : 'tu proveedor'}.`);
    },
    'registrar-cobro'() {
      const con = Object.entries(deudaActual()).filter(([, e]) => e.alDia + e.vencido >= 1).sort((a, b) => b[1].vencido - a[1].vencido);
      if (!con.length) return avisar('Nadie te debe nada');
      const d = ventana('Registrar cobro',
        lista('empresa', 'Empresa', con.map(([e]) => [e, nom(e)])) + '<p class="demo-nota" id="cobro-debe"></p>' + campo('importe', 'Importe ($)', 'inputmode="decimal" placeholder="1.500.000" autocomplete="off"') +
        lista('medio', 'Medio de pago', usa('cheques') ? ['Transferencia', 'eCheq', 'Cheque físico', 'Efectivo'] : ['Transferencia', 'Efectivo']) +
        `<div class="demo-dos" id="cobro-cheque" hidden>${campo('banco', 'Banco', 'autocomplete="off"')}${campo('numero', 'Número', 'inputmode="numeric" autocomplete="off"')}${campo('vence', 'Fecha de cobro', 'type="date" min="2026-05-25" max="2027-06-24"')}</div>`,
        f => {
          const importe = numero(f.importe), total = deudaDe(f.empresa).total, esCheque = /cheq/i.test(f.medio);
          if (!(importe > 0)) return 'Escribí un importe válido, por ejemplo 1.500.000.';
          if (importe > total) return `El importe supera lo que debe ${nom(f.empresa)} (${pesos(total)}).`;
          const dato = { id: 'c' + Date.now(), empresa: f.empresa, importe, medio: f.medio, fecha: HOY };
          if (esCheque) {
            Object.assign(dato, { banco: f.banco.trim(), numero: f.numero.replace(/\D/g, ''), vence: f.vence });
            if (!dato.banco) return 'Falta el banco del cheque.';
            if (!dato.numero) return 'Falta el número del cheque.';
            if (!(f.vence >= '2026-05-25' && f.vence <= '2027-06-24')) return 'Falta la fecha de cobro del cheque, o no es válida.';
            if (cheques().some(q => q.numero === dato.numero && sinTildes(q.banco) === sinTildes(dato.banco))) return `El cheque ${dato.banco} ${dato.numero} ya está cargado.`;
          }
          if (!agregar('cobros', dato)) return 'No se pudo guardar.';
          refrescarCobranzas(); avisar(esCheque ? `Cobro registrado. El cheque de ${nom(f.empresa)} ya está en cartera.` : `Cobro de ${pesos(importe)} registrado a ${nom(f.empresa)}`);
        }, 'Registrar cobro');
      const e = $('form', d).elements;
      const debe = () => {
        const x = deudaDe(e.empresa.value), monto = Math.round(x.vencido) || x.total;
        $('#cobro-debe', d).innerHTML = `Debe ${pesos(x.total)}${x.vencido ? `, ${pesos(x.vencido)} vencido` : ''}. <button type="button">Usar ${pesos(monto)}</button>`;
        $('#cobro-debe button', d).onclick = () => { e.importe.value = nf(monto); };
      };
      e.empresa.onchange = debe; debe();
      e.medio.onchange = () => { $('#cobro-cheque', d).hidden = !/cheq/i.test(e.medio.value); };
      e.importe.focus();
    },
    'recibir-gasoil'() {
      const lugar = GRAL.capacidad - GRAL.stock;
      ventana('Cargar entrega de gasoil', nota(`Hay ${nf(GRAL.stock)} L en la cisterna y entran ${nf(lugar)} L más.`) + campo('litros', 'Litros recibidos', `inputmode="decimal" autocomplete="off" placeholder="${nf(GRAL.pedido)}"`) +
        lista('proveedor', 'Proveedor', CAT.proveedores.filter(p => p.rubro === 'Gasoil' && !p.baja).map(p => [p.id, p.nombre]), GRAL.proveedor), f => {
        const litros = numero(f.litros);
        if (!(litros > 0)) return `Escribí los litros, por ejemplo ${nf(GRAL.pedido)}.`;
        if (litros > lugar) return `No entran ${nf(litros)} L: hay lugar para ${nf(lugar)} L. Si el stock no es el real, corregilo en Ajustes.`;
        if (!agregar('entregas', { id: 'e' + Date.now(), litros, proveedor: f.proveedor, fecha: HOY })) return 'No se pudo guardar.';
        avisarLuego(`Entrega de ${nf(litros)} L cargada`); location.reload();
      }, 'Cargar entrega');
    },
    'anular-liquidacion': () => anularLiquidacion(),
    'cargar-viaje': () => cargarViaje(),
    'limpiar-filtros': () => limpiarFiltros(),
    'exportar-cierre': () => exportarCierre(),
    emitir: () => emitir(),
    'carta-porte'() {
      ventana('Carta de porte (ejemplo)', ficha([['Número', 'CPE-00091847261'], ['Fecha', '24/06 06:22'], ['Origen', 'Campo San José'], ['Destino', nom('Acopio El Ceibal')], ['Carga', 'Soja'], ['Equipo', 'C-06 / B-04'], ['Chofer', nom('D. Rojas')], ['Peso neto en origen', '30,20 t']]) +
        '<p class="demo-nota">Documento de demostración, sin validez.</p>');
    },
    reintentar: () => location.reload(),
    foto(b) {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
      i.onchange = () => {
        if (!i.files.length) return;
        b.dataset.foto = i.files[0].name;
        b.querySelector('span:last-child').textContent = 'Foto lista: ' + i.files[0].name.slice(0, 22);
      };
      i.click();
    },
    'modo-sol'() { const a = !document.body.classList.contains('modo-sol'); guardar('modoSol', a); modoSol(a); },
    'simular-faltante'() { $('#input-destino').value = nf(viajeADescargar.toneladas - .64, 2); diferencia(); },
    'simular-senal'() {
      if (!hayInternet()) return avisar('El teléfono no tiene conexión', true);
      if (leer('sinSenal', false)) recuperarSenal(); else { guardar('sinSenal', true); location.href = '../chofer_sin_se_al/code.html'; }
    },
    'recuperar-senal'() { if (!hayInternet()) return avisar('El teléfono sigue sin conexión', true); recuperarSenal(); },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-accion]');
    if (b) acciones[b.dataset.accion](b);
  });

  // ---------- viajes ----------
  const filtros = ['fecha', 'empresa', 'camion', 'estado'];
  // La tarifa queda guardada con el viaje: si después cambia en Ajustes, este no se toca.
  const tarifaDe = f => {                               // si no es su carga habitual, vale la última que se puso para esa misma carga
    const e = buscar('empresas', f.empresa);
    return e && e.carga === f.carga ? e.tarifa : viajes(true).filter(v => v.empresa === f.empresa && v.carga === f.carga && v.tarifa).at(-1)?.tarifa || 0;
  };
  const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function pintarViajes() {
    $$('#viajes-tbody tr[data-vivo]').forEach(tr => tr.remove());
    todosLosViajes().forEach(v => {
      const tr = document.createElement('tr'), d = descargaDe(v.n), est = v.anulado ? 'Anulado' : estadoDe(v.n), falta = !!d && d.kg < -TOLERANCIA;
      Object.assign(tr.dataset, { vivo: '', fecha: v.fecha, empresa: v.empresa, camion: v.camion, estado: est });
      tr.className = est === 'Revisar dif.' ? 'bg-status-red-bg/40 hover:bg-status-red-bg/60' : 'hover:bg-dark-surface';
      const c = 'px-3 py-3', m = c + ' text-right font-mono tabular-nums';
      tr.innerHTML = `<td class="${c} font-mono font-semibold text-primary">${v.n === 1484 && !v.anulado ? '<a href="../detalle_de_viaje_1484/code.html" class="hover:underline">1484</a>' : v.n}</td><td class="${c} font-mono tabular-nums">${esc(v.fecha)}</td><td class="${c} font-medium">${esc(nom(v.empresa))}</td>
        <td class="${c}">${esc(nom(v.carga))} · ${esc(v.origen)}</td><td class="${c} font-mono">${esc(v.camion)} / ${esc(v.batea)}</td><td class="${c}">${esc(nom(v.chofer))}</td>
        <td class="${m}">${nf(v.toneladas, 2)}</td><td class="${m} ${d ? '' : 'text-dark-on-surface-muted'}">${d ? nf(d.destino, 2) : '—'}</td><td class="${m} ${falta ? 'text-status-red' : 'text-dark-on-surface-muted'}">${d ? kilos(d.kg) : '—'}</td><td class="${m} ${v.tarifa ? 'font-semibold' : 'text-status-amber'}">${v.tarifa ? pesos((d ? d.destino : v.toneladas) * v.tarifa) : 'A tarifar'}</td>
        <td class="${c}"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-label-sm whitespace-nowrap ${CHIP[est]}">${est}</span></td>`;
      $('#viajes-tbody').prepend(tr);
    });
    $$('#viajes-tbody tr').forEach(tr => {
      const td = tr.cells[0], n = td.textContent.trim();
      if ($('button', td) || (n === '1484' && $('a', td))) return;   // 1484 tiene su pantalla de detalle
      td.innerHTML = `<button type="button" class="hover:underline text-primary">${n}</button>`;
      $('button', td).onclick = () => verViaje(+n);
    });
    $('#viajes-titulo').textContent = `${HISTORICOS + viajes().length} viajes del 1 al 24 de junio`;
    filtrarViajes();
  }
  // Quién tocó el viaje, en orden
  function historial(n) {
    const de = (k, alta, corregido, baja) => leer(k, []).filter(x => !x.enCola && idDe[k](x) === n).map(x => `${x.anulado ? baja : x.corrige ? corregido : x.recupera ? 'Recuperado' : alta} por ${x.por === 'chofer' ? 'el chofer' : 'la oficina'}`);
    return [...de('viajes', 'Viaje cargado', 'Datos corregidos', 'Viaje anulado'), ...de('descargas', 'Descarga cargada', 'Descarga corregida', 'Descarga borrada')].filter((x, i, l) => x !== l[i - 1]);
  }
  const numeroLiquidacion = n => Object.values(leer('emitidas', {})).find(e => !e.anulada && e.viajes.includes(n))?.numero;
  const limpio = ({ id, anulado, corrige, recupera, enCola: _, ...v }) => v;
  const nota = x => `<p class="demo-nota">${esc(x)}</p>`;
  function verViaje(n) {
    const tr = $$('#viajes-tbody tr').find(r => r.cells[0].textContent.trim() === String(n));
    if (!tr) return avisar(`El viaje #${n} no está en esta muestra`, true);
    const rot = $$('thead th', tr.closest('table')).map(t => t.textContent.trim());
    const filas = [...tr.cells].slice(1).map((c, i) => [rot[i + 1], c.textContent.trim()]);
    const v = todosLosViajes().find(x => x.n === n), h = historial(n), pasos = h.length ? nota(h.join('. ') + '.') : '';
    if (!v || liquidados().has(n)) {
      const num = numeroLiquidacion(n);
      return ventana('Viaje #' + n, ficha(filas) + pasos + nota(`Ya está ${num ? `en la liquidación ${num}` : 'liquidado'}: no se puede modificar.`));
    }
    if (v.anulado) return ventana('Viaje #' + n, ficha(filas) + pasos, () => {
      if (agregar('viajes', { ...limpio(v), recupera: true, por: 'oficina' })) { limpiarFiltros(); pintarViajes(); avisar(`Viaje #${n} recuperado`); }
    }, 'Recuperar viaje', 'Cerrar');
    const d = ventana('Viaje #' + n, ficha(filas) + pasos + (v.tarifa ? '' : nota('Sin tarifa no se puede liquidar. Cargala con Editar.')), () => { setTimeout(() => formViaje(n)); }, 'Editar', 'Cerrar');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'peligro'; b.textContent = 'Anular'; $('.demo-acciones', d).prepend(b);
    b.onclick = () => { $('[data-cerrar]', d).click(); anularViaje(n); };
  }
  function anularViaje(n) {
    ventana(`Anular viaje #${n}`, '<p>Deja de contar en el panel y en Liquidación. No se borra: lo encontrás con el estado Anulado y lo podés recuperar.</p>', () => {
      if (liquidados().has(n)) return 'Este viaje se acaba de liquidar: ya no se puede anular.';
      const v = viajes().find(x => x.n === n);
      if (v && agregar('viajes', { ...limpio(v), anulado: true, por: 'oficina' })) { pintarViajes(); avisar(`Viaje #${n} anulado`); }
    }, 'Anular viaje');
  }
  function limpiarFiltros() { filtros.forEach(f => { $('#f-' + f).value = 'todos'; }); $('#f-buscar').value = ''; filtrarViajes(); }
  function filtrarViajes() {
    const sel = Object.fromEntries(filtros.map(f => [f, $('#f-' + f).value])), palabras = sinTildes($('#f-buscar').value).replace(/#/g, '').split(/\s+/).filter(Boolean);
    let n = 0;
    $$('#viajes-tbody tr').forEach(r => {
      const txt = sinTildes([...r.cells].map(c => c.textContent).join(' '));
      r.hidden = !filtros.every(f => sel[f] === 'todos' || r.dataset[f] === sel[f]) || (r.dataset.estado === 'Anulado' && sel.estado !== 'Anulado') || !palabras.every(p => txt.includes(p));
      if (!r.hidden) n++;
    });
    const url = new URLSearchParams([...filtros.filter(f => sel[f] !== 'todos').map(f => [f, sel[f]]), ...(palabras.length ? [['buscar', $('#f-buscar').value.trim()]] : [])]).toString();
    history.replaceState(null, '', location.pathname + (url && '?' + url));   // los filtros se mantienen al actualizarse la pantalla
    const filtrando = palabras.length || filtros.some(f => sel[f] !== 'todos');
    $('#viajes-vacio').hidden = n > 0;
    $('#viajes-pie').hidden = n === 0;
    $('#viajes-pie').innerHTML = `Mostrando ${n} de ${HISTORICOS + viajes().length} viajes (muestra de demostración)${filtrando ? ' <button type="button" data-accion="limpiar-filtros" class="ml-2 font-semibold text-primary hover:underline">Limpiar filtros</button>' : ''}`;
  }
  // Orígenes para elegir: primero los que ya se usaron para esa empresa.
  const CONOCIDOS = { 'Ingenio Norte': ['Finca La Cruz', 'Finca Santa Rosa'], 'Acopio El Ceibal': ['Campo San José'], 'Áridos del Valle': ['Cantera Río Seco'], 'Agro Las Lomas': ['Estancia El Tala'], 'Cereales Don Luis': ['Lote Las Toscas'] };
  const origenesDe = emp => [...new Set([...viajes(true).filter(v => v.empresa === emp).map(v => v.origen).reverse(), ...(CONOCIDOS[emp] || [])])].slice(0, 3);
  const proximoNumero = () => Math.max(1485, ...leer('viajes', []).map(v => v.n)) + 1;
  function errorViaje(f) {
    if (!f.origen.trim()) return 'Falta el origen.';
    const t = toneladas(f.toneladas);
    if (isNaN(t)) return 'Escribí las toneladas, por ejemplo 30,20.';
    if (t < 1 || t > 60) return `¿${nf(t, 2)} toneladas? Revisá el número: tiene que estar entre 1 y 60.`;
  }
  // Cargar y editar usan el mismo formulario. n: viaje a editar; sin n, uno nuevo.
  function formViaje(n) {
    const v = n ? viajes().find(x => x.n === n) : null, antes = v && descargaDe(n), iso = f => `2026-${f.slice(3)}-${f.slice(0, 2)}`;
    const op = (k, id) => { const a = activos(k); return id && !a.some(x => x[0] === id) ? [...a, [id, nom(id)]] : a; };
    const precio = x => x ? nf(x, Number.isInteger(x) ? 0 : 2) : '';
    const d = ventana(v ? `Editar viaje #${n}` : 'Cargar viaje', `<div class="demo-dos">
      ${lista('empresa', 'Empresa destino', op('empresas', v?.empresa), v?.empresa)}${campo('fecha', 'Fecha', `type="date" min="2026-06-01" max="${HOY_ISO}" value="${v ? iso(v.fecha) : HOY_ISO}"`)}
      ${lista('carga', 'Carga', op('cargas', v?.carga), v?.carga)}${campo('origen', 'Origen', `list="lista-origenes" autocomplete="off" value="${esc(v?.origen || '')}"`)}
      ${lista('chofer', 'Chofer', op('choferes', v?.chofer), v?.chofer)}${lista('camion', 'Camión', op('camiones', v?.camion), v?.camion)}
      ${lista('batea', 'Batea', op('bateas', v?.batea), v?.batea)}${campo('tarifa', 'Tarifa por tonelada ($)', `inputmode="decimal" placeholder="32.000" value="${precio(v?.tarifa)}"`)}
      ${campo('toneladas', 'Toneladas en origen', `inputmode="decimal" placeholder="30,20" value="${v ? nf(v.toneladas, 2) : ''}"`)}${campo('destino', 'Toneladas en destino', `inputmode="decimal" placeholder="Vacío si está en viaje" value="${antes ? nf(antes.destino, 2) : ''}"`)}
      </div><datalist id="lista-origenes"></datalist>`,
      f => {
        const err = errorViaje(f);
        if (err) return err;
        if (!(f.fecha >= '2026-06-01' && f.fecha <= HOY_ISO)) return 'La fecha tiene que estar entre el 01/06 y hoy.';
        const t = toneladas(f.toneladas), tarifa = f.tarifa.trim() ? numero(f.tarifa) : 0, destino = f.destino.trim() ? toneladas(f.destino) : null;
        if (f.tarifa.trim() && !(tarifa > 0)) return 'Escribí la tarifa, por ejemplo 32.000. Si todavía no la sabés, dejala vacía.';
        if (Number.isNaN(destino)) return 'Escribí las toneladas en destino, por ejemplo 30,16. Si está en viaje, dejalo vacío.';
        const kg = destino === null ? 0 : Math.round((destino - t) * 1000);
        if (Math.abs(kg) > 5000) return `Entre origen y destino hay ${nf(Math.abs(kg))} kg de diferencia. Revisá los pesos.`;
        if (v && liquidados().has(n)) return 'Este viaje se acaba de liquidar: ya no se puede modificar.';
        const dato = { fecha: f.fecha.slice(8) + '/' + f.fecha.slice(5, 7), empresa: f.empresa, carga: f.carga, origen: f.origen.trim(), chofer: f.chofer, camion: f.camion, batea: f.batea, toneladas: t, tarifa };
        const num = n || proximoNumero(), cambioDatos = !v || Object.keys(dato).some(k => dato[k] !== (v[k] || (k === 'tarifa' ? 0 : v[k]))), cambioDestino = destino !== (antes ? antes.destino : null);
        if (!cambioDatos && !cambioDestino) return void avisar('No había cambios para guardar');
        const actual = v && (viajes().find(x => x.n === n) || v);
        if (cambioDatos && !agregar('viajes', { ...(actual && limpio(actual)), ...dato, n: num, por: 'oficina', ...(v && { corrige: true }) })) return 'No se pudo guardar.';
        if (cambioDestino && !agregar('descargas', destino === null ? { n: num, anulado: true, por: 'oficina' } : { n: num, fecha: dato.fecha, destino, kg, foto: antes?.foto || null, por: 'oficina', ...(antes && { corrige: true }) })) return 'No se pudo guardar el peso en destino.';
        limpiarFiltros(); pintarViajes(); avisar(v ? `Viaje #${n} corregido` : `Viaje #${num} cargado`);
      }, v ? 'Guardar cambios' : 'Cargar viaje');
    d.classList.add('ancha');
    const form = $('form', d), e = form.elements;
    habituales(form, !v);
    const origenes = () => { $('#lista-origenes', d).innerHTML = origenesDe(e.empresa.value).map(o => `<option value="${esc(o)}">`).join(''); };
    const tarifa = () => { e.tarifa.value = precio(tarifaDe({ empresa: e.empresa.value, carga: e.carga.value })); };
    e.empresa.addEventListener('change', () => { origenes(); tarifa(); }); e.carga.addEventListener('change', tarifa);
    origenes(); if (!v) tarifa(); else if (!v.tarifa) e.tarifa.focus();
  }
  const cargarViaje = () => formViaje();
  // Al elegir la empresa se completa su carga, y al elegir el chofer, su equipo.
  function habituales(form, yaMismo = true) {
    const poner = (n, v) => { const el = form.elements[n]; if (v && [...el.options].some(o => o.value === v)) el.value = v; };
    const porEmpresa = () => poner('carga', buscar('empresas', form.elements.empresa.value)?.carga);
    const porChofer = id => { const c = buscar('choferes', id); poner('camion', c?.camion); poner('batea', c?.batea); };
    form.elements.empresa.addEventListener('change', porEmpresa); if (yaMismo) porEmpresa();
    const ch = form.elements.chofer;
    if (ch) { ch.addEventListener('change', () => porChofer(ch.value)); if (yaMismo) porChofer(ch.value); } else porChofer('D. Rojas');
  }
  if (pagina === 'viajes') {
    const conHistorial = k => CAT[k].map(x => [x.id, (x.nombre || x.id) + (x.baja ? ' (de baja)' : '')]);
    $('#f-empresa').innerHTML = opcionesHtml([['todos', 'Todas las empresas'], ...conHistorial('empresas')]);
    $('#f-camion').innerHTML = opcionesHtml([['todos', 'Todos los camiones'], ...conHistorial('camiones')]);
    filtros.forEach(f => { const s = $('#f-' + f), v = params.get(f); if ([...s.options].some(o => o.value === v)) s.value = v; s.onchange = filtrarViajes; });
    $('#f-buscar').oninput = filtrarViajes; $('#f-buscar').value = params.get('buscar') || '';
    $('#viajes-tbody').addEventListener('click', e => {   // toda la fila abre el viaje, salvo que se esté copiando un texto
      const tr = e.target.closest('tr');
      if (tr && !e.target.closest('a, button') && !String(getSelection())) verViaje(+tr.cells[0].textContent);
    });
    pintarViajes();
    if (params.has('viaje')) verViaje(+params.get('viaje'));
    const editar = +params.get('editar');
    if (editar && viajes().some(v => v.n === editar)) { if (liquidados().has(editar)) verViaje(editar); else formViaje(editar); }
    if (params.has('nuevo')) cargarViaje();
  }

  // ---------- cheques y cobros ----------
  let filtroCheques = 'todos';
  function pintarCheques() {
    const ROT = { todos: 'en cartera', cartera: 'en cartera', depositado: 'depositado', rechazado: 'rechazado' }, orden = Object.keys(ROT), est = filtroCheques;
    const todos = cheques().sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado) || a.vence.localeCompare(b.vence)), ver = todos.filter(q => est === 'todos' || q.estado === est);
    const chip = q => { const x = Math.round((fecha(q.vence) - fecha(HOY_ISO)) / 864e5); return q.estado === 'depositado' ? ['green', 'Depositado'] : q.estado === 'rechazado' ? ['red', 'Rechazado'] : x <= 3 ? ['amber', 'Por depositar'] : ['', 'En cartera']; };
    const c = 'px-4 py-3', boton = (q, a, txt) => `<button type="button" data-cheque="${esc(q.id)}" data-a="${a}" aria-label="${txt}: ${esc(q.banco)} ${esc(q.numero)}">${txt}</button>`;
    $('#tabla-cheques').innerHTML = ver.map(q => {
      const [col, txt] = chip(q);
      return `<tr class="${q.estado === 'rechazado' ? 'bg-status-red-bg/40' : ''}"><td class="px-5 py-3 font-mono font-semibold">${fechaCorta(q.vence)}</td><td class="${c}">${esc(q.tipo)}</td><td class="${c} font-mono">${esc(q.banco)} · ${esc(q.numero)}</td><td class="${c}">${esc(nom(q.empresa))}</td>
        <td class="${c} text-right font-mono font-semibold tabular-nums ${q.estado === 'rechazado' ? 'text-status-red' : ''}">${pesos(q.importe)}</td><td class="${c}"><span class="px-2 py-0.5 rounded-sm text-label-sm whitespace-nowrap ${col ? `bg-status-${col}-bg text-status-${col}` : 'bg-dark-surface-subtle text-dark-on-surface'}">${txt}</span></td>
        <td class="px-5 py-3"><div class="cheque-botones">${q.estado === 'cartera' ? boton(q, 'depositado', 'Depositar') + boton(q, 'rechazado', 'Rechazado') : (q.estado === 'depositado' ? boton(q, 'rechazado', 'Rechazado') : '') + boton(q, 'cartera', 'Volver a cartera')}</div></td></tr>`;
    }).join('') || `<tr><td class="px-5 py-6 text-center text-dark-on-surface-muted" colspan="7">No hay cheques ${est === 'cartera' ? 'en cartera' : est + 's'}</td></tr>`;
    $('#cheques-total').textContent = pesos(todos.filter(q => q.estado === (est === 'todos' ? 'cartera' : est)).reduce((a, q) => a + q.importe, 0)); $('#cheques-rotulo').textContent = ROT[est];
    $$('[data-cheques]').forEach(b => {
      const a = b.dataset.cheques === est;
      b.setAttribute('aria-pressed', a);
      b.className = 'px-2.5 py-1 rounded border ' + (a ? 'border-primary-container bg-primary-container text-on-primary-container' : 'border-dark-outline text-dark-on-surface hover:bg-dark-surface-subtle');
    });
  }
  function pintarCobros() {
    const l = vigentes('cobros').reverse(), estado = Object.fromEntries(cheques().map(q => [q.id, q.estado]));
    $('#cobros').hidden = !l.length;
    $('#cobros-lista').innerHTML = l.map(c => `<div><span><b>${esc(nom(c.empresa))}</b><small>${esc(c.fecha)}, ${esc(c.medio)}${c.numero ? ` ${esc(c.banco)} ${esc(c.numero)}${estado[c.id] === 'rechazado' ? ' (rechazado)' : ''}` : ''}</small></span><b class="font-mono tabular-nums">${pesos(c.importe)}</b><button type="button" data-cobro="${esc(c.id)}">Anular</button></div>`).join('');
  }
  function refrescarCobranzas() { pintarDeuda(); pintarFlujo(); pintarCheques(); pintarCobros(); }
  if (pagina === 'cobranzas') {
    const ini = params.get('cheques');
    if (['cartera', 'depositado', 'rechazado'].includes(ini)) filtroCheques = ini;
    $$('[data-cheques]').forEach(b => { b.onclick = () => { filtroCheques = b.dataset.cheques; pintarCheques(); }; });
    $('#tabla-cheques').onclick = e => {
      const b = e.target.closest('[data-cheque]');
      if (!b) return;
      const q = cheques().find(x => x.id === b.dataset.cheque), a = b.dataset.a, quien = `${q.banco} ${q.numero}`;
      const pasar = () => { if (agregar('cheques', { id: q.id, estado: a, fecha: HOY })) { refrescarCobranzas(); avisar(`Cheque ${quien}: ${{ depositado: 'depositado', rechazado: 'rechazado', cartera: 'de vuelta en cartera' }[a]}`); } };
      if (a !== 'rechazado') return pasar();
      ventana('Marcar cheque rechazado', ficha([['Cheque', quien], ['Cliente', nom(q.empresa)], ['Importe', pesos(q.importe)]]) + nota('El importe vuelve a la deuda vencida del cliente y aparece en el panel para resolver.'), pasar, 'Marcar rechazado');
    };
    $('#cobros-lista').onclick = e => {
      const b = e.target.closest('[data-cobro]'), c = b && vigentes('cobros').find(x => x.id === b.dataset.cobro);
      if (c) ventana('Anular cobro', ficha([['Cliente', nom(c.empresa)], ['Importe', pesos(c.importe)], ['Medio', c.medio]]) + nota(`El importe vuelve a la deuda del cliente${c.numero ? ' y el cheque sale de la cartera' : ''}.`), () => {
        if (agregar('cobros', { ...c, anulado: true })) { refrescarCobranzas(); avisar('Cobro anulado'); }
      }, 'Anular cobro');
    };
    refrescarCobranzas();
    if (ini) $('#tabla-cheques').closest('section').scrollIntoView();
  }

  // ---------- liquidación ----------
  const liqProximo = () => '0014-' + String(90 + Object.keys(leer('emitidas', {})).length).padStart(5, '0');
  // Un período puede tener más de una liquidación: lo que se descarga después de emitir entra en la siguiente.
  let viendo = null;                                    // liquidación emitida que se está mirando
  function liqEstado() {
    const cli = $('#liq-cliente').value, per = $('#liq-periodo').value, c = CLIENTES[cli], x = deCliente(cli, per);
    const ver = viendo || (!x.pend.length && x.hechas.at(-1)) || null, emi = ver && x.todas[ver];
    // Lo emitido se muestra tal como salió, aunque después llegue una corrección
    const filas = emi ? emi.detalle || x.del.filter(v => emi.viajes.includes(v.n)) : x.pend;
    const marcados = new Set($$('#liq-tbody input:checked').map(i => +i.value)), sel = filas.filter(v => marcados.has(v.n));
    return { ...x, cli, per, c, ver, emi, filas, sel, t: sumarT(sel), tar: tarifaEn(c), imp: importeEn(c), total: sumar(sel, importeEn(c)) };
  }
  function pintarPorLiquidar() {
    const l = porLiquidar(), cli = $('#liq-cliente').value, per = $('#liq-periodo').value;
    $('#liq-faltan-total').textContent = l.length ? pesos(sumar(l, x => x.total)) : '';
    $('#liq-faltan').innerHTML = l.map(x => `<button type="button" class="liq-cliente" data-cli="${esc(x.cli)}" data-per="${x.per}" aria-pressed="${x.cli === cli && x.per === per && !viendo}">
      <span class="nombre">${esc(nom(x.cli))}</span><span class="monto font-mono">${x.pend.length ? pesos(x.total) : 'A tarifar'}</span>
      <span class="nota">${[x.pend.length && `${plural(x.pend.length)}, ${nf(sumarT(x.pend), 2)} t`, x.per === '1' && '1 al 15 de junio'].filter(Boolean).join(', ')}</span>
      ${x.sinTarifa.length ? `<span class="nota falta">${plural(x.sinTarifa.length)} sin tarifa</span>` : ''}</button>`).join('') || '<p class="text-body-sm text-dark-on-surface-muted">No falta liquidar nada. Los viajes aparecen acá cuando se descargan.</p>';
  }
  function pintarLote() {
    const { c, filas, emi, imp } = liqEstado();
    $('#liq-tbody').innerHTML = filas.map(v => `<tr>
      <td class="px-3 py-2.5"><input type="checkbox" value="${v.n}" checked ${emi ? 'disabled' : ''} aria-label="Viaje ${v.n}" class="rounded border-dark-outline-strong text-primary"></td>
      <td class="px-3 py-2.5 font-mono font-semibold">#${v.n}</td><td class="px-3 py-2.5 font-mono">${String(v.dia).padStart(2, '0')}/06</td><td class="px-3 py-2.5">${esc(nom(v.carga || c.carga))}</td>
      <td class="px-3 py-2.5 text-right font-mono tabular-nums">${nf(v.t, 2)}</td><td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">${pesos(imp(v))}</td></tr>`).join('');
    pintarTotales(); pintarPorLiquidar();
    // La elección queda en la dirección: si el chofer carga algo y la pantalla se actualiza, no se pierde
    history.replaceState(null, '', '?' + new URLSearchParams({ cliente: $('#liq-cliente').value, periodo: $('#liq-periodo').value }));
  }
  function pintarTotales() {
    const { cli, per, c, k, hechas, todas, pend, ver, emi, filas, sel, t, tar, imp, total, sinTarifa, enCamino } = liqEstado(), todos = filas.length;
    const tarifas = [...new Set((sel.length ? sel : filas).map(tar))], precio = x => '$' + nf(x, Number.isInteger(x) ? 0 : 2);
    const perTxt = $('#liq-periodo').selectedOptions[0].textContent;
    const pon = (id, v) => { $('#liq-' + id).textContent = v; };
    $$('#liq-tbody tr').forEach(tr => tr.classList.toggle('bg-primary-tint/50', $('input', tr).checked));
    pon('titulo', `${nom(cli)} · ${perTxt}`);
    pon('resumen', `${plural(sel.length)} seleccionado${sel.length === 1 ? '' : 's'} · ${nf(t, 2)} t`);
    pon('tarifa', tarifas.length > 1 ? 'Varias tarifas' : precio(tarifas[0] ?? c.tarifa) + ' / t');
    const enlace = (clave, txt) => `<button type="button" data-ver="${esc(clave)}" class="font-semibold text-primary hover:underline">${txt}</button>`;
    $('#liq-pie').innerHTML = [
      emi ? `Liquidación ${emi.numero} emitida el ${emi.fecha}` : todos ? `${sel.length} de ${plural(todos)} sin liquidar` : 'No hay viajes para liquidar en el período',
      enCamino.length && `${plural(enCamino.length)} en camino: ${enCamino.length === 1 ? 'aparece acá cuando se descarga' : 'aparecen acá cuando se descargan'}`,
      sinTarifa.length && `<a href="../viajes/code.html?${sinTarifa.length === 1 ? 'editar=' + sinTarifa[0].n : 'buscar=a+tarifar'}" class="font-semibold text-status-amber hover:underline">${plural(sinTarifa.length)} sin tarifa: ${sinTarifa.length === 1 ? 'cargala' : 'cargalas'} desde Viajes</a>`,
      emi && pend.length && enlace('', `Liquidar ${pend.length === 1 ? 'el viaje que falta' : `los ${pend.length} que faltan`}`),
      ...hechas.filter(x => x !== ver).map(x => enlace(x, `Ver ${todas[x].numero}, ya emitida`)),
      ...Object.entries(leer('emitidas', {})).filter(([x, e]) => e.anulada && (x === k || x.startsWith(k + '|'))).map(([, e]) => `${e.numero}, anulada el ${e.fechaAnulada}: ${esc(e.motivo)}`),
    ].filter(Boolean).map(x => `<div>${x}</div>`).join('');
    pon('archivo', `LIQ-2026-06${per === '1' ? '15' : '24'}.pdf`);
    pon('quincena', `Liquidación de fletes · Quincena ${per}`);
    pon('numero', 'N° ' + (emi ? emi.numero : liqProximo() + ' (borrador)'));
    pon('fecha', 'Fecha: ' + (emi ? emi.fecha : HOY));
    pon('doc-cliente', emi?.razon ?? c.razon); pon('doc-periodo', perTxt);
    const renglones = new Map();                        // un renglón por cada carga y tarifa
    sel.forEach(v => { const carga = v.carga || c.carga, x = carga + '|' + tar(v); renglones.set(x, [...(renglones.get(x) || []), { ...v, carga }]); });
    $('#liq-renglones').innerHTML = [...renglones.values()].map(l => {
      const tt = sumarT(l), concepto = c.concepto && l[0].carga === c.carga ? c.concepto : 'Flete de ' + nom(l[0].carga).toLowerCase();
      return `<tr><td class="py-3">${esc(concepto)} (${plural(l.length)})</td><td class="py-3 text-right font-mono tabular-nums">${nf(tt, Number.isInteger(tt) ? 0 : 2)} t</td><td class="py-3 text-right font-mono tabular-nums">${precio(tar(l[0]))}</td><td class="py-3 text-right font-mono font-semibold tabular-nums">${pesos(sumar(l, imp))}</td></tr>`;
    }).join('') || '<tr><td class="py-3 text-dark-on-surface-muted" colspan="4">No hay viajes seleccionados</td></tr>';
    pon('total', pesos(total));
    const plazo = emi?.plazo ?? c.plazo;
    pon('vencimiento', `Vencimiento pactado: ${plazo} días (${vencePago(per, plazo)})`);
    const tod = $('#liq-todos');
    tod.checked = todos > 0 && sel.length === todos; tod.indeterminate = sel.length > 0 && sel.length < todos; tod.disabled = !!emi || !todos;
    $('#btn-anular').hidden = !emi || !leer('emitidas', {})[ver];
    const b = $('#btn-emitir');
    b.disabled = !sel.length; $('[data-accion="exportar-cierre"]').disabled = !sel.length;
    b.firstElementChild.textContent = emi ? 'print' : 'check'; b.lastElementChild.textContent = emi ? 'Imprimir o guardar PDF' : 'Emitir liquidación';
  }
  function emitir() {
    const { cli, c, k, sel, total, emi } = liqEstado();
    if (emi) return window.print();
    const clave = `${k}|${liqProximo()}`;
    ventana('Emitir liquidación', ficha([['Cliente', nom(cli)], ['Viajes', sel.length], ['Total', pesos(total)], ['Número', liqProximo()]]) + (usa('cobranzas') ? nota('El total se suma a lo que debe el cliente en Cobranzas.') : ''), () => {
      const num = liqProximo();
      if (guardar('emitidas', { ...leer('emitidas', {}), [clave]: { numero: num, fecha: HOY, razon: c.razon, plazo: c.plazo, viajes: sel.map(v => v.n), detalle: sel } })) { viendo = clave; pintarLote(); avisar(`Liquidación ${num} emitida. Ya podés imprimirla.`); }
    }, 'Emitir');
  }
  function anularLiquidacion() {
    const { cli, ver, emi, total } = liqEstado();
    if (!emi || !leer('emitidas', {})[ver]) return;
    ventana(`Anular liquidación ${emi.numero}`, ficha([['Cliente', nom(cli)], ['Viajes', emi.viajes.length], ['Total', pesos(total)]]) + campo('motivo', 'Motivo', 'maxlength="120" autocomplete="off"') + nota('Los viajes quedan de nuevo sin liquidar y se pueden corregir. El importe se descuenta de la deuda. El número no se vuelve a usar.'), f => {
      if (!f.motivo.trim()) return 'Escribí el motivo, así queda registrado.';
      const e = leer('emitidas', {}), debe = deudaDe(cli).total;
      if (!e[ver] || e[ver].anulada) return 'Esta liquidación ya estaba anulada.';
      if (debe < total) return `${nom(cli)} ya pagó parte: debe ${pesos(debe)}. Primero anulá el cobro en Cobranzas.`;
      e[ver] = { ...e[ver], anulada: true, motivo: f.motivo.trim(), fechaAnulada: HOY };
      if (!guardar('emitidas', e)) return 'No se pudo guardar.';
      viendo = null; pintarLote(); avisar(`Liquidación ${emi.numero} anulada. Los viajes vuelven a estar pendientes.`);
    }, 'Anular liquidación');
  }
  function exportarCierre() {
    const { cli, per, c, sel, t, tar, imp, total } = liqEstado(), dec = n => nf(n, 2).replace(/\./g, '');
    const filas = [['Cliente', 'Viaje', 'Fecha', 'Carga', 'Toneladas', 'Tarifa', 'Importe'], ...sel.map(v => [nom(cli), v.n, `${String(v.dia).padStart(2, '0')}/06/2026`, nom(v.carga || c.carga), dec(v.t), String(tar(v)).replace('.', ','), imp(v)]), ['TOTAL', '', '', '', dec(t), '', total]];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `cierre-${nom(cli).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')}-q${per}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    avisar(`Cierre exportado: ${a.download}`);
  }
  if (pagina === 'liquidaci_n') {
    $('#liq-cliente').innerHTML = opcionesHtml(Object.keys(CLIENTES).map(c => [c, nom(c)]));
    $('#liq-empresa').textContent = [GRAL.cuit && 'CUIT ' + GRAL.cuit, GRAL.domicilio, GRAL.telefono, GRAL.mail].filter(Boolean).join(' · ');
    if (params.get('cliente') in CLIENTES) $('#liq-cliente').value = params.get('cliente');
    if (params.get('periodo') === '2') $('#liq-periodo').value = '2';
    const elegir = x => { $('#liq-cliente').value = x.cli; $('#liq-periodo').value = x.per; };
    if (!params.has('cliente') && porLiquidar().length) elegir(porLiquidar()[0]);   // arranca por lo más grande que falta
    $('#liq-faltan').onclick = e => {
      const b = e.target.closest('[data-cli]');
      if (!b) return;
      elegir(b.dataset); viendo = null; pintarLote();
      if (innerWidth < 1024) $('#liq-cliente').closest('section').scrollIntoView();
    };
    $('#liq-cliente').onchange = $('#liq-periodo').onchange = () => { viendo = null; pintarLote(); };
    $('#liq-pie').onclick = e => { const b = e.target.closest('[data-ver]'); if (b) { viendo = b.dataset.ver || null; pintarLote(); } };
    $('#liq-tbody').onchange = pintarTotales;
    $('#liq-todos').onchange = e => { $$('#liq-tbody input').forEach(i => { i.checked = e.target.checked; }); pintarTotales(); };
    pintarLote();
  }

  // ---------- cargas de gasoil del chofer, vistas en oficina ----------
  if (pagina === 'combustible') {
    vigentes('gasoil').forEach(g => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="py-2.5 font-mono">${esc(g.fecha)}</td><td class="py-2.5 font-mono font-semibold">${esc(g.camion)}</td><td class="py-2.5">${esc(nom(g.lugar))}</td>
        <td class="py-2.5 text-right font-mono tabular-nums">${nf(g.odometro)} km</td><td class="py-2.5 text-right font-mono font-semibold tabular-nums">${nf(g.litros)} L</td>
        <td class="py-2.5 text-center font-semibold ${g.lleno ? 'text-status-green' : 'text-dark-on-surface-muted'}">${g.lleno ? 'Sí' : 'No'}</td>`;
      $('#cargas-tbody').prepend(tr);
    });
  }

  if (pagina === 'combustible') {
    const l = [...entregas().map(x => ({ ...x, quien: nom(x.proveedor), signo: '+' })), ...delTanque().map(x => ({ ...x, quien: x.camion, signo: '-' }))].sort((a, b) => parseInt(b.id.slice(1), 10) - parseInt(a.id.slice(1), 10)).slice(0, 5);
    $('#cist-movs').hidden = !l.length;
    $('#cist-movs div').innerHTML = l.map(x => `<div><span><b>${x.signo === '+' ? 'Entrega de' : 'Carga de'} ${esc(x.quien)}</b><small>${esc(x.fecha)}</small></span><b class="font-mono tabular-nums">${x.signo}${nf(x.litros)} L</b>${x.signo === '+' && !(GRAL.medidos || []).includes(x.id) ? `<button type="button" data-entrega="${esc(x.id)}">Anular</button>` : ''}</div>`).join('');
    $('#cist-movs').onclick = e => {
      const b = e.target.closest('[data-entrega]'), x = b && entregas().find(y => y.id === b.dataset.entrega);
      if (x) ventana('Anular entrega', `<p>Se descuentan ${nf(x.litros)} L de la cisterna.</p>`, () => { if (agregar('entregas', { ...x, anulado: true })) { avisarLuego('Entrega anulada'); location.reload(); } }, 'Anular entrega');
    };
  }

  // ---------- flota ----------
  if (pagina === 'flota') {
    const c = 'px-4 py-2.5', d = c + ' text-right font-mono tabular-nums', fila = nivel => nivel === 'rojo' ? 'bg-status-red-bg/40' : nivel ? 'bg-status-amber-bg/50' : '';
    const vto = v => `<td class="${d} ${v.clase}">${v.dia}${v.nivel === 'rojo' ? ` (${v.texto})` : ''}</td>`;
    const vivos = k => CAT[k].filter(x => !x.baja).map(x => ({ ...x, v: { ...venceEn(x.vence), dia: fechaCorta(x.vence) } }));
    const cam = vivos('camiones'), bat = vivos('bateas');
    $('#flota-camiones').innerHTML = cam.map(x => {
      const [txt, col] = x.v.nivel === 'rojo' ? [x.v.dias < 0 ? 'VTV vencida' : 'Vence VTV', 'red'] : x.v.nivel || x.novedad ? ['Atención', 'amber'] : ['Al día', 'green'];
      return `<tr class="${fila(x.v.nivel || (x.novedad && 'amarillo'))}"><td class="${c} font-mono font-semibold">${esc(x.id)} · ${esc(x.dominio)}</td><td class="${c}">${esc(x.modelo)}</td>${vto(x.v)}<td class="${d}">${x.cubiertas}% vida útil</td>
        <td class="${d} ${x.novedad ? 'font-semibold text-status-amber' : ''}">${x.novedad ? esc(x.novedad) : `en ${nf(x.service)} km`}</td><td class="${c}"><span class="px-2 py-0.5 rounded-sm bg-status-${col}-bg text-status-${col} text-label-sm whitespace-nowrap">${txt}</span></td></tr>`;
    }).join('');
    $('#flota-bateas').innerHTML = bat.map(x => `<tr class="${x.v.nivel === 'rojo' ? fila('rojo') : ''}"><td class="${c} font-mono font-semibold">${esc(x.id)} · ${esc(x.dominio)}</td><td class="${c}">${x.tipo === 'Batea' ? '' : esc(x.tipo) + ' '}${esc(x.modelo)}</td>${vto(x.v)}<td class="${d}">${x.cubiertas}%</td>
      <td class="${c} font-medium text-status-${x.novedad ? 'amber' : 'green'}">${x.novedad ? esc(x.novedad) : 'Sin novedades'}</td></tr>`).join('');
    $('#flota-resumen').textContent = `${cam.length} camiones · ${bat.length} bateas y acoplados · Documentación, cubiertas y mantenimiento`;
    $$('#flota-margen tr').forEach(tr => { const td = tr.cells[0], x = buscar('camiones', td.textContent.slice(0, 4)); if (x) td.textContent = `${x.id} · ${x.modelo}${td.textContent.includes('(desviado)') ? ' (desviado)' : ''}`; });
  }

  // ---------- chofer ----------
  const hayInternet = () => navigator.onLine;
  const sinSenal = () => !hayInternet() || leer('sinSenal', false);
  const COLAS = ['viajes', 'gasoil', 'descargas'];
  const enCola = () => COLAS.flatMap(k => [...new Map(leer(k, []).map((x, i) => [idDe[k](x, i), x])).values()].filter(x => x.enCola).map(x => ({ ...x, tipo: k })));
  function vaciarCola() {
    const n = enCola().length;
    if (n) COLAS.forEach(k => guardar(k, leer(k, []).map(({ enCola: _, ...x }) => x)));
    return n;
  }
  function recuperarSenal() {
    guardar('sinSenal', false);
    const n = vaciarCola();
    avisarLuego(n ? `Volvió la señal: ${n} ${n === 1 ? 'dato enviado' : 'datos enviados'}` : 'Volvió la señal');
    if (pagina === 'chofer_inicio') location.reload(); else location.href = '../chofer_inicio/code.html';
  }
  function modoSol(a) {
    document.body.classList.toggle('modo-sol', a);
    const b = $('[data-accion="modo-sol"]');
    if (!b) return;
    b.setAttribute('aria-pressed', a);
    b.firstElementChild.textContent = a ? 'dark_mode' : 'wb_sunny'; b.lastElementChild.textContent = a ? 'Oscuro' : 'Modo sol';
  }
  function errorChofer(form, texto) {
    let p = $('.demo-error', form);
    if (!p) { p = document.createElement('p'); p.className = 'demo-error'; p.setAttribute('role', 'alert'); $('[type=submit]', form).before(p); }
    p.textContent = texto || '';
  }
  function guardarChofer(clave, dato, texto) {
    const cola = sinSenal();
    if (!agregar(clave, { fecha: HOY, ...dato, por: 'chofer', ...(cola && { enCola: true }) })) return;
    avisarLuego(cola ? `${texto}. Se envía cuando vuelva la señal.` : `${texto}. Ya se ve en la oficina.`);
    location.href = cola ? '../chofer_sin_se_al/code.html' : '../chofer_inicio/code.html';
  }
  function diferencia() {
    const destino = toneladas($('#input-destino').value), kg = Math.round((destino - viajeADescargar.toneladas) * 1000);
    let color = 'green', icono = 'check_circle', titulo = 'Diferencia dentro de tolerancia', sub = 'Merma normal de balanza', valor = (kg > 0 ? '+' : '') + nf(kg) + ' kg', error;
    if (isNaN(destino)) { color = 'amber'; icono = 'scale'; titulo = 'Cargá el peso de la balanza'; sub = `En toneladas, por ejemplo ${nf(viajeADescargar.toneladas - .04, 2)}`; valor = '—'; error = 'Falta el peso de la balanza.'; }
    else if (Math.abs(kg) > 5000) { color = 'red'; icono = 'warning'; titulo = 'Revisá el número'; sub = `Está muy lejos del peso en origen (${nf(viajeADescargar.toneladas, 2)} t)`; valor = '—'; error = 'El peso no parece correcto. Revisalo antes de confirmar.'; }
    else if (kg < -TOLERANCIA) { color = 'red'; icono = 'warning'; titulo = `Faltante mayor a ${TOLERANCIA} kg`; sub = 'La oficina lo va a revisar'; }
    else if (kg > TOLERANCIA) { color = 'amber'; icono = 'warning'; titulo = 'Pesa más que en origen'; sub = 'Revisá el ticket antes de confirmar'; }
    const caja = $('#box-diferencia'), ic = $('#icon-diferencia'), val = $('#valor-diferencia');
    caja.className = `rounded border-2 border-status-${color} bg-status-${color}-bg p-3.5 flex items-center justify-between gap-2`;
    ic.parentElement.className = `flex items-center gap-2.5 text-status-${color}`;
    val.className = `font-mono text-headline-md font-bold tabular-nums whitespace-nowrap text-status-${color}`;
    ic.textContent = icono; $('#titulo-diferencia').textContent = titulo; $('#sub-diferencia').textContent = sub; val.textContent = valor;
    return { destino, kg, error };
  }

  if (esChofer) {
    if (!$('[data-accion="modo-sol"]')) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.accion = 'modo-sol';
      b.className = 'ml-auto min-h-[44px] px-3 rounded border-2 border-dark-on-surface bg-dark-surface-card text-label-sm font-bold flex items-center gap-1.5 shrink-0';
      b.innerHTML = '<span class="material-symbols-outlined text-[18px]">wb_sunny</span><span>Modo sol</span>';
      ($('header') || $('h1').parentElement).append(b);
    }
    modoSol(leer('modoSol', false));
    addEventListener('online', () => { if (!leer('sinSenal', false)) recuperarSenal(); });
    addEventListener('offline', () => location.reload());
    if (!sinSenal()) vaciarCola();
  }
  // Listas de la app del chofer, con su equipo habitual ya elegido
  const YO = buscar('choferes', 'D. Rojas');
  const misViajes = viajes(true).filter(v => v.chofer === YO.id).map(v => ({ ...v, d: descargaDe(v.n, true) }));
  const enCurso = misViajes.filter(v => !v.d), hechos = misViajes.filter(v => v.d), ultimo = hechos.at(-1);
  const sePuedeCorregir = n => !liquidados().has(n);
  const equipo = v => [v.camion, v.batea].filter(Boolean).join(' / ');
  const volver = () => location.replace('../chofer_inicio/code.html');
  let viajeADescargar = null, viajeACorregir = null, cargaACorregir = null;
  // Último odómetro conocido de cada camión, sin contar la carga que se está corrigiendo
  const ultimoOdometro = c => vigentes('gasoil', true).filter(g => g.camion === c && g.id !== cargaACorregir?.id).at(-1)?.odometro ?? { 'C-03': 418920, 'C-06': 302140, 'C-07': 287450 }[c];
  if (['chofer_nuevo_viaje', 'chofer_cargar_gasoil'].includes(pagina)) {
    const form = $('form[data-form]'), llenar = (n, ops, v) => { form.elements[n].innerHTML = opcionesHtml(ops, v); };
    llenar('camion', activos('camiones'), YO.camion);
    if (pagina === 'chofer_nuevo_viaje') {
      const editar = +params.get('corregir');
      viajeACorregir = editar ? enCurso.find(v => v.n === editar && v.n !== 1484) : null;
      if (editar && !viajeACorregir) return volver();
      const modelo = viajeACorregir || (params.has('repetir') && ultimo) || null, op = (k, id) => { const a = activos(k); return modelo && !a.some(x => x[0] === id) && viajeACorregir ? [...a, [id, nom(id)]] : a; };
      llenar('empresa', op('empresas', modelo?.empresa), 'Acopio El Ceibal'); llenar('carga', op('cargas', modelo?.carga)); llenar('batea', op('bateas', modelo?.batea), YO.batea);
      if (viajeACorregir) llenar('camion', op('camiones', modelo.camion));
      habituales(form);
      const chips = () => {
        $('#origenes').innerHTML = origenesDe(form.elements.empresa.value).map(o => `<button type="button" class="min-h-[44px] px-4 rounded-full border-2 border-dark-on-surface bg-dark-surface-card text-body-md font-bold">${esc(o)}</button>`).join('');
        $$('#origenes button').forEach(b => { b.onclick = () => { form.elements.origen.value = b.textContent; errorChofer(form); }; });
      };
      form.elements.empresa.addEventListener('change', () => { form.elements.origen.value = ''; chips(); }); chips();
      if (modelo) {
        ['empresa', 'carga', 'camion', 'batea', 'origen'].forEach(k => { form.elements[k].value = modelo[k]; });
        const completo = ['empresa', 'carga', 'camion', 'batea'].every(k => form.elements[k].value);
        ['empresa', 'carga', 'camion', 'batea'].forEach(k => { if (!form.elements[k].value) form.elements[k].selectedIndex = 0; });
        chips();
        if (!viajeACorregir && completo) {              // repetir: solo falta pesar
          $('h1').textContent = 'Repetir viaje';
          $('#datos-viaje').hidden = true; $('#resumen-viaje').hidden = false;
          $('#resumen-texto').innerHTML = `<div class="font-headline text-headline-md">${esc(nom(modelo.empresa))}</div><div class="text-body-lg">${esc(nom(modelo.carga))} · Desde ${esc(modelo.origen)}</div><div class="font-mono text-body-md font-bold">${esc(equipo(modelo))}</div>`;
          $('#cambiar-datos').onclick = () => { $('#datos-viaje').hidden = false; $('#resumen-viaje').hidden = true; };
          form.elements.toneladas.focus();
        }
      }
      if (viajeACorregir) {
        $('h1').textContent = `Corregir #${viajeACorregir.n}`; form.elements.toneladas.value = nf(viajeACorregir.toneladas, 2);
        $('[type=submit] span:last-child', form).textContent = 'Guardar corrección';
        const b = $('#anular-viaje'); b.hidden = !viajeACorregir.delChofer;
        b.onclick = () => ventana(`Anular viaje #${viajeACorregir.n}`, '<p>Usalo si lo cargaste por error o el viaje no se hizo.</p>', () => { const { id, d, ...v } = viajeACorregir; guardarChofer('viajes', { ...v, anulado: true }, `Viaje #${v.n} anulado`); }, 'Anular viaje');
      }
    } else {
      llenar('lugar', [...(usa('cisterna') ? [TANQUE] : []), ...CAT.proveedores.filter(p => p.rubro === 'Gasoil' && !p.baja).map(p => [p.id, p.nombre]), ['otro', 'Otro lugar']]);
      form.elements.lugar.onchange = e => { $('#otro-lugar').hidden = e.target.value !== 'otro'; };
      const ayuda = () => { const u = ultimoOdometro(form.elements.camion.value); $('#odometro-anterior').textContent = u ? `Última vez: ${nf(u)} km` : 'Primera carga de este camión'; form.elements.odometro.placeholder = u ? nf(u) : ''; };
      form.elements.camion.addEventListener('change', ayuda);
      if (params.has('corregir')) {
        const g = cargaACorregir = vigentes('gasoil', true).find(x => String(x.id) === params.get('corregir'));
        if (!g) return volver();
        $('h1').textContent = 'Corregir gasoil'; $('[type=submit] span:last-child', form).textContent = 'Guardar corrección';
        if (![...form.elements.camion.options].some(o => o.value === g.camion)) form.elements.camion.add(new Option(g.camion, g.camion));
        form.elements.camion.value = g.camion; form.elements.litros.value = nf(g.litros); form.elements.odometro.value = nf(g.odometro);
        if ([...form.elements.lugar.options].some(o => o.value === g.lugar)) form.elements.lugar.value = g.lugar;
        else { form.elements.lugar.value = 'otro'; $('#otro-lugar').hidden = false; $('#otro-lugar').value = g.lugar; }
      }
      ayuda();
    }
  }
  if (pagina === 'chofer_inicio') {
    $('#chofer-equipo').textContent = [YO.camion, YO.batea].filter(Boolean).join(' / ') || 'Sin equipo fijo';
    const s = $('#chofer-senal');
    if (sinSenal()) {
      s.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-status-amber-bg border border-status-amber text-status-amber text-label-sm';
      s.innerHTML = '<span class="material-symbols-outlined text-[14px]">wifi_off</span><span>Sin señal</span>';
      if (hayInternet()) $('[data-accion="simular-senal"]').textContent = 'Simular que vuelve la señal';
    }
    const v = enCurso[0], otro = enCurso[1], ton = n => nf(n, 2) + ' t';
    const fila = (a, b) => `<div class="pt-2 border-t border-dark-outline flex items-center justify-between text-body-lg font-mono font-bold"><span class="font-body">${a}</span><span>${b}</span></div>`;
    $('#viaje-actual').innerHTML = v
      ? `<div class="flex items-center justify-between"><span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-status-amber-bg text-status-amber text-label-sm font-bold"><span class="material-symbols-outlined text-[15px]">local_shipping</span><span>En viaje · #${v.n}</span></span>
          ${v.n === 1484 ? `<span class="font-mono text-body-sm font-semibold">${v.fecha}</span>` : `<a href="../chofer_nuevo_viaje/code.html?corregir=${v.n}" class="min-h-[44px] px-3 inline-flex items-center underline text-body-md font-bold">Corregir</a>`}</div>
        <div><div class="font-headline text-headline-lg-mobile">${esc(nom(v.empresa))}</div><div class="text-body-lg mt-0.5">${esc(nom(v.carga))} · Desde ${esc(v.origen)}</div></div>${fila('Carga en origen:', ton(v.toneladas))}
        ${otro ? `<div class="text-body-md text-dark-on-surface-muted">Después: #${otro.n} a ${esc(nom(otro.empresa))}</div>` : ''}`
      : `<div class="font-headline text-headline-md">No tenés ningún viaje en curso</div><div class="text-body-lg text-dark-on-surface-muted">Cuando termines de cargar el camión, anotá el viaje acá abajo.</div>`;
    const boton = (href, icono, texto, sub, principal) => `<a href="../${href}" class="min-h-[64px] w-full px-5 py-3 rounded flex items-center justify-between gap-3 text-body-lg font-bold ${principal ? 'bg-primary-container text-on-primary-container' : 'sol-card bg-dark-surface-card border-2 border-dark-on-surface text-dark-on-surface'}">
      <span class="flex items-center gap-3 min-w-0"><span class="material-symbols-outlined text-[26px] shrink-0 ${principal ? '' : 'text-primary'}">${icono}</span><span class="min-w-0"><span class="block">${texto}</span>${sub ? `<span class="block text-body-md font-medium">${esc(sub)}</span>` : ''}</span></span><span class="material-symbols-outlined text-[24px] shrink-0">arrow_forward</span></a>`;
    $('#acciones').innerHTML = (v ? boton(`chofer_marcar_descarga/code.html?viaje=${v.n}`, 'check_circle', 'Marcar descarga', '', true)
      : (ultimo ? boton('chofer_nuevo_viaje/code.html?repetir=1', 'replay', 'Repetir último viaje', `${nom(ultimo.empresa)} · ${ultimo.origen}`, true) : '') + boton('chofer_nuevo_viaje/code.html', 'add_road', ultimo ? 'Cargar otro viaje' : 'Cargar viaje', '', !ultimo))
      + boton('chofer_cargar_gasoil/code.html', 'local_gas_station', 'Cargar gasoil', '');
    // Lo último que cargó, por si se equivocó
    const carga = vigentes('gasoil', true).filter(g => g.por === 'chofer').at(-1), lista = [];
    if (ultimo) lista.push([`Descarga #${ultimo.n} · ${ton(ultimo.d.destino)}`, `${nom(ultimo.empresa)} · ${kilos(ultimo.d.kg)}`, sePuedeCorregir(ultimo.n) && `chofer_marcar_descarga/code.html?corregir=${ultimo.n}`, ultimo.d.enCola]);
    if (carga) lista.push([`Gasoil · ${nf(carga.litros)} L`, `${nom(carga.lugar)} · ${carga.camion}`, `chofer_cargar_gasoil/code.html?corregir=${encodeURIComponent(carga.id)}`, carga.enCola]);
    $('#ultimos').hidden = !lista.length;
    $('#ultimos div').innerHTML = lista.map(([a, b, href, cola]) => `<div class="py-2 flex items-center justify-between gap-3"><div class="min-w-0"><div class="text-body-lg font-bold">${esc(a)}</div><div class="text-body-md text-dark-on-surface-muted">${esc(b)}${cola ? ' · Sin enviar' : ''}</div></div>${href ? `<a href="../${href}" class="min-h-[44px] px-3 inline-flex items-center underline text-body-md font-bold shrink-0">Corregir</a>` : '<span class="text-body-md text-dark-on-surface-muted shrink-0">Ya liquidado</span>'}</div>`).join('');
    // La oficina puede asignarle un viaje mientras mira esta pantalla
    addEventListener('storage', e => { if (['viajes', 'descargas', 'ajustes', 'emitidas'].some(k => e.key === PRE + k)) location.reload(); });
  }
  if (pagina === 'chofer_marcar_descarga') {
    const corregir = +params.get('corregir');
    viajeADescargar = corregir ? hechos.find(v => v.n === corregir && sePuedeCorregir(v.n)) : enCurso.find(v => v.n === +params.get('viaje')) || enCurso[0];
    if (!viajeADescargar) return volver();
    const v = viajeADescargar, pon = (id, x) => { $('#v-' + id).textContent = x; };
    pon('numero', `Viaje #${v.n} · ${equipo(v)}`); pon('fecha', v.fecha); pon('destino', `${nom(v.empresa)} · ${nom(v.carga)}`); pon('origen', nf(v.toneladas, 2) + ' t');
    $('#input-destino').placeholder = nf(v.toneladas - .04, 2);
    if (corregir) { $('h1').textContent = 'Corregir descarga'; $('#input-destino').value = nf(v.d.destino, 2); $('[type=submit] span:last-child').textContent = 'Guardar corrección'; }
    $('#input-destino').oninput = diferencia; diferencia();
  }
  if (pagina === 'chofer_cargar_gasoil') {
    const bs = $$('[data-lleno]');
    const elegir = el => bs.forEach(b => {
      const a = b === el;
      b.setAttribute('aria-pressed', a);
      b.className = 'min-h-[56px] rounded text-body-lg font-bold border-2 ' + (a ? 'bg-primary-container text-on-primary-container border-primary' : 'bg-dark-surface-card text-dark-on-surface border-dark-on-surface');
    });
    bs.forEach(b => { b.onclick = () => elegir(b); }); elegir(bs[cargaACorregir && !cargaACorregir.lleno ? 1 : 0]);
  }
  if (pagina === 'chofer_sin_se_al') {
    const c = enCola();
    $('#cola-titulo').textContent = `Guardado para enviar (${c.length})`;
    $('#cola-lista').innerHTML = c.map(x => {
      const [a, b] = x.tipo === 'viajes' ? [`Nuevo viaje · ${nom(x.empresa)}`, `${nom(x.carga)} · ${nf(x.toneladas, 2)} t · ${x.camion} / ${x.batea}`]
        : x.tipo === 'gasoil' ? [`Carga de gasoil · ${nf(x.litros)} L`, `${nom(x.lugar)} · ${x.lleno ? 'Tanque lleno' : 'Carga parcial'}`]
        : [`Descarga · Viaje #${x.n ?? 1484}`, `${nf(x.destino, 2)} t · ${kilos(x.kg)}`];
      return `<div class="py-2.5 flex items-center justify-between gap-2"><div><div class="font-bold text-dark-on-surface">${x.anulado ? 'Anulado: ' : x.corrige ? 'Corrección: ' : ''}${esc(a)}</div><div class="text-body-sm text-dark-on-surface-muted">${esc(b)}</div></div><span class="px-2 py-1 rounded-sm bg-status-amber-bg text-status-amber text-label-sm font-bold shrink-0">En cola</span></div>`;
    }).join('') || '<div class="py-2.5 text-dark-on-surface-muted">No hay nada pendiente. Lo que cargues sin señal aparece acá.</div>';
  }
  // Un odómetro raro no se bloquea (el dato anterior pudo estar mal), pero se pregunta una vez.
  function dudaOdometro(camion, km) {
    const u = ultimoOdometro(camion);
    if (!u) return '';
    return km <= u ? `La última vez marcaba ${nf(u)} km y ahora pusiste menos.` : km - u > 5000 ? `Son ${nf(km - u)} km desde la última carga.` : '';
  }
  $$('form[data-form]').forEach(form => {
    form.addEventListener('input', () => errorChofer(form));
    form.onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form)), foto = $('[data-foto]', form)?.dataset.foto || null;
      let error;
      if (form.dataset.form === 'viaje') {
        error = errorViaje(f);
        const dato = { ...f, toneladas: toneladas(f.toneladas) };
        if (!error && viajeACorregir) {                 // conserva su tarifa si no cambió ni la empresa ni la carga
          const { id, d, ...v } = viajeACorregir, igual = v.empresa === f.empresa && v.carga === f.carga;
          guardarChofer('viajes', { ...v, ...dato, tarifa: igual ? v.tarifa : tarifaDe(f), corrige: true }, `Viaje #${v.n} corregido`);
        } else if (!error) guardarChofer('viajes', { ...dato, n: proximoNumero(), tarifa: tarifaDe(f), chofer: YO.id, delChofer: true }, 'Viaje guardado');
      } else if (form.dataset.form === 'gasoil') {
        const litros = numero(f.litros), odometro = numero(f.odometro);
        if (f.lugar === 'otro') f.lugar = f.otro.trim();
        if (!f.lugar) error = 'Falta el lugar de carga.';
        else if (!(litros > 0 && litros <= 1500)) error = 'Revisá los litros: tienen que estar entre 1 y 1.500.';
        else if (!(odometro >= 1000)) error = 'Revisá el odómetro: escribí los kilómetros completos.';
        else if (dudaOdometro(f.camion, odometro) && form.dataset.confirmado !== f.camion + odometro) {
          form.dataset.confirmado = f.camion + odometro; error = `${dudaOdometro(f.camion, odometro)} Si está bien, tocá Guardar otra vez.`;
        }
        else guardarChofer('gasoil', { id: cargaACorregir?.id ?? 'g' + Date.now(), ...(cargaACorregir && { corrige: true }), camion: f.camion, lugar: f.lugar, litros, odometro, lleno: $('[data-lleno]').getAttribute('aria-pressed') === 'true', foto: foto || cargaACorregir?.foto || null }, cargaACorregir ? 'Gasoil corregido' : 'Carga de gasoil guardada');
      } else {
        const d = diferencia(); error = d.error;
        if (!error) guardarChofer('descargas', { n: viajeADescargar.n, destino: d.destino, kg: d.kg, foto: foto || viajeADescargar.d?.foto || null, ...(viajeADescargar.d && { corrige: true }) }, viajeADescargar.d ? 'Descarga corregida' : 'Descarga guardada');
      }
      errorChofer(form, error);
    };
  });

  if (pagina === 'ajustes') window.Demo = { MODULOS, usa, stockActual, idsTanque, $, $$, esc, nf, pesos, numero, avisar, avisarLuego, ventana, campo, lista, leer, catalogo, guardarCatalogo, nom, venceEn, fechaCorta };

  // ---------- menú lateral en pantallas chicas ----------
  const menu = $('aside'), cab = $('aside + div > header');
  if (menu && cab) {
    const b = document.createElement('button'), fondo = document.createElement('div');
    b.type = 'button'; b.id = 'demo-menu'; b.setAttribute('aria-label', 'Abrir menú'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<span class="material-symbols-outlined text-[20px]">menu</span>';
    fondo.id = 'demo-fondo';
    const abrir = a => { document.body.classList.toggle('menu-abierto', a); b.setAttribute('aria-expanded', a); };
    b.onclick = () => abrir(true); fondo.onclick = () => abrir(false);
    addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
    cab.prepend(b); document.body.append(fondo);
    if (matchMedia('(max-width: 767px)').matches) $$('a[href="../panel_escritorio/code.html"]').forEach(a => { a.href = '../panel_celular_del_due_o/code.html'; });
  }
})();
