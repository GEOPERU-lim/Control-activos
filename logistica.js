/* Módulo de Logística - Entrega 1: Catálogo (Lector de Texto Plano) */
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
                <button class="pr" onclick="document.getElementById('cat-file').click()">Importar TXT del Sistema</button>
                <input id="cat-file" type="file" accept=".txt" hidden onchange="window.procesarTxt(this)">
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
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No hay productos. Importa el TXT del sistema para comenzar.</td></tr>';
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

    window.procesarTxt = function(input) {
        if (!input.files || input.files.length === 0) return;
        const file = input.files[0];
        document.getElementById('cat-status').textContent = "Leyendo archivo TXT...";

        const reader = new FileReader();
        reader.onload = function(e) {
            const texto = e.target.result;
            window.procesarLineasTxt(texto);
        };
        reader.readAsText(file);
    };

    window.procesarLineasTxt = function(texto) {
        const lineas = texto.split(/\r?\n/);
        let productos = {};
        let alertas = [];
        let codigoActual = null;
        let descActual = "";
        let unidadActual = "UND";

        for (let i = 0; i < lineas.length; i++) {
            let linea = lineas[i].trimEnd(); // Quitar espacios a la derecha
            if (!linea) continue;

            // Ignorar cabeceras de página
            if (linea.includes("GEOSINERGIA") || linea.includes("STOCK  DE  ARTICULOS") || linea.includes("DETALLADO") || linea.includes("DEL       0C") || linea.includes("ARTICULO:") || linea.includes("CODIGO        DESCRIPCION")) continue;

            // Detectar si es una línea de producto (empieza con un código y tiene UND al final)
            // Ejemplo: "  6021-5000     E20/20N TDR WITH BROADCAST OPTION          UND"
            if (linea.includes("UND") && !linea.includes("Total Se")) {
                // Extraer el código (primer bloque de texto) y la descripción (lo que está antes de UND)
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

            // Detectar si es una línea de serie (tiene un número/letras y un stock al final)
            // Ejemplo: "                               01            3949     1.00"
            // o "                               01          358167     1.00"
            if (codigoActual) {
                const matchSerie = linea.match(/\s+01\s+(.+?)\s+(-?\d+(?:\.\d+)?)\s*$/);
                // También puede ser que no tenga el "01" en la misma línea si viene de otra página
                const matchSerieSinAlmacen = linea.match(/^\s{20,}([A-Z0-9\-\.]+)\s+(-?\d+(?:\.\d+)?)\s*$/);

                let serie = "";
                let stockStr = "";

                if (matchSerie) {
                    serie = matchSerie[1].trim();
                    stockStr = matchSerie[2];
                } else if (matchSerieSinAlmacen) {
                    serie = matchSerieSinAlmacen[1].trim();
                    stockStr = matchSerieSinAlmacen[2];
                }

                if (serie) {
                    const stockNum = parseFloat(stockStr);
                    let estado = "En almacén";

                    if (!isNaN(stockNum) && stockNum < 0) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie ${serie} con stock negativo (${stockNum}).`);
                    } else if (serie === "0" || serie === "0.0") {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie inválida "0".`);
                    } else if (serie.startsWith('.') || serie.endsWith('.')) {
                        estado = "Revisar"; alertas.push(`${codigoActual}: Serie con punto (${serie}).`);
                    }

                    productos[codigoActual].series[serie] = {
                        serie: serie, stock: isNaN(stockNum) ? stockStr : stockNum, estado: estado
                    };
                }
            }
        }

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

        if (confirm(`Se han leído ${totalProds} productos y ${totalSeries} series del archivo TXT. ¿Deseas guardarlos?`)) {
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
