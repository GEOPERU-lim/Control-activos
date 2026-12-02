/* Módulo de Logística - Entrega 2: Picking (Versión Mejorada) */
(function() {
    // Variables globales para mantener los datos si sales de la pantalla
    window.pickingData = {
        doc: '', cliente: '', oc: '', guia: '', equipos: []
    };

    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-picking')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-picking';
            nuevoBoton.innerHTML = '<span class="ic i1">📝</span><span class="lb">Picking</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarPicking();
            };
            const btnLogistica = document.getElementById('menu-logistica');
            if (btnLogistica) btnLogistica.parentNode.insertBefore(nuevoBoton, btnLogistica.nextSibling);
            else sb.appendChild(nuevoBoton);
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
        db = firebase.database();
    }

    window.mostrarPicking = function() {
        const app = document.getElementById('app');
        if (!app) return;
        
        app.innerHTML = `
            <style>
                /* Estilos para corregir el contraste del buscador */
                .pick-resultado-item { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #ddd; padding:8px 0; }
                .pick-resultado-item:hover { background-color: #f0f4f8; }
                .pick-resultado-text { color: #1b2433; } /* Texto oscuro para fondo claro */
                .pick-resultado-code { color: #2a4d8f; font-weight: bold; }
                .pick-resultado-serie { color: #237a46; font-weight: bold; }
            </style>
            <div class="top">
                <h2>Preparación de Picking</h2>
                <span class="bd" id="pick-status">Esperando datos...</span>
            </div>
            
            <div class="cd">
                <h3>Datos del Documento</h3>
                <div class="fg" style="margin-bottom: 15px;">
                    <div><label>N° de Picking</label><input id="pick-doc" placeholder="Ej: PICK-001" style="width:100%" value="${window.pickingData.doc}" onchange="window.actualizarPickingData('doc', this.value)"></div>
                    <div><label>Cliente</label><input id="pick-cliente" placeholder="Nombre del cliente" style="width:100%" value="${window.pickingData.cliente}" onchange="window.actualizarPickingData('cliente', this.value)"></div>
                    <div><label>Orden de Compra</label><input id="pick-oc" placeholder="Ej: OC-7000081512" style="width:100%" value="${window.pickingData.oc}" onchange="window.actualizarPickingData('oc', this.value)"></div>
                    <div><label>Guía de Remisión</label><input id="pick-guia" placeholder="Ej: GR-12345" style="width:100%" value="${window.pickingData.guia}" onchange="window.actualizarPickingData('guia', this.value)"></div>
                </div>
            </div>

            <div class="cd">
                <h3>Buscar Equipo en Almacén</h3>
                <p class="mu" style="font-size:12px; margin-top:0;">Escriba el código o la serie. Puede agregar varios seguidos.</p>
                <div style="display:flex; gap:10px; margin-bottom:10px;">
                    <input id="pick-buscador" placeholder="Ej: G38-212 o 245639..." style="flex:1;">
                    <button class="pr" onclick="window.buscarEquipoPicking()">Buscar</button>
                </div>
                <div id="pick-resultados" style="max-height: 250px; overflow-y: auto; background: #ffffff; border: 1px solid #ccc; padding: 10px; border-radius: 6px; font-size: 13px; display:none; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);">
                    <!-- Aquí se muestran los resultados -->
                </div>
            </div>

            <div class="cd">
                <h3>Equipos a Preparar</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descripción</th>
                            <th>Serie</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="pick-tabla">
                        <tr><td colspan="5" style="text-align:center; color:#888;">Aún no hay equipos agregados.</td></tr>
                    </tbody>
                </table>
            </div>
            
            <div style="text-align:right; margin-top: 20px;">
                <button onclick="window.mostrarCatalogo()">Volver al Catálogo</button>
                <button class="pr" onclick="window.generarPDFPicking()">Previsualizar / Generar PDF</button>
                <button class="pr" onclick="alert('Próximamente: Guardar en Firebase')">Guardar Picking</button>
            </div>
        `;

        document.getElementById('pick-buscador').addEventListener('keypress', function (e) {
            if (e.key === 'Enter') window.buscarEquipoPicking();
        });

        window.cargarCatalogoParaPicking();
        window.renderizarTablaPicking();
    };

    window.actualizarPickingData = function(campo, valor) {
        window.pickingData[campo] = valor;
    };

    window.cargarCatalogoParaPicking = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            window.catalogoPicking = snapshot.val() || {};
            document.getElementById('pick-status').textContent = "Catálogo cargado";
        });
    };

    window.buscarEquipoPicking = function() {
        const query = document.getElementById('pick-buscador').value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const divResultados = document.getElementById('pick-resultados');
        if (!query) return;

        if (!window.catalogoPicking) {
            alert("Espere un momento, el catálogo se está cargando...");
            return;
        }

        let resultados = [];
        Object.values(window.catalogoPicking).forEach(prod => {
            const matchProd = `${prod.codigo} ${prod.descripcion}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(query);
            
            if (prod.series) {
                Object.values(prod.series).forEach(s => {
                    const matchSerie = s.serie.toLowerCase().includes(query);
                    // Solo mostrar si está en almacén y NO está ya en la lista actual
                    const yaAgregado = window.pickingData.equipos.some(e => e.serie === s.serie);
                    if ((matchProd || matchSerie) && s.estado === 'En almacén' && !yaAgregado) {
                        resultados.push({ prod, s });
                    }
                });
            }
        });

        if (resultados.length === 0) {
            divResultados.style.display = 'block';
            divResultados.innerHTML = '<div style="color:#b13a3a; font-weight:bold;">No se encontraron equipos disponibles o ya están agregados a la lista.</div>';
            return;
        }

        divResultados.style.display = 'block';
        divResultados.innerHTML = resultados.slice(0, 20).map(r => `
            <div class="pick-resultado-item">
                <div class="pick-resultado-text">
                    <span class="pick-resultado-code">${r.prod.codigo}</span> - ${r.prod.descripcion} <br>
                    <span class="pick-resultado-serie">Serie: ${r.s.serie}</span>
                </div>
                <button class="sm pr" onclick="window.agregarAlPicking('${r.prod.codigo}', '${r.s.serie}', '${r.prod.descripcion}')">+ Agregar</button>
            </div>
        `).join('');
    };

    window.agregarAlPicking = function(codigo, serie, desc) {
        // Evitar duplicados
        if (window.pickingData.equipos.some(e => e.serie === serie)) return;

        window.pickingData.equipos.push({ codigo, serie, desc });
        window.renderizarTablaPicking();
        
        // Refrescar búsqueda para que desaparezca el que ya agregamos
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
                <td>${e.desc}</td>
                <td>${e.serie}</td>
                <td><span class="tag" data-s="En stock">En almacén</span></td>
                <td><button class="sm dg" onclick="window.quitarDelPicking('${e.serie}')">Quitar</button></td>
            </tr>
        `).join('');
    };

    // 5. PREVISUALIZACIÓN DEL PDF
    window.generarPDFPicking = function() {
        if (window.pickingData.equipos.length === 0) {
            alert("Agregue al menos un equipo para generar el PDF.");
            return;
        }

        // Crear una ventana nueva para imprimir (simula el PDF)
        const ventana = window.open('', '_blank');
        const html = `
            <html>
            <head>
                <title>Picking ${window.pickingData.doc || 'Borrador'}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
                    .header { border-bottom: 2px solid #12203b; padding-bottom: 10px; margin-bottom: 20px; display: flex; justify-content: space-between; }
                    .header h1 { margin: 0; color: #12203b; font-size: 24px; }
                    .info { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 30px; font-size: 14px; }
                    .info div { border-bottom: 1px solid #eee; padding: 5px 0; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th { background: #12203b; color: white; padding: 10px; text-align: left; font-size: 12px; }
                    td { padding: 10px; border-bottom: 1px solid #ddd; font-size: 12px; }
                    .firmas { margin-top: 60px; display: flex; justify-content: space-between; }
                    .firma-linea { border-top: 1px solid #333; width: 200px; text-align: center; padding-top: 5px; font-size: 12px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <h1>Preparación de Picking</h1>
                        <div>Geosinergia Servicios de Ingeniería Perú SAC</div>
                    </div>
                    <div style="text-align: right;">
                        <div><b>Documento:</b> ${window.pickingData.doc || 'S/N'}</div>
                        <div><b>Fecha:</b> ${new Date().toLocaleDateString()}</div>
                    </div>
                </div>
                <div class="info">
                    <div><b>Cliente:</b> ${window.pickingData.cliente || 'No especificado'}</div>
                    <div><b>Orden de Compra:</b> ${window.pickingData.oc || 'No especificada'}</div>
                    <div><b>Guía de Remisión:</b> ${window.pickingData.guia || 'No especificada'}</div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descripción</th>
                            <th>Serie</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${window.pickingData.equipos.map(e => `
                            <tr>
                                <td><b>${e.codigo}</b></td>
                                <td>${e.desc}</td>
                                <td>${e.serie}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="firmas">
                    <div class="firma-linea">Preparado por (Almacén)</div>
                    <div class="firma-linea">Revisado por (Logística)</div>
                </div>
                <script>
                    window.onload = function() { window.print(); }
                <\/script>
            </body>
            </html>
        `;
        ventana.document.write(html);
        ventana.document.close();
    };

})();
