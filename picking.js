/* Módulo de Logística - Picking (Con Componentes, Lista Completa y Edición) */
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
                /* CORRECCIÓN: Estilo para que el componente se vea en modo oscuro */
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

    // --- NUEVO: BUSCADOR COMPLETO (Sin límite de 20) ---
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
                    // Mostramos TODAS las series que coincidan y estén en almacén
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
            // Aumentamos el límite de 20 a 100 para mostrar todas las series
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

    // --- NUEVO: EDITAR DESCRIPCIÓN SOLO EN EL PICKING ---
    window.editarDescripcionItem = function(index) {
        const item = window.pickingData.equipos[index];
        if (!item) return;
        const nuevaDesc = prompt("Edite la descripción para este documento (no afecta el catálogo):", item.desc);
        if (nuevaDesc !== null && nuevaDesc.trim() !== "") {
            item.desc = nuevaDesc.trim();
            window.renderizarTablaPicking();
        }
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

    window.actualizarPickingData = function(campo, valor) { window.pickingData[campo] = valor; };

    window.cargarCatalogoParaPicking = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            window.catalogoPicking = snapshot.val() || {};
            document.getElementById('pick-status').textContent = "Catálogo cargado";
        });
    };

    // ... (El resto de funciones: cargarListaPickings, editarPicking, guardarPickingEnFirebase, actualizarPickingEnFirebase, anularPickingDesdeLista, anularPicking, ejecutarAnulacion, agregarManualDesdeFormulario, quitarDelPicking, renderizarTablaPicking, generarPDFPicking) ...
    // ASEGÚRATE DE CONSERVAR TUS FUNCIONES ACTUALES AQUÍ.
    
    // --- RENDERIZAR TABLA CON BOTÓN DE EDITAR ---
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
            
            return `
                <tr>
                    <td><b>${e.codigo}</b></td>
                    <td>
                        ${e.desc} ${e.esManual ? '<span class="bd" style="background:#fcefd0; color:#8a6200; font-size:10px;">Manual</span>' : ''}
                        ${!window.pickingEditando ? `<button class="sm" style="margin-left:5px; padding:0 5px;" onclick="window.editarDescripcionItem(${index})">✎</button>` : ''}
                        ${compsHtml}
                    </td>
                    <td>${e.serie}</td>
                    <td><span class="tag" data-s="En stock">En almacén</span></td>
                    <td>
                        ${window.pickingEditando ? '' : `
                            <button class="sm" onclick="window.agregarComponenteAItem(${index})">+ Comp</button>
                            <button class="sm dg" onclick="window.quitarDelPicking('${e.serie}')">Quitar</button>
                        `}
                    </td>
                </tr>
            `;
        }).join('');
    };
})();
