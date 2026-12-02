/* Módulo de Logística - Entrega 1: Catálogo Real */
(function() {
    // 1. INYECTAR EL BOTÓN EN EL MENÚ LATERAL Y EN EL INICIO
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-logistica')) {
            clearInterval(intervalo);
            
            // Botón lateral
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-logistica';
            nuevoBoton.innerHTML = '<span class="ic i1">📦</span><span class="lb">Logística</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarCatalogo();
            };
            const btnProveedores = document.querySelector('.sb a[data-v="v"]');
            if (btnProveedores) btnProveedores.parentNode.insertBefore(nuevoBoton, btnProveedores.nextSibling);
            
            // Tarjeta en la pantalla de Inicio
            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-logistica')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-logistica';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarCatalogo;
                    hc.innerHTML = `<div class="hi">📦</div><h3>Logística</h3><p>Catálogo de productos, series y stock.</p><b>Módulo nuevo</b>`;
                    hm.appendChild(hc);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    // 2. VARIABLES GLOBALES DEL MÓDULO
    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
        db = firebase.database();
    }

    // 3. FUNCIÓN PRINCIPAL: MOSTRAR CATÁLOGO
    window.mostrarCatalogo = function() {
        const app = document.getElementById('app');
        if (!app) return;
        
        app.innerHTML = `
            <div class="top">
                <h2>Catálogo de Equipos</h2>
                <span class="bd" id="cat-status">Conectando...</span>
            </div>
            <div class="tl">
                <input id="cat-buscar" placeholder="Buscar por código, serie o descripción..." style="min-width:300px">
                <button class="pr" onclick="document.getElementById('cat-file').click()">Importar Excel del Sistema</button>
                <input id="cat-file" type="file" accept=".xlsx, .xls" hidden onchange="window.procesarExcel(this)">
                <button onclick="window.exportarCatalogo()">Exportar a Excel</button>
            </div>
            <div class="cd" id="cat-alertas" style="display:none; border-left: 5px solid var(--y); background: #fff8e1; color: #333;">
                <h3 style="color: #8a6200;">⚠️ Alertas de Importación</h3>
                <div id="cat-alertas-lista" style="font-size: 13px; max-height: 150px; overflow-y: auto;"></div>
            </div>
            <div class="cd">
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descripción</th>
                            <th>Unidad</th>
                            <th>Series (Stock)</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody id="cat-tbody">
                        <tr><td colspan="5" style="text-align:center; padding: 20px;">Cargando datos...</td></tr>
                    </tbody>
                </table>
            </div>
        `;

        // Evento de búsqueda
        document.getElementById('cat-buscar').addEventListener('input', (e) => {
            window.filtrarCatalogo(e.target.value);
        });

        window.cargarCatalogoDesdeFirebase();
    };

    // 4. CARGAR DATOS DESDE FIREBASE
    window.cargarCatalogoDesdeFirebase = function() {
        if (!db) {
            document.getElementById('cat-tbody').innerHTML = '<tr><td colspan="5">Error: No hay conexión con Firebase.</td></tr>';
            return;
        }
        
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            const data = snapshot.val() || {};
            window.datosCatalogo = data; // Guardar en memoria global
            document.getElementById('cat-status').textContent = "Datos cargados";
            window.renderizarTabla(Object.values(data));
        }).catch((error) => {
            console.error(error);
            document.getElementById('cat-tbody').innerHTML = `<tr><td colspan="5">Error al cargar: ${error.message}</td></tr>`;
        });
    };

    // 5. RENDERIZAR LA TABLA
    window.renderizarTabla = function(listaProductos) {
        const tbody = document.getElementById('cat-tbody');
        if (!listaProductos || listaProductos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No hay productos. Importa el Excel del sistema para comenzar.</td></tr>';
            return;
        }

        // Ordenar por código
        listaProductos.sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)));

        tbody.innerHTML = listaProductos.map(p => {
            const totalSeries = p.series ? Object.keys(p.series).length : 0;
            const seriesStr = p.series ? Object.values(p.series).map(s => {
                let color = '#237a46'; // verde
                if (s.estado === 'Revisar') color = '#8a6200'; // amarillo
                if (s.estado === 'Despachada' || s.estado === 'Reservada') color = '#b13a3a'; // rojo
                return `<span style="display:inline-block; margin:2px; padding:2px 6px; border-radius:4px; font-size:11px; background:#eee; color:${color}; border:1px solid ${color};">${s.serie} (${s.stock})</span>`;
            }).join('') : 'Sin series';

            return `
                <tr>
                    <td><b>${p.codigo || '—'}</b></td>
                    <td>${p.descripcion || '—'}</td>
                    <td>${p.unidad || '—'}</td>
                    <td>${totalSeries} series <div style="margin-top:4px; max-height:60px; overflow-y:auto;">${seriesStr}</div></td>
                    <td><button class="sm">Editar</button></td>
                </tr>
            `;
        }).join('');
    };

    // 6. FILTRO DE BÚSQUEDA
    window.filtrarCatalogo = function(texto) {
        if (!window.datosCatalogo) return;
        const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // Quitar tildes
        const filtrados = Object.values(window.datosCatalogo).filter(p => {
            const strBusqueda = `${p.codigo} ${p.descripcion} ${Object.keys(p.series || {}).join(' ')}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return strBusqueda.includes(t);
        });
        window.renderizarTabla(filtrados);
    };

// 7. PROCESAR EL EXCEL DEL SISTEMA (inv511.xls)
    window.procesarExcel = function(input) {
        if (!input.files || input.files.length === 0) return;
        const file = input.files[0];
        
        document.getElementById('cat-status').textContent = "Leyendo archivo...";

        // Usamos FileReader para leer el archivo real
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                // { type: 'array' } funciona para .xls y .xlsx
                const workbook = XLSX.read(new Uint8Array(e.target.result), { type: 'array', cellDates: true });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                
                // Convertimos a matriz. header:1 significa que cada fila es un arreglo.
                // raw: false fuerza a que los datos se lean como texto si es necesario.
                const rows = XLSX.utils.sheet_to_json(firstSheet, {header: 1, defval: '', raw: false});
                
                window.procesarFilasExcel(rows);

            } catch (error) {
                console.error(error);
                alert("Error al leer el archivo Excel: " + error.message);
                document.getElementById('cat-status').textContent = "Error";
            }
        };
        reader.readAsArrayBuffer(file);
    };

    // 8. LÓGICA DE EXTRACCIÓN DEL EXCEL
    window.procesarFilasExcel = function(rows) {
        let productos = {};
        let codigoActual = null;
        let descActual = "";
        let unidadActual = "UND";
        let alertas = [];

        // Recorremos todas las filas
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length < 10) continue;

            // Buscar si es una fila de cabecera de producto (tiene texto en columna C (índice 2) y texto en columna I (índice 8))
            const colC = String(row[2] || '').trim();
            const colI = String(row[8] || '').trim();
            
            // Ignorar filas de cabecera de página o títulos
            if (colC.includes("GEOSINERGIA") || colC.includes("CODIGO") || colI.includes("DESCRIPCION") || colC.includes("DEL ARTICULO") || colC.includes("ALMACEN")) {
                continue;
            }

            // Si hay un código en la columna C, es un producto nuevo
            if (colC && !colC.includes("Total Series")) {
                codigoActual = colC;
                descActual = colI;
                // La unidad suele estar en la columna AE (índice 30), si no, por defecto UND
                unidadActual = String(row[30] || 'UND').trim();
                
                if (!productos[codigoActual]) {
                    productos[codigoActual] = {
                        codigo: codigoActual,
                        descripcion: descActual,
                        unidad: unidadActual,
                        series: {}
                    };
                }
            }

            // Si hay una serie, está en la columna R (índice 17)
            const serie = String(row[17] || '').trim();
            // El stock está en la columna Z (índice 25)
            const stockStr = String(row[25] || '').trim();
            
            // Si tenemos código y una serie válida (no vacía y no "Total Series")
            if (codigoActual && serie && !serie.includes("Total Series")) {
                const stockNum = parseFloat(stockStr);
                let estado = "En almacén";

                // ALERTAS SOLICITADAS
                if (!isNaN(stockNum) && stockNum < 0) {
                    estado = "Revisar";
                    alertas.push(`Producto ${codigoActual}: Serie ${serie} tiene stock negativo (${stockNum}).`);
                } else if (serie === "0" || serie === "0.0") {
                    estado = "Revisar";
                    alertas.push(`Producto ${codigoActual}: Serie inválida "0".`);
                } else if (serie.startsWith('.') || serie.endsWith('.')) {
                    estado = "Revisar";
                    alertas.push(`Producto ${codigoActual}: Serie con punto al inicio/final (${serie}).`);
                }

                productos[codigoActual].series[serie] = {
                    serie: serie,
                    stock: isNaN(stockNum) ? stockStr : stockNum,
                    estado: estado
                };
            }
        }

        // Mostrar alertas en pantalla si hay alguna
        const divAlertas = document.getElementById('cat-alertas');
        const listaAlertas = document.getElementById('cat-alertas-lista');
        if (alertas.length > 0) {
            divAlertas.style.display = 'block';
            listaAlertas.innerHTML = alertas.map(a => `<div>• ${a}</div>`).join('');
        } else {
            divAlertas.style.display = 'none';
        }

        // RESUMEN Y GUARDADO
        const totalProds = Object.keys(productos).length;
        let totalSeries = 0;
        Object.values(productos).forEach(p => totalSeries += Object.keys(p.series).length);

        document.getElementById('cat-status').textContent = `Listo: ${totalProds} productos, ${totalSeries} series`;

        if (confirm(`Se han leído ${totalProds} productos y ${totalSeries} series. ¿Deseas guardarlos en la base de datos? (Se sobrescribirán los anteriores)`)) {
            guardarEnFirebase(productos);
        }
    };

    // 9. GUARDAR EN FIREBASE
    function guardarEnFirebase(productos) {
        if (!db) return alert("No hay conexión a Firebase.");
        
        document.getElementById('cat-status').textContent = "Guardando en la nube...";
        
        // Firebase no permite guardar arreglos directos en la raíz si tienen caracteres especiales, así que limpiamos las llaves
        const datosLimpios = {};
        for (const cod in productos) {
            // Reemplazar puntos y otros caracteres no válidos en Firebase para el código
            const codLimpio = cod.replace(/[.#$\/\[\]]/g, '_');
            datosLimpios[codLimpio] = productos[cod];
            
            // Limpiar también las llaves de las series (por los puntos al final)
            const seriesLimpias = {};
            for (const s in productos[cod].series) {
                const sLimpia = s.replace(/[.#$\/\[\]]/g, '_');
                seriesLimpias[sLimpia] = productos[cod].series[s];
            }
            datosLimpios[codLimpio].series = seriesLimpias;
        }

        db.ref('logistica_catalogo').set(datosLimpios).then(() => {
            alert("¡Catálogo guardado con éxito!");
            document.getElementById('cat-status').textContent = "Guardado";
            window.cargarCatalogoDesdeFirebase();
        }).catch(err => {
            alert("Error al guardar: " + err.message);
            document.getElementById('cat-status').textContent = "Error al guardar";
        });
    }

    // 10. EXPORTAR
    window.exportarCatalogo = function() {
        alert("La exportación estará disponible en la próxima actualización.");
    };

})();
