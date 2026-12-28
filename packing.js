/* Módulo de Logística - Packing List (v5 final: Reparto cantidades + PDF visor + Excel + sin undefined) */
(function() {
    console.log('Packing List módulo v5 final cargado');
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

    const limpiarKey = s => String(s).replace(/[.#$\/\[\]]/g, '_');
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const esPorCantidad = e => !!(e.esGlobal || e.esPendiente || (e.esManual && (e.tieneSerie === false || !e.serie || e.serie === 'S/N' || e.serie === 'S/N (Global)')));
    const unidadesFila = e => esPorCantidad(e) ? (e.cantidad || 1) : 1;
    const claveEq = e => e.esPendiente ? 'P|' + e.codigo : (e.esGlobal ? 'G|' + e.codigo : 'S|' + e.codigo + '|' + e.serie);

    // Limpia recursivamente valores undefined antes de enviar a Firebase
    function limpiarUndefined(obj) {
        if (Array.isArray(obj)) return obj.map(limpiarUndefined);
        if (obj && typeof obj === 'object') {
            const limpio = {};
            Object.keys(obj).forEach(k => {
                if (obj[k] !== undefined) limpio[k] = limpiarUndefined(obj[k]);
            });
            return limpio;
        }
        return obj;
    }

    function agruparEquiposPacking(equipos) {
        const grupos = {};
        equipos.forEach(e => {
            const clave = `${e.codigo}||${e.desc}`;
            const g = grupos[clave] || (grupos[clave] = {
                codigo: e.codigo, desc: e.desc, series: [], cantidadStock: 0, cantidadPend: 0, unidad: e.unidad || 'UND', accs: {}
            });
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

    function htmlAccesoriosPacking(g) {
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

    function obtenerEquiposDeBultos() {
        const todos = [];
        (window.packingData.bultos || []).forEach(b => {
            (b.equipos || []).forEach(item => {
                const copia = JSON.parse(JSON.stringify(item));
                copia.bultoAsignado = b.id;
                copia.bultoNombre = b.nombre;
                delete copia.cantidadRestante;
                todos.push(copia);
            });
        });
        return todos;
    }

    window.mostrarPacking = function() {
        const app = document.getElementById('app');
        if (!app) return;
        app.innerHTML = `
            <style>
                .packing-item { background: var(--cd); border: 1px solid var(--bd); padding: 10px; margin-bottom: 10px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; color: var(--tx); gap: 10px; flex-wrap: wrap; }
                .packing-item:hover { border-color: var(--pr); }
                .packing-item select { width: 180px; }
                .packing-item b { color: var(--ti); }
                .comp-item { font-size: 12px; color: #9fb0c8; margin-left: 15px; display: block; margin-top: 2px; }
            </style>
            <div class="top">
                <h2>Armado de Packing List</h2>
                <div>
                    <span class="bd" id="pack-status" style="margin-right:10px;">Esperando datos...</span>
                    <button class="pr" onclick="document.getElementById('seccion-historial').scrollIntoView({behavior: 'smooth'})">⬇️ Ver Historial</button>
                </div>
            </div>
            
            <div class="cd">
                <h3>1. Cargar datos del Picking</h3>
                <select id="sel-picking" style="width:100%; padding:10px; margin-bottom:10px;">
                    <option value="">Cargando Pickings Activos...</option>
                </select>
                <button class="pr" onclick="window.cargarPickingEnPacking()">Cargar Equipos del Picking</button>
            </div>

            <div id="seccion-armado" style="display:none;">
                <div id="aviso-pendientes" style="display:none; background:#fcefd0; color:#8a6200; border:1px solid #e0c070; padding:10px 14px; border-radius:6px; margin-bottom:12px; font-weight:bold;"></div>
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
                    <h3>4. Equipos / Cantidades sin Asignar</h3>
                    <p class="mu">Para productos por cantidad (sin serie), escriba cuántas unidades desea asignar al bulto seleccionado y repita el proceso para repartirlo entre varios bultos.</p>
                    <div id="lista-equipos-packing"></div>
                </div>

                <div style="text-align:right; margin-top:20px; display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
                    <button onclick="window.mostrarPacking()">Cancelar</button>
                    <button class="pr" onclick="window.verPDFPacking()">👁️ Visualizar PDF</button>
                    <button class="pr" style="background:#1d6f42; border-color:#1d6f42;" onclick="window.exportarPackingExcel()">📊 Descargar Excel</button>
                    <button class="pr" style="background:#8a6200;" onclick="window.guardarBorradorPacking()">📝 Guardar borrador</button>
                    <button class="pr" style="background:#237a46;" onclick="window.emitirPacking()">💾 Emitir y Despachar</button>
                </div>
            </div>

            <div class="cd" id="seccion-borradores" style="margin-top:30px; border-top: 4px solid #8a6200;">
                <h3>Borradores de Packing</h3>
                <table>
                    <thead><tr><th>Picking</th><th>Cliente</th><th>Estado</th><th>Guardado</th><th>Acciones</th></tr></thead>
                    <tbody id="tabla-borradores"><tr><td colspan="5" style="text-align:center;">Cargando...</td></tr></tbody>
                </table>
            </div>

            <div class="cd" id="seccion-historial" style="margin-top:30px; border-top: 4px solid #2a4d8f;">
                <h3>Historial de Packings Emitidos</h3>
                <table>
                    <thead><tr><th>N° Packing</th><th>Cliente</th><th>OC</th><th>G/R</th><th>Fecha</th><th>Acciones</th></tr></thead>
                    <tbody id="tabla-historial-packing"><tr><td colspan="6" style="text-align:center;">Cargando historial...</td></tr></tbody>
                </table>
            </div>
        `;
        window.cargarPickingsParaPacking();
        window.cargarClientesParaPacking();
        window.cargarBorradoresPacking();
        window.cargarHistorialPacking();
    };

    window.cargarHistorialPacking = function() {
        if (!db) return;
        db.ref('logistica_packing').once('value').then(snap => {
            const data = snap.val() || {};
            const tbody = document.getElementById('tabla-historial-packing');
            const items = Object.values(data);
            if (items.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#888;">No hay packings emitidos.</td></tr>';
                return;
            }
            tbody.innerHTML = items.map(p => `
                <tr>
                    <td><b>${p.numPacking}</b></td>
                    <td>${p.cliente}</td>
                    <td>${p.oc || '-'}</td>
                    <td>${p.guia || '-'}</td>
                    <td>${new Date(p.fecha).toLocaleDateString()}</td>
                    <td>
                        <button class="sm" onclick="window.verPDFPackingGuardado('${p.numPacking}')">Ver PDF</button>
                        <button class="sm" style="margin-left:6px;" onclick="window.editarGuiaPacking('${p.numPacking}')">✏️ G/R</button>
                    </td>
                </tr>
            `).join('');
        });
    };

    window.editarGuiaPacking = function(numPacking) {
        if (!db) return;
        const packingId = String(numPacking).replace(/[.#$\/\[\]]/g, '_');
        const ref = db.ref('logistica_packing/' + packingId);
        ref.once('value').then(snap => {
            const p = snap.val();
            if (!p) return alert("No se encontró el Packing.");
            const nueva = prompt("Guía de Remisión para el Packing " + p.numPacking + ":", p.guia || '');
            if (nueva === null) return;
            return ref.update({ guia: nueva.trim() }).then(() => window.cargarHistorialPacking());
        }).catch(err => alert("Error: " + err.message));
    };

    window.verPDFPackingGuardado = function(numPacking) {
        if (!db) return;
        const packingId = String(numPacking).replace(/[.#$\/\[\]]/g, '_');
        db.ref('logistica_packing/' + packingId).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el Packing.");
            window.packingData = { ...data, equipos: data.equipos || [], bultos: data.bultos || [] };
            window.verPDFPacking();
        });
    };

    window.cargarPickingsParaPacking = function() {
        if (!db) return;
        Promise.all([
            db.ref('logistica_pickings').once('value'),
            db.ref('logistica_packing').once('value')
        ]).then(([snapPick, snapPack]) => {
            const dataPick = snapPick.val() || {};
            const packings = Object.values(snapPack.val() || {});
            const sel = document.getElementById('sel-picking');
            if (!sel) return;

            const yaEmitidos = new Set();
            packings.forEach(k => {
                if (k.pickingRef) yaEmitidos.add(String(k.pickingRef));
                if (k.numPacking) yaEmitidos.add(String(k.numPacking));
            });

            const pickings = [];
            Object.entries(dataPick).forEach(([key, p]) => {
                if (p.estado !== 'Activo') return;
                if (yaEmitidos.has(String(p.documento))) {
                    db.ref('logistica_pickings/' + key + '/estado').set('Despachado');
                    return;
                }
                pickings.push(p);
            });

            if (pickings.length === 0) {
                sel.innerHTML = '<option value="">No hay Pickings activos disponibles</option>';
                return;
            }
            sel.innerHTML = '<option value="">-- Seleccione un Picking --</option>' +
                pickings.map(p => `<option value="${p.documento}">${p.documento} - ${p.cliente} (${(p.equipos || []).length} equipos)</option>`).join('');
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
        const c = (window.listaClientesGlobal || {})[idCliente];
        if (c) {
            document.getElementById('pack-cliente').value = c.razonSocial || '';
            document.getElementById('pack-ruc').value = c.ruc || '';
            document.getElementById('pack-dir').value = c.direccion || '';
        }
    };

    window.avisoPendientesPacking = function() {
        const div = document.getElementById('aviso-pendientes');
        if (!div) return;
        const n = window.packingData.equipos.filter(e => e.esPendiente).reduce((s, e) => s + (e.cantidad || 1), 0);
        if (n > 0) {
            div.style.display = 'block';
            div.textContent = `Este picking tiene ${n} equipo(s) PENDIENTE(S) de serie. Puede armar los bultos y guardar el packing como borrador; solo se podrá emitir cuando todos tengan serie.`;
        } else {
            div.style.display = 'none';
        }
    };

    window.cargarPickingEnPacking = function() {
        const doc = document.getElementById('sel-picking').value;
        if (!doc) return alert("Seleccione un Picking de la lista.");
        if (!db) return;
        db.ref('logistica_pickings/' + limpiarKey(doc)).once('value').then(snap => {
            const p = snap.val();
            if (!p) return alert("Picking no encontrado.");
            const eqs = Array.isArray(p.equipos) ? p.equipos : Object.values(p.equipos || {});

            window.packingData = {
                numPacking: '', cliente: p.cliente, ruc: '', oc: p.oc || '', guia: '', direccion: '',
                pickingRef: p.documento,
                equipos: eqs.map((e, i) => {
                    const copia = { ...e, uid: 'eq' + i, bultoAsignado: null };
                    if (esPorCantidad(copia)) copia.cantidadRestante = copia.cantidad || 1;
                    return copia;
                }),
                bultos: []
            };

            document.getElementById('pack-cliente').value = p.cliente;
            document.getElementById('pack-oc').value = p.oc || '';
            document.getElementById('pack-num').value = p.documento || '';
            document.getElementById('pack-guia').value = p.guia || '';

            document.getElementById('seccion-armado').style.display = 'block';
            window.avisoPendientesPacking();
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
        
        window.packingData.bultos.push({
            id: 'b' + Date.now() + Math.floor(Math.random() * 1000),
            nombre, largo, ancho, alto, peso, equipos: []
        });
        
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
        div.innerHTML = window.packingData.bultos.map((b, index) => {
            let conteo = {};
            b.equipos.forEach(e => {
                const k = `${e.codigo}||${e.desc}`;
                if (!conteo[k]) conteo[k] = { codigo: e.codigo, desc: e.desc, cantidad: 0, unidad: e.unidad || 'UND' };
                conteo[k].cantidad += unidadesFila(e);
            });
            const equiposTxt = Object.values(conteo)
                .map(x => `${x.cantidad} ${x.unidad} de ${x.codigo} (${x.desc})`)
                .join(' | ');

            return `
                <div class="packing-item">
                    <div>
                        <b>${esc(b.nombre)}</b> (${b.largo}x${b.ancho}x${b.alto} m - ${b.peso} kg)
                        <div style="font-size:12px; color:#888; margin-top:5px;">
                            Contenido: ${equiposTxt || 'Ninguno asignado'}
                        </div>
                    </div>
                    <button class="sm dg" onclick="window.eliminarBulto(${index})">Quitar</button>
                </div>
            `;
        }).join('');
    };

    window.renderizarEquiposPacking = function() {
        const div = document.getElementById('lista-equipos-packing');
        const libres = window.packingData.equipos
            .map((e, idx) => ({ e, idx }))
            .filter(x => x.e.bultoAsignado === null && (x.e.cantidadRestante === undefined || x.e.cantidadRestante > 0));

        if (libres.length === 0) {
            div.innerHTML = '<p style="color:#237a46; font-weight:bold;">¡Todos los equipos y cantidades han sido asignados a bultos!</p>';
            return;
        }

        div.innerHTML = libres.map(({ e, idx }) => {
            let comps = '';
            if (e.componentes && e.componentes.length > 0) {
                comps = e.componentes.map(c => `<span class="comp-item">↳ <b>${c.porEquipo || c.cantidad}×</b> ${c.codigo ? esc(c.codigo) + ' - ' : ''}${esc(c.desc)}${unidadesFila(e) > 1 ? ' (total ' + c.cantidad + ')' : ''}</span>`).join('');
            }
            const esCant = esPorCantidad(e);
            const cantMostrar = esCant ? (e.cantidadRestante !== undefined ? e.cantidadRestante : (e.cantidad || 1)) : 1;
            const serieDisplay = e.esPendiente
                ? `<b style="color:#b8860b;">PENDIENTE · ${cantMostrar} ${esc(e.unidad || 'UND')}</b>`
                : (esCant ? `<b style="color:#237a46;">${cantMostrar} ${esc(e.unidad || 'UND')} (por asignar)</b>` : esc(e.serie));

            return `
                <div class="packing-item">
                    <div>
                        <b>${esc(e.codigo)}</b> - ${esc(e.desc)} <br>
                        <span style="color:#2a4d8f; font-weight:bold;">Serie / Cantidad: ${serieDisplay}</span>
                        ${comps}
                    </div>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                        ${esCant ? `<input type="number" id="cant-bulto-${idx}" min="1" max="${cantMostrar}" value="${cantMostrar}" style="width:85px; padding:6px;" title="Cantidad a asignar a este bulto">` : ''}
                        <select onchange="window.asignarEquipoABulto(${idx}, this.value)">
                            <option value="">Asignar a bulto...</option>
                            ${window.packingData.bultos.map((b, i) => `<option value="${i}">${esc(b.nombre)}</option>`).join('')}
                        </select>
                    </div>
                </div>
            `;
        }).join('');
    };

    window.asignarEquipoABulto = function(idxEquipo, indexBulto) {
        if (indexBulto === "" || indexBulto === null) return;
        
        const bulto = window.packingData.bultos[parseInt(indexBulto)];
        const equipo = window.packingData.equipos[idxEquipo];
        
        if (!bulto || !equipo) return;

        if (esPorCantidad(equipo)) {
            const inputCant = document.getElementById('cant-bulto-' + idxEquipo);
            const cantRestante = equipo.cantidadRestante !== undefined ? equipo.cantidadRestante : (equipo.cantidad || 1);
            const cantAsignar = parseInt(inputCant ? inputCant.value : cantRestante) || 0;

            if (cantAsignar <= 0) return alert("Ingrese una cantidad válida mayor a 0.");
            if (cantAsignar > cantRestante) return alert(`Solo quedan ${cantRestante} ${equipo.unidad || 'UND'} por asignar.`);

            const existenteEnBulto = bulto.equipos.find(x => esPorCantidad(x) && x.codigo === equipo.codigo && x.desc === equipo.desc);
            if (existenteEnBulto) {
                existenteEnBulto.cantidad += cantAsignar;
                if (existenteEnBulto.componentes && existenteEnBulto.componentes.length > 0) {
                    existenteEnBulto.componentes.forEach(c => {
                        c.cantidad = (c.porEquipo || 1) * existenteEnBulto.cantidad;
                    });
                }
            } else {
                const clon = {
                    ...JSON.parse(JSON.stringify(equipo)),
                    cantidad: cantAsignar,
                    bultoAsignado: bulto.id,
                    esParcial: true
                };
                delete clon.cantidadRestante; // Evita undefined en Firebase
                if (clon.componentes && clon.componentes.length > 0) {
                    clon.componentes.forEach(c => {
                        c.cantidad = (c.porEquipo || 1) * cantAsignar;
                    });
                }
                bulto.equipos.push(clon);
            }

            equipo.cantidadRestante = cantRestante - cantAsignar;
            if (equipo.cantidadRestante <= 0) {
                equipo.bultoAsignado = 'REPARTIDO';
            }
            window.renderizarBultos();
            window.renderizarEquiposPacking();
            return;
        }

        if (equipo.bultoAsignado !== null || bulto.equipos.includes(equipo)) {
            return alert("Este equipo ya fue asignado.");
        }

        bulto.equipos.push(equipo);
        equipo.bultoAsignado = bulto.id;
        
        window.renderizarBultos();
        window.renderizarEquiposPacking();
    };

    window.eliminarBulto = function(index) {
        const bulto = window.packingData.bultos[index];
        if (!bulto) return;

        bulto.equipos.forEach(item => {
            if (esPorCantidad(item)) {
                const orig = window.packingData.equipos.find(x => esPorCantidad(x) && x.codigo === item.codigo && x.desc === item.desc);
                if (orig) {
                    const base = orig.cantidadRestante !== undefined ? orig.cantidadRestante : 0;
                    orig.cantidadRestante = base + (item.cantidad || 0);
                    if (orig.cantidadRestante > 0) orig.bultoAsignado = null;
                }
            } else {
                const orig = window.packingData.equipos.find(x => !esPorCantidad(x) && x.codigo === item.codigo && x.serie === item.serie);
                if (orig) orig.bultoAsignado = null;
            }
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

        const faltan = window.packingData.equipos.some(e => e.bultoAsignado === null && (e.cantidadRestante === undefined || e.cantidadRestante > 0));
        if (faltan) return alert("Faltan equipos o cantidades por asignar a un bulto.");

        const pendientes = window.packingData.equipos.filter(e => e.esPendiente);
        if (pendientes.length > 0) {
            const n = pendientes.reduce((s, e) => s + (e.cantidad || 1), 0);
            return alert(`No se puede emitir: hay ${n} equipo(s) pendiente(s) de serie (${[...new Set(pendientes.map(e => e.codigo))].join(', ')}).\n\nGuarde el packing como borrador y complete las series en el Picking cuando lleguen.`);
        }

        window.packingData.numPacking = num;
        window.packingData.cliente = cliente;
        window.packingData.oc = oc;
        window.packingData.ruc = ruc;
        window.packingData.guia = guia;
        window.packingData.direccion = dir;

        if (!db) return alert("No hay conexión.");
        
        const equiposFinales = obtenerEquiposDeBultos();
        const packingId = num.replace(/[.#$\/\[\]]/g, '_');
        const packingObj = limpiarUndefined({
            numPacking: num, cliente: cliente, ruc: ruc, oc: oc, guia: guia, 
            direccion: dir,
            pickingRef: window.packingData.pickingRef,
            fecha: new Date().toISOString(),
            estado: 'Emitido',
            equipos: equiposFinales,
            bultos: window.packingData.bultos.map(b => ({
                id: b.id, nombre: b.nombre, largo: b.largo, ancho: b.ancho, alto: b.alto, peso: b.peso,
                equipos: b.equipos
            }))
        });

        const actualizaciones = {};
        actualizaciones[`logistica_packing/${packingId}`] = packingObj;
        if (window.packingData.pickingRef) {
            actualizaciones[`logistica_packing_borradores/${limpiarKey(window.packingData.pickingRef)}`] = null;
            actualizaciones[`logistica_pickings/${limpiarKey(window.packingData.pickingRef)}/estado`] = 'Despachado';
        }

        db.ref('logistica_catalogo').once('value').then(snapCat => {
            const cat = snapCat.val() || {};
            equiposFinales.forEach(e => {
                if (e.esManual || e.esGlobal || e.esPendiente) return;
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
            alert("¡Packing List Emitido! El Picking ha sido cerrado y las series Despachadas.");
            window.mostrarPacking();
        }).catch(err => alert("Error: " + err.message));
    };

    window.guardarBorradorPacking = function() {
        if (!db) return alert("No hay conexión.");
        if (!window.packingData.pickingRef) return alert("Cargue primero un Picking.");
        const campo = id => document.getElementById(id).value.trim();
        const obj = limpiarUndefined({
            pickingRef: window.packingData.pickingRef,
            numPacking: campo('pack-num'), cliente: campo('pack-cliente'), ruc: campo('pack-ruc'),
            oc: campo('pack-oc'), guia: campo('pack-guia'), direccion: campo('pack-dir'),
            fecha: new Date().toISOString(),
            equipos: window.packingData.equipos.map(e => {
                const copia = JSON.parse(JSON.stringify(e));
                delete copia.cantidadRestante;
                return copia;
            }),
            bultos: window.packingData.bultos.map(b => ({
                id: b.id || '', nombre: b.nombre, largo: b.largo, ancho: b.ancho, alto: b.alto, peso: b.peso,
                equipos: b.equipos || []
            }))
        });
        db.ref('logistica_packing_borradores/' + limpiarKey(obj.pickingRef)).set(obj)
            .then(() => { alert("Borrador guardado. Puede continuarlo luego desde la lista de borradores."); window.cargarBorradoresPacking(); })
            .catch(err => alert("Error: " + err.message));
    };

    window.cargarBorradoresPacking = function() {
        if (!db) return;
        db.ref('logistica_packing_borradores').once('value').then(snap => {
            const tbody = document.getElementById('tabla-borradores');
            if (!tbody) return;
            const data = snap.val() || {};
            const keys = Object.keys(data);
            if (keys.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#888;">No hay borradores guardados.</td></tr>';
                return;
            }
            tbody.innerHTML = keys.map(k => {
                const b = data[k];
                const eqs = Array.isArray(b.equipos) ? b.equipos : Object.values(b.equipos || {});
                const pend = eqs.filter(e => e.esPendiente).reduce((s, e) => s + (e.cantidad || 1), 0);
                return `
                    <tr>
                        <td><b>${esc(b.pickingRef)}</b></td>
                        <td>${esc(b.cliente)}</td>
                        <td>${pend > 0 ? `<span style="color:#8a6200; font-weight:bold;">${pend} pendiente(s)</span>` : 'Completo'}</td>
                        <td>${new Date(b.fecha).toLocaleDateString('es-PE')}</td>
                        <td>
                            <button class="sm" onclick="window.continuarBorradorPacking('${k}')">Continuar</button>
                            <button class="sm dg" onclick="window.eliminarBorradorPacking('${k}')">Eliminar</button>
                        </td>
                    </tr>`;
            }).join('');
        });
    };

    window.continuarBorradorPacking = function(k) {
        if (!db) return;
        db.ref('logistica_packing_borradores/' + k).once('value').then(snapB => {
            const b = snapB.val();
            if (!b) return alert("No se encontró el borrador.");
            return db.ref('logistica_pickings/' + limpiarKey(b.pickingRef)).once('value').then(snapP => {
                const p = snapP.val();
                const prevEqs = Array.isArray(b.equipos) ? b.equipos : Object.values(b.equipos || {});
                const actuales = (p && p.equipos) ? (Array.isArray(p.equipos) ? p.equipos : Object.values(p.equipos)) : prevEqs;
                const mapa = {};
                prevEqs.forEach(e => { mapa[claveEq(e)] = e; });
                const equipos = actuales.map((e, i) => {
                    const prev = mapa[claveEq(e)];
                    const copia = { ...e, uid: 'eq' + i, bultoAsignado: (prev && prev.bultoAsignado != null) ? prev.bultoAsignado : null };
                    if (esPorCantidad(copia)) copia.cantidadRestante = (prev && prev.cantidadRestante !== undefined) ? prev.cantidadRestante : (copia.cantidad || 1);
                    return copia;
                });
                const bultosPrev = Array.isArray(b.bultos) ? b.bultos : Object.values(b.bultos || {});
                const bultos = bultosPrev.map(x => ({ ...x, equipos: x.equipos || [] }));

                window.packingData = {
                    numPacking: '', cliente: b.cliente || '', ruc: b.ruc || '', oc: b.oc || '',
                    guia: (p && p.guia) || b.guia || '', direccion: b.direccion || '',
                    pickingRef: b.pickingRef, equipos, bultos
                };
                const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
                set('pack-num', b.numPacking || b.pickingRef);
                set('pack-cliente', window.packingData.cliente);
                set('pack-ruc', window.packingData.ruc);
                set('pack-oc', window.packingData.oc);
                set('pack-guia', window.packingData.guia);
                set('pack-dir', window.packingData.direccion);

                document.getElementById('seccion-armado').style.display = 'block';
                window.avisoPendientesPacking();
                window.renderizarBultos();
                window.renderizarEquiposPacking();
                document.getElementById('seccion-armado').scrollIntoView({ behavior: 'smooth' });
            });
        }).catch(err => alert("Error: " + err.message));
    };

    window.eliminarBorradorPacking = function(k) {
        if (!db) return;
        if (!confirm("¿Eliminar este borrador?")) return;
        db.ref('logistica_packing_borradores/' + k).remove().then(() => window.cargarBorradoresPacking());
    };

    // ---------- Generar HTML para PDF/Excel ----------
    function construirHTMLPacking() {
        const campo = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

        const num = window.packingData.numPacking || campo('pack-num') || 'BORRADOR';
        const cliente = window.packingData.cliente || campo('pack-cliente') || '-';
        const ruc = window.packingData.ruc || campo('pack-ruc') || '-';
        const oc = window.packingData.oc || campo('pack-oc') || '-';
        const guia = window.packingData.guia || campo('pack-guia') || '-';
        const dir = window.packingData.direccion || campo('pack-dir') || '-';
        const fechaDoc = window.packingData.fecha ? new Date(window.packingData.fecha) : new Date();
        const fechaTxt = fechaDoc.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });

        const bultos = window.packingData.bultos || [];
        const totalBultos = bultos.length;
        const pesoTotal = bultos.reduce((sum, b) => sum + (parseFloat(b.peso) || 0), 0);

        const equiposPdf = (bultos.some(b => (b.equipos || []).length > 0)) ? obtenerEquiposDeBultos() : (window.packingData.equipos || []);
        const grupos = agruparEquiposPacking(equiposPdf);
        const totalPend = grupos.reduce((s, g) => s + g.cantidadPend, 0);
        const itemPorClave = {};
        grupos.forEach((g, i) => { itemPorClave[`${g.codigo}||${g.desc}`] = i + 1; });

        const filasItems = grupos.map((g, index) => {
            const partes = [];
            if (g.series.length) partes.push(g.series.map(esc).join(', '));
            if (g.cantidadPend) partes.push(`<b style="color:#b13a3a">PENDIENTE: ${g.cantidadPend} ${esc(g.unidad)}</b>`);
            const cant = g.series.length + g.cantidadStock + g.cantidadPend;
            return `
                <tr class="it">
                    <td class="c">${index + 1}</td>
                    <td class="c">${cant}</td>
                    <td class="c">${esc(g.unidad || 'UND')}</td>
                    <td><b>${esc(g.codigo)}</b> - ${esc(g.desc)}${htmlAccesoriosPacking(g)}</td>
                    <td class="c">${partes.join('<br>')}</td>
                </tr>`;
        }).join('');

        const filasBultos = bultos.map((b, index) => {
            const items = [...new Set((b.equipos || []).map(e => itemPorClave[`${e.codigo}||${e.desc}`]).filter(Boolean))]
                .sort((a, z) => a - z).join(', ');
            return `
                <tr>
                    <td class="c">${index + 1}</td>
                    <td class="c">${esc(b.nombre)}</td>
                    <td class="c">${items || '-'}</td>
                    <td class="c">${Number(b.largo).toFixed(2)} x ${Number(b.ancho).toFixed(2)} x ${Number(b.alto).toFixed(2)}</td>
                    <td class="c">${b.peso}</td>
                </tr>`;
        }).join('');

        return `
            <div id="packing-pdf-root" style="font-family: Calibri, Arial, sans-serif; font-size: 11px; color: #000; padding: 10px; background: #fff; width: 190mm; margin: 0 auto;">
                <div class="header-top" style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                    <img src="https://geoperu-lim.github.io/Control-activos/logo.png" alt="Logo" style="height:55px;" onerror="this.style.display='none'">
                    <div>
                        <div class="titulo" style="font-size:22px; font-weight:bold; text-align:right; margin-bottom:4px;">PACKING LIST</div>
                        <table class="doc-meta" style="border-collapse:collapse; margin-left:auto; width:auto;">
                            <tr><td style="padding:1px 6px; font-size:11px; border:none; text-align:right;">Fecha</td><td style="padding:1px 6px; font-size:11px; border:1px solid #000; text-align:center; min-width:120px;">${fechaTxt}</td></tr>
                            <tr><td style="padding:1px 6px; font-size:11px; border:none; text-align:right;">Nro. documento</td><td style="padding:1px 6px; font-size:11px; border:1px solid #000; text-align:center; min-width:120px;">${esc(num)}</td></tr>
                        </table>
                    </div>
                </div>

                ${totalPend > 0 ? `<div style="background:#fdeaea; border:1px solid #b13a3a; color:#b13a3a; font-weight:bold; padding:5px 10px; margin-bottom:8px; text-align:center;">BORRADOR · ${totalPend} EQUIPO(S) PENDIENTE(S) DE SERIE</div>` : ''}

                <table style="width:100%; border-collapse:collapse; margin-bottom:6px;">
                    <tr>
                        <td style="width:50%; border:1px solid #000; padding:4px 6px; vertical-align:top;">
                            <b>Remitente:</b><br>
                            Geosinergia Servicios de Ingeniería Perú S.A.C.<br>
                            Calle Juan Alfaro 227, Miraflores, Lima - Perú<br>
                            Teléfono: +51 920 255 621<br>
                            contacto@geosinergia.com.pe
                        </td>
                        <td style="width:50%; border:1px solid #000; padding:4px 6px; vertical-align:top;">
                            <b>Destinatario:</b><br>
                            ${esc(cliente)}<br>
                            RUC: ${esc(ruc)}
                        </td>
                    </tr>
                </table>

                <table style="width:100%; border-collapse:collapse; margin-bottom:10px;">
                    <tr>
                        <th style="width:22%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Orden de Compra</th>
                        <th style="width:22%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Guía de Remisión</th>
                        <th style="width:56%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Dirección de entrega</th>
                    </tr>
                    <tr>
                        <td style="border:1px solid #000; padding:4px 6px; text-align:center;">${esc(oc)}</td>
                        <td style="border:1px solid #000; padding:4px 6px; text-align:center;">${esc(guia)}</td>
                        <td style="border:1px solid #000; padding:4px 6px; text-align:center;">${esc(dir)}</td>
                    </tr>
                </table>

                <table style="width:100%; border-collapse:collapse;">
                    <thead>
                        <tr>
                            <th style="width:6%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Item</th>
                            <th style="width:9%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Cantidad</th>
                            <th style="width:9%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Unidad de Medida</th>
                            <th style="width:46%; border:1px solid #000; padding:4px 6px; text-align:left; font-weight:normal;">Descripción</th>
                            <th style="width:30%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Nro. de Serie</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filasItems}
                    </tbody>
                </table>

                <table style="width:100%; border-collapse:collapse; margin-top:12px; page-break-inside:avoid;">
                    <thead>
                        <tr>
                            <th style="width:9%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">N° Bulto</th>
                            <th style="width:22%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Tipo de Bulto</th>
                            <th style="width:24%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Items incluidos</th>
                            <th style="width:30%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Medidas (m)</th>
                            <th style="width:15%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Peso (kg)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filasBultos}
                    </tbody>
                </table>

                <table style="width:100%; border-collapse:collapse; margin-top:12px; page-break-inside:avoid;">
                    <tr>
                        <th colspan="2" style="width:30%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Detalle final</th>
                        <th style="width:70%; border:1px solid #000; padding:4px 6px; text-align:center; font-weight:normal;">Observaciones</th>
                    </tr>
                    <tr>
                        <td style="width:20%; border:1px solid #000; padding:4px 6px;">Cantidad de Bultos :</td>
                        <td style="width:10%; border:1px solid #000; padding:4px 6px; text-align:center;">${totalBultos}</td>
                        <td rowspan="2" style="border:1px solid #000; padding:4px 6px;"></td>
                    </tr>
                    <tr>
                        <td style="border:1px solid #000; padding:4px 6px;">Peso Total (kg) :</td>
                        <td style="border:1px solid #000; padding:4px 6px; text-align:center;">${pesoTotal % 1 === 0 ? pesoTotal : pesoTotal.toFixed(2)}</td>
                    </tr>
                </table>
            </div>
        `;
    }

    // Visualizar PDF en pestaña nueva (sin descargar forzosamente)
    window.verPDFPacking = function() {
        const html = construirHTMLPacking();
        const num = window.packingData.numPacking || (document.getElementById('pack-num') ? document.getElementById('pack-num').value.trim() : '') || 'BORRADOR';

        if (typeof html2pdf !== 'undefined') {
            const contenedor = document.createElement('div');
            contenedor.innerHTML = html;
            document.body.appendChild(contenedor);

            html2pdf().set({
                margin: 10,
                filename: `Packing_${num}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).from(contenedor)
              .outputPdf('blob')
              .then(pdfBlob => {
                  const pdfUrl = URL.createObjectURL(pdfBlob);
                  window.open(pdfUrl, '_blank');
                  document.body.removeChild(contenedor);
              }).catch(err => {
                  document.body.removeChild(contenedor);
                  alert("Error generando PDF: " + err.message);
              });
        } else {
            // Respaldo: ventana de impresión clásica
            const ventana = window.open('', '_blank');
            ventana.document.write(`<html><head><meta charset="utf-8"><title>Packing List ${esc(num)}</title></head><body>${html}<script>window.onload = function() { window.print(); }<\/script></body></html>`);
            ventana.document.close();
        }
    };

    // Alias por compatibilidad con botones antiguos
    window.generarPDFPacking = window.verPDFPacking;

    window.exportarPackingExcel = function() {
        if (typeof XLSX === 'undefined') return alert("La librería XLSX no está cargada en index.html.");
        const campo = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };

        const num = window.packingData.numPacking || campo('pack-num') || 'BORRADOR';
        const cliente = window.packingData.cliente || campo('pack-cliente') || '-';
        const ruc = window.packingData.ruc || campo('pack-ruc') || '-';
        const oc = window.packingData.oc || campo('pack-oc') || '-';
        const guia = window.packingData.guia || campo('pack-guia') || '-';
        const dir = window.packingData.direccion || campo('pack-dir') || '-';

        const bultos = window.packingData.bultos || [];
        const pesoTotal = bultos.reduce((sum, b) => sum + (parseFloat(b.peso) || 0), 0);

        const equiposXls = (bultos.some(b => (b.equipos || []).length > 0)) ? obtenerEquiposDeBultos() : (window.packingData.equipos || []);
        const grupos = agruparEquiposPacking(equiposXls);
        const itemPorClave = {};
        grupos.forEach((g, i) => { itemPorClave[`${g.codigo}||${g.desc}`] = i + 1; });

        const filas = [];
        filas.push(['PACKING LIST']);
        filas.push(['N° Packing:', num]);
        filas.push(['Cliente:', cliente]);
        filas.push(['RUC:', ruc]);
        filas.push(['OC:', oc]);
        filas.push(['Guía de Remisión:', guia]);
        filas.push(['Dirección:', dir]);
        filas.push([]);

        filas.push(['Item', 'Cantidad', 'Unidad de Medida', 'Código', 'Descripción', 'Nro. de Serie']);
        grupos.forEach((g, index) => {
            const series = g.series.length ? g.series.join(', ') : (g.cantidadPend ? `PENDIENTE: ${g.cantidadPend} ${g.unidad}` : '');
            const cant = g.series.length + g.cantidadStock + g.cantidadPend;

            let accTxt = '';
            const accs = Object.values(g.accs || {});
            if (accs.length > 0) {
                accTxt = ' | Accesorios: ' + accs.map(a => `${a.porEquipo || (a.total / a.unidades)}x ${a.codigo ? a.codigo + ' - ' : ''}${a.desc}`).join('; ');
            }

            filas.push([index + 1, cant, g.unidad || 'UND', g.codigo, g.desc + accTxt, series]);
        });

        filas.push([]);
        filas.push(['Resumen de Bultos']);
        filas.push(['N°', 'Nombre', 'Items incluidos', 'Largo (m)', 'Ancho (m)', 'Alto (m)', 'Peso (kg)']);
        bultos.forEach((b, i) => {
            const items = [...new Set((b.equipos || []).map(e => itemPorClave[`${e.codigo}||${e.desc}`]).filter(Boolean))]
                .sort((a, z) => a - z).join(', ');
            filas.push([i + 1, b.nombre, items || '-', b.largo || 0, b.ancho || 0, b.alto || 0, b.peso || 0]);
        });

        filas.push([]);
        filas.push(['Total Bultos:', bultos.length]);
        filas.push(['Peso Total (kg):', pesoTotal]);

        const ws = XLSX.utils.aoa_to_sheet(filas);
        ws['!cols'] = [
            { wch: 6 }, { wch: 10 }, { wch: 14 }, { wch: 18 }, { wch: 55 }, { wch: 45 },
            { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Packing');
        XLSX.writeFile(wb, `Packing_${num}.xlsx`);
    };
})();
