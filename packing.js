/* Módulo de Logística - Entrega 4: Packing List Funcional */
(function() {
    window.packingData = {
        numPacking: '', cliente: '', ruc: '', oc: '', guia: '', pickingRef: '', equipos: [], bultos: []
    };

    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-packing')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-packing';
            nuevoBoton.innerHTML = '<span class="ic i1">📦</span><span class="lb">Packing List</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarPacking();
            };
            const btnPicking = document.getElementById('menu-picking');
            if (btnPicking) btnPicking.parentNode.insertBefore(nuevoBoton, btnPicking.nextSibling);
            else sb.appendChild(nuevoBoton);

            // TARJETA EN EL INICIO
            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-packing')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-packing';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarPacking;
                    hc.innerHTML = `<div class="hi">📦</div><h3>Packing List</h3><p>Armado de bultos y despacho.</p><b>Documento cliente</b>`;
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
                .packing-item { background:#fff; border:1px solid #ddd; padding:10px; margin-bottom:10px; border-radius:6px; display:flex; justify-content:space-between; }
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
                    <h3>2. Datos del Documento (Centro de Costo)</h3>
                    <div class="fg" style="margin-bottom: 15px;">
                        <div><label>N° de Packing (Centro de Costo) *</label><input id="pack-num" placeholder="Ej: CC-001" style="width:100%"></div>
                        <div><label>RUC Cliente</label><input id="pack-ruc" placeholder="Ej: 20123456789" style="width:100%"></div>
                        <div><label>Nombre Cliente *</label><input id="pack-cliente" placeholder="Nombre del cliente" style="width:100%"></div>
                        <div><label>Orden de Compra (OC)</label><input id="pack-oc" placeholder="Ej: OC-12345" style="width:100%"></div>
                    </div>
                </div>

                <div class="cd">
                    <h3>3. Armar Bultos</h3>
                    <div style="display:flex; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
                        <input id="bulto-nombre" placeholder="Nombre (Ej: Caja 1)" style="flex:1;">
                        <input id="bulto-largo" placeholder="Largo (cm)" type="number" style="width:100px;">
                        <input id="bulto-ancho" placeholder="Ancho (cm)" type="number" style="width:100px;">
                        <input id="bulto-alto" placeholder="Alto (cm)" type="number" style="width:100px;">
                        <input id="bulto-peso" placeholder="Peso (kg)" type="number" style="width:100px;">
                        <button class="pr" onclick="window.agregarBulto()">+ Crear Bulto</button>
                    </div>
                    <div id="lista-bultos"></div>
                </div>

                <div class="cd">
                    <h3>4. Equipos sin Asignar</h3>
                    <p class="mu">Haga clic en un equipo para asignarlo al último bulto creado.</p>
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
            
            // Copiamos los equipos del picking
            window.packingData.equipos = p.equipos.map(e => ({ ...e, bultoAsignado: null }));
            window.packingData.bultos = [];

            // Llenar los campos de texto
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

        window.packingData.bultos.push({ id: Date.now(), nombre, largo, ancho, alto, peso, equipos: [] });
        
        document.getElementById('bulto-nombre').value = '';
        document.getElementById('bulto-largo').value = '';
        document.getElementById('bulto-ancho').value = '';
        document.getElementById('bulto-alto').value = '';
        document.getElementById('bulto-peso').value = '';

        window.renderizarBultos();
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
                    <b>${b.nombre}</b> (${b.largo}x${b.ancho}x${b.alto} cm - ${b.peso} kg)
                    <div style="font-size:12px; color:#666; margin-top:5px;">
                        Equipos: ${b.equipos.length > 0 ? b.equipos.map(e => e.serie).join(', ') : 'Ninguno asignado'}
                    </div>
                </div>
                <button class="sm dg" onclick="window.eliminarBulto(${index})">Quitar</button>
            </div>
        `).join('');
    };

    window.renderizarEquiposPacking = function() {
        const div = document.getElementById('lista-equipos-packing');
        // Mostrar solo los que NO tienen bulto asignado
        const libres = window.packingData.equipos.filter(e => e.bultoAsignado === null);

        if (libres.length === 0) {
            div.innerHTML = '<p style="color:#237a46; font-weight:bold;">¡Todos los equipos han sido asignados a bultos!</p>';
            return;
        }

        div.innerHTML = libres.map(e => `
            <div class="packing-item">
                <div><b>${e.codigo}</b> - ${e.desc} <br><span style="color:#2a4d8f; font-weight:bold;">Serie: ${e.serie}</span></div>
                <select onchange="window.asignarEquipoABulto('${e.serie}', this.value)">
                    <option value="">Asignar a bulto...</option>
                    ${window.packingData.bultos.map(b => `<option value="${b.id}">${b.nombre}</option>`).join('')}
                </select>
            </div>
        `).join('');
    };

    window.asignarEquipoABulto = function(serie, bultoId) {
        if (!bultoId) return;
        const bulto = window.packingData.bultos.find(b => b.id == bultoId);
        const equipo = window.packingData.equipos.find(e => e.serie === serie);

        if (bulto && equipo) {
            bulto.equipos.push(equipo);
            equipo.bultoAsignado = bulto.nombre;
            window.renderizarBultos();
            window.renderizarEquiposPacking();
        }
    };

    window.eliminarBulto = function(index) {
        const bulto = window.packingData.bultos[index];
        // Liberar equipos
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

        if (!num || !cliente) return alert("Complete el N° de Packing y el Cliente.");
        if (window.packingData.equipos.some(e => e.bultoAsignado === null)) {
            return alert("Faltan equipos por asignar a un bulto.");
        }

        window.packingData.numPacking = num;
        window.packingData.cliente = cliente;
        window.packingData.oc = oc;
        window.packingData.ruc = ruc;

        if (!db) return alert("No hay conexión.");

        const packingId = num.replace(/[.#$\/\[\]]/g, '_');
        const packingObj = {
            numPacking: num, cliente: cliente, ruc: ruc, oc: oc, guia: '', 
            pickingRef: window.packingData.pickingRef,
            fecha: new Date().toISOString(),
            estado: 'Emitido',
            equipos: window.packingData.equipos,
            bultos: window.packingData.bultos
        };

        const actualizaciones = {};
        actualizaciones[`logistica_packing/${packingId}`] = packingObj;

        // Actualizar las series a DESPACHADA en el catálogo
        if (window.catalogoPacking) {
            window.packingData.equipos.forEach(e => {
                if (e.esManual) return;
                let prodKey = null;
                for (const key in window.catalogoPacking) {
                    if (window.catalogoPacking[key].codigo === e.codigo) { prodKey = key; break; }
                }
                if (prodKey) {
                    let serieKey = e.serie.replace(/[.#$\/\[\]]/g, '_');
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/estado`] = 'Despachada';
                    actualizaciones[`logistica_catalogo/${prodKey}/series/${serieKey}/documentoReserva`] = null;
                }
            });
        }

        db.ref().update(actualizaciones).then(() => {
            alert("¡Packing List Emitido! Las series ahora están Despachadas.");
            window.mostrarPacking();
        }).catch(err => alert("Error: " + err.message));
    };

    // Cargar el catálogo en segundo plano al entrar a Packing para poder actualizar las series
    if (typeof firebase !== 'undefined' && db) {
        db.ref('logistica_catalogo').once('value').then(snap => { window.catalogoPacking = snap.val() || {}; });
    }

    window.generarPDFPacking = function() {
        // (Lógica de PDF simplificada)
        alert("La previsualización del PDF se generará aquí con los bultos y medidas.");
    };

})();
