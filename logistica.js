/* Módulo de Logística - Catálogo (Lector Universal Excel/TXT) */
(function() {
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-logistica')) {
            clearInterval(intervalo);
            
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-logistica';
            nuevoBoton.innerHTML = '<span class="ic i1"><i class="ti ti-clipboard-list" style="font-size:20px;"></i></span><span class="lb">Logística</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarCatalogo();
            };
            const btnProveedores = document.querySelector('.sb a[data-v="v"]');
            if (btnProveedores) btnProveedores.parentNode.insertBefore(nuevoBoton, btnProveedores.nextSibling);
            else sb.appendChild(nuevoBoton);
            
            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-logistica')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-logistica';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarCatalogo;
                    hc.innerHTML = `<div class="hi" style="color:#2a4d8f; font-size:40px;"><i class="ti ti-clipboard-list"></i></div><h3>Logística</h3><p>Catálogo de productos, series y stock.</p><b>Módulo nuevo</b>`;
                    hm.appendChild(hc);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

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
                <button class="pr" onclick="document.getElementById('cat-file').click()">Importar Archivo (Excel o TXT)</button>
                <input id="cat-file" type="file" accept=".xlsx, .xls, .txt, .csv" hidden onchange="window.procesarArchivo(this)">
                <button onclick="window.exportarCatalogo()">Exportar a Excel</button>
            </div>
            <div class="cd" id="cat-alertas" style="display:none; border-left: 5px solid var(--y); background: #fff8e1; color: #333;">
                <h3 style="color: #8a6200;">⚠️ Alertas de Importación</h3>
                <div id="cat-alertas-lista" style="font-size: 13px; max-height: 150px; overflow-y: auto;"></div>
            </div>
            <div class="cd">
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción</th><th>Unidad</th><th>Series (Stock)</th><th>Acciones</th></tr>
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
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No hay productos. Importa un archivo para comenzar.</td></tr>';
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

    // DETECTA SI ES EXCEL O TXT
    window.procesarArchivo = function(input) {
        if (!input.files || input.files.length === 0) return;
        const file = input.files[0];
        const nombre = file.name.toLowerCase();
        document.getElementById('cat-status').textContent = "Leyendo archivo...";

        if (nombre.endsWith('.txt') || nombre.endsWith('.csv')) {
            const reader = new FileReader();
            reader.onload = (e) => window.procesarLineasTxt(e.target.result);
            reader.readAsText(file);
        } else {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, {type: 'array', cellDates: false, raw: true});
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                    const rows = XLSX.utils.sheet_to_json(firstSheet, {header: 1, defval: ''});
                    window.procesarFilasExcel(rows);
                } catch (error) {
                    alert("Error al leer Excel: " + error.message);
                }
            };
            reader.readAsArrayBuffer(file);
        }
    };

    // LECTOR DE TEXTO (El que funcionaba)
    window.procesarLineasTxt = function(texto) {
        const lineas = texto.split(/\r?\n/);
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";

        for (let i = 0; i < lineas.length; i++) {
            let linea = lineas[i].trimEnd(); 
            if (!linea) continue;
            if (linea.includes("GEOSINERGIA") || linea.includes("STOCK  DE  ARTICULOS") || linea.includes("DETALLADO") || linea.includes("DEL       0C") || linea.includes("ARTICULO:") || linea.includes("CODIGO        DESCRIPCION") || linea.includes("Pag.")) continue;

            if (linea.includes("UND") && !linea.includes("Total Se")) {
                const match = linea.match(/^\s*([A-Z0-9\-\.]+)\s+(.+?)\s+UND/);
                if (match) {
                    codigoActual = match[1].trim();
                    descActual = match[2].trim();
                    if (!productos[codigoActual]) {
                        productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: "UND", series: {} };
                    }
                    continue;
                }
            }

            if (codigoActual) {
                const matchSerie = linea.match(/(?:01\s+)?([A-Z0-9\-\.]+)\s+(-?\d+(?:\.\d+)?)\s*$/);
                if (matchSerie) {
                    let serie = matchSerie[1].trim();
                    const stockStr = matchSerie[2];
                    if (serie.includes("Total") || serie.includes("Se") || serie === "01" || serie === "UND") continue;
                    const stockNum = parseFloat(stockStr);
                    let estado = "En almacén";
                    if (!isNaN(stockNum) && stockNum < 0) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie ${serie} con stock negativo (${stockNum}).`);
                    } else if (serie === "0" || serie === "0.0") {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie inválida "0".`);
                    } else if (serie.startsWith('.') || serie.endsWith('.')) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie con punto (${serie}).`);
                    }
                    productos[codigoActual].series[serie] = { serie: serie, stock: isNaN(stockNum) ? stockStr : stockNum, estado: estado };
                }
            }
        }
        mostrarResultados(productos, alertas);
    };

    // LECTOR DE EXCEL MEJORADO (Busca columnas dinámicamente)
    window.procesarFilasExcel = function(rows) {
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";

        // Buscar los títulos para saber en qué columnas están
        let colCod = 1, colDesc = 2, colSerie = 3, colStock = 5, colUnd = 6;
        for (let i = 0; i < Math.min(rows.length, 20); i++) {
            const row = rows[i];
            if (!row) continue;
            for (let j = 0; j < row.length; j++) {
                const val = String(row[j]).toUpperCase().trim();
                if (val === 'CODIGO') colCod = j;
                if (val.includes('DESCRIPCI')) colDesc = j;
                if (val.includes('SERIE') || val.includes('LOTE')) colSerie = j;
                if (val === 'STOCK') colStock = j;
                if (val === 'UND' || val === 'UNIDAD') colUnd = j;
            }
            if (rows[i][colCod] && String(rows[i][colCod]).toUpperCase().includes('CODIGO')) break;
        }

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length < 2) continue;

            let cCod = String(row[colCod] || '').trim();
            let cDesc = String(row[colDesc] || '').trim();
            let cSerie = String(row[colSerie] || '').trim();
            let cStock = String(row[colStock] || '').trim();
            let cUnd = String(row[colUnd] || '').trim();

            if (cCod.includes("GEOSINERGIA") || cDesc.includes("DESCRIPCI") || cCod === "TOTAL GENERAL" || cCod.includes("Total Series")) continue;

            // Si tiene "UND" en alguna parte, es un producto nuevo
            if (cCod !== "" && cCod !== "Total Series" && cDesc !== "" && cDesc !== "Total Series" && (cUnd === "UND" || cStock === "UND")) {
                codigoActual = cCod;
                descActual = cDesc;
                if (!productos[codigoActual]) {
                    productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: "UND", series: {} };
                }
                continue;
            }

            // Si hay serie y stock válido, es una serie
            if (codigoActual && cSerie !== "" && cSerie !== "Total Series" && cStock !== "" && !isNaN(parseFloat(cStock))) {
                const stockNum = parseFloat(cStock);
                let estado = "En almacén";
                if (stockNum < 0) {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie ${cSerie} con stock negativo (${stockNum}).`);
                } else if (cSerie === "0" || cSerie === "0.0") {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie inválida "0".`);
                } else if (cSerie.startsWith('.') || cSerie.endsWith('.')) {
                    estado = "Revisar"; alertas.push(`${codigoActual}: Serie con punto (${cSerie}).`);
                }
                productos[codigoActual].series[cSerie] = { serie: cSerie, stock: stockNum, estado: estado };
            }
        }
        mostrarResultados(productos, alertas);
    };

    function mostrarResultados(productos, alertas) {
        const divAlertas = document.getElementById('cat-alertas');
        const listaAlertas = document.getElementById('cat-alertas-lista');
        if (alertas.length > 0) {
            divAlertas.style.display = 'block';
            listaAlertas.innerHTML = alertas.map(a => `<div>• ${a}</div>`).join('');
        } else {
            divAlertas.style.display = 'none';
        }
        const totalProds = Object.keys(productos).length;
        let totalSeries = 0;
        Object.values(productos).forEach(p => totalSeries += Object.keys(p.series).length);
        document.getElementById('cat-status').textContent = `Listo: ${totalProds} productos, ${totalSeries} series`;
        if (confirm(`Se han leído ${totalProds} productos y ${totalSeries} series. ¿Deseas guardarlos?`)) {
            guardarEnFirebase(productos);
        }
    }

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
    window.exportarCatalogo = function() { alert("La exportación estará disponible próximamente."); };
})();
