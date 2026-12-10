/* Módulo de Logística - Packing List (Corregido: Colores y Búsqueda Global) */
(function() {
    window.packingData = {
        numPacking: '', cliente: '', ruc: '', oc: '', guia: '', direccion: '', pickingRef: '', equipos: [], bultos: [], editando: false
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
                window.packingData = { numPacking: '', cliente: '', ruc: '', oc: '', guia: '', direccion: '', pickingRef: '', equipos: [], bultos: [], editando: false };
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
                    hc.onclick = () => { window.packingData = { numPacking: '', cliente: '', ruc: '', oc: '', guia: '', direccion: '', pickingRef: '', equipos: [], bultos: [], editando: false }; window.mostrarPacking(); };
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
        const esEdicion = window.packingData.editando === true;

        app.innerHTML = `
            <style>
                .packing-item { background: var(--cd); border: 1px solid var(--bd); padding: 10px; margin-bottom: 10px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; color: var(--tx); }
                .packing-item:hover { border-color: var(--pr); }
                .packing-item select { width: 180px; }
                .packing-item b { color: var(--ti); }
                .comp-item { font-size: 11px; color: #888; margin-left: 15px; display: block; }
                /* CORRECCIÓN DE COLORES PARA EL BUSCADOR */
                .resultado-busqueda { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ddd; padding: 8px; background-color: #ffffff; color: #333333; }
                .resultado-busqueda:hover { background: #f0f4f8; }
                .resultado-busqueda b { color: #2a4d8f; }
                .resultado-busqueda .serie-txt { color: #237a46; font-weight: bold; }
            </style>
            <div class="top">
                <h2>${esEdicion ? 'Editando Packing: ' + window.packingData.numPacking : 'Armado de Packing List'}</h2>
                <div>
                    <span class="bd" id="pack-status" style="margin-right:10px;">Esperando datos...</span>
                    <button class="pr" onclick="document.getElementById('seccion-historial').scrollIntoView({behavior: 'smooth'})">⬇️ Ver Historial</button>
                </div>
            </div>
            
            ${!esEdicion ? `
            <div class="cd">
                <h3>1. Cargar datos del Picking</h3>
                <select id="sel-picking" style="width:100%; padding:10px; margin-bottom:10px;">
                    <option value="">Cargando Pickings Activos...</option>
                </select>
                <button class="pr" onclick="window.cargarPickingEnPacking()">Cargar Equipos del Picking</button>
            </div>
            ` : ''}

            <div id="seccion-armado" style="display:${esEdicion ? 'block' : 'none'};">
                <div class="cd">
                    <h3>2. Datos del Documento</h3>
                    <div class="fg" style="margin-bottom: 15px;">
                        <div><label>N° de Packing (Centro de Costo) *</label><input id="pack-num" placeholder="Ej: 26290001" style="width:100%" value="${window.packingData.numPacking || ''}" ${esEdicion ? 'disabled' : ''}></div>
                        <div><label>Orden de Compra (OC)</label><input id="pack-oc" placeholder="Ej: 3003180633" style="width:100%" value="${window.packingData.oc || ''}"></div>
                        <div><label>Guía de Remisión</label><input id="pack-guia" placeholder="Ej: T002-0001033" style="width:100%" value="${window.packingData.guia || ''}"></div>
                        <div class="w">
                            <label>Cliente (Buscar en base de datos)</label>
                            <select id="sel-cliente-packing" style="width:100%; padding:8px; margin-bottom:10px;" onchange="window.autocompletarCliente(this.value)">
                                <option value="">Cargando clientes...</option>
                            </select>
                        </div>
                        <div><label>Destinatario (Razón Social) *</label><input id="pack-cliente" placeholder="Nombre del cliente" style="width:100%" value="${window.packingData.cliente || ''}"></div>
                        <div><label>RUC Cliente</label><input id="pack-ruc" placeholder="Ej: 20100147514" style="width:100%" value="${window.packingData.ruc || ''}"></div>
                        <div class="w"><label>Dirección de entrega</label><input id="pack-dir" placeholder="Ej: Av. Nicolás De Ayllón..." style="width:100%" value="${window.packingData.direccion || ''}"></div>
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
                    <p class="mu">Asigne cada equipo a un bulto.</p>
                    
                    ${esEdicion ? `
                    <div style="display:flex; gap:10px; margin-bottom:10px;">
                        <input id="pack-buscador" placeholder="Buscar equipo para agregar al Packing..." style="flex:1;">
                        <button class="pr" onclick="window.buscarEquipoPacking()">Buscar</button>
                    </div>
                    <div id="pack-resultados" style="max-height: 200px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; margin-bottom:10px;"></div>
                    ` : ''}
                    
                    <div id="lista-equipos-packing"></div>
                </div>

                <div style="text-align:right; margin-top:20px;">
                    ${esEdicion ? 
                        `<button onclick="window.cancelarEdicionPacking()">Cancelar Edición</button>` :
                        `<button onclick="window.mostrarPacking()">Cancelar</button>`
                    }
                    <button class="pr" onclick="window.generarPDFPacking()">Previsualizar PDF</button>
                    <button class="pr" style="background:#237a46;" onclick="window.emitirPacking()">${esEdicion ? '💾 Actualizar Packing' : '💾 Emitir y Despachar'}</button>
                </div>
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
        window.cargarHistorialPacking();
        if (esEdicion) {
            window.renderizarBultos();
            window.renderizarEquiposPacking();
            document.getElementById('pack-buscador').addEventListener('keypress', function (e) {
                if (e.key === 'Enter') window.buscarEquipoPacking();
            });
        }
    };

    // --- BUSCADOR CORREGIDO: AHORA ENCUENTRA STOCK GLOBAL TAMBIÉN ---
    window.buscarEquipoPacking = function() {
        const query = document.getElementById('pack-buscador').value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const divResultados = document.getElementById('pack-resultados');
        if (!query) return;

        if (!window.catalogoPacking) {
            if (!db) return;
            db.ref('logistica_catalogo').once('value').then(snap => {
                window.catalogoPacking = snap.val() || {};
                window.buscarEquipoPacking(); 
            });
            return;
        }

        let resultados = [];
        Object.values(window.catalogoPacking).forEach(prod => {
            const matchProd = `${prod.codigo} ${prod.descripcion}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(query);
            
            // 1. Equipos con Series
            if (prod.series && Object.keys(prod.series).length > 0) {
                Object.values(prod.series).forEach(s => {
                    if ((matchProd || s.serie.toLowerCase().includes(query)) && s.estado === 'En almacén') {
                        resultados.push({ tipo: 'serie', prod, s });
                    }
                });
            } 
            // 2. Equipos con Stock Global (sin series)
            else if (prod.stockGlobal && prod.stockGlobal > 0) {
                if (matchProd) {
                    resultados.push({ tipo: 'global', prod });
                }
            }
        });

        divResultados.style.display = 'block';
        if (resultados.length === 0) {
            divResultados.innerHTML = '<div style="color:#b13a3a;">No se encontraron equipos disponibles.</div>';
        } else {
            divResultados.innerHTML = resultados.slice(0, 30).map(r => {
                if (r.tipo === 'serie') {
                    return `
                        <div class="resultado-busqueda">
                            <div>
                                <b>${r.prod.codigo}</b> - ${r.prod.descripcion} <br>
                                <span class="serie-txt">Serie: ${r.s.serie}</span>
                            </div>
                            <button class="sm pr" onclick="window.agregarEquipoAlPacking('${r.prod.codigo}', '${r.s.serie}', '${r.prod.descripcion}')">+ Agregar</button>
                        </div>
                    `;
                } else {
                    return `
                        <div class="resultado-busqueda">
                            <div>
                                <b>${r.prod.codigo}</b> - ${r.prod.descripcion} <br>
                                <span class="serie-txt">Stock Global: ${r.prod.stockGlobal} ${r.prod.unidad}</span>
                            </div>
                            <button class="sm pr" onclick="window.agregarStockGlobalAlPacking('${r.prod.codigo}', '${r.prod.descripcion}', ${r.prod.stockGlobal})">+ Cantidad</button>
                        </div>
                    `;
                }
            }).join('');
        }
    };

    window.agregarStockGlobalAlPacking = function(codigo, desc, maxStock) {
        const cantidad = parseInt(prompt(`¿Cuántas unidades de "${desc}" desea agregar al Packing? (Máximo: ${maxStock})`, "1"));
        if (isNaN(cantidad) || cantidad <= 0) return;
        if (cantidad > maxStock) return alert("No hay suficiente stock disponible.");

        const itemExistente = window.packingData.equipos.find(e => e.codigo === codigo && e.esGlobal);
        if (itemExistente) {
            itemExistente.cantidad += cantidad;
        } else {
            window.packingData.equipos.push({ 
                codigo: codigo, serie: "S/N (Global)", desc: desc, esManual: false, 
                esGlobal: true, cantidad: cantidad, componentes: [], uid: 'eq' + Date.now(), bultoAsignado: null 
            });
        }
        window.renderizarEquiposPacking();
        document.getElementById('pack-buscador').value = '';
        document.getElementById('pack-resultados').style.display = 'none';
    };

    window.agregarEquipoAlPacking = function(codigo, serie, desc) {
        if (window.packingData.equipos.some(e => e.serie === serie)) return alert("Ese equipo ya está en el Packing.");
        window.packingData.equipos.push({ codigo, serie, desc, esManual: false, uid: 'eq' + Date.now(), bultoAsignado: null });
        window.renderizarEquiposPacking();
        document.getElementById('pack-buscador').value = '';
        document.getElementById('pack-resultados').style.display = 'none';
    };

    window.editarPacking = function(numPacking) {
        if (!db) return;
        const packingId = String(numPacking).replace(/[.#$\/\[\]]/g, '_');
        db.ref('logistica_packing/' + packingId).once('value').then(snap => {
            const p = snap.val();
            if (!p) return alert("No se encontró el Packing.");
            
            window.packingData = {
                numPacking: p.numPacking, cliente: p.cliente, ruc: p.ruc, oc: p.oc, guia: p.guia, direccion: p.direccion,
                pickingRef: p.pickingRef,
                equipos: (p.equipos || []).map(e => ({ ...e, bultoAsignado: null })),
                bultos: (p.bultos || []).map(b => ({ ...b, equipos: [] })),
                editando: true
            };
            
            window.packingData.bultos.forEach(b => {
                b.equipos = window.packingData.equipos.filter(e => e.bultoAsignado === b.nombre);
            });
            window.packingData.equipos.forEach(e => {
                if (e.bultoAsignado) {
                    const bulto = window.packingData.bultos.find(b => b.nombre === e.bultoAsignado);
                    if (bulto) e.bultoAsignado = bulto.id;
                }
            });
            window.mostrarPacking();
        });
    };

    window.cancelarEdicionPacking = function() {
        if (!confirm("¿Cancelar la edición?")) return;
        window.packingData.editando = false;
        window.mostrarPacking();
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
                        <button class="sm" onclick="window.editarPacking('${p.numPacking}')">Editar</button>
                        <button class="sm" onclick="window.verPDFPackingGuardado('${p.numPacking}')">Ver PDF</button>
                    </td>
                </tr>
            `).join('');
        });
    };

    window.verPDFPackingGuardado = function(numPacking) {
        if (!db) return;
        const packingId = String(numPacking).replace(/[.#$\/\[\]]/g, '_');
        db.ref('logistica_packing/' + packingId).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el Packing.");
            window.packingData = { ...data };
            window.generarPDFPacking();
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
            window.packingData.equipos = p.equipos.map((e, i) => ({ ...e, uid: 'eq' + i, bultoAsignado: null }));
            window.packingData.bultos = [];

            document.getElementById('pack-cliente').value = p.cliente;
            document.getElementById('pack-oc').value = p.oc || '';
            document.getElementById('pack-num').value = p.documento || '';
            document.getElementById('pack-guia').value = p.guia || p.guiaRemision || p.gr || p.GR || '';
            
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
        
        window.packingData.bultos.push({ id: 'b' + Date.now() + Math.floor(Math.random() * 1000), nombre, largo, ancho, alto, peso, equipos: [] });
        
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
                if (!conteo[e.codigo]) conteo[e.codigo] = { cantidad: 0, esGlobal: e.esGlobal };
                conteo[e.codigo].cantidad += (e.esGlobal ? e.cantidad : 1);
            });
            const equiposTxt = Object.entries(conteo).map(([cod, data]) => `${data.cantidad}x ${cod}`).join(', ');

            return `
                <div class="packing-item">
                    <div>
                        <b>${b.nombre}</b> (${b.largo}x${b.ancho}x${b.alto} m - ${b.peso} kg)
                        <div style="font-size:12px; color:#888; margin-top:5px;">
                            Equipos: ${equiposTxt || 'Ninguno asignado'}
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
            .filter(x => x.e.bultoAsignado === null);
        if (libres.length === 0) {
            div.innerHTML = '<p style="color:#237a46; font-weight:bold;">¡Todos los equipos han sido asignados a bultos!</p>';
            return;
        }
        div.innerHTML = libres.map(({ e, idx }) => {
            let comps = '';
            if (e.componentes && e.componentes.length > 0) {
                comps = e.componentes.map(c => `<span class="comp-item">↳ ${c.cantidad}x ${c.codigo} - ${c.desc}</span>`).join('');
            }
            const serieDisplay = e.esGlobal ? `<b style="color:#237a46;">${e.cantidad} UND (Stock)</b>` : e.serie;
            return `
                <div class="packing-item">
                    <div>
                        <b>${e.codigo}</b> - ${e.desc} <br>
                        <span style="color:#2a4d8f; font-weight:bold;">Serie: ${serieDisplay}</span>
                        ${comps}
                    </div>
                    <select onchange="window.asignarEquipoABulto(${idx}, this.value)">
                        <option value="">Asignar a bulto...</option>
                        ${window.packingData.bultos.map((b, i) => `<option value="${i}">${b.nombre}</option>`).join('')}
                    </select>
                </div>
            `;
        }).join('');
    };

    window.asignarEquipoABulto = function(idxEquipo, indexBulto) {
        if (indexBulto === "" || indexBulto === null) return;
        
        const bulto = window.packingData.bultos[parseInt(indexBulto)];
        const equipo = window.packingData.equipos[idxEquipo];
        
        if (bulto && equipo) {
            if (equipo.bultoAsignado !== null || bulto.equipos.includes(equipo)) {
                return alert("Este equipo ya fue asignado.");
            }
            bulto.equipos.push(equipo);
            equipo.bultoAsignado = bulto.id;
            
            window.renderizarBultos();
            window.renderizarEquiposPacking();
        }
    };

    window.eliminarBulto = function(index) {
        const bulto = window.packingData.bultos[index];
        if (!bulto) return;
        window.packingData.equipos.forEach(e => {
            if (e.bultoAsignado === bulto.id) e.bultoAsignado = null;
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

        if (!window.packingData.editando && window.packingData.pickingRef) {
            actualizaciones[`logistica_pickings/${window.packingData.pickingRef}/estado`] = 'Despachado';
        }

        db.ref('logistica_catalogo').once('value').then(snapCat => {
            const cat = snapCat.val() || {};
            window.packingData.equipos.forEach(e => {
                if (e.esManual || e.esGlobal) return;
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
            alert(window.packingData.editando ? "¡Packing Actualizado!" : "¡Packing List Emitido!");
            window.packingData.editando = false;
            window.mostrarPacking();
        }).catch(err => alert("Error: " + err.message));
    };

    window.generarPDFPacking = function() {
        const campo = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
        const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

        const agrupados = {};
        (window.packingData.equipos || []).forEach(e => {
            if (!agrupados[e.codigo]) {
                agrupados[e.codigo] = { codigo: e.codigo, desc: e.desc, series: [], componentes: {}, cantidadGlobal: 0 };
            }
            if (e.esGlobal) {
                agrupados[e.codigo].cantidadGlobal += (e.cantidad || 0);
            } else {
                agrupados[e.codigo].series.push(e.serie);
            }
            if (e.componentes && e.componentes.length > 0) {
                e.componentes.forEach(c => {
                    if (!agrupados[e.codigo].componentes[c.codigo]) {
                        agrupados[e.codigo].componentes[c.codigo] = { desc: c.desc, cantidad: 0 };
                    }
                    agrupados[e.codigo].componentes[c.codigo].cantidad += c.cantidad;
                });
            }
        });
        const grupos = Object.values(agrupados);

        const itemPorCodigo = {};
        grupos.forEach((g, i) => { itemPorCodigo[g.codigo] = i + 1; });

        const filasItems = grupos.map((g, index) => {
            let compsHtml = '';
            const comps = Object.entries(g.componentes);
            if (comps.length > 0) {
                compsHtml = '<div class="comp-list">' +
                    comps.map(([cod, d]) => `<div class="comp-item">- ${d.cantidad}x ${esc(cod)} - ${esc(d.desc)}</div>`).join('') +
                    '</div>';
            }
            const cant = g.series.length > 0 ? g.series.length : g.cantidadGlobal;
            const seriesTxt = g.series.length > 0 ? g.series.map(esc).join(', ') : 'Sin series (Stock)';
            return `
                <tr class="it">
                    <td class="c">${index + 1}</td>
                    <td class="c">${cant}</td>
                    <td class="c">UND</td>
                    <td><b>${esc(g.codigo)}</b> - ${esc(g.desc)}${compsHtml}</td>
                    <td class="c">${seriesTxt}</td>
                </tr>`;
        }).join('');

        const filasBultos = bultos.map((b, index) => {
            const items = [...new Set((b.equipos || []).map(e => itemPorCodigo[e.codigo]).filter(Boolean))]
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

        const ventana = window.open('', '_blank');
        ventana.document.write(`
            <html>
            <head>
                <meta charset="utf-8">
                <title>Packing List ${esc(num)}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    * { box-sizing: border-box; }
                    html, body { margin: 0; padding: 0; }
                    body { font-family: Calibri, Arial, sans-serif; font-size: 11px; color: #000; }

                    .pagina { min-height: 277mm; display: flex; flex-direction: column; }

                    table { width: 100%; border-collapse: collapse; }
                    th, td { border: 1px solid #000; padding: 4px 6px; vertical-align: top; text-align: left; }
                    th { font-weight: normal; text-align: center; vertical-align: middle; }
                    td.c { text-align: center; vertical-align: middle; }

                    .header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
                    .header-top img { height: 55px; }
                    .titulo { font-size: 22px; font-weight: bold; text-align: right; margin-bottom: 4px; }
                    .doc-meta { border-collapse: collapse; margin-left: auto; width: auto; }
                    .doc-meta td { padding: 1px 6px; font-size: 11px; }
                    .doc-meta td.lb { border: none; text-align: right; }
                    .doc-meta td.vl { border: 1px solid #000; text-align: center; min-width: 120px; }

                    .info td { font-size: 11px; line-height: 1.35; }
                    .info td .lab { display: block; margin-bottom: 6px; }

                    .items-wrap { flex: 1; display: flex; flex-direction: column; }
                    .items { flex: 1; height: 100%; }
                    .items td { border-top: none; border-bottom: none; }
                    .items tr.it td { padding-top: 10px; padding-bottom: 10px; border-bottom: 1px solid #bbb; }
                    .items tr.relleno { height: 100%; }
                    .items tr.relleno td { border-bottom: 1px solid #000; padding: 0; }
                    .comp-list { margin-top: 6px; }
                    .comp-item { font-size: 10px; color: #333; margin-bottom: 2px; }

                    .tfinal td, .tfinal th { height: 26px; }
                    .no-split { page-break-inside: avoid; }
                </style>
            </head>
            <body>
                <div class="pagina">
                    <div class="header-top">
                        <img src="https://geoperu-lim.github.io/Control-activos/logo.png" alt="Logo" onerror="this.style.display='none'">
                        <div>
                            <div class="titulo">PACKING LIST</div>
                            <table class="doc-meta">
                                <tr><td class="lb">Fecha</td><td class="vl">${fechaTxt}</td></tr>
                                <tr><td class="lb">Nro. documento</td><td class="vl">${esc(num)}</td></tr>
                            </table>
                        </div>
                    </div>

                    <table class="info">
                        <tr>
                            <td width="50%">
                                <span class="lab">Remitente:</span>
                                Geosinergia Servicios de Ingeniería Perú S.A.C.<br>
                                Calle Juan Alfaro 227, Miraflores, Lima - Perú<br>
                                Teléfono: +51 920 255 621<br>
                                contacto@geosinergia.com.pe
                            </td>
                            <td width="50%">
                                <span class="lab">Destinatario:</span>
                                ${esc(cliente)}<br>
                                RUC: ${esc(ruc)}
                            </td>
                        </tr>
                    </table>
                    <table class="info">
                        <tr>
                            <th width="22%">Orden de Compra</th>
                            <th width="22%">Guía de Remisión</th>
                            <th width="56%">Dirección de entrega</th>
                        </tr>
                        <tr>
                            <td class="c">${esc(oc)}</td>
                            <td class="c">${esc(guia)}</td>
                            <td class="c">${esc(dir)}</td>
                        </tr>
                    </table>

                    <div class="items-wrap">
                        <table class="items">
                            <thead>
                                <tr>
                                    <th width="6%">Item</th>
                                    <th width="9%">Cantidad</th>
                                    <th width="9%">Unidad de Medida</th>
                                    <th width="46%">Descripción</th>
                                    <th width="30%">Nro. de Serie</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filasItems}
                                <tr class="relleno"><td></td><td></td><td></td><td></td><td></td></tr>
                            </tbody>
                        </table>
                    </div>

                    <table class="no-split">
                        <thead>
                            <tr>
                                <th width="9%">N° Bulto</th>
                                <th width="22%">Tipo de Bulto</th>
                                <th width="24%">Items incluidos</th>
                                <th width="30%">Medidas (m)</th>
                                <th width="15%">Peso (kg)</th>
                            </tr>
                        </thead>
                        <tbody>${filasBultos}</tbody>
                    </table>

                    <table class="tfinal no-split">
                        <tr>
                            <th colspan="2" width="30%">Detalle final</th>
                            <th width="70%">Observaciones</th>
                        </tr>
                        <tr>
                            <td width="20%">Cantidad de Bultos :</td>
                            <td width="10%" class="c">${totalBultos}</td>
                            <td rowspan="2"></td>
                        </tr>
                        <tr>
                            <td>Peso Total (kg) :</td>
                            <td class="c">${pesoTotal % 1 === 0 ? pesoTotal : pesoTotal.toFixed(2)}</td>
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
