/* Módulo de Logística - Packing List (con Base de Datos de Clientes) */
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
                        <div><label>N° de Packing (Centro de Costo) *</label><input id="pack-num" placeholder="Ej: 26450001" style="width:100%"></div>
                        <div><label>Orden de Compra (OC)</label><input id="pack-oc" placeholder="Ej: 4100789546" style="width:100%"></div>
                        <div><label>Guía de Remisión</label><input id="pack-guia" placeholder="Ej: T002-1078" style="width:100%"></div>
                        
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
                    <p class="mu">Asigne cada equipo a un bulto usando el menú desplegable.</p>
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

    window.cargarClientesParaPacking = function() {
        if (!db) return;
        db.ref('logistica_clientes').once('value').then(snap => {
            const data = snap.val() || {};
            const sel = document.getElementById('sel-cliente-packing');
            const clientes = Object.values(data);
            
            if (clientes.length === 0) {
                sel.innerHTML = '<option value="">No hay clientes registrados (puede escribir a mano abajo)</option>';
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

    // (El resto de funciones - cargarPickingEnPacking, agregarBulto, renderizar, emitirPacking, generarPDFPacking - se mantienen exactamente igual que en el mensaje anterior).
    // Pega aquí debajo el resto de funciones de Packing que ya tenías.
    
})();
