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

  function ventana(titulo, html, alEnviar, textoBoton) {
    const d = document.createElement('dialog');
    d.className = 'demo-ventana';
    d.innerHTML = `<form novalidate><h2>${esc(titulo)}</h2>${html}<p class="demo-error" role="alert"></p>
      <div class="demo-acciones"><button type="button" data-cerrar>${alEnviar ? 'Cancelar' : 'Cerrar'}</button>
      ${alEnviar ? `<button type="submit" class="principal">${esc(textoBoton)}</button>` : ''}</div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    $('[data-cerrar]', d).onclick = () => d.close();
    $('form', d).onsubmit = e => {
      e.preventDefault();
      if (!alEnviar) return d.close();
      const error = alEnviar(Object.fromEntries(new FormData(e.target)));
      if (error) $('.demo-error', d).textContent = error; else d.close();
    };
    d.showModal();
  }
  const campo = (nombre, rotulo, extra = '') => `<label>${rotulo}<input name="${nombre}" ${extra}></label>`;
  const lista = (nombre, rotulo, ops) => `<label>${rotulo}<select name="${nombre}">${ops.map(o => `<option>${esc(o)}</option>`).join('')}</select></label>`;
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

  // ---------- cobranzas y KPIs (también se ven en los paneles) ----------
  const DEUDA = {
    'Ingenio Norte': { alDia: 18.4e6, vencido: 0 },
    'Acopio El Ceibal': { alDia: 14.2e6, vencido: 0 },
    'Áridos del Valle': { alDia: 9.5e6, vencido: 4.1e6 },
    'Agro Las Lomas': { alDia: 5.2e6, vencido: 1.9e6 },
    'Cereales Don Luis': { alDia: 3.6e6, vencido: 2.8e6 },
  };
  function deudaActual() {
    const d = JSON.parse(JSON.stringify(DEUDA));
    for (const c of leer('cobros', [])) {           // primero se cancela lo vencido
      const e = d[c.empresa], v = Math.min(e.vencido, c.importe);
      e.vencido -= v; e.alDia -= c.importe - v;
    }
    return d;
  }
  function pintarDeuda() {
    const d = deudaActual(), suma = k => Object.values(d).reduce((a, e) => a + e[k], 0);
    const kpi = { aldia: suma('alDia'), vencido: suma('vencido') };
    kpi.porcobrar = kpi.aldia + kpi.vencido;
    $$('[data-kpi]').forEach(el => { el.textContent = millones(kpi[el.dataset.kpi]); });
    $$('[data-barra]').forEach(el => { el.style.width = (kpi.porcobrar ? kpi[el.dataset.barra] / kpi.porcobrar * 100 : 0) + '%'; });
    $$('[data-deuda]').forEach(tr => {
      const e = d[tr.dataset.deuda], td = tr.cells;
      td[3].textContent = millones(e.alDia); td[4].textContent = millones(e.vencido); td[5].textContent = millones(e.alDia + e.vencido);
      const b = $('button', tr); if (b && !e.vencido) b.closest('td').innerHTML = '<span class="text-label-sm text-dark-on-surface-muted">Al día</span>';
      const at = $('[data-atraso]', tr); if (at) at.hidden = !e.vencido;
      if (!e.vencido) tr.className = '';
    });
    $$('[data-atrasadas]').forEach(el => { el.textContent = Object.values(d).filter(e => e.vencido > 0).length; });
    $$('[data-pendiente]').forEach(el => {
      const v = d[el.dataset.pendiente].vencido;
      el.hidden = !v; $('[data-monto]', el).textContent = millones(v);
    });
  }
  pintarDeuda();

  // ---------- viaje 1484: en viaje hasta que el chofer confirma la descarga ----------
  const ORIGEN = 30.20, TOLERANCIA = 150, TARIFA_1484 = 32000;
  const VALOR_KG = 90;                                  // $ por kg faltante, igual que en el resto de las mermas
  const descarga = leer('descargas', []).filter(x => !x.enCola).pop() || null;
  const faltante = !!descarga && descarga.kg < -TOLERANCIA;
  const importe1484 = Math.round((descarga ? descarga.destino : ORIGEN) * TARIFA_1484);
  const kilos = n => (n > 0 ? '+' : '') + nf(n) + ' kg';
  const liquidados = () => new Set(Object.values(leer('emitidas', {})).flatMap(e => e.viajes));
  const estado1484 = () => liquidados().has(1484) ? 'Liquidado' : !descarga ? 'En viaje' : faltante ? 'Revisar dif.' : 'Descargado';
  const CHIP = { 'En viaje': 'bg-status-amber-bg text-status-amber', 'Descargado': 'bg-primary-tint text-primary', 'Revisar dif.': 'bg-status-red-bg text-status-red', 'Liquidado': 'bg-dark-surface-subtle text-dark-on-surface' };
  const pendientesDeLiquidar = () => {
    const ya = liquidados();
    return [{ n: 1484, cliente: 'Acopio El Ceibal', importe: descarga ? importe1484 : 0 }, { n: 1483, cliente: 'Áridos del Valle', importe: 245685 }, { n: 1482, cliente: 'Cereales Don Luis', importe: 942720 }]
      .filter(v => v.importe && !ya.has(v.n));
  };

  function pintarPanel() {
    const pend = pendientesDeLiquidar(), monto = pend.reduce((a, v) => a + v.importe, 0);
    $$('[data-liq="viajes"]').forEach(el => { el.textContent = `${pend.length} viaje${pend.length === 1 ? '' : 's'}`; });
    $$('[data-liq="monto"]').forEach(el => { el.textContent = pesos(monto); });
    $$('[data-liq-link]').forEach(a => {
      if (pend.length) a.href = `../liquidaci_n/code.html?cliente=${encodeURIComponent(pend[0].cliente)}&periodo=2`;
    });
    const lista = $('[data-pendientes]').closest('section').querySelector('.divide-y');
    lista.lastElementChild.hidden = !pend.length;
    if (faltante) {                                     // mismo formato que el renglón del 1482, arriba de todo
      const base = [...lista.children].find(x => x.textContent.includes('1482')), fila = base.cloneNode(true);
      const cambiar = nodo => nodo.childNodes.forEach(h => {
        if (h.nodeType !== 3) return cambiar(h);
        h.textContent = h.textContent.replace('Faltan 640 kg en viaje 1482 (Don Luis)', `Faltan ${nf(-descarga.kg)} kg en viaje 1484 (El Ceibal)`)
          .replace('Viaje 1482 · Don Luis', 'Viaje 1484 · El Ceibal').replace('-640 kg', kilos(descarga.kg));
      });
      cambiar(fila);
      (fila.matches('a') ? fila : $('a', fila)).href = '../detalle_de_viaje_1484/code.html';
      lista.prepend(fila);
    }
    $('[data-pendientes]').textContent = [...lista.children].filter(x => !x.hidden).length;
    if (!$('[data-fugas]')) return;
    const pon = (k, v) => { $(k).textContent = v; }, merma = 115200 + (faltante ? -descarga.kg * VALOR_KG : 0);
    if (faltante) pon('[data-fugas="faltantes"]', `4 viajes con merma anormal · incluye #1484 (${kilos(descarga.kg)}) y #1482 (-640 kg)`);
    pon('[data-fugas="faltantes-monto"]', pesos(merma));
    pon('[data-fugas="total"]', pesos(680000 + merma + monto));
    if (descarga) {
      const camiones = (carril, l) => { const c = $(`[data-ruta="${carril}"]`); c.innerHTML = l.map(x => `<span class="camion">${x}</span>`).join(''); c.parentElement.style.setProperty('--n', l.length); };
      pon('[data-ruta="viaje-n"]', 'En viaje (4)'); camiones('viaje', ['C-01', 'C-02', 'C-05', 'C-08']);
      pon('[data-ruta="descarga-n"]', 'En descarga (3)'); camiones('descarga', ['C-04', 'C-06', 'C-07']);
    }
  }
  if (pagina.startsWith('panel_')) pintarPanel();

  if (pagina === 'detalle_de_viaje_1484') {
    const pon = (id, v) => { $('#d-' + id).textContent = v; }, est = estado1484();
    const comision = Math.round(importe1484 * .16 / 100) * 100, directo = importe1484 - 444000 - 18000 - comision, neto = directo - 190000;
    const pct = n => `${pesos(n)} (${Math.round(n / importe1484 * 100)}%)`;
    pon('estado', est); $('#d-estado').className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-label-sm ' + CHIP[est];
    pon('rotulo', descarga ? 'Facturado' : 'Estimado con peso de origen');
    pon('importe', pesos(importe1484)); pon('comision', '-' + pesos(comision)); pon('directo', pct(directo)); pon('neto', pct(neto));
    $('#d-liquidar').hidden = !descarga || est === 'Liquidado';
    pon('llegada', descarga ? 'Acopio El Ceibal (24/06)' : 'Acopio El Ceibal (en camino)');
    pon('destino', descarga ? nf(descarga.destino, 2) + ' t' : '—'); pon('dif', descarga ? kilos(descarga.kg) : '—');
    $('#d-caja').className = 'p-2.5 rounded ' + (!descarga ? 'bg-dark-surface-subtle' : faltante ? 'bg-status-red-bg text-status-red' : descarga.kg > TOLERANCIA ? 'bg-status-amber-bg text-status-amber' : 'bg-status-green-bg text-status-green');
    const conEjemplo = descarga?.destino === 30.16;     // el ticket dibujado solo vale para ese peso
    $('#d-ticket').hidden = !conEjemplo; $('#d-ticket-n').hidden = !conEjemplo; $('#d-ticket-nota').hidden = conEjemplo;
    pon('ticket-nota', !descarga ? 'Todavía no hay ticket: el camión está en viaje.' : descarga.foto ? `El chofer adjuntó la foto ${descarga.foto}. En esta demostración la imagen no se guarda.` : 'El chofer confirmó la descarga sin adjuntar la foto del ticket.');
    if (faltante) pon('carta', `La carta de porte dice 30,20 t y la balanza de destino ${nf(descarga.destino, 2)} t: faltan ${nf(-descarga.kg)} kg.`);
  }

  // Si el chofer carga algo en otra pestaña del mismo navegador, la oficina se actualiza sola.
  if (!esChofer) addEventListener('storage', e => {
    if (!['viajes', 'gasoil', 'descargas', 'cobros', 'emitidas'].some(k => e.key === PRE + k) || $('dialog[open]')) return;
    let ult = null;
    try { ult = JSON.parse(e.newValue)?.pop(); } catch { /* sin detalle */ }
    if (ult && !ult.enCola && e.key === PRE + 'descargas') avisarLuego(`El chofer descargó el viaje #1484: ${kilos(ult.kg)}`);
    else if (ult?.delChofer && !ult.enCola) avisarLuego(`El chofer cargó el viaje #${ult.n}`);
    else if (ult && !ult.enCola && e.key === PRE + 'gasoil') avisarLuego(`El chofer cargó ${nf(ult.litros)} L de gasoil`);
    location.reload();
  });

  // ---------- acciones de los botones ----------
  const acciones = {
    whatsapp(b) {
      const emp = b.dataset.empresa, v = deudaActual()[emp].vencido;
      if (!v) return avisar(`${emp} no tiene deuda vencida`);
      copiar(`Hola, ¿cómo están? Les escribo de Transporte Arellano. Al ${HOY} figura un saldo vencido de ${pesos(v)} a nombre de ${emp}. ¿Nos confirman la fecha de pago? Muchas gracias.`,
        'Mensaje copiado. Pegalo en WhatsApp.');
    },
    'pedir-gasoil'() {
      copiar('Hola, necesitamos reponer 5.000 L de gasoil en la cisterna de Transporte Arellano. Stock actual: 2.200 L de 10.000 L. ¿Nos confirman precio y día de entrega? Gracias.',
        'Pedido copiado. Pegalo en WhatsApp o en un mail al proveedor.');
    },
    'registrar-cobro'() {
      ventana('Registrar cobro',
        lista('empresa', 'Empresa', Object.keys(DEUDA)) + campo('importe', 'Importe ($)', 'inputmode="decimal" placeholder="1.500.000" autofocus') +
        lista('medio', 'Medio de pago', ['Transferencia', 'eCheq', 'Cheque físico', 'Efectivo']),
        f => {
          const importe = numero(f.importe), e = deudaActual()[f.empresa], total = Math.round(e.alDia + e.vencido);
          if (!(importe > 0)) return 'Escribí un importe válido, por ejemplo 1.500.000.';
          if (importe > total) return `El importe supera lo que debe ${f.empresa} (${pesos(total)}).`;
          if (agregar('cobros', { empresa: f.empresa, importe, medio: f.medio, fecha: HOY })) { pintarDeuda(); avisar(`Cobro de ${pesos(importe)} registrado a ${f.empresa}`); }
        }, 'Registrar cobro');
    },
    'cargar-viaje': () => cargarViaje(),
    'limpiar-filtros'() { filtros.forEach(f => { $('#f-' + f).value = 'todos'; }); filtrarViajes(); },
    'exportar-cierre': () => exportarCierre(),
    emitir: () => emitir(),
    'carta-porte'() {
      ventana('Carta de porte (ejemplo)', ficha([['Número', 'CPE-00091847261'], ['Fecha', '24/06 06:22'], ['Origen', 'Campo San José'], ['Destino', 'Acopio El Ceibal'], ['Carga', 'Soja'], ['Equipo', 'C-06 / B-04'], ['Chofer', 'D. Rojas'], ['Peso neto en origen', '30,20 t']]) +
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
    'simular-faltante'() { $('#input-destino').value = '29,56'; diferencia(); },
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
  const EMPRESAS = Object.keys(DEUDA), CAMIONES = [1, 2, 3, 4, 5, 6, 7, 8].map(n => 'C-0' + n), BATEAS = [1, 2, 3, 4, 5, 6, 7].map(n => 'B-0' + n);
  // Los del chofer aparecen en oficina recién cuando salieron de la cola.
  const viajesNuevos = () => leer('viajes', []).filter(v => !v.enCola);
  function pintarViajesNuevos() {
    $$('#viajes-tbody tr[data-nuevo]').forEach(tr => tr.remove());
    viajesNuevos().forEach(v => {
      const tr = document.createElement('tr');
      Object.assign(tr.dataset, { nuevo: '', fecha: v.fecha, empresa: v.empresa, camion: v.camion, estado: 'En viaje' });
      const c = 'px-3 py-3', m = c + ' text-right font-mono tabular-nums';
      tr.innerHTML = `<td class="${c} font-mono font-semibold">${v.n}</td><td class="${c} font-mono tabular-nums">${esc(v.fecha)}</td><td class="${c} font-medium">${esc(v.empresa)}</td>
        <td class="${c}">${esc(v.carga)} · ${esc(v.origen)}</td><td class="${c} font-mono">${esc(v.camion)} / ${esc(v.batea)}</td><td class="${c}">${esc(v.chofer)}</td>
        <td class="${m}">${nf(v.toneladas, 2)}</td><td class="${m} text-dark-on-surface-muted">—</td><td class="${m} text-dark-on-surface-muted">—</td><td class="${m} text-dark-on-surface-muted">A tarifar</td>
        <td class="${c}"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-status-amber-bg text-status-amber text-label-sm">En viaje</span></td>`;
      $('#viajes-tbody').prepend(tr);
    });
    $('#viajes-titulo').textContent = `${184 + viajesNuevos().length} viajes del 1 al 24 de junio`;
    actualizarEstados(); prepararFilas(); filtrarViajes();
  }
  function actualizarEstados() {
    const fila = n => $$('#viajes-tbody tr').find(r => r.cells[0].textContent.trim() === String(n));
    const estado = (tr, est) => { tr.dataset.estado = est; const s = $('span', tr.cells[10]); s.textContent = est; s.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-label-sm ' + CHIP[est]; };
    const tr = fila(1484);
    tr.cells[7].textContent = descarga ? nf(descarga.destino, 2) : '—';
    tr.cells[8].textContent = descarga ? kilos(descarga.kg) : '—';
    tr.cells[8].classList.toggle('text-status-red', faltante); tr.cells[8].classList.toggle('text-dark-on-surface-muted', !faltante);
    tr.cells[9].textContent = pesos(importe1484);
    tr.className = faltante ? 'bg-status-red-bg/40 hover:bg-status-red-bg/60' : 'hover:bg-dark-surface';
    estado(tr, estado1484());
    [1482, 1483].filter(n => liquidados().has(n)).forEach(n => estado(fila(n), 'Liquidado'));
  }
  function prepararFilas() {
    $$('#viajes-tbody tr').forEach(tr => {
      const td = tr.cells[0], n = td.textContent.trim();
      if (n === '1484' || $('button', td)) return;          // 1484 tiene su pantalla de detalle
      td.innerHTML = `<button type="button" class="hover:underline text-primary">${n}</button>`;
      $('button', td).onclick = () => verViaje(n);
    });
  }
  function verViaje(n) {
    const tr = $$('#viajes-tbody tr').find(r => r.cells[0].textContent.trim() === n);
    if (!tr) return;
    const rot = $$('thead th', tr.closest('table')).map(t => t.textContent.trim());
    ventana('Viaje #' + n, ficha([...tr.cells].slice(1).map((c, i) => [rot[i + 1], c.textContent.trim()])));
  }
  function filtrarViajes() {
    const sel = Object.fromEntries(filtros.map(f => [f, $('#f-' + f).value]));
    let n = 0;
    $$('#viajes-tbody tr').forEach(r => { r.hidden = !filtros.every(f => sel[f] === 'todos' || r.dataset[f] === sel[f]); if (!r.hidden) n++; });
    $('#viajes-vacio').hidden = n > 0;
    $('#viajes-pie').hidden = n === 0;
    $('#viajes-pie').textContent = `Mostrando ${n} de ${184 + viajesNuevos().length} viajes (muestra de demostración)`;
  }
  const proximoNumero = () => Math.max(1485, ...leer('viajes', []).map(v => v.n)) + 1;
  function errorViaje(f) {
    if (!f.origen.trim()) return 'Falta el origen.';
    const t = toneladas(f.toneladas);
    if (isNaN(t)) return 'Escribí las toneladas, por ejemplo 30,20.';
    if (t < 1 || t > 60) return `¿${nf(t, 2)} toneladas? Revisá el número: tiene que estar entre 1 y 60.`;
  }
  function cargarViaje() {
    ventana('Cargar viaje', lista('empresa', 'Empresa destino', EMPRESAS) + lista('carga', 'Carga', ['Soja', 'Caña', 'Ripio']) + campo('origen', 'Origen') +
      lista('camion', 'Camión', CAMIONES) + lista('batea', 'Batea', BATEAS) + campo('chofer', 'Chofer') + campo('toneladas', 'Toneladas en origen', 'inputmode="decimal" placeholder="30,20"'),
      f => {
        const err = errorViaje(f) || (!f.chofer.trim() && 'Falta el chofer.');
        if (err) return err;
        const n = proximoNumero();
        if (agregar('viajes', { ...f, n, toneladas: toneladas(f.toneladas), fecha: HOY })) { pintarViajesNuevos(); avisar(`Viaje #${n} cargado`); }
      }, 'Cargar viaje');
  }
  if (pagina === 'viajes') {
    filtros.forEach(f => { $('#f-' + f).onchange = filtrarViajes; });
    pintarViajesNuevos();
    if (params.has('viaje')) verViaje(params.get('viaje'));
    if (params.has('nuevo')) cargarViaje();
  }

  // ---------- cheques ----------
  if (pagina === 'cobranzas') {
    const ROT = { todos: 'en cartera', cartera: 'en cartera', depositado: 'depositado', rechazado: 'rechazado' };
    const filtrar = est => {
      let total = 0;
      $$('#tabla-cheques tr').forEach(tr => {
        tr.hidden = est !== 'todos' && tr.dataset.estado !== est;
        if (tr.dataset.estado === (est === 'todos' ? 'cartera' : est)) total += numero(tr.cells[4].textContent.replace('$', ''));
      });
      $('#cheques-total').textContent = pesos(total); $('#cheques-rotulo').textContent = ROT[est];
      $$('[data-cheques]').forEach(b => {
        const a = b.dataset.cheques === est;
        b.setAttribute('aria-pressed', a);
        b.className = 'px-2.5 py-1 rounded border ' + (a ? 'border-primary-container bg-primary-container text-on-primary-container' : 'border-dark-outline text-dark-on-surface hover:bg-dark-surface-subtle');
      });
    };
    $$('[data-cheques]').forEach(b => { b.onclick = () => filtrar(b.dataset.cheques); });
    const ini = params.get('cheques');
    filtrar(ini in ROT ? ini : 'todos');
    if (ini in ROT) $('#tabla-cheques').closest('section').scrollIntoView();
  }

  // ---------- liquidación ----------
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
  const CLIENTES = {
    'Ingenio Norte': { razon: 'Ingenio Norte S.A.', tarifa: 9000, concepto: 'Flete de caña a ingenio', plazo: 15, vence: { 1: '30/06', 2: '09/07' }, viajes: {
      1: lote(42, [1, 15], 1303, 1413, [{ n: 1414, dia: 15, t: 28 }, { n: 1407, dia: 14, t: 28.4 }, { n: 1392, dia: 12, t: 27.6 }, { n: 1376, dia: 10, t: 28 }]),
      2: lote(28, [16, 23], 1418, 1478) } },
    'Acopio El Ceibal': { razon: 'Acopio El Ceibal', tarifa: 32000, concepto: 'Flete de soja a acopio', plazo: 30, vence: { 2: '24/07' }, viajes: { 1: [], 2: descarga ? [{ n: 1484, dia: 24, t: descarga.destino }] : [] } },
    'Áridos del Valle': { razon: 'Áridos del Valle', tarifa: 8250, concepto: 'Flete de áridos', plazo: 30, vence: { 2: '24/07' }, viajes: { 1: [], 2: [{ n: 1483, dia: 24, t: 29.78 }] } },
    'Cereales Don Luis': { razon: 'Cereales Don Luis', tarifa: 32000, concepto: 'Flete de soja a acopio', plazo: 7, vence: { 2: '01/07' }, viajes: { 1: [], 2: [{ n: 1482, dia: 23, t: 29.46 }] } },
  };
  const YA_EMITIDAS = { 'Ingenio Norte|1': { numero: '0014-00089', fecha: '16/06' } };
  const emitidas = () => ({ ...YA_EMITIDAS, ...leer('emitidas', {}) });
  const liqClave = () => $('#liq-cliente').value + '|' + $('#liq-periodo').value;
  const liqProximo = () => '0014-' + String(90 + Object.keys(leer('emitidas', {})).length).padStart(5, '0');
  function liqEstado() {
    const cli = $('#liq-cliente').value, per = $('#liq-periodo').value, c = CLIENTES[cli];
    const marcados = new Set($$('#liq-tbody input:checked').map(i => +i.value));
    const sel = c.viajes[per].filter(v => marcados.has(v.n));
    const t = Math.round(sel.reduce((a, v) => a + v.t, 0) * 1000) / 1000;
    return { cli, per, c, sel, t, total: Math.round(t * c.tarifa), emi: emitidas()[liqClave()] };
  }
  function pintarLote() {
    const c = CLIENTES[$('#liq-cliente').value], per = $('#liq-periodo').value, emi = emitidas()[liqClave()];
    const marcado = v => !emi?.viajes || emi.viajes.includes(v.n);
    $('#liq-tbody').innerHTML = c.viajes[per].map(v => `<tr>
      <td class="px-3 py-2.5"><input type="checkbox" value="${v.n}" ${marcado(v) ? 'checked' : ''} ${emi ? 'disabled' : ''} aria-label="Viaje ${v.n}" class="rounded border-dark-outline-strong text-primary"></td>
      <td class="px-3 py-2.5 font-mono font-semibold">#${v.n}</td><td class="px-3 py-2.5 font-mono">${String(v.dia).padStart(2, '0')}/06</td>
      <td class="px-3 py-2.5 text-right font-mono tabular-nums">${nf(v.t, 2)}</td><td class="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">${pesos(v.t * c.tarifa)}</td></tr>`).join('');
    pintarTotales();
  }
  function pintarTotales() {
    const { cli, per, c, sel, t, total, emi } = liqEstado(), todos = c.viajes[per].length;
    const perTxt = $('#liq-periodo').selectedOptions[0].textContent, plural = n => `${n} viaje${n === 1 ? '' : 's'}`;
    const pon = (id, v) => { $('#liq-' + id).textContent = v; };
    $$('#liq-tbody tr').forEach(tr => tr.classList.toggle('bg-primary-tint/50', $('input', tr).checked));
    pon('titulo', `${cli} · ${perTxt}`);
    pon('resumen', `${plural(sel.length)} seleccionado${sel.length === 1 ? '' : 's'} · ${nf(t, 2)} t`);
    pon('tarifa', `${pesos(c.tarifa)} / t`);
    pon('pie', todos ? `${sel.length} de ${plural(todos)} del período` : 'No hay viajes de este cliente en el período');
    if (!todos && cli === 'Acopio El Ceibal' && per === '2') pon('pie', 'El viaje #1484 aparece acá cuando el chofer confirma la descarga');
    pon('archivo', `LIQ-2026-06${per === '1' ? '15' : '24'}.pdf`);
    pon('quincena', `Liquidación de fletes · Quincena ${per}`);
    pon('numero', 'N° ' + (emi ? emi.numero : liqProximo() + ' (borrador)'));
    pon('fecha', 'Fecha: ' + (emi ? emi.fecha : HOY));
    pon('doc-cliente', c.razon); pon('doc-periodo', perTxt);
    pon('concepto', `${c.concepto} (${plural(sel.length)})`); pon('cantidad', nf(t, Number.isInteger(t) ? 0 : 2) + ' t'); pon('doc-tarifa', pesos(c.tarifa));
    pon('subtotal', pesos(total)); pon('total', pesos(total));
    pon('vencimiento', `Vencimiento pactado: ${c.plazo} días${c.vence[per] ? ` (${c.vence[per]})` : ''}`);
    const tod = $('#liq-todos');
    tod.checked = todos > 0 && sel.length === todos; tod.indeterminate = sel.length > 0 && sel.length < todos; tod.disabled = !!emi || !todos;
    const b = $('#btn-emitir');
    b.disabled = !sel.length; $('[data-accion="exportar-cierre"]').disabled = !sel.length;
    b.firstElementChild.textContent = emi ? 'print' : 'check'; b.lastElementChild.textContent = emi ? 'Imprimir o guardar PDF' : 'Emitir liquidación';
  }
  function emitir() {
    const { cli, sel, total, emi } = liqEstado();
    if (emi) return window.print();
    ventana('Emitir liquidación', ficha([['Cliente', cli], ['Viajes', sel.length], ['Total', pesos(total)], ['Número', liqProximo()]]), () => {
      const num = liqProximo();
      if (guardar('emitidas', { ...leer('emitidas', {}), [liqClave()]: { numero: num, fecha: HOY, viajes: sel.map(v => v.n) } })) { pintarLote(); avisar(`Liquidación ${num} emitida. Ya podés imprimirla.`); }
    }, 'Emitir');
  }
  function exportarCierre() {
    const { cli, per, c, sel, t, total } = liqEstado(), dec = n => nf(n, 2).replace(/\./g, '');
    const filas = [['Cliente', 'Viaje', 'Fecha', 'Toneladas', 'Tarifa', 'Importe'], ...sel.map(v => [cli, v.n, `${String(v.dia).padStart(2, '0')}/06/2026`, dec(v.t), c.tarifa, Math.round(v.t * c.tarifa)]), ['TOTAL', '', '', dec(t), '', total]];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + filas.map(f => f.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `cierre-${cli.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '-')}-q${per}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    avisar(`Cierre exportado: ${a.download}`);
  }
  if (pagina === 'liquidaci_n') {
    $('#liq-cliente').innerHTML = Object.keys(CLIENTES).map(c => `<option>${c}</option>`).join('');
    if (params.get('cliente') in CLIENTES) $('#liq-cliente').value = params.get('cliente');
    if (params.get('periodo') === '2') $('#liq-periodo').value = '2';
    $('#liq-cliente').onchange = $('#liq-periodo').onchange = pintarLote;
    $('#liq-tbody').onchange = pintarTotales;
    $('#liq-todos').onchange = e => { $$('#liq-tbody input').forEach(i => { i.checked = e.target.checked; }); pintarTotales(); };
    pintarLote();
  }

  // ---------- cargas de gasoil del chofer, vistas en oficina ----------
  if (pagina === 'combustible') {
    leer('gasoil', []).filter(g => !g.enCola).forEach(g => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="py-2.5 font-mono">${esc(g.fecha)}</td><td class="py-2.5 font-mono font-semibold">${esc(g.camion)}</td><td class="py-2.5">${esc(g.lugar)}</td>
        <td class="py-2.5 text-right font-mono tabular-nums">${nf(g.odometro)} km</td><td class="py-2.5 text-right font-mono font-semibold tabular-nums">${nf(g.litros)} L</td>
        <td class="py-2.5 text-center font-semibold ${g.lleno ? 'text-status-green' : 'text-dark-on-surface-muted'}">${g.lleno ? 'Sí' : 'No'}</td>`;
      $('#cargas-tbody').prepend(tr);
    });
  }

  // ---------- chofer ----------
  const hayInternet = () => navigator.onLine;
  const sinSenal = () => !hayInternet() || leer('sinSenal', false);
  const COLAS = ['viajes', 'gasoil', 'descargas'];
  const enCola = () => COLAS.flatMap(k => leer(k, []).filter(x => x.enCola).map(x => ({ ...x, tipo: k })));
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
    if (!agregar(clave, { ...dato, fecha: HOY, ...(cola && { enCola: true }) })) return;
    avisarLuego(cola ? `${texto}. Se envía cuando vuelva la señal.` : `${texto}. Ya se ve en la oficina.`);
    location.href = cola ? '../chofer_sin_se_al/code.html' : '../chofer_inicio/code.html';
  }
  function diferencia() {
    const destino = toneladas($('#input-destino').value), kg = Math.round((destino - ORIGEN) * 1000);
    let color = 'green', icono = 'check_circle', titulo = 'Diferencia dentro de tolerancia', sub = 'Merma normal de balanza', valor = (kg > 0 ? '+' : '') + nf(kg) + ' kg', error;
    if (isNaN(destino)) { color = 'amber'; icono = 'scale'; titulo = 'Cargá el peso de la balanza'; sub = 'En toneladas, por ejemplo 30,16'; valor = '—'; error = 'Falta el peso de la balanza.'; }
    else if (Math.abs(kg) > 5000) { color = 'red'; icono = 'warning'; titulo = 'Revisá el número'; sub = 'Está muy lejos del peso en origen (30,20 t)'; valor = '—'; error = 'El peso no parece correcto. Revisalo antes de confirmar.'; }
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
  if (pagina === 'chofer_inicio') {
    const s = $('#chofer-senal');
    if (sinSenal()) {
      s.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-status-amber-bg border border-status-amber text-status-amber text-label-sm';
      s.innerHTML = '<span class="material-symbols-outlined text-[14px]">wifi_off</span><span>Sin señal</span>';
      if (hayInternet()) $('[data-accion="simular-senal"]').textContent = 'Simular que vuelve la señal';
    }
    const ult = leer('viajes', []).filter(v => v.delChofer).pop(), des = leer('descargas', []).pop();
    if (des) {
      $('#viaje-actual').innerHTML = `<div class="font-headline text-headline-md">Viaje #1484 descargado</div><div class="text-body-lg">Acopio El Ceibal · ${nf(des.destino, 2)} t (${nf(des.kg)} kg)</div>` +
        (ult ? `<div class="pt-2 border-t border-dark-outline text-body-lg">Último viaje cargado: #${ult.n} · ${esc(ult.empresa)} · ${nf(ult.toneladas, 2)} t</div>` : '<div class="text-body-md text-dark-on-surface-muted">Cuando vuelvas a cargar, tocá Nuevo viaje.</div>');
      $('#link-descarga').hidden = true;
    }
  }
  if (pagina === 'chofer_marcar_descarga') { $('#input-destino').oninput = diferencia; diferencia(); }
  if (pagina === 'chofer_cargar_gasoil') {
    const bs = $$('[data-lleno]');
    const elegir = el => bs.forEach(b => {
      const a = b === el;
      b.setAttribute('aria-pressed', a);
      b.className = 'min-h-[56px] rounded text-body-lg font-bold border-2 ' + (a ? 'bg-primary-container text-on-primary-container border-primary' : 'bg-dark-surface-card text-dark-on-surface border-dark-on-surface');
    });
    bs.forEach(b => { b.onclick = () => elegir(b); }); elegir(bs[0]);
  }
  if (pagina === 'chofer_sin_se_al') {
    const c = enCola();
    $('#cola-titulo').textContent = `Guardado para enviar (${c.length})`;
    $('#cola-lista').innerHTML = c.map(x => {
      const [a, b] = x.tipo === 'viajes' ? [`Nuevo viaje · ${x.empresa}`, `${x.carga} · ${nf(x.toneladas, 2)} t · ${x.camion} / ${x.batea}`]
        : x.tipo === 'gasoil' ? [`Carga de gasoil · ${nf(x.litros)} L`, `${x.lugar} · ${x.lleno ? 'Tanque lleno' : 'Carga parcial'}`]
        : ['Descarga · Viaje #1484', `${nf(x.destino, 2)} t · ${nf(x.kg)} kg`];
      return `<div class="py-2.5 flex items-center justify-between gap-2"><div><div class="font-bold text-dark-on-surface">${esc(a)}</div><div class="text-body-sm text-dark-on-surface-muted">${esc(b)}</div></div><span class="px-2 py-1 rounded-sm bg-status-amber-bg text-status-amber text-label-sm font-bold shrink-0">En cola</span></div>`;
    }).join('') || '<div class="py-2.5 text-dark-on-surface-muted">No hay nada pendiente. Lo que cargues sin señal aparece acá.</div>';
  }
  $$('form[data-form]').forEach(form => {
    form.addEventListener('input', () => errorChofer(form));
    form.onsubmit = e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form)), foto = $('[data-foto]', form)?.dataset.foto || null;
      let error;
      if (form.dataset.form === 'viaje') {
        error = errorViaje(f);
        if (!error) guardarChofer('viajes', { ...f, n: proximoNumero(), toneladas: toneladas(f.toneladas), chofer: 'D. Rojas', delChofer: true }, 'Viaje guardado');
      } else if (form.dataset.form === 'gasoil') {
        const litros = numero(f.litros), odometro = numero(f.odometro);
        if (!f.lugar.trim()) error = 'Falta el lugar de carga.';
        else if (!(litros > 0 && litros <= 1500)) error = 'Revisá los litros: tienen que estar entre 1 y 1.500.';
        else if (!(odometro >= 1000)) error = 'Revisá el odómetro: escribí los kilómetros completos.';
        else guardarChofer('gasoil', { camion: f.camion, lugar: f.lugar, litros, odometro, lleno: $('[data-lleno]').getAttribute('aria-pressed') === 'true', foto }, 'Carga de gasoil guardada');
      } else {
        const d = diferencia(); error = d.error;
        if (!error) guardarChofer('descargas', { destino: d.destino, kg: d.kg, foto }, 'Descarga guardada');
      }
      errorChofer(form, error);
    };
  });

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
