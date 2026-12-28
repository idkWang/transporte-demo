/* Pantalla de Ajustes: alta, edición y baja de los datos maestros. Usa las herramientas de demo.js. */
(() => {
  if (!window.Demo) return;
  const { MODULOS, usa, stockActual, idsTanque, $, $$, esc, nf, pesos, numero, avisar, avisarLuego, ventana, campo, lista, leer, catalogo, guardarCatalogo, nom, venceEn, fechaCorta } = window.Demo;
  const activos = s => catalogo()[s].filter(x => !x.baja);
  const opciones = s => activos(s).map(x => [x.id, x.nombre || x.id]);
  const guion = v => v ? esc(v) : '<span class="aj-vacio">Sin cargar</span>';
  const vencimiento = x => {
    if (!x.vence) return guion('');
    const v = venceEn(x.vence);
    return `<span class="${x.baja ? '' : v.clase}">${fechaCorta(x.vence)}${v.nivel && !x.baja ? ` (${v.texto})` : ''}</span>`;
  };
  const TELEFONO = { k: 'telefono', rotulo: 'Teléfono', extra: 'inputmode="tel" autocomplete="off"' };
  const CUIT = { k: 'cuit', rotulo: 'CUIT', tipo: 'cuit', extra: 'inputmode="numeric" placeholder="30-12345678-9"' };
  const CUBIERTAS = { k: 'cubiertas', rotulo: 'Vida útil de las cubiertas (%)', tipo: 'numero', min: 0, max: 100 };
  const DOMINIO = { k: 'dominio', rotulo: 'Dominio (patente)', tipo: 'dominio', extra: 'placeholder="AB123CD" autocapitalize="characters"' };

  const SECCIONES = {
    camiones: {
      titulo: 'Camiones', uno: 'camión', icono: 'local_shipping', tema: 'flota', prefijo: 'C-',
      ayuda: 'Aparecen en Flota, al cargar viajes y en la app del chofer.',
      columnas: [['Interno', x => `<strong>${esc(x.id)}</strong>`], ['Dominio', x => esc(x.dominio)], ['Marca y modelo', x => esc(x.modelo)], ['Vence VTV / RUTA', vencimiento], ['Novedad', x => x.novedad ? esc(x.novedad) : '—']],
      campos: [DOMINIO, { k: 'modelo', rotulo: 'Marca y modelo', req: 1, extra: 'placeholder="Scania R450"' }, { k: 'vence', rotulo: 'Vencimiento de VTV / RUTA', tipo: 'fecha', req: 1 }, CUBIERTAS,
        { k: 'service', rotulo: 'Kilómetros hasta el próximo service', tipo: 'numero', min: 0, max: 200000 }, { k: 'novedad', rotulo: 'Novedad de taller (opcional)', extra: 'placeholder="Revisar inyectores"' }],
    },
    bateas: {
      titulo: 'Bateas y acoplados', uno: 'equipo', icono: 'rv_hookup', tema: 'ruta', prefijo: 'B-',
      ayuda: 'Bateas, tolvas, semis y cualquier otro equipo que se enganche.',
      columnas: [['Interno', x => `<strong>${esc(x.id)}</strong>`], ['Dominio', x => esc(x.dominio)], ['Tipo', x => esc(x.tipo)], ['Marca y ejes', x => esc(x.modelo)], ['Vence RTO', vencimiento], ['Novedad', x => x.novedad ? esc(x.novedad) : '—']],
      campos: [{ k: 'tipo', rotulo: 'Tipo', ops: () => ['Batea', 'Tolva', 'Semirremolque', 'Acoplado', 'Carretón', 'Tanque'] }, DOMINIO, { k: 'modelo', rotulo: 'Marca y ejes', req: 1, extra: 'placeholder="Hermann 3 ejes"' },
        { k: 'vence', rotulo: 'Vencimiento de RTO', tipo: 'fecha', req: 1 }, CUBIERTAS, { k: 'novedad', rotulo: 'Novedad de mantenimiento (opcional)' }],
    },
    choferes: {
      titulo: 'Choferes', uno: 'chofer', icono: 'badge', tema: 'gasoil',
      ayuda: 'El equipo habitual queda elegido solo cuando el chofer carga un viaje.',
      columnas: [['Nombre', x => `<strong>${esc(x.nombre)}</strong>`], ['Teléfono', x => guion(x.telefono)], ['Equipo habitual', x => esc([x.camion, x.batea].filter(Boolean).join(' / ')) || '—'], ['Vence licencia', vencimiento]],
      campos: [{ k: 'nombre', rotulo: 'Nombre', req: 1 }, TELEFONO, { k: 'vence', rotulo: 'Vencimiento de la licencia', tipo: 'fecha', req: 1 },
        { k: 'camion', rotulo: 'Camión habitual', ops: () => [['', 'Sin camión fijo'], ...opciones('camiones')] }, { k: 'batea', rotulo: 'Batea habitual', ops: () => [['', 'Sin batea fija'], ...opciones('bateas')] }],
    },
    empresas: {
      titulo: 'Empresas', uno: 'empresa', icono: 'apartment', tema: 'plata',
      ayuda: 'Los clientes a los que se les factura el flete, con su tarifa y su plazo de pago.',
      columnas: [['Empresa', x => `<strong>${esc(x.nombre)}</strong>`], ['CUIT', x => guion(x.cuit)], ['Carga habitual', x => esc(nom(x.carga))], ['Tarifa', x => pesos(x.tarifa) + ' / t'], ['Plazo de pago', x => `${x.plazo} días`], ['Contacto', x => guion([x.contacto, x.telefono].filter(Boolean).join(' · '))]],
      campos: [{ k: 'nombre', rotulo: 'Nombre con el que la conocen', req: 1 }, { k: 'razon', rotulo: 'Razón social (sale en la liquidación)', req: 1 }, CUIT, { k: 'carga', rotulo: 'Carga habitual', ops: () => opciones('cargas') },
        { k: 'tarifa', rotulo: 'Tarifa por tonelada ($)', tipo: 'numero', min: 1, max: 10000000, nota: 'Rige para los viajes que se carguen desde ahora. Los ya cargados mantienen la suya.' },
        { k: 'plazo', rotulo: 'Plazo de pago (días)', tipo: 'numero', min: 0, max: 365 }, { k: 'contacto', rotulo: 'Persona de contacto' }, TELEFONO],
    },
    proveedores: {
      titulo: 'Proveedores', uno: 'proveedor', icono: 'storefront', tema: 'gasoil',
      ayuda: 'Los de gasoil aparecen como lugar de carga en la app del chofer.',
      columnas: [['Proveedor', x => `<strong>${esc(x.nombre)}</strong>`], ['Rubro', x => esc(x.rubro)], ['CUIT', x => guion(x.cuit)], ['Contacto', x => guion([x.contacto, x.telefono].filter(Boolean).join(' · '))], ['Forma de pago', x => esc(x.pago)]],
      campos: [{ k: 'nombre', rotulo: 'Nombre', req: 1 }, { k: 'rubro', rotulo: 'Rubro', ops: () => ['Gasoil', 'Cubiertas', 'Taller y repuestos', 'Lubricantes', 'Seguros', 'Peajes', 'Otro'] }, CUIT, { k: 'contacto', rotulo: 'Persona de contacto' }, TELEFONO,
        { k: 'pago', rotulo: 'Forma de pago', ops: () => ['Contado', 'Cuenta corriente', 'Transferencia', 'Cheque a 30 días', 'Cheque a 60 días'] }],
    },
    cargas: {
      titulo: 'Tipos de carga', uno: 'tipo de carga', icono: 'grain', tema: 'plata',
      ayuda: 'Lo que transportan. Se elige al cargar cada viaje.',
      columnas: [['Carga', x => `<strong>${esc(x.nombre)}</strong>`]],
      campos: [{ k: 'nombre', rotulo: 'Nombre', req: 1, extra: 'placeholder="Maíz"' }],
    },
  };
  const GENERAL = { titulo: 'Empresa y reglas', icono: 'tune', tema: 'marca' };
  const MOD = { titulo: 'Módulos', icono: 'toggle_on', tema: 'flota', ayuda: 'Apagá lo que no usan: desaparece del menú, del panel y de la app del chofer. No se borra nada y lo podés volver a prender.' };
  const GRUPOS = [
    ['Datos de Transporte Arellano', 'Salen en el encabezado de cada liquidación.', [CUIT, { k: 'domicilio', rotulo: 'Domicilio' }, TELEFONO, { k: 'mail', rotulo: 'Correo', tipo: 'mail', extra: 'inputmode="email"' }]],
    ['Control de balanza', 'Cuándo una diferencia de peso se marca para revisar.', [{ k: 'tolerancia', rotulo: 'Faltante permitido (kg)', tipo: 'numero', min: 0, max: 5000 }, { k: 'valorKg', rotulo: 'Valor de cada kg faltante ($)', tipo: 'numero', min: 0, max: 1000000 }]],
    ['Avisos de vencimiento', 'Para VTV, RTO y licencias.', [{ k: 'diasAviso', rotulo: 'Marcar en amarillo (días antes)', tipo: 'numero', min: 1, max: 365 }, { k: 'diasUrgente', rotulo: 'Pasar a "Para resolver hoy" (días antes)', tipo: 'numero', min: 0, max: 365 }]],
    ['Cisterna propia', 'Las cargas y las entregas se descuentan y se suman solas. Cambiá el stock solo si mediste el tanque.', [{ k: 'capacidad', rotulo: 'Capacidad (litros)', tipo: 'numero', min: 1, max: 1000000 }, { k: 'stock', rotulo: 'Stock actual (litros)', tipo: 'numero', min: 0, max: 1000000 }, { k: 'avisoStock', rotulo: 'Avisar cuando baje de (%)', tipo: 'numero', min: 0, max: 100 },
      { k: 'pedido', rotulo: 'Pedido habitual (litros)', tipo: 'numero', min: 1, max: 1000000 }, { k: 'proveedor', rotulo: 'Proveedor al que se le pide', ops: () => activos('proveedores').filter(p => p.rubro === 'Gasoil').map(p => [p.id, p.nombre]) }], 'cisterna'],
  ].filter(g => !g[3] || usa(g[3]));

  // ---------- formularios ----------
  function control(c, x = {}) {
    const v = x[c.k] ?? '';
    const nota = c.nota ? `<small>${esc(c.nota)}</small>` : '';
    if (c.ops) {
      let ops = c.ops().map(o => Array.isArray(o) ? o : [o, o]);
      if (v && !ops.some(o => o[0] === v)) ops = [...ops, [v, nom(v) + ' (dado de baja)']];   // no perder lo que ya estaba elegido
      return lista(c.k, c.rotulo, ops, v);
    }
    const valor = c.tipo === 'numero' && v !== '' ? nf(v) : v;
    return campo(c.k, c.rotulo, `value="${esc(valor)}" ${c.tipo === 'fecha' ? 'type="date"' : ''} ${c.tipo === 'numero' ? 'inputmode="numeric"' : ''} ${c.extra || ''}`).replace('</label>', nota + '</label>');
  }
  // Devuelve { error } o { datos } ya limpios.
  function validar(campos, f) {
    const datos = {};
    for (const c of campos) {
      const rot = c.rotulo.replace(/ \(opcional\)| \(patente\)/, '');
      let v = String(f[c.k] ?? '').trim().replace(/\s+/g, ' ');
      if (c.tipo === 'numero') {
        const n = numero(v);
        if (!Number.isInteger(n) || n < c.min || n > c.max) return { error: `${rot}: escribí un número entero entre ${nf(c.min)} y ${nf(c.max)}.` };
        v = n;
      } else if (c.tipo === 'dominio') {
        v = v.toUpperCase().replace(/[\s-]/g, '');
        if (!/^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3})$/.test(v)) return { error: 'Revisá el dominio: tiene que ser como AB123CD o ABC123.' };
      } else if (c.tipo === 'cuit' && v) {
        const d = v.replace(/\D/g, '');
        if (d.length !== 11) return { error: 'El CUIT tiene que tener 11 números.' };
        v = `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}`;
      } else if (c.tipo === 'mail' && v && !/^\S+@\S+\.\S+$/.test(v)) return { error: 'Revisá el correo: le falta algo.' };
      if (c.req && !v) return { error: `Falta completar: ${rot.toLowerCase()}.` };
      datos[c.k] = v;
    }
    return { datos };
  }
  const igual = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;
  function siguiente(s) {
    const n = Math.max(0, ...catalogo()[s].map(x => +(x.id.match(/\d+$/) || [0])[0])) + 1;
    return SECCIONES[s].prefijo + String(n).padStart(2, '0');
  }

  function editar(s, id) {
    const S = SECCIONES[s], x = id && catalogo()[s].find(y => y.id === id), equipo = !!S.prefijo;
    const interno = equipo && !x ? campo('id', 'Número interno', `value="${siguiente(s)}" autocapitalize="characters"`) : '';
    const titulo = x ? `Editar ${equipo ? x.id : x.nombre}` : `Agregar ${S.uno}`;
    ventana(titulo, interno + S.campos.map(c => control(c, x || { cubiertas: 100 })).join(''), f => {
      const { error, datos } = validar(S.campos, f);
      if (error) return error;
      const cat = catalogo(), otros = cat[s].filter(y => y.id !== id);
      if (datos.dominio) {
        const rep = [...cat.camiones, ...cat.bateas].find(y => y.id !== id && y.dominio === datos.dominio);
        if (rep) return `Ese dominio ya lo tiene ${rep.id}.`;
      }
      if (datos.nombre && otros.some(y => igual(y.nombre, datos.nombre))) return `Ya existe ${datos.nombre}${otros.find(y => igual(y.nombre, datos.nombre)).baja ? ', dado de baja. Podés reactivarlo desde la lista.' : '.'}`;
      if (x) Object.assign(cat[s].find(y => y.id === id), datos);
      else {
        let nuevo = equipo ? String(f.id).trim().toUpperCase() : datos.nombre;
        if (equipo && !/^[A-Z0-9][A-Z0-9-]{0,7}$/.test(nuevo)) return 'Revisá el número interno: hasta 8 letras, números o guiones, por ejemplo ' + siguiente(s) + '.';
        const usado = v => equipo ? [...cat.camiones, ...cat.bateas].some(y => y.id === v) : cat[s].some(y => y.id === v);
        if (equipo && usado(nuevo)) return `El interno ${nuevo} ya existe.`;
        while (usado(nuevo)) nuevo += ' (2)';
        cat[s].push({ id: nuevo, ...datos, propio: true });
      }
      if (guardarCatalogo(cat)) { pintar(); avisar(x ? 'Cambios guardados' : `Listo: ${equipo ? cat[s].at(-1).id : datos.nombre} ya está disponible`); }
    }, x ? 'Guardar cambios' : 'Agregar');
  }

  // Lo que tiene movimientos no se borra: se da de baja y su historial queda.
  const CLAVE = { camiones: 'camion', bateas: 'batea', choferes: 'chofer', empresas: 'empresa', cargas: 'carga', proveedores: 'lugar' };
  function enUso(s, id) {
    const cat = catalogo();
    return [...leer('viajes', []), ...leer('gasoil', []), ...cat.choferes, ...cat.empresas].some(y => y[CLAVE[s]] === id) || cat.general.proveedor === id;
  }
  function baja(s, id) {
    const x = catalogo()[s].find(y => y.id === id), nombre = x.nombre || x.id, S = SECCIONES[s];
    if (activos(s).length === 1) return avisar(`Tiene que quedar al menos un ${S.uno} activo`.replace('un empresa', 'una empresa'), true);
    if (s === 'proveedores' && usa('cisterna') && catalogo().general.proveedor === id) return avisar('Es el proveedor de la cisterna. Primero elegí otro en Empresa y reglas.', true);
    const borrar = x.propio && !enUso(s, id);
    ventana(`${borrar ? 'Eliminar' : 'Dar de baja'} ${nombre}`, `<p>${borrar ? 'Todavía no se usó en ningún lado, así que se borra por completo.' : 'No va a aparecer más para cargar datos nuevos. Su historial queda y lo podés reactivar cuando quieras.'}</p>`, () => {
      const cat = catalogo();
      if (borrar) cat[s] = cat[s].filter(y => y.id !== id); else cat[s].find(y => y.id === id).baja = true;
      if (guardarCatalogo(cat)) { pintar(); avisar(`${nombre}: ${borrar ? 'eliminado' : 'dado de baja'}`); }
    }, borrar ? 'Eliminar' : 'Dar de baja');
  }
  function reactivar(s, id) {
    const cat = catalogo(), x = cat[s].find(y => y.id === id);
    delete x.baja;
    if (guardarCatalogo(cat)) { pintar(); avisar(`${x.nombre || x.id}: reactivado`); }
  }

  // ---------- pantalla ----------
  const actual = () => { const h = location.hash.slice(1); return h in SECCIONES || h === 'general' || h === 'modulos' ? h : 'camiones'; };
  const cabecera = (S, boton = '') => `<div class="cabecera flex items-center justify-between"><div><h2 class="font-headline text-headline-md"><span class="material-symbols-outlined" aria-hidden="true">${S.icono}</span><span class="titulo">${S.titulo}</span></h2>${S.ayuda ? `<p class="text-body-sm text-dark-on-surface-muted">${S.ayuda}</p>` : ''}</div>${boton}</div>`;

  function pintar() {
    const s = actual(), cat = catalogo(), panel = $('#aj-panel');
    $('#aj-menu').innerHTML = [...Object.entries(SECCIONES), ['general', GENERAL], ['modulos', MOD]].map(([k, S]) =>
      `<a href="#${k}" data-tema="${S.tema}" ${k === s ? 'aria-current="true"' : ''}><span class="material-symbols-outlined" aria-hidden="true">${S.icono}</span><span>${S.titulo}</span>${!(k in SECCIONES) ? '' : `<b>${activos(k).length}</b>`}</a>`).join('');
    const menu = $('#aj-menu'), marcado = $('[aria-current]', menu);
    menu.scrollLeft = marcado.offsetLeft - menu.offsetLeft - 16;
    if (s === 'modulos') return pintarModulos();
    if (s === 'general') return pintarGeneral({ ...cat.general, stock: stockActual() });
    const S = SECCIONES[s];
    panel.dataset.tema = S.tema;
    const orden = [...cat[s]].sort((a, b) => !!a.baja - !!b.baja);
    panel.innerHTML = cabecera(S, `<button type="button" class="aj-agregar"><span class="material-symbols-outlined" aria-hidden="true">add</span>Agregar ${S.uno}</button>`) +
      `<table class="aj-tabla"><thead><tr>${S.columnas.map(c => `<th>${c[0]}</th>`).join('')}<th><span class="sr-only">Acciones</span></th></tr></thead><tbody>${orden.map(x =>
        `<tr data-id="${esc(x.id)}" class="${x.baja ? 'aj-baja' : ''}">${S.columnas.map((c, i) => `<td data-rotulo="${c[0]}">${c[1](x)}${!i && x.baja ? ' <em>De baja</em>' : ''}</td>`).join('')}
        <td class="aj-botones">${x.baja ? '<button type="button" data-hacer="reactivar">Reactivar</button>' : `${s === 'cargas' ? '' : '<button type="button" data-hacer="editar">Editar</button>'}<button type="button" data-hacer="baja" class="aj-quitar">Dar de baja</button>`}</td></tr>`).join('')}</tbody></table>`;
    $('.aj-agregar', panel).onclick = () => editar(s);
    $$('[data-hacer]', panel).forEach(b => {
      const id = b.closest('tr').dataset.id;
      b.setAttribute('aria-label', `${b.textContent} ${nom(id)}`);
      b.onclick = () => ({ editar, baja, reactivar })[b.dataset.hacer](s, id);
    });
  }

  function pintarModulos() {
    const panel = $('#aj-panel');
    panel.dataset.tema = MOD.tema;
    panel.innerHTML = cabecera(MOD) + `<div class="aj-modulos">${Object.entries(MODULOS).map(([k, m]) => {
      const falta = m.necesita && !usa(m.necesita);
      return `<label data-tema="${m.tema}" class="${m.necesita ? 'depende' : ''} ${falta ? 'trabado' : ''}"><span class="material-symbols-outlined" aria-hidden="true">${m.icono}</span>
        <span><b>${m.titulo}</b><small>${falta ? `Para usarlo, activá ${MODULOS[m.necesita].titulo}.` : m.ayuda}</small></span>
        <input type="checkbox" role="switch" name="${k}" ${usa(k) ? 'checked' : ''} ${falta ? 'disabled' : ''}></label>`;
    }).join('')}</div><p class="aj-nota">Panel, Viajes y Ajustes están siempre activos.</p>`;
    $$('input', panel).forEach(i => {
      i.onchange = () => {
        const cat = catalogo();
        cat.modulos[i.name] = i.checked;
        if (!guardarCatalogo(cat)) { i.checked = !i.checked; return; }
        avisarLuego(`${MODULOS[i.name].titulo}: ${i.checked ? 'activado' : 'desactivado'}`); location.reload();   // se rehace el menú
      };
    });
  }

  function pintarGeneral(g) {
    const panel = $('#aj-panel');
    panel.dataset.tema = GENERAL.tema;
    panel.innerHTML = cabecera(GENERAL) + `<form id="aj-general" class="demo-form" novalidate>${GRUPOS.map(([t, a, cs]) => `<fieldset><legend>${t}</legend><p>${a}</p><div>${cs.map(c => control(c, g)).join('')}</div></fieldset>`).join('')}
      <p class="demo-error" role="alert"></p><div class="aj-pie"><button type="button" id="aj-reiniciar">Volver a los datos iniciales</button><button type="submit" class="aj-agregar">Guardar cambios</button></div></form>`;
    $('#aj-general').onsubmit = e => {
      e.preventDefault();
      const r = validar(GRUPOS.flatMap(x => x[2]), Object.fromEntries(new FormData(e.target))), d = r.datos;
      const error = r.error || (d.stock > d.capacidad && 'El stock no puede ser mayor que la capacidad de la cisterna.') || (d.diasUrgente > d.diasAviso && 'Los días para "Para resolver hoy" no pueden ser más que los del aviso amarillo.') || '';
      $('.demo-error', e.target).textContent = error;
      if (error) return;
      const cat = catalogo(); const medido = usa('cisterna') && d.stock !== stockActual();   // si se cambia el stock, es una medición nueva: se descuenta desde ahí
      cat.general = { ...cat.general, ...d, ...(medido ? { medidos: idsTanque() } : { stock: cat.general.stock, medidos: cat.general.medidos }) };
      if (guardarCatalogo(cat)) { avisarLuego('Cambios guardados'); location.reload(); }   // se actualiza también la cisterna del menú
    };
    $('#aj-reiniciar').onclick = () => ventana('Volver a los datos iniciales', '<p>Se borra todo lo que cargaste en este navegador: ajustes, viajes, cobros, gasoil y liquidaciones. No se puede deshacer.</p>', () => { location.href = '?reiniciar=1'; }, 'Borrar todo');
  }
  addEventListener('hashchange', pintar);
  pintar();
})();
