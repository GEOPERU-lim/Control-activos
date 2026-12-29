/* Módulo de Logística - Catálogo (Soporte para Series y Stock Global) - v2: la importación conserva Reservadas/Despachadas */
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
                <button class="pr" onclick="document.getElementById('cat-file').click()">Importar Excel del Sistema</button>
                <input id="cat-file" type="file" accept=".xlsx, .xls, .csv" hidden onchange="window.procesarArchivo(this)">
                <button onclick="window.exportarCatalogo()">Exportar a Excel</button>
            </div>
            <div class="cd" id="cat-alertas" style="display:none; border-left: 5px solid var(--y); background: #fff8e1; color: #333;">
                <h3 style="color: #8a6200;">⚠️ Alertas de Importación</h3>
                <div id="cat-alertas-lista" style="font-size: 13px; max-height: 150px; overflow-y: auto;"></div>
            </div>
            <div class="cd">
                <table>
                    <thead>
                        <tr><th>Código</th><th>Descripción</th><th>Unidad</th><th>Stock (Series / Global)</th><th>Acciones</th></tr>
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
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No hay productos. Importa un Excel para comenzar.</td></tr>';
            return;
        }
        listaProductos.sort((a, b) => String(a.codigo).localeCompare(String(b.codigo)));
        tbody.innerHTML = listaProductos.map(p => {
            const totalSeries = p.series ? Object.keys(p.series).length : 0;
            let stockDisplay = "";
            
            if (totalSeries > 0) {
                const seriesStr = Object.values(p.series).map(s => {
                    let color = '#237a46';
                    if (s.estado === 'Revisar') color = '#8a6200';
                    if (s.estado === 'Despachada' || s.estado === 'Reservada') color = '#b13a3a';
                    return `<span style="display:inline-block; margin:2px; padding:2px 6px; border-radius:4px; font-size:11px; background:#eee; color:${color}; border:1px solid ${color};">${s.serie} (${s.stock})</span>`;
                }).join('');
                stockDisplay = `<b>${totalSeries} series</b> <div style="margin-top:4px; max-height:60px; overflow-y:auto;">${seriesStr}</div>`;
            } else {
                const stockGlobal = p.stockGlobal !== undefined ? p.stockGlobal : 0;
                stockDisplay = `<span class="p g">${stockGlobal} ${p.unidad}</span> <div class="mu" style="font-size:11px; margin-top:2px;">(Stock Global - Sin series)</div>`;
            }

            return `
                <tr>
                    <td><b>${p.codigo || '—'}</b></td>
                    <td>${p.descripcion || '—'}</td>
                    <td>${p.unidad || '—'}</td>
                    <td>${stockDisplay}</td>
                    <td><button class="sm" onclick="window.editarProducto('${p.codigo}')">Editar</button></td>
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

    window.procesarArchivo = function(input) {
        if (!input.files || input.files.length === 0) return;
        const file = input.files[0];
        document.getElementById('cat-status').textContent = "Leyendo archivo...";
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, {type: 'array', cellDates: false, raw: true});
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(firstSheet, {header: 1, defval: ''});
                window.procesarFilasExcel(rows);
            } catch (error) { alert("Error al leer Excel: " + error.message); }
        };
        reader.readAsArrayBuffer(file);
    };

    window.procesarFilasExcel = function(rows) {
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";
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

            if (cCod !== "" && cCod !== "Total Series" && cDesc !== "" && cDesc !== "Total Series") {
                codigoActual = cCod;
                descActual = cDesc;
                if (!productos[codigoActual]) {
                    productos[codigoActual] = { codigo: codigoActual, descripcion: descActual, unidad: cUnd || "UND", series: {}, stockGlobal: 0 };
                } else if (cUnd) {
                    productos[codigoActual].unidad = cUnd;
                }
            }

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
            else if (codigoActual && cStock !== "" && !isNaN(parseFloat(cStock)) && (cSerie === "" || cSerie === "Total Series")) {
                productos[codigoActual].stockGlobal = parseFloat(cStock);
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

    // Al reimportar el Excel, las series que ya estaban Reservadas (Picking) o Despachadas (Packing)
    // conservan su estado en lugar de volver a "En almacén".
    function guardarEnFirebase(productos) {
        if (!db) return alert("No hay conexión a Firebase.");
        document.getElementById('cat-status').textContent = "Guardando en la nube...";

        db.ref('logistica_catalogo').once('value').then(snapPrevio => {
            const previo = snapPrevio.val() || {};
            const datosLimpios = {};
            let conservadas = 0;

            for (const cod in productos) {
                const codLimpio = cod.replace(/[.#$\/\[\]]/g, '_');
                datosLimpios[codLimpio] = productos[cod];
                const seriesPrevias = (previo[codLimpio] && previo[codLimpio].series) ? previo[codLimpio].series : {};
                const seriesLimpias = {};
                for (const s in productos[cod].series) {
                    const sLimpia = s.replace(/[.#$\/\[\]]/g, '_');
                    const nueva = productos[cod].series[s];
                    const ant = seriesPrevias[sLimpia];
                    if (ant && (ant.estado === 'Reservada' || ant.estado === 'Despachada') && nueva.estado === 'En almacén') {
                        nueva.estado = ant.estado;
                        if (ant.documentoReserva) nueva.documentoReserva = ant.documentoReserva;
                        conservadas++;
                    }
                    seriesLimpias[sLimpia] = nueva;
                }
                datosLimpios[codLimpio].series = seriesLimpias;
            }
            return db.ref('logistica_catalogo').set(datosLimpios).then(() => conservadas);
        }).then(conservadas => {
            alert("¡Catálogo guardado con éxito!" + (conservadas ? "\nSe conservó el estado (Reservada/Despachada) de " + conservadas + " series." : ""));
            document.getElementById('cat-status').textContent = "Guardado";
            window.cargarCatalogoDesdeFirebase();
        }).catch(err => {
            alert("Error al guardar: " + err.message);
            document.getElementById('cat-status').textContent = "Error al guardar";
        });
    }
    window.exportarCatalogo = function() { alert("La exportación estará disponible próximamente."); };
    
    window.editarProducto = function(codigo) {
        alert("Edición manual de " + codigo + ": usa la importación de Excel o edita directo en Firebase.");
    };
})();
