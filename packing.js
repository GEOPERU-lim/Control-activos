/* Módulo de Logística - Packing List (Corregido: Cierre de Picking y Globales) */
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
                    <td><button class="sm" onclick="window.verPDFPackingGuardado('${p.numPacking}')">Ver PDF</button></td>
                </tr>
            `).join('');
        });
    };

    window.verPDFPackingGuardado = function(numPacking) {
        if (!db) return;
        db.ref('logistica_packing/' + numPacking).once('value').then(snap => {
            const data = snap.val();
            if (!data) return alert("No se encontró el Packing.");
            window.packingData = { ...data };
            window.generarPDFPacking();
        });
    };

    window.cargarPickingsParaPacking = function() {
        if (!db) return;
        db.ref('logistica_pickings').once('value').then(snap => {
            const data = snap.val() || {};
            const sel = document.getElementById('sel-picking');
            // SOLO MOSTRAMOS LOS PICKINGS ACTIVOS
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
            // Clonamos los equipos. Aseguramos que las propiedades existan.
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
            const serieDisplay = e.esGlobal ? `<b style="color:#237a46;">${e.cantidad} UND (Stock)</b>` : e.serie;
            return `
                <div class="packing-item">
                    <div>
                        <b>${e.codigo}</b> - ${e.desc} <br>
                        <span style="color:#2a4d8f; font-weight:bold;">Serie: ${serieDisplay}</span>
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
        const equipo = window.packingData.equipos.find(e => e.serie === serie);
        
        if (bulto && equipo) {
            // CORRECCIÓN: Solo evitamos duplicados si NO es un producto global
            if (!equipo.esGlobal && bulto.equipos.some(e => e.serie === serie)) {
                return alert("Este equipo ya está en este bulto.");
            }

            bulto.equipos.push(equipo);
            equipo.bultoAsignado = bulto.nombre; // Marcamos como asignado
            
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

        // CORRECCIÓN: Cambiar estado del Picking para que no aparezca en la lista
        if (window.packingData.pickingRef) {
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
            alert("¡Packing List Emitido! El Picking ha sido cerrado y las series Despachadas.");
            window.mostrarPacking();
        }).catch(err => alert("Error: " + err.message));
    };

    window.generarPDFPacking = function() {
        // ... (El código del PDF se mantiene igual que en el mensaje anterior)
        // Por brevedad, asumo que conservas la función generarPDFPacking que te di antes.
        // Si la borraste, avísame y te la vuelvo a pasar.
    };
})();
