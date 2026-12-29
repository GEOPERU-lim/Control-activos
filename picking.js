/* Módulo de Logística - Picking (v4: Nro. Serie limpio + Manual con Unidad) */
(function() {
    console.log('Picking módulo v4 cargado');
    window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
    window.pickingEditando = null;
    window.accIndex = null;
    window.pendIndex = null;

    const limpiarKey = s => String(s).replace(/[.#$\/\[\]]/g, '_');
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const esPorCantidad = e => !!(e.esGlobal || e.esPendiente || (e.esManual && (e.tieneSerie === false || !e.serie || e.serie === 'S/N' || e.serie === 'S/N (Global)')));
    const unidadesFila = e => esPorCantidad(e) ? (e.cantidad || 1) : 1;
    const recalcularComponentes = e => {
        const u = unidadesFila(e);
        (e.componentes || []).forEach(c => { if (c.porEquipo) c.cantidad = c.porEquipo * u; });
    };
    const buscarProdPorCodigo = codigo => Object.values(window.catalogoPicking || {})
        .find(p => String(p.codigo).toLowerCase() === String(codigo).toLowerCase());
    const buscarKeyProd = codigo => {
        for (const key in (window.catalogoPicking || {})) {
            if (window.catalogoPicking[key].codigo === codigo) return key;
        }
        return null;
    };
    const reservarSeries = (equipos, estado, docReserva, act) => {
        equipos.forEach(e => {
            if (e.esManual || e.esGlobal || e.esPendiente) return;
            const prodKey = buscarKeyProd(e.codigo);
            if (!prodKey) return;
            const sk = limpiarKey(e.serie);
            act[`logistica_catalogo/${prodKey}/series/${sk}/estado`] = estado;
            act[`logistica_catalogo/${prodKey}/series/${sk}/documentoReserva`] = docReserva;
        });
    };

    const cargarMapaPackings = () => db.ref('logistica_packing').once('value').then(snap => {
        const lista = Object.values(snap.val() || {});
        const mapa = {};
        lista.forEach(k => { if (k.numPacking && !mapa[String(k.numPacking)]) mapa[String(k.numPacking)] = k; });
        lista.forEach(k => { if (k.pickingRef) mapa[String(k.pickingRef)] = k; });
        return mapa;
    });
    window.packingDePicking = doc => db ? cargarMapaPackings().then(m => m[String(doc)] || null) : Promise.resolve(null);
    window.pickingCerrado = null;

    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-picking')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-picking';
            nuevoBoton.innerHTML = '<span class="ic i1"><i class="ti ti-shopping-cart" style="font-size:20px;"></i></span><span class="lb">Picking</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
                window.pickingEditando = null;
                window.mostrarPicking();
            };
            const btnLogistica = document.getElementById('menu-logistica');
            if (btnLogistica) btnLogistica.parentNode.insertBefore(nuevoBoton, btnLogistica.nextSibling);
            else sb.appendChild(nuevoBoton);

            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-picking')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-picking';
                    hc.className = 'hc';
                    hc.onclick = () => { window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] }; window.pickingEditando = null; window.mostrarPicking(); };
                    hc.innerHTML = `<div class="hi" style="color:#2a4d8f; font-size:40px;"><i class="ti ti-shopping-cart"></i></div><h3>Picking</h3><p>Preparación de equipos en almacén.</p><b>Reserva de series</b>`;
                    hm.appendChild(hc);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    window.mostrarPicking = function() {
        const app = document.getElementById('app');
        if (!app) return;
        const esEdicion = window.pickingEditando !== null;
        if (!esEdicion) window.pickingCerrado = null;
        const cerrado = esEdicion ? window.pickingCerrado : null;
        window.accIndex = null;
        window.pendIndex = null;

        app.innerHTML = `
            <style>
                .pick-resultado-item { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #ddd; padding:8px 0; background: #ffffff; color: #333; }
                .pick-resultado-item:hover { background-color: #f0f4f8; }
                .pick-resultado-text { color: #1b2433; }
                .pick-resultado-code { color: #2a4d8f; font-weight: bold; }
                .pick-resultado-serie { color: #237a46; font-weight: bold; }
                .form-manual { background: #f9f9f9; border: 1px solid #ddd; padding: 15px; border-radius: 8px; margin-top: 10px; display: none; color: #333; }
                .form-manual label { display: block; font-size: 12px; margin-top: 8px; color: #555; font-weight: bold; }
                .form-manual input, .form-manual select, .form-manual textarea { width: 100%; margin-bottom: 10px; background: #fff; color: #333; border: 1px solid #ccc; padding: 8px; box-sizing: border-box; }
                .componente-row { background: var(--hv); border-left: 4px solid var(--pr); padding: 6px 10px; margin-top: 5px; font-size: 13px; border-radius: 4px; color: var(--tx); display: flex; justify-content: space-between; align-items: center; }
                .tag-pend { background:#fcefd0; color:#8a6200; font-size:11px; padding:2px 8px; border-radius:10px; font-weight:bold; }
                .tag-ok { background:#d8f0e0; color:#1f6b3d; font-size:11px; padding:2px 8px; border-radius:10px; font-weight:bold; }
            </style>
            <div class="top">
                <h2>${esEdicion ? 'Editando Picking: ' + esc(window.pickingData.doc) : 'Nuevo Picking'}</h2>
                <div>
                    <span class="bd" id="pick-status" style="margin-right:10px;">Esperando datos...</span>
                    ${!esEdicion ? `<button class="pr" onclick="document.getElementById('seccion-guardados').scrollIntoView({behavior: 'smooth'})">⬇️ Ver Pickings Activos</button>` : ''}
                </div>
            </div>

            ${cerrado ? `
            <div class="cd" style="border-left:4px solid #237a46;">
                <h3 style="color:#237a46;">🔒 Picking cerrado: Packing ${esc(cerrado.numPacking)} emitido</h3>
                <p class="mu">Emitido el ${new Date(cerrado.fecha).toLocaleDateString('es-PE')} · G/R: ${esc(cerrado.guia) || 'Pendiente'}.
                Los equipos ya fueron despachados, por eso este picking es solo de consulta. La G/R se registra desde el Packing List.</p>
            </div>` : ''}

            <div class="cd">
                <h3>Datos del Documento</h3>
                <div class="fg" style="margin-bottom: 15px;">
                    <div><label>N° de Picking *</label><input id="pick-doc" placeholder="Ej: PICK-001" style="width:100%" value="${esc(window.pickingData.doc)}" ${esEdicion ? 'disabled' : ''} onchange="window.actualizarPickingData('doc', this.value)"></div>
                    <div><label>Cliente *</label><input id="pick-cliente" placeholder="Nombre del cliente" style="width:100%" value="${esc(window.pickingData.cliente)}" ${cerrado ? 'disabled' : ''} onchange="window.actualizarPickingData('cliente', this.value)"></div>
                    <div><label>Orden de Compra</label><input id="pick-oc" placeholder="Ej: OC-7000081512" style="width:100%" value="${esc(window.pickingData.oc)}" ${cerrado ? 'disabled' : ''} onchange="window.actualizarPickingData('oc', this.value)"></div>
                    <div><label>Guía de Remisión (Opcional)</label><input id="pick-guia" placeholder="Ingrese G/R posterior" style="width:100%" value="${esc(window.pickingData.guia)}" ${cerrado ? 'disabled' : ''} onchange="window.actualizarPickingData('guia', this.value)"></div>
                </div>
            </div>

            ${!esEdicion ? `
            <div class="cd">
                <h3>Buscar Equipo en Almacén / Agregar Manual</h3>
                <div style="display:flex; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
                    <input id="pick-buscador" placeholder="Escriba el código o la serie..." style="flex:1; min-width:200px;">
                    <button class="pr" onclick="window.buscarEquipoPicking()">Buscar</button>
                    <button onclick="document.getElementById('form-manual').style.display = 'block'">+ Producto Manual</button>
                    <button onclick="document.getElementById('form-pendiente').style.display = 'block'">+ Pendiente (sin serie)</button>
                </div>

                <div id="form-manual" class="form-manual">
                    <h4 style="margin-top:0; color:#2a4d8f;">Agregar Producto Manual</h4>
                    <label>Código (opcional)</label>
                    <input id="man-codigo" placeholder="Ej: MPPT 100/30">
                    <label>Descripción del producto *</label>
                    <input id="man-desc" placeholder="Ej: CONTROLADOR DE CARGA SOLAR VICTRON 100/30">
                    
                    <label>¿Este producto lleva número de serie?</label>
                    <select id="man-tipo" onchange="document.getElementById('man-bloque-serie').style.display = this.value === 'serie' ? 'block' : 'none'; document.getElementById('man-bloque-cant').style.display = this.value === 'cantidad' ? 'block' : 'none';">
                        <option value="serie">SÍ lleva Serie (equipo individual)</option>
                        <option value="cantidad">NO lleva Serie (por cantidad y unidad de medida)</option>
                    </select>

                    <div id="man-bloque-serie">
                        <label>Números de Serie (uno por línea o separados por coma) *</label>
                        <textarea id="man-series" rows="3" placeholder="Ej: 163287&#10;163251&#10;163325"></textarea>
                        <small style="color:#666;">Puede pegar varias series a la vez; se creará una fila por cada serie.</small>
                    </div>

                    <div id="man-bloque-cant" style="display:none;">
                        <label>Cantidad</label>
                        <input id="man-cantidad" type="number" value="1" min="1">
                        <label>Unidad de medida</label>
                        <input id="man-und" placeholder="Ej: UND, MTS, PZA, KG, etc." value="UND">
                    </div>

                    <div style="text-align:right; margin-top: 10px;">
                        <button class="sm" onclick="document.getElementById('form-manual').style.display = 'none'">Cancelar</button>
                        <button class="sm pr" onclick="window.agregarManualDesdeFormulario()">Agregar a la Lista</button>
                    </div>
                </div>

                <div id="form-pendiente" class="form-manual">
                    <h4 style="margin-top:0; color:#8a6200;">Agregar equipo PENDIENTE (aún no disponible)</h4>
                    <p style="font-size:12px; color:#555; margin:0 0 6px;">No se reserva stock. Cuando llegue el producto podrá completar las series desde "Editar".</p>
                    <label>Código *</label>
                    <input id="pend-codigo" placeholder="Ej: LSG7GNSS-SXLH" onchange="window.autocompletarPendiente()">
                    <label>Descripción *</label>
                    <input id="pend-desc" placeholder="Se completa sola si el código existe en el catálogo">
                    <label>Cantidad pendiente</label>
                    <input id="pend-cantidad" type="number" value="1" min="1">
                    <div style="text-align:right; margin-top: 10px;">
                        <button class="sm" onclick="document.getElementById('form-pendiente').style.display = 'none'">Cancelar</button>
                        <button class="sm pr" onclick="window.agregarPendienteDesdeFormulario()">Agregar como Pendiente</button>
                    </div>
                </div>

                <div id="pick-resultados" style="max-height: 300px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);"></div>
            </div>
            ` : ''}

            <div class="cd">
                <h3>Equipos a Preparar</h3>
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción y Accesorios</th><th>Serie / Cantidad</th><th>Estado</th><th>Acciones</th></tr>
                    </thead>
                    <tbody id="pick-tabla"></tbody>
                </table>
            </div>

            <div class="cd" id="panel-acc" style="display:none; border-left:4px solid #2a4d8f;"></div>
            <div class="cd" id="panel-pend" style="display:none; border-left:4px solid #8a6200;"></div>

            <div style="text-align:right; margin-top: 20px; margin-bottom: 40px;">
                <button onclick="window.mostrarCatalogo()">Volver al Catálogo</button>
                <button class="pr" onclick="window.generarPDFPicking()">Previsualizar PDF</button>
                ${esEdicion ?
                    `<button class="pr" style="background:#b13a3a; border-color:#b13a3a;" onclick="window.anularPicking()">Anular Picking y Devolver Series</button>
                     <button class="pr" style="background:#237a46; border-color:#237a46;" onclick="window.actualizarPickingEnFirebase()">Actualizar Datos</button>`
                    :
                    `<button class="pr" style="background:#237a46; border-color:#237a46;" onclick="window.guardarPickingEnFirebase()">💾 Guardar y Reservar Series</button>`}
            </div>

            ${!esEdicion ? `
            <div class="cd" id="seccion-guardados" style="margin-top:30px; border-top: 4px solid #2a4d8f;">
                <h3>Pickings Activos</h3>
                <table>
                    <thead><tr><th>Documento</th><th>Cliente</th><th>OC</th><th>Guía</th><th>Equipos</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody id="lista-pickings"></tbody>
                </table>
            </div>

            <div class="cd" id="seccion-cerrados" style="margin-top:30px; border-top: 4px solid #237a46;">
                <h3>Pickings cerrados (Packing emitido)</h3>
                <p class="mu">Ya fueron despachados; solo de consulta. Se muestran los 15 más recientes.</p>
                <table>
                    <thead><tr><th>Documento</th><th>Cliente</th><th>OC</th><th>Guía</th><th>Packing</th><th>Acciones</th></tr></thead>
                    <tbody id="lista-cerrados"></tbody>
                </table>
            </div>
            ` : ''}
        `;

        if (!esEdicion) {
            document.getElementById('pick-buscador').addEventListener('keypress', function (e) {
                if (e.key === 'Enter') window.buscarEquipoPicking();
            });
            window.cargarListaPickings();
        }
        window.cargarCatalogoParaPicking();
        window.renderizarTablaPicking();
        if (cerrado) {
            document.querySelectorAll('[onclick="window.anularPicking()"], [onclick="window.actualizarPickingEnFirebase()"]').forEach(b => { b.style.display = 'none'; });
            const st = document.getElementById('pick-status');
            if (st) st.textContent = "Cerrado · solo lectura";
        }
    };

    window.actualizarPickingData = function(campo, valor) { window.pickingData[campo] = valor; };

    window.agregarManualDesdeFormulario = function() {
        const codigo = document.getElementById('man-codigo').value.trim() || "S/C";
        const desc = document.getElementById('man-desc').value.trim();
        const tipo = document.getElementById('man-tipo').value;

        if (!desc) return alert("La descripción es obligatoria.");

        if (tipo === 'serie') {
            const texto = document.getElementById('man-series').value;
            const series = [...new Set(texto.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean))];
            if (series.length === 0) return alert("Escriba al menos un número de serie.");

            series.forEach(serie => {
                if (window.pickingData.equipos.some(e => e.serie === serie)) return;
                window.pickingData.equipos.push({
                    codigo, serie, desc, esManual: true, tieneSerie: true, cantidad: 1, componentes: []
                });
            });
            document.getElementById('man-series').value = '';
        } else {
            const cantidad = parseInt(document.getElementById('man-cantidad').value) || 1;
            const unidad = document.getElementById('man-und').value.trim() || 'UND';
            const existente = window.pickingData.equipos.find(e => e.esManual && e.codigo === codigo && e.desc === desc && e.tieneSerie === false);
            if (existente) {
                existente.cantidad += cantidad;
                existente.unidad = unidad;
                recalcularComponentes(existente);
            } else {
                window.pickingData.equipos.push({
                    codigo, serie: 'S/N', desc, esManual: true, tieneSerie: false, unidad, cantidad: cantidad, componentes: []
                });
            }
        }

        document.getElementById('man-codigo').value = '';
        document.getElementById('man-desc').value = '';
        document.getElementById('man-cantidad').value = '1';
        document.getElementById('man-und').value = 'UND';
        document.getElementById('form-manual').style.display = 'none';
        window.renderizarTablaPicking();
    };

    window.autocompletarPendiente = function() {
        const cod = document.getElementById('pend-codigo').value.trim();
        const prod = buscarProdPorCodigo(cod);
        if (prod) {
            document.getElementById('pend-codigo').value = prod.codigo;
            document.getElementById('pend-desc').value = prod.descripcion || '';
        }
    };

    window.agregarPendiente = function(codigo, desc, cantidad) {
        const existente = window.pickingData.equipos.find(e => e.esPendiente && e.codigo === codigo);
        if (existente) {
            existente.cantidad += cantidad;
            recalcularComponentes(existente);
        } else {
            window.pickingData.equipos.push({
                codigo, serie: 'PENDIENTE', desc, esManual: false, esPendiente: true, cantidad, componentes: []
            });
        }
        window.renderizarTablaPicking();
    };

    window.agregarPendienteDesdeFormulario = function() {
        const codigo = document.getElementById('pend-codigo').value.trim();
        const desc = document.getElementById('pend-desc').value.trim();
        const cantidad = parseInt(document.getElementById('pend-cantidad').value) || 1;
        if (!codigo || !desc) return alert("Complete el código y la descripción.");
        window.agregarPendiente(codigo, desc, cantidad);
        document.getElementById('pend-codigo').value = '';
        document.getElementById('pend-desc').value = '';
        document.getElementById('pend-cantidad').value = '1';
        document.getElementById('form-pendiente').style.display = 'none';
    };

    window.agregarPendienteDesdeBusqueda = function(i) {
        const prod = (window._sinStock || [])[i];
        if (!prod) return;
        const cantidad = parseInt(prompt(`¿Cuántas unidades PENDIENTES de "${prod.descripcion}"?`, "1"));
        if (isNaN(cantidad) || cantidad <= 0) return;
        window.agregarPendiente(prod.codigo, prod.descripcion, cantidad);
    };

    window.abrirPendiente = function(index) {
        if (!window.catalogoPicking) return alert("Espere a que cargue el catálogo e intente de nuevo.");
        window.pendIndex = index;
        window.renderPanelPendiente();
        const p = document.getElementById('panel-pend');
        if (p) p.scrollIntoView({ behavior: 'smooth' });
    };

    window.cerrarPendiente = function() {
        window.pendIndex = null;
        window.renderPanelPendiente();
    };

    window.renderPanelPendiente = function() {
        const p = document.getElementById('panel-pend');
        if (!p) return;
        const e = window.pickingData.equipos[window.pendIndex];
        if (window.pendIndex === null || !e || !e.esPendiente) { p.style.display = 'none'; p.innerHTML = ''; return; }

        const prod = buscarProdPorCodigo(e.codigo);
        const tieneSeries = !!(prod && prod.series && Object.keys(prod.series).length > 0);
        p.style.display = 'block';

        if (tieneSeries) {
            const disp = Object.values(prod.series)
                .filter(s => s.estado === 'En almacén' && !window.pickingData.equipos.some(x => x.serie === s.serie))
                .map(s => s.serie);
            p.innerHTML = `
                <h3>Completar pendiente: ${esc(e.codigo)} <span class="tag-pend">faltan ${e.cantidad}</span></h3>
                <p class="mu">Series disponibles en almacén: ${disp.length ? esc(disp.slice(0, 40).join(', ')) + (disp.length > 40 ? '...' : '') : '<b>ninguna todavía</b>'}</p>
                <label>Escriba o pegue las series (una por línea o separadas por coma)</label>
                <textarea id="pend-series" rows="4" style="width:100%;" placeholder="Ej: 163287, 163251, 163325"></textarea>
                <div style="margin-top:10px; display:flex; gap:8px;">
                    <button class="pr" onclick="window.asignarSeriesPendiente()">Asignar series</button>
                    <button class="sm" onclick="window.cerrarPendiente()">Cerrar</button>
                </div>`;
        } else {
            p.innerHTML = `
                <h3>Completar pendiente: ${esc(e.codigo)} <span class="tag-pend">faltan ${e.cantidad}</span></h3>
                <p class="mu">${prod ? 'Este producto se maneja por cantidad (sin series).' : 'Este código no está en el catálogo.'}
                Si ya lo tiene disponible, márquelo como listo.</p>
                <div style="display:flex; gap:8px;">
                    <button class="pr" onclick="window.marcarPendienteDisponible()">Marcar como disponible</button>
                    <button class="sm" onclick="window.cerrarPendiente()">Cerrar</button>
                </div>`;
        }
    };

    window.asignarSeriesPendiente = function() {
        const e = window.pickingData.equipos[window.pendIndex];
        if (!e || !e.esPendiente) return;
        const prod = buscarProdPorCodigo(e.codigo);
        if (!prod || !prod.series) return;

        const texto = document.getElementById('pend-series').value;
        const lista = [...new Set(texto.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean))];
        if (lista.length === 0) return alert("Escriba al menos una serie.");
        if (lista.length > e.cantidad) return alert(`Solo faltan ${e.cantidad} series y escribió ${lista.length}.`);

        const validas = [], invalidas = [];
        lista.forEach(sn => {
            const entry = Object.values(prod.series).find(s => String(s.serie).toLowerCase() === sn.toLowerCase());
            if (!entry) invalidas.push(sn + ' (no existe en el catálogo)');
            else if (entry.estado !== 'En almacén') invalidas.push(sn + ' (' + entry.estado + ')');
            else if (window.pickingData.equipos.some(x => x.serie === entry.serie)) invalidas.push(sn + ' (ya está en el picking)');
            else validas.push(entry.serie);
        });

        if (validas.length > 0) {
            const uPend = e.cantidad;
            validas.forEach(serie => {
                const nuevo = {
                    codigo: e.codigo, serie, desc: e.desc, esManual: false, cantidad: 1,
                    componentes: (e.componentes || []).map(c => ({
                        codigo: c.codigo || '', desc: c.desc,
                        porEquipo: c.porEquipo || Math.max(1, Math.round((c.cantidad || 1) / uPend)),
                        cantidad: c.porEquipo || Math.max(1, Math.round((c.cantidad || 1) / uPend))
                    }))
                };
                window.pickingData.equipos.push(nuevo);
            });
            e.cantidad -= validas.length;
            if (e.cantidad <= 0) {
                window.pickingData.equipos.splice(window.pendIndex, 1);
                window.pendIndex = null;
                window.accIndex = null;
            } else {
                recalcularComponentes(e);
            }
        }
        if (invalidas.length > 0) alert("No se pudieron asignar:\n" + invalidas.join('\n'));
        window.renderizarTablaPicking();
    };

    window.marcarPendienteDisponible = function() {
        const e = window.pickingData.equipos[window.pendIndex];
        if (!e || !e.esPendiente) return;
        const prod = buscarProdPorCodigo(e.codigo);
        if (prod) {
            const stock = prod.stockGlobal || 0;
            if (stock < e.cantidad && !confirm(`El catálogo muestra ${stock} en stock y se necesitan ${e.cantidad}. ¿Marcar como disponible de todos modos?`)) return;
            e.esGlobal = true;
            e.serie = 'S/N (Global)';
        } else {
            e.esManual = true;
            e.serie = 'S/N';
        }
        e.esPendiente = false;
        window.pendIndex = null;
        window.renderizarTablaPicking();
    };

    window.cargarCatalogoParaPicking = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            window.catalogoPicking = snapshot.val() || {};
            const st = document.getElementById('pick-status');
            if (st) st.textContent = "Catálogo cargado";
        });
    };

    window.cargarListaPickings = function() {
        if (!db) return;
        Promise.all([db.ref('logistica_pickings').once('value'), cargarMapaPackings()]).then(([snapshot, mapa]) => {
            const data = snapshot.val() || {};
            const tbody = document.getElementById('lista-pickings');
            const tbodyC = document.getElementById('lista-cerrados');
            if (!tbody) return;

            const activos = [], cerrados = [];
            Object.keys(data).forEach(k => {
                const p = data[k];
                if (p.estado === 'Anulado') return;
                const pk = mapa[String(p.documento)];
                if (pk) {
                    cerrados.push({ p, pk });
                    if (p.estado === 'Activo') db.ref('logistica_pickings/' + k + '/estado').set('Despachado');
                } else if (p.estado === 'Activo') {
                    activos.push(p);
                } else if (p.estado === 'Despachado') {
                    cerrados.push({ p, pk: null });
                }
            });

            if (activos.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#888;">No hay pickings activos.</td></tr>';
            } else {
                tbody.innerHTML = activos.map(p => {
                    const eqs = Array.isArray(p.equipos) ? p.equipos : Object.values(p.equipos || {});
                    const pend = eqs.filter(e => e.esPendiente).reduce((s, e) => s + (e.cantidad || 1), 0);
                    const estado = pend > 0
                        ? `<span class="tag-pend">${pend} pendiente(s) de serie</span>`
                        : '<span style="color:#237a46; font-weight:bold;">Listo para Packing</span>';
                    return `
                    <tr>
                        <td><b>${esc(p.documento)}</b></td>
                        <td>${esc(p.cliente)}</td>
                        <td>${esc(p.oc) || '-'}</td>
                        <td>${p.guia ? esc(p.guia) : '<span style="color:#b13a3a">Pendiente</span>'}</td>
                        <td>${eqs.length} equipos</td>
                        <td>${estado}</td>
                        <td>
                            <button class="sm" onclick="window.editarPicking('${esc(p.documento)}')">Editar / Completar</button>
                            <button class="sm dg" onclick="window.anularPickingDesdeLista('${esc(p.documento)}')">Anular</button>
                        </td>
                    </tr>`;
                }).join('');
            }

            if (!tbodyC) return;
            cerrados.sort((a, b) => new Date((b.pk && b.pk.fecha) || b.p.fecha || 0) - new Date((a.pk && a.pk.fecha) || a.p.fecha || 0));
            if (cerrados.length === 0) {
                tbodyC.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#888;">Aún no hay pickings cerrados.</td></tr>';
                return;
            }
            tbodyC.innerHTML = cerrados.slice(0, 15).map(({ p, pk }) => {
                const guia = (pk && pk.guia) || p.guia;
                return `
                <tr>
                    <td><b>${esc(p.documento)}</b></td>
                    <td>${esc(p.cliente)}</td>
                    <td>${esc(p.oc) || '-'}</td>
                    <td>${guia ? esc(guia) : '<span style="color:#b13a3a">Pendiente</span>'}</td>
                    <td>${pk
                        ? `<span class="tag-ok">🔒 Packing ${esc(pk.numPacking)} emitido</span><div style="font-size:11px; color:#888; margin-top:2px;">${new Date(pk.fecha).toLocaleDateString('es-PE')}</div>`
                        : '<span class="tag-ok">🔒 Despachado</span>'}</td>
                    <td><button class="sm" onclick="window.editarPicking('${esc(p.documento)}')">Ver</button></td>
                </tr>`;
            }).join('');
        });
    };

    window.editarPicking = function(doc) {
        if (!db) return;
        Promise.all([
            db.ref('logistica_pickings/' + limpiarKey(doc)).once('value'),
            window.packingDePicking(doc)
        ]).then(([snap, pk]) => {
            const data = snap.val();
            if (!data) return alert("No se encontró el picking.");
            const eqs = Array.isArray(data.equipos) ? data.equipos : Object.values(data.equipos || {});
            window.pickingData = { doc: data.documento, cliente: data.cliente, oc: data.oc || '', guia: data.guia || '', equipos: eqs };
            window.pickingEditando = doc;
            window.pickingCerrado = pk;
            window.mostrarPicking();
        });
    };

    window.guardarPickingEnFirebase = function() {
        const doc = document.getElementById('pick-doc').value.trim();
        const cliente = document.getElementById('pick-cliente').value.trim();
        if (!doc || !cliente) return alert("Complete el N° de Picking y el Cliente.");
        if (window.pickingData.equipos.length === 0) return alert("Agregue al menos un equipo.");
        if (!db) return alert("No hay conexión con Firebase.");

        document.getElementById('pick-status').textContent = "Guardando...";
        const pickingId = limpiarKey(doc);
        const equipos = JSON.parse(JSON.stringify(window.pickingData.equipos));
        const pickingObj = {
            documento: doc, cliente: cliente,
            oc: document.getElementById('pick-oc').value.trim(),
            guia: document.getElementById('pick-guia').value.trim(),
            fecha: new Date().toISOString(), estado: 'Activo',
            equipos: equipos
        };
        const actualizaciones = {};
        actualizaciones[`logistica_pickings/${pickingId}`] = pickingObj;
        reservarSeries(equipos, 'Reservada', doc, actualizaciones);

        const hayPend = equipos.some(e => e.esPendiente);
        db.ref().update(actualizaciones).then(() => {
            alert(hayPend
                ? "¡Picking guardado! Las series disponibles fueron reservadas. Los equipos pendientes quedan a la espera (use Editar / Completar cuando lleguen)."
                : "¡Picking guardado! Las series han sido reservadas.");
            window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
            window.mostrarPicking();
        }).catch(err => alert("Error: " + err.message));
    };

    window.actualizarPickingEnFirebase = function() {
        if (!window.pickingEditando || !db) return;
        document.getElementById('pick-status').textContent = "Actualizando...";
        const doc = window.pickingEditando;
        const pickingId = limpiarKey(doc);
        const equipos = JSON.parse(JSON.stringify(window.pickingData.equipos));
        const act = {};
        act[`logistica_pickings/${pickingId}/guia`] = document.getElementById('pick-guia').value.trim();
        act[`logistica_pickings/${pickingId}/oc`] = document.getElementById('pick-oc').value.trim();
        act[`logistica_pickings/${pickingId}/cliente`] = document.getElementById('pick-cliente').value.trim();
        act[`logistica_pickings/${pickingId}/equipos`] = equipos;
        reservarSeries(equipos, 'Reservada', doc, act);

        db.ref().update(act).then(() => {
            alert("Picking actualizado con éxito.");
            window.pickingEditando = null;
            window.mostrarPicking();
        }).catch(err => alert("Error al actualizar: " + err.message));
    };

    const avisoCerrado = (doc, pk) => alert(`No se puede anular el Picking ${doc}: ya tiene el Packing ${pk.numPacking} emitido y sus equipos fueron despachados.`);

    window.anularPickingDesdeLista = function(doc) {
        window.packingDePicking(doc).then(pk => {
            if (pk) return avisoCerrado(doc, pk);
            if (!confirm(`¿Está seguro de anular el Picking ${doc}? Las series volverán a estar "En almacén".`)) return;
            window.ejecutarAnulacion(doc);
        });
    };
    window.anularPicking = function() {
        if (!window.pickingEditando) return;
        const doc = window.pickingEditando;
        window.packingDePicking(doc).then(pk => {
            if (pk) return avisoCerrado(doc, pk);
            if (!confirm(`¿Está seguro de anular el Picking ${doc}? Las series volverán a estar "En almacén".`)) return;
            window.ejecutarAnulacion(doc);
        });
    };

    window.ejecutarAnulacion = function(doc) {
        if (!db) return;
        const key = limpiarKey(doc);
        db.ref('logistica_pickings/' + key).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("Picking no encontrado.");
            const eqs = Array.isArray(data.equipos) ? data.equipos : Object.values(data.equipos || {});
            const act = {};
            reservarSeries(eqs, 'En almacén', null, act);
            act[`logistica_pickings/${key}/estado`] = 'Anulado';
            db.ref().update(act).then(() => {
                alert("Picking anulado. Las series han vuelto al almacén.");
                window.pickingEditando = null;
                window.mostrarPicking();
            }).catch(err => alert("Error al anular: " + err.message));
        });
    };

    window.buscarEquipoPicking = function() {
        const input = document.getElementById('pick-buscador');
        const divResultados = document.getElementById('pick-resultados');
        if (!input || !divResultados) return;
        const norm = s => String(s || '').toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const query = norm(input.value).trim();
        if (!query || !window.catalogoPicking) return;

        const resultados = [], sinStock = [];
        Object.values(window.catalogoPicking).forEach(prod => {
            const matchProd = norm(`${prod.codigo} ${prod.descripcion}`).includes(query);
            let hayDisponible = false;

            if (prod.series && Object.keys(prod.series).length > 0) {
                Object.values(prod.series).forEach(s => {
                    if ((matchProd || norm(s.serie).includes(query)) && s.estado === 'En almacén') {
                        hayDisponible = true;
                        const yaAgregado = window.pickingData.equipos.some(e => e.serie === s.serie);
                        if (!yaAgregado) resultados.push({ tipo: 'serie', prod, s });
                    }
                });
            } else if (prod.stockGlobal && prod.stockGlobal > 0) {
                if (matchProd) { hayDisponible = true; resultados.push({ tipo: 'global', prod }); }
            }
            if (matchProd && !hayDisponible) sinStock.push(prod);
        });

        window._resBusqueda = resultados;
        window._sinStock = sinStock;

        let html = window._resBusqueda.map((r, i) => {
            if (r.tipo === 'serie') {
                return `
                    <div class="pick-resultado-item">
                        <div class="pick-resultado-text">
                            <span class="pick-resultado-code">${esc(r.prod.codigo)}</span> - ${esc(r.prod.descripcion)} <br>
                            <span class="pick-resultado-serie">Serie: ${esc(r.s.serie)}</span>
                        </div>
                        <button class="sm pr" onclick="window.agregarResultado(${i})">+ Agregar</button>
                    </div>`;
            }
            return `
                <div class="pick-resultado-item">
                    <div class="pick-resultado-text">
                        <span class="pick-resultado-code">${esc(r.prod.codigo)}</span> - ${esc(r.prod.descripcion)} <br>
                        <span class="pick-resultado-serie">Stock Global: ${esc(r.prod.stockGlobal)} ${esc(r.prod.unidad)}</span>
                    </div>
                    <button class="sm pr" onclick="window.agregarResultado(${i})">+ Cantidad</button>
                </div>`;
        }).join('');

        if (window._sinStock.length > 0) {
            html += `<div style="margin-top:10px; padding-top:8px; border-top:1px dashed #ccc; color:#8a6200; font-weight:bold; font-size:12px;">Sin stock disponible (puede agregarlos como pendientes):</div>`;
            html += window._sinStock.map((p, i) => `
                <div class="pick-resultado-item">
                    <div class="pick-resultado-text"><span class="pick-resultado-code">${esc(p.codigo)}</span> - ${esc(p.descripcion)}</div>
                    <button class="sm" onclick="window.agregarPendienteDesdeBusqueda(${i})">+ Pendiente</button>
                </div>`).join('');
        }
        if (!html) html = '<div style="color:#b13a3a; font-weight:bold;">No hay equipos disponibles o ya están en la lista.</div>';

        divResultados.style.display = 'block';
        divResultados.innerHTML = html;
    };

    window.agregarResultado = function(i) {
        const r = (window._resBusqueda || [])[i];
        if (!r) return;
        if (r.tipo === 'serie') window.agregarAlPicking(r.prod.codigo, r.s.serie, r.prod.descripcion);
        else window.agregarStockGlobalAlPicking(r.prod.codigo, r.prod.descripcion, r.prod.stockGlobal);
    };

    window.agregarStockGlobalAlPicking = function(codigo, desc, maxStock) {
        const cantidad = parseInt(prompt(`¿Cuántas unidades de "${desc}" desea agregar? (Máximo: ${maxStock})`, "1"));
        if (isNaN(cantidad) || cantidad <= 0) return;
        if (cantidad > maxStock) return alert("No hay suficiente stock disponible.");

        const itemExistente = window.pickingData.equipos.find(e => e.codigo === codigo && e.esGlobal);
        if (itemExistente) {
            itemExistente.cantidad += cantidad;
            recalcularComponentes(itemExistente);
        } else {
            window.pickingData.equipos.push({
                codigo: codigo, serie: "S/N (Global)", desc: desc, esManual: false,
                esGlobal: true, cantidad: cantidad, componentes: []
            });
        }
        window.renderizarTablaPicking();
        window.buscarEquipoPicking();
    };

    window.agregarAlPicking = function(codigo, serie, desc) {
        if (window.pickingData.equipos.some(e => e.serie === serie)) return;
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: false, cantidad: 1, componentes: [] });
        window.renderizarTablaPicking();
        window.buscarEquipoPicking();
    };

    window.quitarDelPicking = function(index) {
        const e = window.pickingData.equipos[index];
        if (!e) return;
        if (window.pickingEditando !== null && !e.esPendiente) return;
        window.pickingData.equipos.splice(index, 1);
        window.accIndex = null;
        window.pendIndex = null;
        window.renderizarTablaPicking();
        window.buscarEquipoPicking();
    };

    window.renderizarTablaPicking = function() {
        const tabla = document.getElementById('pick-tabla');
        if (!tabla) return;
        if (window.pickingData.equipos.length === 0) {
            tabla.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#888;">Aún no hay equipos agregados.</td></tr>';
            window.renderPanelAcc();
            window.renderPanelPendiente();
            return;
        }
        const editando = window.pickingEditando !== null;
        tabla.innerHTML = window.pickingData.equipos.map((e, index) => {
            let compsHtml = '';
            if (e.componentes && e.componentes.length > 0) {
                const u = unidadesFila(e);
                compsHtml = e.componentes.map(c => `
                    <div class="componente-row">
                        <div>↳ <b>${c.porEquipo || c.cantidad}×</b> ${c.codigo ? esc(c.codigo) + ' - ' : ''}${esc(c.desc)}
                        ${u > 1 ? `<span style="opacity:.7;">(total ${c.cantidad})</span>` : ''}</div>
                    </div>
                `).join('');
            }

            let serieDisplay;
            if (e.esPendiente) serieDisplay = `<b style="color:#b8860b;">PENDIENTE · ${e.cantidad} ${esc(e.unidad || 'UND')}</b>`;
            else if (esPorCantidad(e)) serieDisplay = `<b style="color:#237a46;">${e.cantidad || 1} ${esc(e.unidad || 'UND')}</b>`;
            else serieDisplay = esc(e.serie);

            const estado = e.esPendiente
                ? '<span class="tag-pend">Pendiente</span>'
                : '<span class="tag" data-s="En stock">En almacén</span>';
            const puedeQuitar = !editando || e.esPendiente;

            return `
                <tr>
                    <td><b>${esc(e.codigo)}</b></td>
                    <td>
                        ${esc(e.desc)} ${e.esManual ? '<span class="bd" style="background:#fcefd0; color:#8a6200; font-size:10px;">Manual</span>' : ''}
                        <button class="sm" style="margin-left:5px; padding:0 5px;" onclick="window.editarDescripcionItem(${index})">✎</button>
                        ${compsHtml}
                    </td>
                    <td>${serieDisplay}</td>
                    <td>${estado}</td>
                    <td>
                        <button class="sm" onclick="window.abrirPanelAcc(${index})">+ Acc.</button>
                        ${e.esPendiente ? `<button class="sm pr" onclick="window.abrirPendiente(${index})">Completar</button>` : ''}
                        ${puedeQuitar ? `<button class="sm dg" onclick="window.quitarDelPicking(${index})">Quitar</button>` : ''}
                    </td>
                </tr>
            `;
        }).join('');
        if (window.pickingEditando !== null && window.pickingCerrado) {
            tabla.querySelectorAll('button').forEach(b => b.remove());
        }
        window.renderPanelAcc();
        window.renderPanelPendiente();
    };

    window.editarDescripcionItem = function(index) {
        const item = window.pickingData.equipos[index];
        if (!item) return;
        const nuevaDesc = prompt("Edite la descripción para este documento:", item.desc);
        if (nuevaDesc !== null && nuevaDesc.trim() !== "") {
            item.desc = nuevaDesc.trim();
            window.renderizarTablaPicking();
        }
    };

    window.abrirPanelAcc = function(index) {
        window.accIndex = index;
        window.renderPanelAcc();
        const p = document.getElementById('panel-acc');
        if (p) p.scrollIntoView({ behavior: 'smooth' });
    };

    window.cerrarPanelAcc = function() {
        window.accIndex = null;
        window.renderPanelAcc();
    };

    window.renderPanelAcc = function() {
        const p = document.getElementById('panel-acc');
        if (!p) return;
        const e = window.pickingData.equipos[window.accIndex];
        if (window.accIndex === null || !e) { p.style.display = 'none'; p.innerHTML = ''; return; }

        const mismos = window.pickingData.equipos.filter(x => x.codigo === e.codigo).length;
        const lista = (e.componentes && e.componentes.length > 0)
            ? e.componentes.map((c, i) => `
                <div class="componente-row">
                    <div>↳ <b>${c.porEquipo || c.cantidad}×</b> ${c.codigo ? esc(c.codigo) + ' - ' : ''}${esc(c.desc)} <span style="opacity:.7;">por equipo</span></div>
                    <button class="sm dg" onclick="window.quitarComponente(${window.accIndex}, ${i})">Quitar</button>
                </div>`).join('')
            : '<p class="mu">Este equipo aún no tiene accesorios.</p>';

        p.style.display = 'block';
        p.innerHTML = `
            <h3>Accesorios de ${esc(e.codigo)} - ${esc(e.desc)}</h3>
            <p class="mu">Los accesorios viajan con el equipo: se imprimen debajo de él en el Picking y en el Packing, y se mueven con él al asignarlo a un bulto.</p>
            ${lista}
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; align-items:flex-end;">
                <div><label>Cant. por equipo</label><input id="acc-cant" type="number" min="1" value="1" style="width:110px;"></div>
                <div style="flex:1; min-width:220px;"><label>Descripción *</label><input id="acc-desc" placeholder="Ej: Pila alcalina AA" style="width:100%;"></div>
                <div><label>Código (opcional)</label><input id="acc-cod" placeholder="Ej: PIL-AA" style="width:140px;"></div>
                <button class="pr" onclick="window.agregarAccesorio()">+ Agregar</button>
            </div>
            <label style="display:flex; gap:8px; align-items:center; margin-top:10px;">
                <input type="checkbox" id="acc-todos" ${mismos > 1 ? 'checked' : ''}>
                Aplicar a los ${mismos} equipos con código ${esc(e.codigo)}
            </label>
            <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
                <button class="sm" onclick="window.guardarKit()">Guardar como kit</button>
                <button class="sm" onclick="window.cargarKit()">Cargar kit guardado</button>
                <button class="sm" onclick="window.cerrarPanelAcc()">Cerrar</button>
            </div>`;
    };

    const destinosAcc = (e) => {
        const chk = document.getElementById('acc-todos');
        return (chk && chk.checked) ? window.pickingData.equipos.filter(x => x.codigo === e.codigo) : [e];
    };

    window.agregarAccesorio = function() {
        const e = window.pickingData.equipos[window.accIndex];
        if (!e) return;
        const desc = document.getElementById('acc-desc').value.trim();
        if (!desc) return alert("Escriba la descripción del accesorio.");
        const porEquipo = Math.max(1, parseInt(document.getElementById('acc-cant').value) || 1);
        const codigo = document.getElementById('acc-cod').value.trim();

        destinosAcc(e).forEach(x => {
            if (!x.componentes) x.componentes = [];
            const existente = x.componentes.find(c => (c.codigo || '') === codigo && c.desc === desc);
            if (existente) existente.porEquipo = porEquipo;
            else x.componentes.push({ codigo, desc, cantidad: porEquipo, porEquipo });
            recalcularComponentes(x);
        });
        window.renderizarTablaPicking();
    };

    window.quitarComponente = function(indexItem, indexComp) {
        const item = window.pickingData.equipos[indexItem];
        if (!item || !item.componentes || !item.componentes[indexComp]) return;
        const c = item.componentes[indexComp];
        destinosAcc(item).forEach(x => {
            x.componentes = (x.componentes || []).filter(k => !((k.codigo || '') === (c.codigo || '') && k.desc === c.desc));
        });
        window.renderizarTablaPicking();
    };

    window.guardarKit = function() {
        const e = window.pickingData.equipos[window.accIndex];
        if (!e || !db) return;
        if (!e.componentes || e.componentes.length === 0) return alert("Primero agregue accesorios a este equipo.");
        const kit = e.componentes.map(c => ({ codigo: c.codigo || '', desc: c.desc, porEquipo: c.porEquipo || c.cantidad }));
        db.ref('logistica_kits/' + limpiarKey(e.codigo)).set({
            codigo: e.codigo, accesorios: kit, actualizado: new Date().toISOString()
        }).then(() => alert("Kit guardado para " + e.codigo + ". Podrá cargarlo en futuros pickings."))
          .catch(err => alert("Error: " + err.message));
    };

    window.cargarKit = function() {
        const e = window.pickingData.equipos[window.accIndex];
        if (!e || !db) return;
        db.ref('logistica_kits/' + limpiarKey(e.codigo)).once('value').then(snap => {
            const k = snap.val();
            if (!k || !k.accesorios) return alert("No hay un kit guardado para " + e.codigo + ".");
            const lista = Array.isArray(k.accesorios) ? k.accesorios : Object.values(k.accesorios);
            destinosAcc(e).forEach(x => {
                x.componentes = lista.map(a => ({ codigo: a.codigo || '', desc: a.desc, cantidad: a.porEquipo, porEquipo: a.porEquipo }));
                recalcularComponentes(x);
            });
            window.renderizarTablaPicking();
        }).catch(err => alert("Error: " + err.message));
    };

    // ---------- PDF Picking ----------
    function agruparEquipos(equipos) {
        const grupos = {};
        equipos.forEach(e => {
            const clave = `${e.codigo}||${e.desc}`;
            const g = grupos[clave] || (grupos[clave] = { codigo: e.codigo, desc: e.desc, series: [], cantidadStock: 0, cantidadPend: 0, unidad: e.unidad || 'UND', accs: {} });
            const u = unidadesFila(e);
            if (e.esPendiente) g.cantidadPend += u;
            else if (esPorCantidad(e)) g.cantidadStock += u;
            else g.series.push(e.serie);
            (e.componentes || []).forEach(c => {
                const k = (c.codigo || '') + '|' + c.desc;
                if (!g.accs[k]) g.accs[k] = { codigo: c.codigo || '', desc: c.desc, total: 0, unidades: 0 };
                g.accs[k].total += c.cantidad;
                g.accs[k].unidades += u;
            });
        });
        return Object.values(grupos);
    }

    function htmlAccesorios(g) {
        const lista = Object.values(g.accs);
        if (lista.length === 0) return '';
        return '<div class="acc-box"><div class="acc-title">Accesorios incluidos con cada equipo</div>' +
            lista.map(a => {
                const por = a.total / a.unidades;
                const entero = Number.isInteger(por);
                return `<div class="acc-item"><b>${entero ? por : a.total} ×</b> ${a.codigo ? esc(a.codigo) + ' - ' : ''}${esc(a.desc)}` +
                    `${entero && a.unidades > 1 ? ` <span class="acc-tot">(total ${a.total})</span>` : ''}</div>`;
            }).join('') + '</div>';
    }

    window.generarPDFPicking = function() {
        if (window.pickingData.equipos.length === 0) return alert("No hay equipos.");

        const grupos = agruparEquipos(window.pickingData.equipos);
        const totalPend = grupos.reduce((s, g) => s + g.cantidadPend, 0);

        const filas = grupos.map(g => {
            // Solo se muestran series reales o pendientes; si es por cantidad la celda queda vacía
            const partes = [];
            if (g.series.length) partes.push(g.series.map(esc).join(', '));
            if (g.cantidadPend) partes.push(`<b style="color:#b13a3a">PENDIENTE: ${g.cantidadPend} ${esc(g.unidad)}</b>`);
            const cant = g.series.length + g.cantidadStock + g.cantidadPend;
            return `
                <tr>
                    <td><b>${esc(g.codigo)}</b></td>
                    <td>${cant}</td>
                    <td><span class="desc">${esc(g.desc)}</span>${htmlAccesorios(g)}</td>
                    <td style="word-break: break-all;">${partes.join('<br>')}</td>
                </tr>`;
        }).join('');

        const ventana = window.open('', '_blank');
        ventana.document.write(`
            <html><head><meta charset="utf-8"><title>Picking ${esc(window.pickingData.doc)}</title>
            <style>
                @page { size: A4 portrait; margin: 10mm; }
                body { font-family: Arial; padding: 10px; font-size: 11px; }
                .header { border-bottom: 2px solid #12203b; padding-bottom: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
                .header h1 { margin: 0; font-size: 18px; color: #12203b; }
                .alerta { background:#fdeaea; border:1px solid #b13a3a; color:#b13a3a; font-weight:bold; padding:6px 10px; margin-bottom:10px; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th { background: #12203b; color: white; padding: 8px; text-align: left; font-size: 10px; }
                td { padding: 8px; border-bottom: 1px solid #ddd; vertical-align: top; }
                .desc { font-size: 12px; }
                .acc-box { margin-top: 8px; padding: 6px 10px; background: #f3f6fb; border-left: 3px solid #2a4d8f; }
                .acc-title { font-size: 10px; font-weight: bold; color: #2a4d8f; text-transform: uppercase; margin-bottom: 4px; }
                .acc-item { font-size: 13px; margin: 3px 0; }
                .acc-tot { color: #666; font-size: 11px; }
                .footer { position: fixed; bottom: 10px; right: 10px; font-size: 9px; color: #999; }
            </style></head>
            <body>
                <div class="header">
                    <div>
                        <h1>PICKING LIST</h1>
                        <div>Geosinergia Servicios de Ingeniería Perú S.A.C.</div>
                    </div>
                    <div style="text-align:right">
                        <b>Doc:</b> ${esc(window.pickingData.doc)}<br>
                        <b>Fecha:</b> ${new Date().toLocaleDateString('es-PE')}<br>
                        <b>G/R:</b> ${esc(window.pickingData.guia) || 'Pendiente'}
                    </div>
                </div>
                ${totalPend > 0 ? `<div class="alerta">PICKING CON ${totalPend} EQUIPO(S) PENDIENTE(S) DE SERIE</div>` : ''}
                <div><b>Cliente:</b> ${esc(window.pickingData.cliente)} | <b>OC:</b> ${esc(window.pickingData.oc)}</div>

                <table>
                    <thead><tr><th width="16%">Código</th><th width="7%">Cant.</th><th>Descripción y Accesorios</th><th width="26%">Nro. de Serie</th></tr></thead>
                    <tbody>${filas}</tbody>
                </table>

                <div style="margin-top:60px; display:flex; justify-content:space-between;">
                    <div style="border-top:1px solid #333; width:200px; text-align:center; padding-top:5px;">Preparado por</div>
                    <div style="border-top:1px solid #333; width:200px; text-align:center; padding-top:5px;">Revisado por</div>
                </div>
                <div class="footer">Elaborado por SIGAL ERP - KIAT</div>
                <script>window.onload = function() { window.print(); }<\/script>
            </body></html>`);
        ventana.document.close();
        };
    
            // Recibe los componentes de un kit comercial y los agrega desglosados al Picking actual
        window.recibirKitEnPicking = function(items, nombreKit) {
        if (!window.pickingData || !Array.isArray(window.pickingData.equipos)) {
            window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
        }
        if (!confirm(`Se agregarán ${items.length} componentes del kit "${nombreKit}" de forma desglosada al Picking. ¿Continuar?`)) return;

        items.forEach(it => {
            const codigo = it.codigo || 'S/C';
            const desc = it.desc || codigo;
            const cantidad = Number(it.cantidad) || 1;
            const unidad = it.unidad || 'UND';
            const existente = window.pickingData.equipos.find(e => e.esManual && e.tieneSerie === false && e.codigo === codigo && e.desc === desc);
            if (existente) {
                existente.cantidad += cantidad;
                existente.unidad = unidad;
                recalcularComponentes(existente);
            } else {
                window.pickingData.equipos.push({
                    codigo, serie: 'S/N', desc, esManual: true,
                    tieneSerie: false, unidad, cantidad, componentes: []
                });
            }
        });

        if (typeof window.mostrarPicking === 'function') {
            window.pickingEditando = window.pickingEditando || null;
            window.mostrarPicking();
            setTimeout(() => {
                window.renderizarTablaPicking();
                const app = document.getElementById('app');
                if (app) app.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        }
    };
})();
