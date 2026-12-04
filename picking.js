/* Módulo de Logística - Picking Completo con Tabler Icons */
(function() {
    window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
    window.pickingEditando = null;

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

        app.innerHTML = `
            <style>
                .pick-resultado-item { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #ddd; padding:8px 0; }
                .pick-resultado-item:hover { background-color: #f0f4f8; }
                .pick-resultado-text { color: #1b2433; }
                .pick-resultado-code { color: #2a4d8f; font-weight: bold; }
                .pick-resultado-serie { color: #237a46; font-weight: bold; }
                .form-manual { background: #f9f9f9; border: 1px solid #ddd; padding: 15px; border-radius: 8px; margin-top: 10px; display: none; }
                .form-manual input { width: 100%; margin-bottom: 10px; }
            </style>
            <div class="top">
                <h2>${esEdicion ? 'Editando Picking: ' + window.pickingData.doc : 'Nuevo Picking'}</h2>
                <div>
                    <span class="bd" id="pick-status" style="margin-right:10px;">Esperando datos...</span>
                    ${!esEdicion ? `<button class="pr" onclick="document.getElementById('seccion-guardados').scrollIntoView({behavior: 'smooth'})">⬇️ Ver Pickings Activos</button>` : ''}
                </div>
            </div>
            
            <div class="cd">
                <h3>Datos del Documento</h3>
                <div class="fg" style="margin-bottom: 15px;">
                    <div><label>N° de Picking *</label><input id="pick-doc" placeholder="Ej: PICK-001" style="width:100%" value="${window.pickingData.doc}" ${esEdicion ? 'disabled' : ''} onchange="window.actualizarPickingData('doc', this.value)"></div>
                    <div><label>Cliente *</label><input id="pick-cliente" placeholder="Nombre del cliente" style="width:100%" value="${window.pickingData.cliente}" onchange="window.actualizarPickingData('cliente', this.value)"></div>
                    <div><label>Orden de Compra</label><input id="pick-oc" placeholder="Ej: OC-7000081512" style="width:100%" value="${window.pickingData.oc}" onchange="window.actualizarPickingData('oc', this.value)"></div>
                    <div><label>Guía de Remisión (Opcional)</label><input id="pick-guia" placeholder="Ingrese G/R posterior" style="width:100%" value="${window.pickingData.guia}" onchange="window.actualizarPickingData('guia', this.value)"></div>
                </div>
            </div>

            ${!esEdicion ? `
            <div class="cd">
                <h3>Buscar Equipo en Almacén</h3>
                <div style="display:flex; gap:10px; margin-bottom:10px;">
                    <input id="pick-buscador" placeholder="Escriba el código o la serie..." style="flex:1;">
                    <button class="pr" onclick="window.buscarEquipoPicking()">Buscar</button>
                    <button onclick="document.getElementById('form-manual').style.display = 'block'">+ Producto Manual</button>
                </div>
                
                <div id="form-manual" class="form-manual">
                    <h4 style="margin-top:0; color:#2a4d8f;">Agregar Producto Manual</h4>
                    <input id="man-codigo" placeholder="Código (opcional)">
                    <input id="man-desc" placeholder="Descripción del producto">
                    <input id="man-serie" placeholder="Número de Serie">
                    <div style="text-align:right;">
                        <button class="sm" onclick="document.getElementById('form-manual').style.display = 'none'">Cancelar</button>
                        <button class="sm pr" onclick="window.agregarManualDesdeFormulario()">Agregar a la Lista</button>
                    </div>
                </div>

                <div id="pick-resultados" style="max-height: 250px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);"></div>
            </div>
            ` : ''}

            <div class="cd">
                <h3>Equipos a Preparar</h3>
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción</th><th>Serie</th><th>Estado</th><th>Acciones</th></tr>
                    </thead>
                    <tbody id="pick-tabla"></tbody>
                </table>
            </div>
            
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
                    <thead><tr><th>Documento</th><th>Cliente</th><th>OC</th><th>Guía</th><th>Equipos</th><th>Acciones</th></tr></thead>
                    <tbody id="lista-pickings"></tbody>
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
    };

    window.agregarManualDesdeFormulario = function() {
        const codigo = document.getElementById('man-codigo').value.trim() || "S/C";
        const desc = document.getElementById('man-desc').value.trim();
        const serie = document.getElementById('man-serie').value.trim() || "S/N";
        if (!desc) return alert("La descripción es obligatoria.");
        if (window.pickingData.equipos.some(e => e.serie === serie && serie !== "S/N" && serie !== "MANUAL")) return alert("Esa serie ya está en la lista.");
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: true });
        document.getElementById('man-codigo').value = '';
        document.getElementById('man-desc').value = '';
        document.getElementById('man-serie').value = '';
        document.getElementById('form-manual').style.display = 'none';
        window.renderizarTablaPicking();
    };

    window.actualizarPickingData = function(campo, valor) { window.pickingData[campo] = valor; };

    window.cargarCatalogoParaPicking = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            window.catalogoPicking = snapshot.val() || {};
            document.getElementById('pick-status').textContent = "Catálogo cargado";
        });
    };

    window.cargarListaPickings = function() {
        if (!db) return;
        db.ref('logistica_pickings').once('value').then(snapshot => {
            const data = snapshot.val() || {};
            const tbody = document.getElementById('lista-pickings');
            const items = Object.keys(data).map(k => data[k]).filter(p => p.estado !== 'Anulado');
            if (items.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#888;">No hay pickings activos.</td></tr>';
                return;
            }
            tbody.innerHTML = items.map(p => `
                <tr>
                    <td><b>${p.documento}</b></td>
                    <td>${p.cliente}</td>
                    <td>${p.oc || '-'}</td>
                    <td>${p.guia || '<span style="color:#b13a3a">Pendiente</span>'}</td>
                    <td>${p.equipos.length} equipos</td>
                    <td>
                        <button class="sm" onclick="window.editarPicking('${p.documento}')">Editar / Poner G/R</button>
                        <button class="sm dg" onclick="window.anularPickingDesdeLista('${p.documento}')">Anular</button>
                    </td>
                </tr>
            `).join('');
        });
    };

    window.editarPicking = function(doc) {
        if (!db) return;
        db.ref('logistica_pickings/' + doc).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el picking.");
            window.pickingData = { doc: data.documento, cliente: data.cliente, oc: data.oc || '', guia: data.guia || '', equipos: data.equipos };
            window.pickingEditando = doc;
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
        const pickingId = doc.replace(/[.#$\/\[\]]/g, '_');
        const pickingObj = {
            documento: doc, cliente: cliente,
            oc: document.getElementById('pick-oc').value.trim(),
            guia: document.getElementById('pick-guia').value.trim(),
            fecha: new Date().toISOString(), estado: 'Activo',
            equipos: window.pickingData.equipos
        };
        const actualizaciones = {};
        actualizaciones[`logistica_pickings/${pickingId}`] = pickingObj;
        window.pickingData.equipos.forEach(e => {
            if (e.esManual) return;
            let prodKey = null;
            for (const key in window.catalogoPicking) {
                if (window.catalogoPicking[key].codigo === e.codigo) { prodKey = key; break; }
            }
            if (prodKey) {
                let serieKey = e.serie.replace(/[.#$\/\[\]]/g, '_');
                actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/estado`] = 'Reservada';
                actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/documentoReserva`] = doc;
            }
        });
        db.ref().update(actualizaciones).then(() => {
            alert("¡Picking guardado! Las series han sido reservadas.");
            window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
            window.mostrarPicking();
        }).catch(err => alert("Error: " + err.message));
    };

    window.actualizarPickingEnFirebase = function() {
        if (!window.pickingEditando) return;
        document.getElementById('pick-status').textContent = "Actualizando...";
        const pickingId = window.pickingEditando.replace(/[.#$\/\[\]]/g, '_');
        db.ref('logistica_pickings/' + pickingId).update({
            guia: document.getElementById('pick-guia').value.trim(),
            oc: document.getElementById('pick-oc').value.trim()
        }).then(() => {
            alert("Documento actualizado con éxito.");
            window.pickingEditando = null;
            window.mostrarPicking();
        }).catch(err => alert("Error al actualizar: " + err.message));
    };

    window.anularPickingDesdeLista = function(doc) {
        if (!confirm(`¿Está seguro de anular el Picking ${doc}? Las series volverán a estar "En almacén".`)) return;
        window.ejecutarAnulacion(doc);
    };
    window.anularPicking = function() {
        if (!window.pickingEditando) return;
        if (!confirm(`¿Está seguro de anular el Picking ${window.pickingEditando}? Las series volverán a estar "En almacén".`)) return;
        window.ejecutarAnulacion(window.pickingEditando);
    };

    window.ejecutarAnulacion = function(doc) {
        if (!db) return;
        db.ref('logistica_pickings/' + doc).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("Picking no encontrado.");
            const actualizaciones = {};
            data.equipos.forEach(e => {
                if (e.esManual) return;
                let prodKey = null;
                for (const key in window.catalogoPicking) {
                    if (window.catalogoPicking[key].codigo === e.codigo) { prodKey = key; break; }
                }
                if (prodKey) {
                    let serieKey = e.serie.replace(/[.#$\/\[\]]/g, '_');
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/estado`] = 'En almacén';
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/documentoReserva`] = null;
                }
            });
            actualizaciones[`logistica_pickings/${doc}/estado`] = 'Anulado';
            db.ref().update(actualizaciones).then(() => {
                alert("Picking anulado. Las series han vuelto al almacén.");
                window.pickingEditando = null;
                window.mostrarPicking();
            }).catch(err => alert("Error al anular: " + err.message));
        });
    };

    window.buscarEquipoPicking = function() {
        const query = document.getElementById('pick-buscador').value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const divResultados = document.getElementById('pick-resultados');
        if (!query || !window.catalogoPicking) return;
        let resultados = [];
        Object.values(window.catalogoPicking).forEach(prod => {
            const matchProd = `${prod.codigo} ${prod.descripcion}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(query);
            if (prod.series) {
                Object.values(prod.series).forEach(s => {
                    const yaAgregado = window.pickingData.equipos.some(e => e.serie === s.serie);
                    if ((matchProd || s.serie.toLowerCase().includes(query)) && s.estado === 'En almacén' && !yaAgregado) {
                        resultados.push({ prod, s });
                    }
                });
            }
        });
        divResultados.style.display = 'block';
        if (resultados.length === 0) {
            divResultados.innerHTML = '<div style="color:#b13a3a; font-weight:bold;">No hay equipos disponibles o ya están en la lista.</div>';
        } else {
            divResultados.innerHTML = resultados.slice(0, 20).map(r => `
                <div class="pick-resultado-item">
                    <div class="pick-resultado-text">
                        <span class="pick-resultado-code">${r.prod.codigo}</span> - ${r.prod.descripcion} <br>
                        <span class="pick-resultado-serie">Serie: ${r.s.serie}</span>
                    </div>
                    <button class="sm pr" onclick="window.agregarAlPicking('${r.prod.codigo}', '${r.s.serie}', '${r.prod.descripcion}')">+ Agregar</button>
                </div>
            `).join('');
        }
    };

    window.agregarAlPicking = function(codigo, serie, desc) {
        if (window.pickingData.equipos.some(e => e.serie === serie)) return;
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: false });
        window.renderizarTablaPicking();
        window.buscarEquipoPicking(); 
    };
    window.quitarDelPicking = function(serie) {
        window.pickingData.equipos = window.pickingData.equipos.filter(e => e.serie !== serie);
        window.renderizarTablaPicking();
        window.buscarEquipoPicking();
    };

    window.renderizarTablaPicking = function() {
        const tabla = document.getElementById('pick-tabla');
        if (!tabla) return;
        if (window.pickingData.equipos.length === 0) {
            tabla.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#888;">Aún no hay equipos agregados.</td></tr>';
            return;
        }
        tabla.innerHTML = window.pickingData.equipos.map(e => `
            <tr>
                <td><b>${e.codigo}</b></td>
                <td>${e.desc} ${e.esManual ? '<span class="bd" style="background:#fcefd0; color:#8a6200; font-size:10px;">Manual</span>' : ''}</td>
                <td>${e.serie}</td>
                <td><span class="tag" data-s="En stock">En almacén</span></td>
                <td>${window.pickingEditando ? '' : `<button class="sm dg" onclick="window.quitarDelPicking('${e.serie}')">Quitar</button>`}</td>
            </tr>
        `).join('');
    };
        window.generarPDFPicking = function() {
        if (window.pickingData.equipos.length === 0) return alert("No hay equipos.");
        const num = window.pickingData.doc || 'BORRADOR';
        const cliente = window.pickingData.cliente || '-';
        const oc = window.pickingData.oc || '-';
        const guia = window.pickingData.guia || '-';

        const ventana = window.open('', '_blank');
        ventana.document.write(`
            <html>
            <head>
                <title>Picking ${num}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 20px; color: #333; font-size: 11px; }
                    .header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
                    .header-top img { height: 50px; }
                    .header-top .titulo { font-size: 18px; font-weight: bold; text-align: right; line-height: 1.2; }
                    .header-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
                    .header-table th, .header-table td { border: 1px solid #333; padding: 4px 6px; vertical-align: top; }
                    .header-table th { background: #f0f0f0; text-align: left; font-weight: bold; font-size: 10px; }
                    .tabla-datos { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
                    .tabla-datos th, .tabla-datos td { border: 1px solid #333; padding: 4px 6px; text-align: left; font-size: 10px; }
                    .tabla-datos th { background: #f0f0f0; font-weight: bold; }
                    .firma { margin-top: 30px; display: flex; justify-content: space-between; text-align: center; font-size: 10px; }
                    .firma div { border-top: 1px solid #333; width: 200px; padding-top: 5px; }
                    .footer { position: fixed; bottom: 10px; right: 10px; font-size: 9px; color: #999; }
                </style>
            </head>
            <body>
                <div class="header-top">
                    <img src="https://geoperu-lim.github.io/Control-activos/logo.png" alt="Logo" onerror="this.style.display='none'">
                    <div>
                        <div class="titulo">PICKING LIST</div>
                        <div style="text-align:right; font-size:10px;">Fecha: ${new Date().toLocaleDateString()}<br>Doc: <b>${num}</b></div>
                    </div>
                </div>
                <table class="header-table">
                    <tr>
                        <th width="15%">Remitente:</th>
                        <td colspan="3">
                            <b>Geosinergia Servicios de Ingeniería Perú S.A.C.</b><br>
                            Calle Juan Alfaro 227, Miraflores, Lima - Perú<br>
                            Teléfono: +51 920 255 621<br>
                            contacto@geosinergia.com.pe
                        </td>
                    </tr>
                    <tr>
                        <th>Destinatario:</th>
                        <td colspan="3"><b>${cliente}</b></td>
                    </tr>
                    <tr>
                        <th>Orden de Compra</th>
                        <td width="30%">${oc}</td>
                        <th width="15%">Guía de Remisión</th>
                        <td width="30%">${guia}</td>
                    </tr>
                </table>
                <table class="tabla-datos">
                    <thead><tr><th>Código</th><th>Descripción</th><th>Serie</th></tr></thead>
                    <tbody>
                        ${window.pickingData.equipos.map(e => `<tr><td><b>${e.codigo}</b></td><td>${e.desc} ${e.esManual ? '(Manual)' : ''}</td><td>${e.serie}</td></tr>`).join('')}
                    </tbody>
                </table>
                <div class="firma">
                    <div>Preparado por (Almacén)</div>
                    <div>Revisado por (Logística)</div>
                </div>
                <div class="footer">Elaborado por SIGAL ERP - KIAT</div>
                <script>window.onload = function() { window.print(); }<\/script>
            </body></html>`);
        ventana.document.close();
    };
    })();
