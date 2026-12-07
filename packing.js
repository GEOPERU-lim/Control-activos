/* Módulo de Logística - Packing List (Con Componentes y Formato Profesional) */
(function() {
    window.packingData = {
        numPacking: '', cliente: '', ruc: '', oc: '', guia: '', direccion: '', pickingRef: '', equipos: [], bultos: []
    };

    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-packing')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-packing';
            nuevoBoton.innerHTML = '<span class="ic i1"><i class="ti ti-package" style="font-size:20px;"></i></span><span class="lb">Packing List</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarPacking();
            };
            const btnPicking = document.getElementById('menu-picking');
            if (btnPicking) btnPicking.parentNode.insertBefore(nuevoBoton, btnPicking.nextSibling);
            else sb.appendChild(nuevoBoton);

            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-packing')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-packing';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarPacking;
                    hc.innerHTML = `<div class="hi" style="color:#b13a3a; font-size:40px;"><i class="ti ti-package"></i></div><h3>Packing List</h3><p>Armado de bultos y despacho.</p><b>Documento cliente</b>`;
                    hm.appendChild(hc);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    window.mostrarPacking = function() {
        const app = document.getElementById('app');
        if (!app) return;
        app.innerHTML = `
            <style>
                .packing-item { background: var(--cd); border: 1px solid var(--bd); padding: 10px; margin-bottom: 10px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; color: var(--tx); }
                .packing-item:hover { border-color: var(--pr); }
                .packing-item select { width: 180px; }
                .packing-item b { color: var(--ti); }
                .comp-item { font-size: 11px; color: #888; margin-left: 15px; display: block; }
            </style>
            <div class="top">
                <h2>Armado de Packing List</h2>
                <span class="bd" id="pack-status">Esperando datos...</span>
            </div>
            
            <div class="cd">
                <h3>1. Cargar datos del Picking</h3>
                <select id="sel-picking" style="width:100%; padding:10px; margin-bottom:10px;">
                    <option value="">Cargando Pickings Activos...</option>
                </select>
                <button class="pr" onclick="window.cargarPickingEnPacking()">Cargar Equipos del Picking</button>
            </div>

            <div id="seccion-armado" style="display:none;">
                <div class="cd">
                    <h3>2. Datos del Documento</h3>
                    <div class="fg" style="margin-bottom: 15px;">
                        <div><label>N° de Packing (Centro de Costo) *</label><input id="pack-num" placeholder="Ej: 26290001" style="width:100%"></div>
                        <div><label>Orden de Compra (OC)</label><input id="pack-oc" placeholder="Ej: 3003180633" style="width:100%"></div>
                        <div><label>Guía de Remisión</label><input id="pack-guia" placeholder="Ej: T002-0001033" style="width:100%"></div>
                        
                        <div class="w">
                            <label>Cliente (Buscar en base de datos)</label>
                            <select id="sel-cliente-packing" style="width:100%; padding:8px; margin-bottom:10px;" onchange="window.autocompletarCliente(this.value)">
                                <option value="">Cargando clientes...</option>
                            </select>
                        </div>
                        
                        <div><label>Destinatario (Razón Social) *</label><input id="pack-cliente" placeholder="Nombre del cliente" style="width:100%"></div>
                        <div><label>RUC Cliente</label><input id="pack-ruc" placeholder="Ej: 20100147514" style="width:100%"></div>
                        <div class="w"><label>Dirección de entrega</label><input id="pack-dir" placeholder="Ej: Av. Nicolás De Ayllón..." style="width:100%"></div>
                    </div>
                </div>

                <div class="cd">
                    <h3>3. Armar Bultos</h3>
                    <div style="display:flex; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
                        <input id="bulto-nombre" placeholder="Nombre (Ej: Pallet 1)" style="flex:1;">
                        <input id="bulto-largo" placeholder="Largo (m)" type="number" step="0.01" style="width:100px;">
                        <input id="bulto-ancho" placeholder="Ancho (m)" type="number" step="0.01" style="width:100px;">
                        <input id="bulto-alto" placeholder="Alto (m)" type="number" step="0.01" style="width:100px;">
                        <input id="bulto-peso" placeholder="Peso (kg)" type="number" style="width:100px;">
                        <button class="pr" onclick="window.agregarBulto()">+ Crear Bulto</button>
                    </div>
                    <div id="lista-bultos"></div>
                </div>

                <div class="cd">
                    <h3>4. Equipos sin Asignar</h3>
                    <p class="mu">Asigne cada equipo (y sus componentes) a un bulto usando el menú desplegable.</p>
                    <div id="lista-equipos-packing"></div>
                </div>

                <div style="text-align:right; margin-top:20px;">
                    <button onclick="window.mostrarPacking()">Cancelar</button>
                    <button class="pr" onclick="window.generarPDFPacking()">Previsualizar PDF</button>
                    <button class="pr" style="background:#237a46;" onclick="window.emitirPacking()">💾 Emitir y Despachar</button>
                </div>
            </div>
        `;
        window.cargarPickingsParaPacking();
        window.cargarClientesParaPacking();
    };

    window.cargarPickingsParaPacking = function() {
        if (!db) return;
        db.ref('logistica_pickings').once('value').then(snap => {
            const data = snap.val() || {};
            const sel = document.getElementById('sel-picking');
            const pickings = Object.values(data).filter(p => p.estado === 'Activo');
            if (pickings.length === 0) {
                sel.innerHTML = '<option value="">No hay Pickings activos disponibles</option>';
                return;
            }
            sel.innerHTML = '<option value="">-- Seleccione un Picking --</option>' + 
                pickings.map(p => `<option value="${p.documento}">${p.documento} - ${p.cliente} (${p.equipos.length} equipos)</option>`).join('');
        });
    };

    window.cargarClientesParaPacking = function() {
        if (!db) return;
        db.ref('logistica_clientes').once('value').then(snap => {
            const data = snap.val() || {};
            const sel = document.getElementById('sel-cliente-packing');
            const clientes = Object.values(data);
            if (clientes.length === 0) {
                sel.innerHTML = '<option value="">No hay clientes registrados</option>';
                return;
            }
            sel.innerHTML = '<option value="">-- Seleccione un cliente --</option>' + 
                clientes.map(c => `<option value="${c.id}">${c.razonSocial}</option>`).join('');
            window.listaClientesGlobal = data;
        });
    };

    window.autocompletarCliente = function(idCliente) {
        if (!idCliente) return;
        const c = window.listaClientesGlobal[idCliente];
        if (c) {
            document.getElementById('pack-cliente').value = c.razonSocial || '';
            document.getElementById('pack-ruc').value = c.ruc || '';
            document.getElementById('pack-dir').value = c.direccion || '';
        }
    };

    window.cargarPickingEnPacking = function() {
        const doc = document.getElementById('sel-picking').value;
        if (!doc) return alert("Seleccione un Picking de la lista.");
        if (!db) return;
        db.ref('logistica_pickings/' + doc).once('value').then(snap => {
            const p = snap.val();
            if (!p) return alert("Picking no encontrado.");
            
            window.packingData.cliente = p.cliente;
            window.packingData.oc = p.oc || '';
            window.packingData.pickingRef = p.documento;
            // Clonamos los equipos para no afectar el picking original
            window.packingData.equipos = p.equipos.map(e => ({ ...e, bultoAsignado: null }));
            window.packingData.bultos = [];

            document.getElementById('pack-cliente').value = p.cliente;
            document.getElementById('pack-oc').value = p.oc || '';
            
            document.getElementById('seccion-armado').style.display = 'block';
            window.renderizarBultos();
            window.renderizarEquiposPacking();
        });
    };

    window.agregarBulto = function() {
        const nombre = document.getElementById('bulto-nombre').value.trim() || `Bulto ${window.packingData.bultos.length + 1}`;
        const largo = parseFloat(document.getElementById('bulto-largo').value) || 0;
        const ancho = parseFloat(document.getElementById('bulto-ancho').value) || 0;
        const alto = parseFloat(document.getElementById('bulto-alto').value) || 0;
        const peso = parseFloat(document.getElementById('bulto-peso').value) || 0;
        
        window.packingData.bultos.push({ nombre, largo, ancho, alto, peso, equipos: [] });
        
        document.getElementById('bulto-nombre').value = '';
        document.getElementById('bulto-largo').value = '';
        document.getElementById('bulto-ancho').value = '';
        document.getElementById('bulto-alto').value = '';
        document.getElementById('bulto-peso').value = '';
        
        window.renderizarBultos();
        window.renderizarEquiposPacking();
    };

    window.renderizarBultos = function() {
        const div = document.getElementById('lista-bultos');
        if (window.packingData.bultos.length === 0) {
            div.innerHTML = '<p class="mu">Aún no hay bultos creados.</p>';
            return;
        }
        div.innerHTML = window.packingData.bultos.map((b, index) => `
            <div class="packing-item">
                <div>
                    <b>${b.nombre}</b> (${b.largo}x${b.ancho}x${b.alto} m - ${b.peso} kg)
                    <div style="font-size:12px; color:#888; margin-top:5px;">
                        Equipos: ${b.equipos.length > 0 ? b.equipos.map(e => e.codigo).join(', ') : 'Ninguno asignado'}
                    </div>
                </div>
                <button class="sm dg" onclick="window.eliminarBulto(${index})">Quitar</button>
            </div>
        `).join('');
    };

    window.renderizarEquiposPacking = function() {
        const div = document.getElementById('lista-equipos-packing');
        const libres = window.packingData.equipos.filter(e => e.bultoAsignado === null);
        if (libres.length === 0) {
            div.innerHTML = '<p style="color:#237a46; font-weight:bold;">¡Todos los equipos han sido asignados a bultos!</p>';
            return;
        }
        div.innerHTML = libres.map(e => {
            let comps = '';
            if (e.componentes && e.componentes.length > 0) {
                comps = e.componentes.map(c => `<span class="comp-item">↳ ${c.cantidad}x ${c.codigo} - ${c.desc}</span>`).join('');
            }
            return `
                <div class="packing-item">
                    <div>
                        <b>${e.codigo}</b> - ${e.desc} <br>
                        <span style="color:#2a4d8f; font-weight:bold;">Serie: ${e.serie}</span>
                        ${comps}
                    </div>
                    <select onchange="window.asignarEquipoABulto('${e.serie}', this.value)">
                        <option value="">Asignar a bulto...</option>
                        ${window.packingData.bultos.map((b, i) => `<option value="${i}">${b.nombre}</option>`).join('')}
                    </select>
                </div>
            `;
        }).join('');
    };

       window.asignarEquipoABulto = function(serie, indexBulto) {
        if (indexBulto === "" || indexBulto === null) return;
        
        const bulto = window.packingData.bultos[parseInt(indexBulto)];
        // Buscamos el equipo. Si es global, la serie será "S/N (Global)", si no, la serie real.
        const equipo = window.packingData.equipos.find(e => e.serie === serie);
        
        if (bulto && equipo) {
            // Evitar duplicados en el mismo bulto
            if (bulto.equipos.some(e => e.serie === serie)) return alert("Este equipo ya está en este bulto.");

            bulto.equipos.push(equipo);
            // AQUÍ ESTÁ LA CORRECCIÓN: Marcamos el equipo como asignado
            equipo.bultoAsignado = bulto.nombre; 
            
            window.renderizarBultos();
            window.renderizarEquiposPacking();
        }
    };

    window.eliminarBulto = function(index) {
        const bulto = window.packingData.bultos[index];
        window.packingData.equipos.forEach(e => {
            if (e.bultoAsignado === bulto.nombre) e.bultoAsignado = null;
        });
        window.packingData.bultos.splice(index, 1);
        window.renderizarBultos();
        window.renderizarEquiposPacking();
    };

    window.emitirPacking = function() {
        const num = document.getElementById('pack-num').value.trim();
        const cliente = document.getElementById('pack-cliente').value.trim();
        const oc = document.getElementById('pack-oc').value.trim();
        const ruc = document.getElementById('pack-ruc').value.trim();
        const guia = document.getElementById('pack-guia').value.trim();
        const dir = document.getElementById('pack-dir').value.trim();

        if (!num || !cliente) return alert("Complete el N° de Packing y el Cliente.");
        if (window.packingData.equipos.some(e => e.bultoAsignado === null)) return alert("Faltan equipos por asignar a un bulto.");

        window.packingData.numPacking = num;
        window.packingData.cliente = cliente;
        window.packingData.oc = oc;
        window.packingData.ruc = ruc;
        window.packingData.guia = guia;
        window.packingData.direccion = dir;

        if (!db) return alert("No hay conexión.");
        
        const packingId = num.replace(/[.#$\/\[\]]/g, '_');
        const packingObj = {
            numPacking: num, cliente: cliente, ruc: ruc, oc: oc, guia: guia, 
            direccion: dir,
            pickingRef: window.packingData.pickingRef,
            fecha: new Date().toISOString(),
            estado: 'Emitido',
            equipos: window.packingData.equipos,
            bultos: window.packingData.bultos
        };

        const actualizaciones = {};
        actualizaciones[`logistica_packing/${packingId}`] = packingObj;

        db.ref('logistica_catalogo').once('value').then(snapCat => {
            const cat = snapCat.val() || {};
            window.packingData.equipos.forEach(e => {
                if (e.esManual) return;
                let prodKey = null;
                for (const key in cat) {
                    if (cat[key].codigo === e.codigo) { prodKey = key; break; }
                }
                if (prodKey) {
                    let serieKey = e.serie.replace(/[.#$\/\[\]]/g, '_');
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/estado`] = 'Despachada';
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/documentoReserva`] = null;
                }
            });
            return db.ref().update(actualizaciones);
        }).then(() => {
            alert("¡Packing List Emitido! Las series ahora están Despachadas.");
            window.mostrarPacking();
        }).catch(err => alert("Error: " + err.message));
    };

    // --- GENERAR PDF CON FORMATO PROFESIONAL (Estilo GR Yanacocha) ---
    // --- PDF con el formato del Packing List de Geosinergia (modelo Yanacocha) ---
    window.generarPDFPacking = function() {
        const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
        const fmt = n => Number.isInteger(n) ? String(n) : n.toFixed(2);
        const lista = n => n.length > 1 ? n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1] : n.join('');

        const num = val('pack-num') || 'BORRADOR';
        const cliente = val('pack-cliente') || '-';
        const ruc = val('pack-ruc') || '-';
        const oc = val('pack-oc') || '-';
        const guia = val('pack-guia') || '-';
        const dir = val('pack-dir') || '-';

        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const fecha = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

        const equipos = window.packingData.equipos || [];
        const bultos = window.packingData.bultos || [];

        // Agrupa los equipos iguales en un solo item: cantidad + series separadas por coma
        const clave = e => (e.codOC || e.codigo || '') + '||' + (e.itemOC || '') + '||' + (e.desc || '');
        const grupos = [];
        const idx = new Map();
        equipos.forEach(e => {
            const k = clave(e);
            if (!idx.has(k)) {
                idx.set(k, grupos.length);
                grupos.push({ desc: e.desc || e.codigo || '', series: [], cant: 0 });
            }
            const g = grupos[idx.get(k)];
            g.cant++;
            if (e.serie) g.series.push(e.serie);
        });

        const filasItems = grupos.map((g, i) => `
            <tr class="it">
                <td class="c">${i + 1}</td>
                <td class="c">${g.cant}</td>
                <td class="c">UND</td>
                <td class="ds">${esc(g.desc)}</td>
                <td class="c sr">${esc(g.series.join(', '))}</td>
            </tr>`).join('');

        const filasBultos = bultos.map((b, i) => {
            const items = [...new Set(b.equipos.map(e => idx.get(clave(e)) + 1))].sort((a, c) => a - c);
            return `
            <tr>
                <td class="c">${i + 1}</td>
                <td class="c">${esc(b.nombre)}</td>
                <td class="c">${lista(items)}</td>
                <td class="c">${b.largo} x ${b.ancho} x ${b.alto}</td>
                <td class="c">${fmt(b.peso)}</td>
            </tr>`;
        }).join('');

        const totalBultos = bultos.length;
        const pesoTotal = bultos.reduce((s, b) => s + (b.peso || 0), 0);

        const ventana = window.open('', '_blank');
        if (!ventana) return alert('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.');
        ventana.document.write(`<!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>Packing List ${esc(num)}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    * { box-sizing: border-box; }
                    body { font-family: Calibri, Carlito, Arial, sans-serif; color: #000; font-size: 11px; margin: 0; }
                    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
                    td, th { border: 1px solid #000; padding: 3px 6px; font-size: 11px; font-weight: normal; vertical-align: middle; word-wrap: break-word; }
                    th { font-size: 10.5px; }
                    tr { page-break-inside: avoid; }
                    thead { display: table-header-group; }
                    .c { text-align: center; }
                    .top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
                    .top img { height: 54px; }
                    .top h1 { margin: 0 0 4px; font-size: 20px; text-align: right; }
                    .meta { width: 270px; margin-left: auto; }
                    .meta td { padding: 1px 6px; font-size: 10.5px; text-align: center; }
                    .meta td.l { border: 0; text-align: right; width: 105px; }
                    .sep { height: 0; }
                    .rem td { vertical-align: top; line-height: 1.45; }
                    html, body { height: auto; }
                    .pg { display: flex; flex-direction: column; min-height: 274mm; }
                    .mid { flex: 1 1 auto; display: flex; }
                    .mid table { flex: 1 1 auto; height: auto; }
                    tr.fill td { height: 100%; border-top: 0; padding: 0; }
                    tr.it td { border-bottom: 0; }
                    .it td { padding: 10px 6px; }
                    .it td.ds { text-align: left; white-space: pre-line; line-height: 1.45; }
                    .it td.sr { line-height: 1.5; }
                    .firma { height: 62px; text-align: center; }
                    .firma img { max-height: 56px; max-width: 100%; }
                </style>
            </head>
            <body>
              <div class="pg">
                <div class="top">
                    <img src="https://geoperu-lim.github.io/Control-activos/logo.png" alt="Logo" onerror="this.style.display='none'">
                    <div>
                        <h1>PACKING LIST</h1>
                        <table class="meta">
                            <tr><td class="l">Fecha</td><td>${fecha}</td></tr>
                            <tr><td class="l">Nro. documento</td><td><b>${esc(num)}</b></td></tr>
                        </table>
                    </div>
                </div>

                <table>
                    <tr>
                        <th style="width:50%; text-align:left;">Remitente:</th>
                        <th style="width:50%; text-align:left;">Destinatario:</th>
                    </tr>
                    <tr class="rem">
                        <td>
                            Geosinergia Servicios de Ingeniería Perú S.A.C.<br>
                            Calle Juan Alfaro 227, Miraflores, Lima - Perú<br>
                            Teléfono: +51 920 255 621<br>
                            contacto@geosinergia.com.pe
                        </td>
                        <td>
                            ${esc(cliente)}<br>
                            RUC: ${esc(ruc)}
                        </td>
                    </tr>
                </table>

                <table>
                    <tr>
                        <th class="c" style="width:25%;">Orden de Compra</th>
                        <th class="c" style="width:25%;">Guía de Remisión</th>
                        <th class="c" style="width:50%;">Dirección de entrega</th>
                    </tr>
                    <tr>
                        <td class="c">${esc(oc)}</td>
                        <td class="c">${esc(guia)}</td>
                        <td class="c">${esc(dir)}</td>
                    </tr>
                </table>

                <div class="mid">
                <table>
                    <thead>
                        <tr>
                            <th class="c" style="width:7%;">Item</th>
                            <th class="c" style="width:9%;">Cantidad</th>
                            <th class="c" style="width:10%;">Unidad de Medida</th>
                            <th class="c" style="width:50%;">Descripción</th>
                            <th class="c" style="width:24%;">Nro. de Serie</th>
                        </tr>
                    </thead>
                    <tbody>${filasItems}
                        <tr class="fill"><td></td><td></td><td></td><td></td><td></td></tr>
                    </tbody>
                </table>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th class="c" style="width:9%;">Bulto</th>
                            <th class="c" style="width:18%;">Tipo de Bulto</th>
                            <th class="c" style="width:27%;">Items incluidos</th>
                            <th class="c" style="width:30%;">Medidas (m)</th>
                            <th class="c" style="width:16%;">Peso (kg)</th>
                        </tr>
                    </thead>
                    <tbody>${filasBultos}</tbody>
                </table>

                <table>
                    <tr>
                        <th class="c" colspan="2" style="width:30%;">Detalle final</th>
                        <th class="c" style="width:42%;">Observaciones</th>
                        <th class="c" style="width:28%;">Revisado por</th>
                    </tr>
                    <tr>
                        <td style="width:22%;">Cantidad de Bultos :</td>
                        <td class="c" style="width:8%;">${totalBultos}</td>
                        <td rowspan="2"></td>
                        <td rowspan="2" class="firma">
                            <img src="https://geoperu-lim.github.io/Control-activos/firma.png" alt="" onerror="this.style.display='none'">
                        </td>
                    </tr>
                    <tr>
                        <td style="height:34px;">Peso Total (kg) :</td>
                        <td class="c">${fmt(pesoTotal)}</td>
                    </tr>
                </table>

              </div>
                <script>window.onload = function() { window.print(); }<\/script>
            </body>
            </html>
        `);
        ventana.document.close();
    };
})();
