/* Módulo de Logística - Picking (Completo y Corregido) */
(function() {
    window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
    window.pickingEditando = null;

    // Código que se muestra en documentos: el de la OC si se indicó, si no el del sistema.
    // (e.codigo NO se toca: el catálogo y las reservas de series dependen de él)
    const codMostrar = e => e.codOC || e.codigo;
    // Dos equipos son "la misma línea" si tienen igual código a mostrar y misma descripción
    const claveGrupo = e => codMostrar(e) + '||' + (e.desc || '');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
                .componente-row { background: var(--hv); border-left: 4px solid var(--pr); padding: 8px; margin-top: 5px; font-size: 12px; border-radius: 4px; color: var(--tx); display: flex; justify-content: space-between; align-items: center; }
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

                <div id="pick-resultados" style="max-height: 300px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);"></div>
            </div>
            ` : ''}

            <div class="cd">
                <h3>Equipos a Preparar</h3>
                <p class="mu" style="margin:0 0 8px;">Use <b>Cód. OC</b> para que el documento muestre el código (e ítem) según la OC o cotización del cliente. Se aplica a todos los equipos iguales de esa línea.</p>
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción (Editable)</th><th>Serie</th><th>Estado</th><th>Acciones</th></tr>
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

    window.editarDescripcionItem = function(index) {
        const item = window.pickingData.equipos[index];
        if (!item) return;
        const nuevaDesc = prompt("Edite la descripción para este documento (no afecta el catálogo):", item.desc);
        if (nuevaDesc !== null && nuevaDesc.trim() !== "") {
            item.desc = nuevaDesc.trim();
            window.renderizarTablaPicking();
        }
    };

    // Asigna código de la OC e ítem de la OC a TODOS los equipos de la misma línea
    window.editarCodigoOC = function(index) {
        const base = window.pickingData.equipos[index];
        if (!base) return;
        const k = claveGrupo(base);
        const n = window.pickingData.equipos.filter(e => claveGrupo(e) === k).length;
        const cod = prompt(`Código según la OC / cotización.\nSe aplica a los ${n} equipo(s) iguales de esta línea.\nDeje vacío para usar el código del sistema (${base.codigo}):`, base.codOC || '');
        if (cod === null) return;
        const item = prompt('Ítem de la OC (Ej: 1.01). Opcional:', base.itemOC || '');
        if (item === null) return;
        window.pickingData.equipos.forEach(e => {
            if (claveGrupo(e) !== k) return;
            if (cod.trim()) e.codOC = cod.trim(); else delete e.codOC;
            if (item.trim()) e.itemOC = item.trim(); else delete e.itemOC;
        });
        window.renderizarTablaPicking();
    };

    window.agregarComponenteAItem = function(indexItem) {
        const item = window.pickingData.equipos[indexItem];
        if (!item) return;
        
        const codigo = prompt("Ingrese el código del componente (Ej: BATERIA, ANTENA):");
        if (codigo === null) return;
        const desc = prompt("Ingrese la descripción del componente:") || codigo;
        const cantidad = parseInt(prompt("¿Cuántas unidades de este componente va a llevar?", "1")) || 1;

        if (item.componentes) {
            item.componentes.push({ codigo, desc, cantidad });
        } else {
            item.componentes = [{ codigo, desc, cantidad }];
        }
        window.renderizarTablaPicking();
    };

    window.quitarComponente = function(indexItem, indexComp) {
        const item = window.pickingData.equipos[indexItem];
        if (item && item.componentes) {
            item.componentes.splice(indexComp, 1);
            window.renderizarTablaPicking();
        }
    };

    window.agregarManualDesdeFormulario = function() {
        const codigo = document.getElementById('man-codigo').value.trim() || "S/C";
        const desc = document.getElementById('man-desc').value.trim();
        const serie = document.getElementById('man-serie').value.trim() || "S/N";
        if (!desc) return alert("La descripción es obligatoria.");
        if (window.pickingData.equipos.some(e => e.serie === serie && serie !== "S/N" && serie !== "MANUAL")) return alert("Esa serie ya está en la lista.");
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: true, componentes: [] });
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

    window.editarPicking = function(doc) {
        if (!db) return;
        db.ref('logistica_pickings/' + doc).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el picking.");
            const equipos = Array.isArray(data.equipos) ? data.equipos : Object.values(data.equipos || {});
            window.pickingData = { doc: data.documento, cliente: data.cliente, oc: data.oc || '', guia: data.guia || '', equipos: equipos };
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
            oc: document.getElementById('pick-oc').value.trim(),
            equipos: window.pickingData.equipos   // guarda también el Cód. OC / Ítem OC asignados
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
            divResultados.innerHTML = resultados.slice(0, 100).map(r => `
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
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: false, componentes: [] });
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
        tabla.innerHTML = window.pickingData.equipos.map((e, index) => {
            let compsHtml = '';
            if (e.componentes && e.componentes.length > 0) {
                compsHtml = e.componentes.map((c, i) => `
                    <div class="componente-row">
                        <div>↳ <b>${c.cantidad}x</b> ${c.codigo} - ${c.desc}</div>
                        ${!window.pickingEditando ? `<button class="sm dg" style="padding:0 5px;" onclick="window.quitarComponente(${index}, ${i})">x</button>` : ''}
                    </div>
                `).join('');
            }
            const lineaOC = (e.codOC || e.itemOC)
                ? `<div style="font-size:11px; color:#237a46; font-weight:bold; margin-top:3px;">OC: ${esc(e.codOC || e.codigo)}${e.itemOC ? ' · Ítem ' + esc(e.itemOC) : ''}</div>`
                : '';
            return `
                <tr>
                    <td><b>${e.codigo}</b>${lineaOC}</td>
                    <td>
                        ${e.desc} ${e.esManual ? '<span class="bd" style="background:#fcefd0; color:#8a6200; font-size:10px;">Manual</span>' : ''}
                        ${!window.pickingEditando ? `<button class="sm" style="margin-left:5px; padding:0 5px;" onclick="window.editarDescripcionItem(${index})">✎</button>` : ''}
                        ${compsHtml}
                    </td>
                    <td>${e.serie}</td>
                    <td><span class="tag" data-s="En stock">En almacén</span></td>
                    <td>
                        <button class="sm" onclick="window.editarCodigoOC(${index})">Cód. OC</button>
                        ${window.pickingEditando ? '' : `
                            <button class="sm" onclick="window.agregarComponenteAItem(${index})">+ Comp</button>
                            <button class="sm dg" onclick="window.quitarDelPicking('${e.serie}')">Quitar</button>
                        `}
                    </td>
                </tr>
            `;
        }).join('');
    };

    // --- GENERAR PDF DEL PICKING AGRUPADO (por código OC + descripción) ---
    window.generarPDFPicking = function() {
        if (window.pickingData.equipos.length === 0) return alert("No hay equipos.");

        // --- LÓGICA DE AGRUPACIÓN: una fila por (código a mostrar + descripción) ---
        const agrupados = {};
        window.pickingData.equipos.forEach(e => {
            const k = claveGrupo(e);
            if (!agrupados[k]) {
                agrupados[k] = {
                    codigo: codMostrar(e),
                    item: e.itemOC || '',
                    desc: e.desc,
                    series: [],
                    componentes: {}
                };
            }
            const g = agrupados[k];
            g.series.push(e.serie);

            if (e.componentes && e.componentes.length > 0) {
                e.componentes.forEach(c => {
                    if (!g.componentes[c.codigo]) {
                        g.componentes[c.codigo] = { desc: c.desc, cantidad: 0 };
                    }
                    g.componentes[c.codigo].cantidad += c.cantidad;
                });
            }
        });

        let filas = Object.values(agrupados);
        const hayItem = filas.some(g => g.item);
        // Si hay ítems de OC, se ordena igual que la OC (1.01, 1.02, ...)
        if (hayItem) filas.sort((a, b) => String(a.item).localeCompare(String(b.item), undefined, { numeric: true }));

        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const fecha = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

        const ventana = window.open('', '_blank');
        if (!ventana) return alert('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.');
        ventana.document.write(`<!DOCTYPE html>
            <html><head><meta charset="utf-8"><title>Picking ${esc(window.pickingData.doc)}</title>
            <style>
                @page { size: A4; margin: 12mm; }
                * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                body { font-family: Arial, sans-serif; font-size: 13px; margin: 0; color: #000; }
                .header { border-bottom: 2px solid #12203b; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; line-height: 1.5; }
                .header h1 { margin: 0 0 2px; font-size: 24px; color: #12203b; }
                table { width: 100%; border-collapse: collapse; margin-top: 14px; table-layout: fixed; }
                th { background: #12203b; color: #fff; padding: 9px 10px; text-align: left; font-size: 12.5px; }
                td { padding: 11px 10px; border-bottom: 1px solid #ccc; vertical-align: top; font-size: 13.5px; line-height: 1.5; word-wrap: break-word; }
                tr { page-break-inside: avoid; }
                thead { display: table-header-group; }
                .comp-list { margin-top: 6px; padding-left: 10px; border-left: 2px solid #aaa; }
                .comp-item { font-size: 12px; color: #444; line-height: 1.45; }
                .firmas div { font-size: 12.5px; }
                .footer { position: fixed; bottom: 4px; right: 4px; font-size: 10px; color: #888; }
            </style></head>
            <body>
                <div class="header">
                    <div>
                        <h1>PICKING LIST</h1>
                        <div>Geosinergia Servicios de Ingeniería Perú S.A.C.</div>
                    </div>
                    <div style="text-align:right">
                        <b>Doc:</b> ${esc(window.pickingData.doc)}<br>
                        <b>Fecha:</b> ${fecha}<br>
                        <b>G/R:</b> ${esc(window.pickingData.guia) || 'Pendiente'}
                    </div>
                </div>
                <div><b>Cliente:</b> ${esc(window.pickingData.cliente)} | <b>OC:</b> ${esc(window.pickingData.oc)}</div>
                
                <table>
                    <thead><tr>
                        ${hayItem ? '<th style="width:7%;">Ítem</th>' : ''}
                        <th style="width:${hayItem ? 17 : 19}%;">Código</th>
                        <th style="width:7%;">Cant.</th>
                        <th style="width:${hayItem ? 31 : 33}%;">Descripción (y Componentes)</th>
                        <th style="width:38%;">Series</th>
                    </tr></thead>
                    <tbody>
                        ${filas.map(g => {
                            let compsHtml = '';
                            if (Object.keys(g.componentes).length > 0) {
                                compsHtml = `<div class="comp-list">`;
                                for (const [cod, data] of Object.entries(g.componentes)) {
                                    compsHtml += `<div class="comp-item">↳ ${data.cantidad}x ${esc(cod)} - ${esc(data.desc)}</div>`;
                                }
                                compsHtml += `</div>`;
                            }
                            return `
                                <tr>
                                    ${hayItem ? `<td>${esc(g.item)}</td>` : ''}
                                    <td><b>${esc(g.codigo)}</b></td>
                                    <td>${g.series.length}</td>
                                    <td>${esc(g.desc)} ${compsHtml}</td>
                                    <td>${esc(g.series.join(', '))}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
                
                <div class="firmas" style="margin-top:70px; display:flex; justify-content:space-between;">
                    <div style="border-top:1px solid #333; width:200px; text-align:center; padding-top:5px;">Preparado por</div>
                    <div style="border-top:1px solid #333; width:200px; text-align:center; padding-top:5px;">Revisado por</div>
                </div>
                <div class="footer">Elaborado por SIGAL ERP - KIAT</div>
                <script>window.onload = function() { window.print(); }<\/script>
            </body></html>`);
        ventana.document.close();
    };

    // --- Cargar lista de pickings guardados ---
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
})();/* Módulo de Logística - Picking (Completo y Corregido) */
(function() {
    window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
    window.pickingEditando = null;

    // Código que se muestra en documentos: el de la OC si se indicó, si no el del sistema.
    // (e.codigo NO se toca: el catálogo y las reservas de series dependen de él)
    const codMostrar = e => e.codOC || e.codigo;
    // Dos equipos son "la misma línea" si tienen igual código a mostrar y misma descripción
    const claveGrupo = e => codMostrar(e) + '||' + (e.desc || '');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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
                .componente-row { background: var(--hv); border-left: 4px solid var(--pr); padding: 8px; margin-top: 5px; font-size: 12px; border-radius: 4px; color: var(--tx); display: flex; justify-content: space-between; align-items: center; }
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

                <div id="pick-resultados" style="max-height: 300px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);"></div>
            </div>
            ` : ''}

            <div class="cd">
                <h3>Equipos a Preparar</h3>
                <p class="mu" style="margin:0 0 8px;">Use <b>Cód. OC</b> para que el documento muestre el código (e ítem) según la OC o cotización del cliente. Se aplica a todos los equipos iguales de esa línea.</p>
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción (Editable)</th><th>Serie</th><th>Estado</th><th>Acciones</th></tr>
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

    window.editarDescripcionItem = function(index) {
        const item = window.pickingData.equipos[index];
        if (!item) return;
        const nuevaDesc = prompt("Edite la descripción para este documento (no afecta el catálogo):", item.desc);
        if (nuevaDesc !== null && nuevaDesc.trim() !== "") {
            item.desc = nuevaDesc.trim();
            window.renderizarTablaPicking();
        }
    };

    // Asigna código de la OC e ítem de la OC a TODOS los equipos de la misma línea
    window.editarCodigoOC = function(index) {
        const base = window.pickingData.equipos[index];
        if (!base) return;
        const k = claveGrupo(base);
        const n = window.pickingData.equipos.filter(e => claveGrupo(e) === k).length;
        const cod = prompt(`Código según la OC / cotización.\nSe aplica a los ${n} equipo(s) iguales de esta línea.\nDeje vacío para usar el código del sistema (${base.codigo}):`, base.codOC || '');
        if (cod === null) return;
        const item = prompt('Ítem de la OC (Ej: 1.01). Opcional:', base.itemOC || '');
        if (item === null) return;
        window.pickingData.equipos.forEach(e => {
            if (claveGrupo(e) !== k) return;
            if (cod.trim()) e.codOC = cod.trim(); else delete e.codOC;
            if (item.trim()) e.itemOC = item.trim(); else delete e.itemOC;
        });
        window.renderizarTablaPicking();
    };

    window.agregarComponenteAItem = function(indexItem) {
        const item = window.pickingData.equipos[indexItem];
        if (!item) return;
        
        const codigo = prompt("Ingrese el código del componente (Ej: BATERIA, ANTENA):");
        if (codigo === null) return;
        const desc = prompt("Ingrese la descripción del componente:") || codigo;
        const cantidad = parseInt(prompt("¿Cuántas unidades de este componente va a llevar?", "1")) || 1;

        if (item.componentes) {
            item.componentes.push({ codigo, desc, cantidad });
        } else {
            item.componentes = [{ codigo, desc, cantidad }];
        }
        window.renderizarTablaPicking();
    };

    window.quitarComponente = function(indexItem, indexComp) {
        const item = window.pickingData.equipos[indexItem];
        if (item && item.componentes) {
            item.componentes.splice(indexComp, 1);
            window.renderizarTablaPicking();
        }
    };

    window.agregarManualDesdeFormulario = function() {
        const codigo = document.getElementById('man-codigo').value.trim() || "S/C";
        const desc = document.getElementById('man-desc').value.trim();
        const serie = document.getElementById('man-serie').value.trim() || "S/N";
        if (!desc) return alert("La descripción es obligatoria.");
        if (window.pickingData.equipos.some(e => e.serie === serie && serie !== "S/N" && serie !== "MANUAL")) return alert("Esa serie ya está en la lista.");
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: true, componentes: [] });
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

    window.editarPicking = function(doc) {
        if (!db) return;
        db.ref('logistica_pickings/' + doc).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el picking.");
            const equipos = Array.isArray(data.equipos) ? data.equipos : Object.values(data.equipos || {});
            window.pickingData = { doc: data.documento, cliente: data.cliente, oc: data.oc || '', guia: data.guia || '', equipos: equipos };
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
            oc: document.getElementById('pick-oc').value.trim(),
            equipos: window.pickingData.equipos   // guarda también el Cód. OC / Ítem OC asignados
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
            divResultados.innerHTML = resultados.slice(0, 100).map(r => `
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
        window.pickingData.equipos.push({ codigo, serie, desc, esManual: false, componentes: [] });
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
        tabla.innerHTML = window.pickingData.equipos.map((e, index) => {
            let compsHtml = '';
            if (e.componentes && e.componentes.length > 0) {
                compsHtml = e.componentes.map((c, i) => `
                    <div class="componente-row">
                        <div>↳ <b>${c.cantidad}x</b> ${c.codigo} - ${c.desc}</div>
                        ${!window.pickingEditando ? `<button class="sm dg" style="padding:0 5px;" onclick="window.quitarComponente(${index}, ${i})">x</button>` : ''}
                    </div>
                `).join('');
            }
            const lineaOC = (e.codOC || e.itemOC)
                ? `<div style="font-size:11px; color:#237a46; font-weight:bold; margin-top:3px;">OC: ${esc(e.codOC || e.codigo)}${e.itemOC ? ' · Ítem ' + esc(e.itemOC) : ''}</div>`
                : '';
            return `
                <tr>
                    <td><b>${e.codigo}</b>${lineaOC}</td>
                    <td>
                        ${e.desc} ${e.esManual ? '<span class="bd" style="background:#fcefd0; color:#8a6200; font-size:10px;">Manual</span>' : ''}
                        ${!window.pickingEditando ? `<button class="sm" style="margin-left:5px; padding:0 5px;" onclick="window.editarDescripcionItem(${index})">✎</button>` : ''}
                        ${compsHtml}
                    </td>
                    <td>${e.serie}</td>
                    <td><span class="tag" data-s="En stock">En almacén</span></td>
                    <td>
                        <button class="sm" onclick="window.editarCodigoOC(${index})">Cód. OC</button>
                        ${window.pickingEditando ? '' : `
                            <button class="sm" onclick="window.agregarComponenteAItem(${index})">+ Comp</button>
                            <button class="sm dg" onclick="window.quitarDelPicking('${e.serie}')">Quitar</button>
                        `}
                    </td>
                </tr>
            `;
        }).join('');
    };

    // --- GENERAR PDF DEL PICKING AGRUPADO (por código OC + descripción) ---
    window.generarPDFPicking = function() {
        if (window.pickingData.equipos.length === 0) return alert("No hay equipos.");

        // --- LÓGICA DE AGRUPACIÓN: una fila por (código a mostrar + descripción) ---
        const agrupados = {};
        window.pickingData.equipos.forEach(e => {
            const k = claveGrupo(e);
            if (!agrupados[k]) {
                agrupados[k] = {
                    codigo: codMostrar(e),
                    item: e.itemOC || '',
                    desc: e.desc,
                    series: [],
                    componentes: {}
                };
            }
            const g = agrupados[k];
            g.series.push(e.serie);

            if (e.componentes && e.componentes.length > 0) {
                e.componentes.forEach(c => {
                    if (!g.componentes[c.codigo]) {
                        g.componentes[c.codigo] = { desc: c.desc, cantidad: 0 };
                    }
                    g.componentes[c.codigo].cantidad += c.cantidad;
                });
            }
        });

        let filas = Object.values(agrupados);
        const hayItem = filas.some(g => g.item);
        // Si hay ítems de OC, se ordena igual que la OC (1.01, 1.02, ...)
        if (hayItem) filas.sort((a, b) => String(a.item).localeCompare(String(b.item), undefined, { numeric: true }));

        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const fecha = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

        const ventana = window.open('', '_blank');
        if (!ventana) return alert('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.');
        ventana.document.write(`<!DOCTYPE html>
            <html><head><meta charset="utf-8"><title>Picking ${esc(window.pickingData.doc)}</title>
            <style>
                @page { size: A4; margin: 12mm; }
                body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; color: #000; }
                .header { border-bottom: 2px solid #12203b; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
                .header h1 { margin: 0; font-size: 18px; color: #12203b; }
                table { width: 100%; border-collapse: collapse; margin-top: 12px; table-layout: fixed; }
                th { background: #12203b; color: white; padding: 7px 8px; text-align: left; font-size: 10px; }
                td { padding: 8px; border-bottom: 1px solid #ddd; vertical-align: top; font-size: 11px; word-wrap: break-word; }
                tr { page-break-inside: avoid; }
                thead { display: table-header-group; }
                .comp-list { margin-top: 5px; padding-left: 10px; border-left: 2px solid #ccc; }
                .comp-item { font-size: 10px; color: #555; }
                .footer { position: fixed; bottom: 4px; right: 4px; font-size: 9px; color: #999; }
            </style></head>
            <body>
                <div class="header">
                    <div>
                        <h1>PICKING LIST</h1>
                        <div>Geosinergia Servicios de Ingeniería Perú S.A.C.</div>
                    </div>
                    <div style="text-align:right">
                        <b>Doc:</b> ${esc(window.pickingData.doc)}<br>
                        <b>Fecha:</b> ${fecha}<br>
                        <b>G/R:</b> ${esc(window.pickingData.guia) || 'Pendiente'}
                    </div>
                </div>
                <div><b>Cliente:</b> ${esc(window.pickingData.cliente)} | <b>OC:</b> ${esc(window.pickingData.oc)}</div>
                
                <table>
                    <thead><tr>
                        ${hayItem ? '<th style="width:6%;">Ítem</th>' : ''}
                        <th style="width:${hayItem ? 15 : 17}%;">Código</th>
                        <th style="width:6%;">Cant.</th>
                        <th style="width:${hayItem ? 33 : 35}%;">Descripción (y Componentes)</th>
                        <th style="width:40%;">Series</th>
                    </tr></thead>
                    <tbody>
                        ${filas.map(g => {
                            let compsHtml = '';
                            if (Object.keys(g.componentes).length > 0) {
                                compsHtml = `<div class="comp-list">`;
                                for (const [cod, data] of Object.entries(g.componentes)) {
                                    compsHtml += `<div class="comp-item">↳ ${data.cantidad}x ${esc(cod)} - ${esc(data.desc)}</div>`;
                                }
                                compsHtml += `</div>`;
                            }
                            return `
                                <tr>
                                    ${hayItem ? `<td>${esc(g.item)}</td>` : ''}
                                    <td><b>${esc(g.codigo)}</b></td>
                                    <td>${g.series.length}</td>
                                    <td>${esc(g.desc)} ${compsHtml}</td>
                                    <td>${esc(g.series.join(', '))}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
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

    // --- Cargar lista de pickings guardados ---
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
})();
