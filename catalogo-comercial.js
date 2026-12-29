/* Módulo de Catálogo Comercial, Kits, Costos y Comparador de Precios */
(function() {
    console.log('Catálogo comercial módulo cargado');
    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const limpiarKey = s => String(s).replace(/[.#$\/\[\]]/g, '_');
    const hoyISO = () => new Date().toISOString().slice(0, 10);
    const fmtFecha = f => f ? String(f).split('-').reverse().join('/') : '—';

    window.catData = {
        productos: {},
        kits: {},
        tc: 3.75,
        seleccion: null,
        buscar: ''
    };

           const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-catalogo-comercial')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-catalogo-comercial';
            nuevoBoton.innerHTML = `<span class="ic i1">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3 9l1.5-5h15L21 9"/>
                    <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/>
                    <path d="M9 20v-6h6v6"/>
                    <circle cx="18" cy="6" r="3" fill="currentColor" stroke="none"/>
                    <path d="M16.8 6l0.8 0.8 1.6-1.6" stroke="#12203b" stroke-width="1.5" fill="none"/>
                </svg>
            </span><span class="lb">Catálogo y Kits</span>`;
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarCatalogoComercial();
            };
            const btnLogistica = document.getElementById('menu-logistica');
            if (btnLogistica) btnLogistica.parentNode.insertBefore(nuevoBoton, btnLogistica);
            else sb.appendChild(nuevoBoton);

            const ponerTarjeta = () => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-catalogo-comercial')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-catalogo-comercial';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarCatalogoComercial;
                    hc.innerHTML = `<div class="hi" style="color:#0d9488; font-size:40px;">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M3 9l1.5-5h15L21 9"/>
                            <path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/>
                            <path d="M9 20v-6h6v6"/>
                            <circle cx="18" cy="6" r="3" fill="currentColor" stroke="none"/>
                            <path d="M16.8 6l0.8 0.8 1.6-1.6" stroke="#0e1424" stroke-width="1.5" fill="none"/>
                        </svg>
                    </div><h3>Catálogo y Kits</h3><p>Productos, kits, costos por proveedor y comparador.</p><b>Comercial</b>`;
                    hm.appendChild(hc);
                }
            };
            ponerTarjeta();

            const observer = new MutationObserver(() => {
                ponerTarjeta();
                const btn = document.getElementById('menu-catalogo-comercial');
                const btnLog = document.getElementById('menu-logistica');
                if (btn && btnLog && btn.nextSibling !== btnLog) {
                    btnLog.parentNode.insertBefore(btn, btnLog);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    function aSoles(costo, moneda, tc) {
        return moneda === 'US$' ? (Number(costo) || 0) * tc : (Number(costo) || 0);
    }

    function costoVigenteProd(cod, prod) {
        if (!prod) return { soles: 0, moneda: 'S/', costo: 0, proveedor: '', fecha: '', desactualizado: true };
        const costo = Number(prod.costo) || 0;
        const moneda = prod.moneda || 'S/';
        const fecha = prod.fechaCosto || '';
        const dias = fecha ? Math.floor((new Date() - new Date(fecha)) / 86400000) : 9999;
        return {
            soles: aSoles(costo, moneda, window.catData.tc),
            moneda, costo, proveedor: prod.proveedor || '—', fecha,
            desactualizado: dias > 90
        };
    }

    function calcularKit(kit) {
        let totalSoles = 0;
        const detalle = [];
        (kit.items || []).forEach(it => {
            const prod = window.catData.productos[it.codigo];
            const cv = costoVigenteProd(it.codigo, prod);
            const cant = Number(it.cantidad) || 1;
            const subtotal = cv.soles * cant;
            totalSoles += subtotal;
            detalle.push({
                codigo: it.codigo,
                desc: prod ? prod.desc : it.codigo,
                cantidad: cant,
                costoUnit: cv.costo,
                moneda: cv.moneda,
                subtotalSoles: subtotal,
                proveedor: cv.proveedor,
                fecha: cv.fecha,
                desactualizado: cv.desactualizado
            });
        });
        const revisar = detalle.some(d => d.desactualizado || !d.costoUnit);
        return { totalSoles, detalle, revisar };
    }

    function kitsQueUsan(codigo) {
        return Object.values(window.catData.kits)
            .filter(k => (k.items || []).some(i => i.codigo === codigo))
            .map(k => k.codigo);
    }

    window.cargarDatosCatalogoComercial = function() {
        if (!db) return;
        Promise.all([
            db.ref('catalogo_productos').once('value'),
            db.ref('catalogo_kits').once('value'),
            db.ref('catalogo_config/tipoCambio').once('value'),
            db.ref('logistica_catalogo').once('value')
        ]).then(([snapP, snapK, snapTc, snapLog]) => {
            window.catData.productos = snapP.val() || {};
            window.catData.kits = snapK.val() || {};
            window.catData.tc = Number(snapTc.val()) || 3.75;

            const logCat = snapLog.val() || {};
            const act = {};
            Object.values(logCat).forEach(p => {
                const cod = p.codigo;
                if (cod && !window.catData.productos[cod]) {
                    act[`catalogo_productos/${limpiarKey(cod)}`] = {
                        codigo: cod,
                        desc: p.descripcion || cod,
                        tipo: 'Producto',
                        unidad: p.unidad || 'UND',
                        moneda: 'S/',
                        costo: 0,
                        fechaCosto: '',
                        proveedor: '',
                        historial: []
                    };
                    window.catData.productos[cod] = act[`catalogo_productos/${limpiarKey(cod)}`];
                }
            });
            if (Object.keys(act).length > 0) db.ref().update(act);

            if (window.catData.seleccion) {
                const s = window.catData.seleccion;
                const sigue = s.tipo === 'kit' ? window.catData.kits[s.codigo] : window.catData.productos[s.codigo];
                if (!sigue) window.catData.seleccion = null;
            }
            window.renderizarCatalogoComercial();
        });
    };

    window.mostrarCatalogoComercial = function() {
        const app = document.getElementById('app');
        if (!app) return;
        app.innerHTML = `
            <style>
                .cc-layout { display:flex; gap:16px; align-items:flex-start; flex-wrap:wrap; }
                .cc-list { flex:1; min-width:340px; }
                .cc-detail { flex:1.4; min-width:400px; }
                .cc-badge { display:inline-block; padding:2px 9px; border-radius:99px; font-size:11px; font-weight:700; }
                .cc-kit { background:#e0f2fe; color:#0369a1; }
                .cc-prod { background:#e2e8f0; color:#475569; }
                .cc-ok { background:#dcfce7; color:#166534; }
                .cc-warn { background:#fef3c7; color:#92400e; }
                .cc-err { background:#fee2e2; color:#991b1b; }
                .cc-table { width:100%; border-collapse:collapse; }
                .cc-table th { text-align:left; font-size:11px; color:var(--mu); text-transform:uppercase; padding:6px 8px; border-bottom:1px solid var(--bd); }
                .cc-table td { padding:8px 8px; border-bottom:1px solid var(--bd); vertical-align:middle; }
                .cc-item { cursor:pointer; }
                .cc-item:hover > td { background:var(--hv); }
                .cc-item.sel > td { background:rgba(42,77,143,.12); }
                .cc-comp-row { display:grid; grid-template-columns: 1fr 75px 110px 100px 1.2fr; gap:8px; align-items:center; padding:7px 0; border-bottom:1px solid var(--bd); font-size:13px; }
                .cc-comp-row input { width:100%; padding:5px 6px; }
                .cc-hist-row { display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid var(--bd); font-size:13px; }
                .cc-actions { display:flex; gap:8px; flex-wrap:wrap; margin-top:12px; }
            </style>

            <div class="top">
                <h2>Catálogo Comercial, Kits y Costos</h2>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <label style="font-size:12px; color:var(--mu);">Tipo de cambio (S/ por US$):</label>
                    <input id="cc-tc" type="number" step="0.01" value="${window.catData.tc}" style="width:90px;" onchange="window.cambiarTC(this.value)">
                    <button class="pr" onclick="window.cargarDatosCatalogoComercial()">🔄 Recargar</button>
                </div>
            </div>

            <div class="cd" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                <input id="cc-buscar" placeholder="Buscar producto, kit, código o proveedor..." style="flex:1; min-width:240px;" value="${esc(window.catData.buscar)}" oninput="window.filtrarCatalogoComercial(this.value)">
                <button class="pr" onclick="window.nuevoProductoComercial()">+ Nuevo producto</button>
                <button class="pr" style="background:#0369a1; border-color:#0369a1;" onclick="window.nuevoKitComercial()">+ Nuevo kit</button>
                <button onclick="window.sincronizarCatalogoLogistica()">🔗 Traer productos de Logística</button>
                <button onclick="window.exportarComparativoExcel()">📊 Excel comparativo</button>
                <button onclick="window.verComparativoPDF()">📄 PDF Gerencia</button>
            </div>

            <div class="cc-layout">
                <div class="cc-list cd">
                    <table class="cc-table">
                        <thead>
                            <tr><th>Código</th><th>Descripción</th><th>Tipo</th><th>Costo (S/)</th><th>Estado</th></tr>
                        </thead>
                        <tbody id="cc-tbody"></tbody>
                    </table>
                </div>
                <div class="cc-detail cd" id="cc-detalle">
                    <p class="mu">Seleccione un producto o kit de la lista para ver su detalle, costos y proveedores.</p>
                </div>
            </div>

            <div class="cd" id="cc-comparador" style="margin-top:16px;">
                <h3>Comparador de precios y mejores opciones</h3>
                <div id="cc-comparador-body"></div>
            </div>
        `;
        window.cargarDatosCatalogoComercial();
    };

    window.cambiarTC = function(val) {
        const tc = Number(val) || 0;
        if (tc <= 0) return alert('Tipo de cambio inválido');
        window.catData.tc = tc;
        if (db) db.ref('catalogo_config/tipoCambio').set(tc);
        window.renderizarCatalogoComercial();
    };

    window.filtrarCatalogoComercial = function(txt) {
        window.catData.buscar = txt;
        window.renderizarListaCC();
    };

    window.seleccionarCC = function(tipo, codigo) {
        window.catData.seleccion = { tipo, codigo };
        window.renderizarCatalogoComercial();
    };

    window.renderizarCatalogoComercial = function() {
        window.renderizarListaCC();
        window.renderizarDetalleCC();
        window.renderizarComparadorCC();
    };

    window.renderizarListaCC = function() {
        const tbody = document.getElementById('cc-tbody');
        if (!tbody) return;
        const q = String(window.catData.buscar || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        const filas = [];
        Object.values(window.catData.kits).forEach(k => {
            const calc = calcularKit(k);
            const texto = norm(`${k.codigo} ${k.nombre} ${k.desc}`);
            if (q && !texto.includes(q)) return;
            filas.push({
                tipo: 'kit', codigo: k.codigo, desc: k.nombre || k.desc || k.codigo,
                costo: calc.totalSoles, revisar: calc.revisar
            });
        });
        Object.values(window.catData.productos).forEach(p => {
            const cv = costoVigenteProd(p.codigo, p);
            const texto = norm(`${p.codigo} ${p.desc} ${p.proveedor || ''}`);
            if (q && !texto.includes(q)) return;
            filas.push({
                tipo: 'producto', codigo: p.codigo, desc: p.desc || p.codigo,
                costo: cv.soles, revisar: cv.desactualizado || !cv.costo,
                fecha: cv.fecha
            });
        });

        filas.sort((a, b) => String(a.codigo).localeCompare(String(b.codigo), undefined, { numeric: true }));
        const sel = window.catData.seleccion;

        tbody.innerHTML = filas.map(f => {
            const activo = sel && sel.tipo === f.tipo && sel.codigo === f.codigo ? 'sel' : '';
            let estadoHtml = f.fecha ? fmtFecha(f.fecha) : '';
            if (f.tipo === 'kit' && f.revisar) estadoHtml = '<span class="cc-badge cc-warn">Revisar costos</span>';
            else if (f.tipo === 'producto' && f.revisar) estadoHtml = '<span class="cc-badge cc-warn">Costo antiguo</span>';
            else if (f.tipo === 'producto' && f.fecha) estadoHtml = fmtFecha(f.fecha);

            return `<tr class="cc-item ${activo}" onclick="window.seleccionarCC('${f.tipo}','${esc(f.codigo)}')">
                <td><b>${esc(f.codigo)}</b></td>
                <td>${esc(f.desc)}</td>
                <td><span class="cc-badge ${f.tipo === 'kit' ? 'cc-kit' : 'cc-prod'}">${f.tipo === 'kit' ? 'Kit' : 'Producto'}</span></td>
                <td><b>S/ ${f.costo.toFixed(2)}</b></td>
                <td>${estadoHtml}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="5" style="text-align:center; color:var(--mu);">Sin resultados</td></tr>';
    };

    window.renderizarDetalleCC = function() {
        const div = document.getElementById('cc-detalle');
        if (!div) return;
        const sel = window.catData.seleccion;
        if (!sel) {
            div.innerHTML = '<p class="mu">Seleccione un producto o kit de la lista para ver su detalle, costos y proveedores.</p>';
            return;
        }

        if (sel.tipo === 'kit') {
            const kit = window.catData.kits[sel.codigo];
            if (!kit) { div.innerHTML = '<p class="mu">Kit no encontrado.</p>'; return; }
            const calc = calcularKit(kit);
            const rows = calc.detalle.map(d => `
                <div class="cc-comp-row">
                    <div>
                        <b>${esc(d.desc)}</b><br>
                        <span class="mu">${esc(d.codigo)}</span>
                    </div>
                    <div><input type="number" min="1" value="${d.cantidad}" onchange="window.actualizarCantKit('${esc(kit.codigo)}','${esc(d.codigo)}', this.value)"></div>
                    <div>S/ ${d.subtotalSoles.toFixed(2)}</div>
                    <div>${d.costoUnit ? (d.moneda === 'US$' ? 'US$ ' + d.costoUnit : 'S/ ' + Number(d.costoUnit).toFixed(2)) : '—'}</div>
                    <div>
                        <span class="mu">${d.fecha ? fmtFecha(d.fecha) + ' · ' + esc(d.proveedor) : 'Sin costo registrado'}</span>
                        ${d.desactualizado ? '<br><span class="cc-badge cc-warn">desactualizado</span>' : ''}
                    </div>
                </div>`).join('');

            div.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <div>
                        <h3 style="margin:0;">${esc(kit.codigo)} <span style="font-weight:normal;">${esc(kit.nombre || '')}</span></h3>
                        <div class="mu">${esc(kit.desc || 'Kit completo')}</div>
                    </div>
                    <span class="cc-badge cc-kit">Kit</span>
                </div>
                <div class="cc-comp-row" style="font-weight:bold; color:var(--mu); font-size:11px; text-transform:uppercase;">
                    <div>Componente</div><div>Cant.</div><div>Subtotal</div><div>Costo unit.</div><div>Último costo</div>
                </div>
                ${rows || '<p class="mu">Este kit no tiene componentes.</p>'}
                <div style="text-align:right; margin-top:12px; font-size:16px;">
                    <b>Costo total del kit: S/ ${calc.totalSoles.toFixed(2)}</b>
                </div>
                <div class="cc-actions">
                    <button class="pr" style="background:#237a46; border-color:#237a46;" onclick="window.enviarKitAPicking('${esc(kit.codigo)}')">📦 Enviar desglosado a Picking</button>
                    <button onclick="window.editarKitComercial('${esc(kit.codigo)}')">✏️ Editar kit</button>
                    <button class="sm dg" onclick="window.eliminarKitComercial('${esc(kit.codigo)}')">Eliminar kit</button>
                </div>
            `;
            return;
        }

        const prod = window.catData.productos[sel.codigo];
        if (!prod) { div.innerHTML = '<p class="mu">Producto no encontrado.</p>'; return; }
        const cv = costoVigenteProd(prod.codigo, prod);
        const usos = kitsQueUsan(prod.codigo);
        const hist = (prod.historial || []).slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
        const histRows = hist.map(h => `
            <div class="cc-hist-row">
                <span>${fmtFecha(h.fecha)}</span>
                <span>${esc(h.proveedor || '—')}</span>
                <span><b>${h.moneda === 'US$' ? 'US$ ' + Number(h.costo).toFixed(2) : 'S/ ' + Number(h.costo).toFixed(2)}</b></span>
            </div>`).join('');

        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div>
                    <h3 style="margin:0;">${esc(prod.codigo)} <span style="font-weight:normal;">${esc(prod.desc || '')}</span></h3>
                    <div class="mu">Unidad: ${esc(prod.unidad || 'UND')}</div>
                </div>
                <span class="cc-badge cc-prod">Producto</span>
            </div>
            <div style="display:flex; gap:12px; align-items:flex-end; flex-wrap:wrap; margin:10px 0;">
                <div>
                    <label style="font-size:11px; color:var(--mu);">Costo vigente (${cv.moneda})</label>
                    <input id="cc-costo-vig" type="number" step="0.01" value="${cv.costo}" style="width:120px;">
                </div>
                <div>
                    <label style="font-size:11px; color:var(--mu);">Moneda</label>
                    <select id="cc-moneda-vig" style="width:90px;">
                        <option value="S/" ${cv.moneda === 'S/' ? 'selected' : ''}>S/</option>
                        <option value="US$" ${cv.moneda === 'US$' ? 'selected' : ''}>US$</option>
                    </select>
                </div>
                <div>
                    <label style="font-size:11px; color:var(--mu);">Proveedor</label>
                    <input id="cc-prov-vig" value="${esc(cv.proveedor === '—' ? '' : cv.proveedor)}" style="width:170px;" list="cc-prov-list">
                </div>
                <button class="pr" onclick="window.guardarCostoProducto('${esc(prod.codigo)}')">Actualizar costo</button>
            </div>
            <div class="mu" style="margin-bottom:10px;">
                Proveedor: <b>${esc(cv.proveedor)}</b> · actualizado ${cv.fecha ? fmtFecha(cv.fecha) : 'sin fecha'}
                ${cv.desactualizado ? ' <span class="cc-badge cc-warn">Costo antiguo</span>' : ''}
            </div>
            <h4 style="margin:12px 0 6px; font-size:13px;">Historial de costos por proveedor</h4>
            ${histRows || '<p class="mu">Aún no hay historial registrado.</p>'}
            <div class="mu" style="margin-top:12px;">
                Se usa en: ${usos.length ? usos.map(k => `<a href="javascript:void(0)" onclick="window.seleccionarCC('kit','${esc(k)}')"><b>${esc(k)}</b></a>`).join(', ') : '—'}
            </div>
            <div class="cc-actions">
                <button onclick="window.editarProductoComercial('${esc(prod.codigo)}')">✏️ Editar datos</button>
                <button class="sm dg" onclick="window.eliminarProductoComercial('${esc(prod.codigo)}')">Eliminar</button>
            </div>
            <datalist id="cc-prov-list">
                ${[...new Set(Object.values(window.catData.productos).flatMap(p => (p.historial || []).map(h => h.proveedor)).filter(Boolean))].map(p => `<option value="${esc(p)}">`).join('')}
            </datalist>
        `;
    };

    window.guardarCostoProducto = function(codigo) {
        if (!db) return alert('Sin conexión');
        const p = window.catData.productos[codigo];
        if (!p) return;
        const costo = Number(document.getElementById('cc-costo-vig').value) || 0;
        const moneda = document.getElementById('cc-moneda-vig').value || 'S/';
        const proveedor = document.getElementById('cc-prov-vig').value.trim();
        if (costo <= 0) return alert('Ingrese un costo válido');
        const fecha = hoyISO();
        p.costo = costo;
        p.moneda = moneda;
        p.proveedor = proveedor || '—';
        p.fechaCosto = fecha;
        p.historial = p.historial || [];
        p.historial.push({ fecha, proveedor: proveedor || '—', costo, moneda });
        db.ref('catalogo_productos/' + limpiarKey(codigo)).set(p).then(() => {
            window.renderizarCatalogoComercial();
        }).catch(err => alert('Error: ' + err.message));
    };

    function modalCC(titulo, bodyHtml, onOk, labelOk) {
        const m = document.getElementById('m');
        m.className = 'wd';
        m.innerHTML = `<h3 style="margin:0 0 8px">${titulo}</h3>${bodyHtml}
            <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px">
                <button onclick="document.getElementById('m').close()">Cancelar</button>
                <button class="pr" id="cc-ok">${labelOk || 'Guardar'}</button>
            </div>`;
        document.getElementById('cc-ok').onclick = () => {
            if (onOk() !== false) m.close();
        };
        m.showModal();
    }

    window.nuevoProductoComercial = function() {
        modalCC('Nuevo producto comercial', `
            <div class="fg">
                <div><label>Código *</label><input id="cp-cod"></div>
                <div><label>Descripción *</label><input id="cp-desc"></div>
                <div><label>Unidad</label><input id="cp-und" value="UND"></div>
                <div><label>Costo inicial</label><input id="cp-costo" type="number" step="0.01" value="0"></div>
                <div><label>Moneda</label><select id="cp-mon"><option value="S/">S/</option><option value="US$">US$</option></select></div>
                <div><label>Proveedor</label><input id="cp-prov"></div>
            </div>`, () => {
                const cod = document.getElementById('cp-cod').value.trim();
                const desc = document.getElementById('cp-desc').value.trim();
                if (!cod || !desc) { alert('Complete código y descripción'); return false; }
                if (window.catData.productos[cod]) { alert('Ese código ya existe'); return false; }
                const costo = Number(document.getElementById('cp-costo').value) || 0;
                const moneda = document.getElementById('cp-mon').value;
                const prov = document.getElementById('cp-prov').value.trim() || '—';
                const fecha = costo > 0 ? hoyISO() : '';
                const prod = {
                    codigo: cod, desc, tipo: 'Producto',
                    unidad: document.getElementById('cp-und').value.trim() || 'UND',
                    moneda, costo, proveedor: prov, fechaCosto: fecha,
                    historial: costo > 0 ? [{ fecha, proveedor: prov, costo, moneda }] : []
                };
                db.ref('catalogo_productos/' + limpiarKey(cod)).set(prod).then(() => {
                    window.catData.productos[cod] = prod;
                    window.catData.seleccion = { tipo: 'producto', codigo: cod };
                    window.renderizarCatalogoComercial();
                });
            }, 'Crear producto');
    };

    window.editarProductoComercial = function(codigo) {
        const p = window.catData.productos[codigo];
        if (!p) return;
        modalCC('Editar producto ' + esc(codigo), `
            <div class="fg">
                <div><label>Descripción *</label><input id="ep-desc" value="${esc(p.desc || '')}"></div>
                <div><label>Unidad</label><input id="ep-und" value="${esc(p.unidad || 'UND')}"></div>
            </div>`, () => {
                const desc = document.getElementById('ep-desc').value.trim();
                if (!desc) { alert('Falta descripción'); return false; }
                p.desc = desc;
                p.unidad = document.getElementById('ep-und').value.trim() || 'UND';
                db.ref('catalogo_productos/' + limpiarKey(codigo)).set(p).then(() => window.renderizarCatalogoComercial());
            }, 'Guardar cambios');
    };

    window.eliminarProductoComercial = function(codigo) {
        if (!confirm('¿Eliminar producto ' + codigo + ' del catálogo comercial?')) return;
        db.ref('catalogo_productos/' + limpiarKey(codigo)).remove().then(() => {
            delete window.catData.productos[codigo];
            window.catData.seleccion = null;
            window.renderizarCatalogoComercial();
        });
    };

    window.nuevoKitComercial = function(codigoEditar) {
        const kit = codigoEditar ? window.catData.kits[codigoEditar] : null;
        const prods = Object.values(window.catData.productos);
        const opciones = prods.map(p => `<option value="${esc(p.codigo)}">${esc(p.codigo)} - ${esc(p.desc)}</option>`).join('');

        modalCC(kit ? 'Editar kit ' + esc(kit.codigo) : 'Nuevo kit', `
            <div class="fg">
                <div><label>Código del kit *</label><input id="nk-cod" value="${kit ? esc(kit.codigo) : ''}" ${kit ? 'disabled' : ''} placeholder="Ej: KIT-NODO5"></div>
                <div><label>Nombre *</label><input id="nk-nom" value="${kit ? esc(kit.nombre || '') : ''}" placeholder="Ej: Nodo cuerda vibrante 05 canales"></div>
                <div class="w"><label>Descripción</label><input id="nk-desc" value="${kit ? esc(kit.desc || '') : ''}"></div>
            </div>
            <h4 style="margin:12px 0 6px; font-size:13px;">Componentes del kit</h4>
            <div id="nk-items">
                ${(kit && kit.items ? kit.items : [{ codigo: '', cantidad: 1 }]).map(it => `
                    <div style="display:flex; gap:8px; margin-bottom:6px;">
                        <select class="nk-item-cod" style="flex:1;">${opciones}</select>
                        <input class="nk-item-cant" type="number" min="1" value="${it.cantidad || 1}" style="width:80px;">
                        <button class="sm dg" onclick="this.parentNode.remove()">✕</button>
                    </div>`).join('')}
            </div>
            <button class="sm" type="button" onclick="window.agregarFilaKit()">+ Agregar componente</button>`,
            () => {
                const cod = (kit ? kit.codigo : document.getElementById('nk-cod').value.trim());
                const nom = document.getElementById('nk-nom').value.trim();
                if (!cod || !nom) { alert('Complete código y nombre del kit'); return false; }
                const items = [...document.querySelectorAll('#nk-items > div')].map(div => ({
                    codigo: div.querySelector('.nk-item-cod').value,
                    cantidad: Number(div.querySelector('.nk-item-cant').value) || 1
                })).filter(i => i.codigo);
                if (items.length === 0) { alert('Agregue al menos un componente'); return false; }
                const nuevo = { codigo: cod, nombre: nom, desc: document.getElementById('nk-desc').value.trim(), items };
                db.ref('catalogo_kits/' + limpiarKey(cod)).set(nuevo).then(() => {
                    window.catData.kits[cod] = nuevo;
                    window.catData.seleccion = { tipo: 'kit', codigo: cod };
                    window.renderizarCatalogoComercial();
                });
            }, kit ? 'Guardar kit' : 'Crear kit');
    };

    window.agregarFilaKit = function() {
        const cont = document.getElementById('nk-items');
        if (!cont) return;
        const prods = Object.values(window.catData.productos);
        const opciones = prods.map(p => `<option value="${esc(p.codigo)}">${esc(p.codigo)} - ${esc(p.desc)}</option>`).join('');
        const div = document.createElement('div');
        div.style.cssText = 'display:flex; gap:8px; margin-bottom:6px;';
        div.innerHTML = `<select class="nk-item-cod" style="flex:1;">${opciones}</select>
            <input class="nk-item-cant" type="number" min="1" value="1" style="width:80px;">
            <button class="sm dg" onclick="this.parentNode.remove()">✕</button>`;
        cont.appendChild(div);
    };

    window.actualizarCantKit = function(codKit, codComp, cant) {
        const kit = window.catData.kits[codKit];
        if (!kit) return;
        const it = (kit.items || []).find(i => i.codigo === codComp);
        if (it) {
            it.cantidad = Math.max(1, Number(cant) || 1);
            db.ref('catalogo_kits/' + limpiarKey(codKit)).set(kit).then(() => window.renderizarCatalogoComercial());
        }
    };

    window.editarKitComercial = function(codigo) { window.nuevoKitComercial(codigo); };

    window.eliminarKitComercial = function(codigo) {
        if (!confirm('¿Eliminar kit ' + codigo + '?')) return;
        db.ref('catalogo_kits/' + limpiarKey(codigo)).remove().then(() => {
            delete window.catData.kits[codigo];
            window.catData.seleccion = null;
            window.renderizarCatalogoComercial();
        });
    };

    window.sincronizarCatalogoLogistica = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then(snap => {
            const cat = snap.val() || {};
            const act = {};
            let nuevos = 0;
            Object.values(cat).forEach(p => {
                const cod = p.codigo;
                if (!cod || window.catData.productos[cod]) return;
                act['catalogo_productos/' + limpiarKey(cod)] = {
                    codigo: cod, desc: p.descripcion || cod, tipo: 'Producto',
                    unidad: p.unidad || 'UND', moneda: 'S/', costo: 0, proveedor: '', fechaCosto: '', historial: []
                };
                window.catData.productos[cod] = act['catalogo_productos/' + limpiarKey(cod)];
                nuevos++;
            });
            if (nuevos > 0) {
                db.ref().update(act).then(() => {
                    alert(`Se agregaron ${nuevos} productos nuevos desde Logística.`);
                    window.renderizarCatalogoComercial();
                });
            } else {
                alert('No hay productos nuevos por sincronizar.');
            }
        });
    };

    window.renderizarComparadorCC = function() {
        const cont = document.getElementById('cc-comparador-body');
        if (!cont) return;
        const prods = Object.values(window.catData.productos);
        const kits = Object.values(window.catData.kits);

        const filasProd = [];
        prods.forEach(p => {
            const hist = (p.historial || []).map(h => ({
                ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc)
            })).filter(h => h.soles > 0);
            if (hist.length === 0) return;
            hist.sort((a, b) => a.soles - b.soles);
            const mejor = hist[0];
            const peor = hist[hist.length - 1];
            const ahorro = peor.soles - mejor.soles;
            filasProd.push({
                codigo: p.codigo, desc: p.desc, mejor, peor, ahorro,
                opciones: hist.length
            });
        });
        filasProd.sort((a, b) => b.ahorro - a.ahorro);

        const filasKit = kits.map(k => {
            const calc = calcularKit(k);
            let mejorTotal = 0;
            calc.detalle.forEach(d => {
                const p = window.catData.productos[d.codigo];
                const hist = ((p && p.historial) || []).map(h => ({
                    ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc)
                })).filter(h => h.soles > 0).sort((a, b) => a.soles - b.soles);
                const mejor = hist[0] ? hist[0].soles : d.subtotalSoles / d.cantidad;
                mejorTotal += mejor * d.cantidad;
            });
            return { codigo: k.codigo, nombre: k.nombre, totalActual: calc.totalSoles, mejorTotal };
        });

        cont.innerHTML = `
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div>
                    <h4 style="margin:0 0 8px;">Productos: mejor opción y ahorro potencial</h4>
                    <table class="cc-table">
                        <thead><tr><th>Código</th><th>Mejor proveedor</th><th>Mejor costo (S/)</th><th>Ahorro vs. peor</th></tr></thead>
                        <tbody>
                            ${filasProd.slice(0, 15).map(f => `
                                <tr>
                                    <td><b>${esc(f.codigo)}</b><div class="mu">${esc(f.desc)}</div></td>
                                    <td>${esc(f.mejor.proveedor)}</td>
                                    <td>S/ ${f.mejor.soles.toFixed(2)}</td>
                                    <td style="color:${f.ahorro > 0 ? '#166534' : 'inherit'};"><b>S/ ${f.ahorro.toFixed(2)}</b></td>
                                </tr>`).join('') || '<tr><td colspan="4" class="mu">Sin historial de costos suficiente.</td></tr>'}
                        </tbody>
                    </table>
                </div>
                <div>
                    <h4 style="margin:0 0 8px;">Kits: costo actual vs. mejor combinación</h4>
                    <table class="cc-table">
                        <thead><tr><th>Kit</th><th>Costo actual</th><th>Mejor combinación</th><th>Ahorro</th></tr></thead>
                        <tbody>
                            ${filasKit.map(k => {
                                const ahorro = k.totalActual - k.mejorTotal;
                                return `<tr>
                                    <td><b>${esc(k.codigo)}</b><div class="mu">${esc(k.nombre)}</div></td>
                                    <td>S/ ${k.totalActual.toFixed(2)}</td>
                                    <td>S/ ${k.mejorTotal.toFixed(2)}</td>
                                    <td style="color:${ahorro > 0 ? '#166534' : 'inherit'};"><b>S/ ${ahorro.toFixed(2)}</b></td>
                                </tr>`;
                            }).join('') || '<tr><td colspan="4" class="mu">Aún no hay kits creados.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    };

    window.exportarComparativoExcel = function() {
        if (typeof XLSX === 'undefined') return alert('Librería XLSX no cargada.');
        const wb = XLSX.utils.book_new();
        const filasProd = [['Código', 'Descripción', 'Mejor proveedor', 'Mejor costo (S/)', 'Peor costo (S/)', 'Ahorro (S/)']];
        Object.values(window.catData.productos).forEach(p => {
            const hist = (p.historial || []).map(h => ({ ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc) })).filter(h => h.soles > 0).sort((a, b) => a.soles - b.soles);
            if (hist.length) {
                const mejor = hist[0], peor = hist[hist.length - 1];
                filasProd.push([p.codigo, p.desc, mejor.proveedor, mejor.soles.toFixed(2), peor.soles.toFixed(2), (peor.soles - mejor.soles).toFixed(2)]);
            }
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filasProd), 'Productos');

        const filasKit = [['Kit', 'Nombre', 'Costo actual (S/)', 'Mejor combinación (S/)', 'Ahorro (S/)']];
        Object.values(window.catData.kits).forEach(k => {
            const calc = calcularKit(k);
            let mejorTotal = 0;
            calc.detalle.forEach(d => {
                const p = window.catData.productos[d.codigo];
                const hist = ((p && p.historial) || []).map(h => ({ ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc) })).filter(h => h.soles > 0).sort((a, b) => a.soles - b.soles);
                mejorTotal += (hist[0] ? hist[0].soles : d.subtotalSoles / d.cantidad) * d.cantidad;
            });
            filasKit.push([k.codigo, k.nombre, calc.totalSoles.toFixed(2), mejorTotal.toFixed(2), (calc.totalSoles - mejorTotal).toFixed(2)]);
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filasKit), 'Kits');

        XLSX.writeFile(wb, `Comparativo_Costos_${hoyISO()}.xlsx`);
    };

    window.verComparativoPDF = function() {
        const prods = Object.values(window.catData.productos);
        const kits = Object.values(window.catData.kits);
        const filasP = prods.map(p => {
            const hist = (p.historial || []).map(h => ({ ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc) })).filter(h => h.soles > 0).sort((a, b) => a.soles - b.soles);
            if (!hist.length) return null;
            const mejor = hist[0], peor = hist[hist.length - 1];
            return `<tr><td><b>${esc(p.codigo)}</b><br>${esc(p.desc)}</td><td>${esc(mejor.proveedor)}</td><td>S/ ${mejor.soles.toFixed(2)}</td><td>S/ ${peor.soles.toFixed(2)}</td><td>S/ ${(peor.soles - mejor.soles).toFixed(2)}</td></tr>`;
        }).filter(Boolean).join('');

        const filasK = kits.map(k => {
            const calc = calcularKit(k);
            let mejorTotal = 0;
            calc.detalle.forEach(d => {
                const p = window.catData.productos[d.codigo];
                const hist = ((p && p.historial) || []).map(h => ({ ...h, soles: aSoles(h.costo, h.moneda, window.catData.tc) })).filter(h => h.soles > 0).sort((a, b) => a.soles - b.soles);
                mejorTotal += (hist[0] ? hist[0].soles : d.subtotalSoles / d.cantidad) * d.cantidad;
            });
            return `<tr><td><b>${esc(k.codigo)}</b><br>${esc(k.nombre || '')}</td><td>S/ ${calc.totalSoles.toFixed(2)}</td><td>S/ ${mejorTotal.toFixed(2)}</td><td>S/ ${(calc.totalSoles - mejorTotal).toFixed(2)}</td></tr>`;
        }).join('');

        const ventana = window.open('', '_blank');
        ventana.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Comparativo de costos</title>
            <style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial;font-size:11px;color:#000}table{width:100%;border-collapse:collapse;margin-bottom:16px}th,td{border:1px solid #000;padding:5px 6px;text-align:left}th{background:#12203b;color:#fff;font-size:10px;text-transform:uppercase}h1{font-size:18px;margin:0 0 4px}h2{font-size:14px;margin:16px 0 6px}</style>
            </head><body>
            <h1>Comparativo de Costos y Mejores Opciones</h1>
            <div>Fecha: ${fmtFecha(hoyISO())} · Tipo de cambio: S/ ${window.catData.tc} por US$</div>
            <h2>Productos</h2>
            <table><thead><tr><th>Producto</th><th>Mejor proveedor</th><th>Mejor costo</th><th>Peor costo</th><th>Ahorro potencial</th></tr></thead><tbody>${filasP || '<tr><td colspan="5">Sin datos</td></tr>'}</tbody></table>
            <h2>Kits</h2>
            <table><thead><tr><th>Kit</th><th>Costo actual</th><th>Mejor combinación</th><th>Ahorro</th></tr></thead><tbody>${filasK || '<tr><td colspan="4">Sin datos</td></tr>'}</tbody></table>
            <script>window.onload=function(){window.print()}<\/script>
            </body></html>`);
        ventana.document.close();
    };

    window.enviarKitAPicking = function(codKit) {
        const kit = window.catData.kits[codKit];
        if (!kit) return alert('Kit no encontrado');
        if (typeof window.recibirKitEnPicking !== 'function') {
            return alert('Primero abre el módulo Picking para poder cargar el kit.');
        }
        const items = (kit.items || []).map(it => {
            const p = window.catData.productos[it.codigo];
            return {
                codigo: it.codigo,
                desc: p ? p.desc : it.codigo,
                cantidad: Number(it.cantidad) || 1,
                unidad: p ? (p.unidad || 'UND') : 'UND'
            };
        });
        window.recibirKitEnPicking(items, kit.nombre || kit.codigo);
    };
})();
