/* Módulo de Logística - Entrega 1: Catálogo (Lector Híbrido) */
(function() {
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
                // Intentar leerlo como Excel
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array', cellDates: false, raw: true});
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(firstSheet, {header: 1, defval: ''});
                window.procesarFilasExcel(rows);
            } catch (error) {
                // Si falla, intentar leerlo como HTML (texto)
                try {
                    const decoder = new TextDecoder("utf-8");
                    const text = decoder.decode(e.target.result);
                    window.procesarHtmlTexto(text);
                } catch (err2) {
                    alert("Error total al leer el archivo. Asegúrate de que sea un Excel válido.");
                }
            }
        };
        reader.readAsArrayBuffer(file);
    };

    // Lector para cuando el Excel es en realidad HTML
    window.procesarHtmlTexto = function(html) {
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";

        // Quitamos los tags HTML
        let textoPlano = html.replace(/<[^>]*>?/gm, '');
        const lineas = textoPlano.split(/\r?\n/);

        for (let i = 0; i < lineas.length; i++) {
            let linea = lineas[i].replace(/\s+/g, ' ').trim();
            if (!linea) continue;

            // Buscar patrón de producto (termina en UND)
            if (linea.includes("UND") && !linea.includes("Total")) {
                const match = linea.match(/([A-Z0-9\-\.]+)\s+(.+?)\s+UND/);
                if (match) {
                    codigoActual = match[1].trim();
                    descActual = match[2].trim();
                    if (!productos[codigoActual]) {
                        productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: "UND", series: {} };
                    }
                }
            }

            // Buscar series
            if (codigoActual) {
                const matchSerie = linea.match(/01\s+([A-Z0-9\-\.]+)\s+(-?\d+(?:\.\d+)?)/);
                if (matchSerie) {
                    let serie = matchSerie[1].trim();
                    let stockNum = parseFloat(matchSerie[2]);
                    let estado = "En almacén";
                    
                    if (serie.includes("Total") || serie === "01") continue;

                    if (stockNum < 0) estado = "Revisar";
                    
                    productos[codigoActual].series[serie] = { serie: serie, stock: stockNum, estado: estado };
                }
            }
        }

        mostrarResultados(productos, alertas);
    };

    window.procesarFilasExcel = function(rows) {
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length < 5) continue;

            const cCod = row[2] ? String(row[2]).trim() : '';
            if (cCod.includes("GEOSINERGIA") || cCod.includes("Pag.") || cCod.includes("DEL ARTICULO") || cCod.includes("ALMACEN") || cCod.includes("CODIGO")) continue;

            if (cCod && cCod.length > 0 && !cCod.includes("Total")) {
                codigoActual = cCod;
                descActual = row[8] ? String(row[8]).trim() : "";
                if (!productos[codigoActual]) {
                    productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: "UND", series: {} };
                }
            }

            if (codigoActual) {
                let cSerie = "";
                let cStock = "1";

                for (let j = 10; j < row.length; j++) {
                    const val = row[j] ? String(row[j]).trim() : "";
                    if (!val) continue;
                    if (val.includes("Total Series") || val.includes("Total")) { cSerie = ""; break; }
                    if (val === "01" || val === "UND") continue;

                    if (/^-?\d+(\.\d+)?$/.test(val) && val.length < 6) {
                        cStock = val;
                    } else if (val.length > 2) {
                        cSerie = val;
                    }
                }

                if (cSerie) {
                    const stockNum = parseFloat(cStock);
                    let estado = "En almacén";
                    if (!isNaN(stockNum) && stockNum < 0) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie ${cSerie} con stock negativo (${stockNum}).`);
                    } else if (cSerie === "0" || cSerie === "0.0") {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie inválida "0".`);
                    } else if (cSerie.startsWith('.') || cSerie.endsWith('.')) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie con punto (${cSerie}).`);
                    }
                    productos[codigoActual].series[cSerie] = { serie: cSerie, stock: isNaN(stockNum) ? cStock : stockNum, estado: estado };
                }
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

    window.exportarCatalogo = function() {
        alert("La exportación estará disponible próximamente.");
    };

})();
