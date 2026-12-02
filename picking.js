/* Módulo de Logística - Entrega 2: Picking */
(function() {
    // 1. INYECTAR EL BOTÓN EN EL MENÚ LATERAL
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
            // Lo insertamos debajo de Logística
            const btnLogistica = document.getElementById('menu-logistica');
            if (btnLogistica) {
                btnLogistica.parentNode.insertBefore(nuevoBoton, btnLogistica.nextSibling);
            } else {
                sb.appendChild(nuevoBoton);
            }
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
        db = firebase.database();
    }

    // 2. PANTALLA PRINCIPAL DEL PICKING
    window.mostrarPicking = function() {
        const app = document.getElementById('app');
        if (!app) return;
        
        app.innerHTML = `
            <div class="top">
                <h2>Preparación de Picking</h2>
                <span class="bd" id="pick-status">Esperando datos...</span>
            </div>
            
            <div class="cd">
                <h3>Datos del Documento</h3>
                <div class="fg" style="margin-bottom: 15px;">
                    <div><label>N° de Picking</label><input id="pick-doc" placeholder="Ej: PICK-001" style="width:100%"></div>
                    <div><label>Cliente</label><input id="pick-cliente" placeholder="Nombre del cliente" style="width:100%"></div>
                    <div><label>Orden de Compra</label><input id="pick-oc" placeholder="Ej: OC-7000081512" style="width:100%"></div>
                    <div><label>Guía de Remisión</label><input id="pick-guia" placeholder="Ej: GR-12345" style="width:100%"></div>
                </div>
            </div>

            <div class="cd">
                <h3>Buscar Equipo en Almacén</h3>
                <p class="mu" style="font-size:12px; margin-top:0;">Escriba el código o la serie. Solo aparecerán equipos "En almacén".</p>
                <div style="display:flex; gap:10px; margin-bottom:10px;">
                    <input id="pick-buscador" placeholder="Ej: G38-212 o 245639..." style="flex:1;">
                    <button class="pr" onclick="window.buscarEquipoPicking()">Buscar</button>
                </div>
                <div id="pick-resultados" style="max-height: 200px; overflow-y: auto; background: #f9f9f9; border: 1px solid #ddd; padding: 10px; border-radius: 6px; font-size: 13px; display:none;">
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
                <button onclick="window.mostrarCatalogo()">Cancelar</button>
                <button class="pr" onclick="alert('Próximamente: Guardar Picking')">Guardar y Completar Picking</button>
            </div>
        `;

        // Lógica del buscador
        document.getElementById('pick-buscador').addEventListener('keypress', function (e) {
            if (e.key === 'Enter') window.buscarEquipoPicking();
        });

        // Cargar productos en memoria desde el catálogo
        window.cargarCatalogoParaPicking();
    };

    window.cargarCatalogoParaPicking = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            window.catalogoPicking = snapshot.val() || {};
            document.getElementById('pick-status').textContent = "Catálogo cargado";
        });
    };

    // 3. BUSCADOR DE EQUIPOS
    window.buscarEquipoPicking = function() {
        const query = document.getElementById('pick-buscador').value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const divResultados = document.getElementById('pick-resultados');
        if (!query) return;

        if (!window.catalogoPicking) {
            alert("Espere un momento, el catálogo se está cargando...");
            return;
        }

        let resultados = [];
        // Buscar en el catálogo
        Object.values(window.catalogoPicking).forEach(prod => {
            // Verificar si el código o descripción coinciden
            const matchProd = `${prod.codigo} ${prod.descripcion}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(query);
            
            // Buscar en las series
            if (prod.series) {
                Object.values(prod.series).forEach(s => {
                    const matchSerie = s.serie.toLowerCase().includes(query);
                    if ((matchProd || matchSerie) && s.estado === 'En almacén') {
                        resultados.push({ prod, s });
                    }
                });
            }
        });

        if (resultados.length === 0) {
            divResultados.style.display = 'block';
            divResultados.innerHTML = '<div style="color:#b13a3a;">No se encontraron equipos disponibles con ese criterio.</div>';
            return;
        }

        divResultados.style.display = 'block';
        divResultados.innerHTML = resultados.slice(0, 15).map(r => `
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #eee; padding:5px 0;">
                <div>
                    <b>${r.prod.codigo}</b> - ${r.prod.descripcion} <br>
                    <span style="color:#2a4d8f; font-weight:bold;">Serie: ${r.s.serie}</span>
                </div>
                <button class="sm pr" onclick="window.agregarAlPicking('${r.prod.codigo}', '${r.s.serie}', '${r.prod.descripcion}')">+ Agregar</button>
            </div>
        `).join('');
    };

    // 4. AGREGAR EQUIPO AL PICKING
    window.agregarAlPicking = function(codigo, serie, desc) {
        // Validar que no esté ya en la tabla
        const tabla = document.getElementById('pick-tabla');
        if (tabla.innerHTML.includes('Aún no hay equipos')) {
            tabla.innerHTML = '';
        }

        // Crear fila
        const tr = document.createElement('tr');
        tr.id = `fila-${serie}`;
        tr.innerHTML = `
            <td><b>${codigo}</b></td>
            <td>${desc}</td>
            <td>${serie}</td>
            <td><span class="tag" data-s="En stock">En almacén</span></td>
            <td><button class="sm dg" onclick="document.getElementById('fila-${serie}').remove()">Quitar</button></td>
        `;
        tabla.appendChild(tr);
        
        // Limpiar buscador
        document.getElementById('pick-buscador').value = '';
        document.getElementById('pick-resultados').style.display = 'none';
    };

})();
