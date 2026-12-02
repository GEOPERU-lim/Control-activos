/* Módulo de Logística - Entrega 1: Catálogo Real (Versión con Lectura de Series) */
(function() {
    // 1. INYECTAR EL BOTÓN EN EL MENÚ LATERAL Y EN EL INICIO
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-logistica')) {
            clearInterval(intervalo);
            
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

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) {
        db = firebase.database();
    }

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
                <input id="cat-file" type="file" accept=".xlsx, .xls, .csv" hidden onchange="window.procesarExcel(this)">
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

        document.getElementById('cat-buscar').addEventListener('input', (e) => {
            window.filtrarCatalogo(e.target.value);
        });

        window.cargarCatalogoDesdeFirebase();
    };

    window.cargarCatalogoDesdeFirebase = function() {
        if (!db) return;
        db.ref('logistica_catalogo').once('value').then((snapshot) => {
            const data = snapshot.val() || {};
            window.datosCatalogo = data;
            document.getElementById('cat-status').textContent = "Datos cargados";
            window.renderizarTabla(Object.values(data));
        }).catch((error) => {
            document.getElementById('cat-tbody').innerHTML = `<tr><td colspan="5">Error al cargar: ${error.message}</td></tr>`;
        });
    };

    window.renderizarTabla = function(listaProductos) {
        const tbody = document.getElementById('cat-tbody');
        if (!listaProductos || listaProductos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No hay productos. Importa el Excel del sistema para comenzar.</td></tr>';
            return;
        }
        listaProductos.sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)));
        tbody.innerHTML = listaProductos.map(p => {
            const totalSeries = p.series ? Object.keys(p.series).length : 0;
            const seriesStr = p.series ? Object.values(p.series).map(s => {
                let color = '#237a46';
                if (s.estado === 'Revisar') color = '#8a6200';
                if (s.estado === 'Despachada' || s.estado === 'Reservada') color = '#b13a3a';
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

    window.filtrarCatalogo = function(texto) {
        if (!window.datosCatalogo) return;
        const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const filtrados = Object.values(window.datosCatalogo).filter(p => {
            const strBusqueda = `${p.codigo} ${p.descripcion} ${Object.keys(p.series || {}).join(' ')}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            return strBusqueda.includes(t);
        });
        window.renderizarTabla(filtrados);
    };

        window.procesarExcel = function(input) {
        if (!input.files || input.files.length === 0) return;
        const file = input.files[0];
        
        document.getElementById('cat-status').textContent = "Leyendo archivo...";

        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array', cellDates: false, raw: true});
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                
                // Leemos como matriz
                const rows = XLSX.utils.sheet_to_json(firstSheet, {header: 1, defval: ''});
                
                // --- DIAGNÓSTICO ---
                let mensaje = "DIAGNÓSTICO DEL EXCEL:\n\n";
                mensaje += "Total de filas leídas: " + rows.length + "\n\n";
                
                // Mostrar las primeras 15 filas para ver dónde están los títulos
                for(let i=0; i < Math.min(15, rows.length); i++) {
                    if (rows[i] && rows[i].length > 0) {
                        // Buscar si hay algo interesante en esta fila
                        const filaTexto = rows[i].filter(c => String(c).trim() !== '').join(" | ");
                        if (filaTexto.length > 0) {
                            mensaje += "Fila " + (i+1) + ": " + filaTexto.substring(0, 100) + "\n";
                        }
                    }
                }
                
                alert(mensaje);
                document.getElementById('cat-status').textContent = "Diagnóstico completado";

            } catch (error) {
                alert("Error al leer Excel: " + error.message);
            }
        };
        reader.readAsArrayBuffer(file);
    };

    // --- FUNCIÓN CORREGIDA PARA LEER LAS SERIES (COLUMNAS EXACTAS) ---
    window.procesarFilasExcel = function(rows) {
        let productos = {};
        let alertas = [];
        
        // Índices exactos basados en tu archivo inv511.xls
        let colCodigo = 2;  // Columna C
        let colDesc = 8;    // Columna I
        let colSerie = 17;  // Columna R
        let colStock = 25;  // Columna Z
        let colUnidad = 30; // Columna AE

        let codigoActual = null;
        let descActual = "";
        let unidadActual = "UND";

        // 1. Recorrer todas las filas del Excel
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0) continue;

            // Leer los valores de las columnas clave
            const cCod = row[colCodigo] ? String(row[colCodigo]).trim() : '';
            const cDesc = row[colDesc] ? String(row[colDesc]).trim() : '';
            const cSerie = row[colSerie] ? String(row[colSerie]).trim() : '';
            const cStock = row[colStock] ? String(row[colStock]).trim() : '';

            // Ignorar filas de cabecera, títulos o totales
            if (cCod.includes("GEOSINERGIA") || cCod === "CODIGO" || cCod.includes("DEL ARTICULO") || cCod.includes("Total Series")) continue;
            if (cSerie.includes("Total Series")) continue;

            // 2. Si hay un código de producto en la columna C, es una nueva fila de producto
            if (cCod && cCod.length > 0) {
                codigoActual = cCod;
                descActual = cDesc;
                const cUnd = row[colUnidad] ? String(row[colUnidad]).trim() : '';
                if (cUnd) unidadActual = cUnd;
                
                if (!productos[codigoActual]) {
                    productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: unidadActual, series: {} };
                }
            }

            // 3. Si hay una serie en la columna R, la agregamos al producto actual
            if (codigoActual && cSerie && cSerie.length > 0) {
                const stockNum = parseFloat(cStock);
                let estado = "En almacén";

                // Alertas
                if (!isNaN(stockNum) && stockNum < 0) {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie ${cSerie} con stock negativo (${stockNum}).`);
                } else if (cSerie === "0" || cSerie === "0.0") {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie inválida "0".`);
                } else if (cSerie.startsWith('.') || cSerie.endsWith('.')) {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie con punto (${cSerie}).`);
                }

                productos[codigoActual].series[cSerie] = {
                    serie: cSerie, stock: isNaN(stockNum) ? cStock : stockNum, estado: estado
                };
            }
        }

        // Mostrar alertas
        const divAlertas = document.getElementById('cat-alertas');
        const listaAlertas = document.getElementById('cat-alertas-lista');
        if (alertas.length > 0) {
            divAlertas.style.display = 'block';
            listaAlertas.innerHTML = alertas.map(a => `<div>• ${a}</div>`).join('');
        } else {
            divAlertas.style.display = 'none';
        }

        // Contar resultados
        const totalProds = Object.keys(productos).length;
        let totalSeries = 0;
        Object.values(productos).forEach(p => totalSeries += Object.keys(p.series).length);

        document.getElementById('cat-status').textContent = `Listo: ${totalProds} productos, ${totalSeries} series`;

        if (confirm(`Se han leído ${totalProds} productos y ${totalSeries} series. ¿Deseas guardarlos?`)) {
            guardarEnFirebase(productos);
        }
    };

    function guardarEnFirebase(productos) {
        if (!db) return alert("No hay conexión a Firebase.");
        document.getElementById('cat-status').textContent = "Guardando en la nube...";
        
        const datosLimpios = {};
        for (const cod in productos) {
            const codLimpio = cod.replace(/[.#$\/\[\]]/g, '_');
            datosLimpios[codLimpio] = productos[cod];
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

    window.exportarCatalogo = function() {
        alert("La exportación estará disponible próximamente.");
    };

})();
