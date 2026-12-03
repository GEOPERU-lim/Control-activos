/* Módulo de Logística - Directorio de Clientes con Búsqueda SUNAT */
(function() {
    // ⚠️ PEGA TU API KEY DE LATINFO AQUÍ ADENTRO DE LAS COMILLAS ⚠️
    const LATINFO_API_KEY = "lat_68197c2de8650883092fc6a01cb476fcc37ce6220d34aa132e7d24d218b81caf"; 

    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-clientes')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-clientes';
            nuevoBoton.innerHTML = '<span class="ic i1"><i class="ti ti-users" style="font-size:20px;"></i></span><span class="lb">Clientes</span>';
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarClientes();
            };
            const btnProveedores = document.querySelector('.sb a[data-v="v"]');
            if (btnProveedores) btnProveedores.parentNode.insertBefore(nuevoBoton, btnProveedores.nextSibling);
            else sb.appendChild(nuevoBoton);

            const observer = new MutationObserver(() => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-clientes')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-clientes';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarClientes;
                    hc.innerHTML = `<div class="hi" style="color:#237a46; font-size:40px;"><i class="ti ti-users"></i></div><h3>Clientes</h3><p>Directorio de clientes para despachos.</p><b>Datos de facturación</b>`;
                    hm.appendChild(hc);
                }
            });
            observer.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    window.mostrarClientes = function() {
        const app = document.getElementById('app');
        if (!app) return;
        app.innerHTML = `
            <div class="top">
                <h2>Directorio de Clientes</h2>
                <span class="bd" id="cli-status">Cargando...</span>
            </div>
            
            <div class="cd">
                <h3>Registrar Nuevo Cliente</h3>
                <div class="fg" style="margin-bottom: 15px;">
                    <div>
                        <label>RUC *</label>
                        <div style="display:flex; gap:5px;">
                            <input id="cli-ruc" placeholder="Ej: 20100147514" style="flex:1;">
                            <button class="sm pr" onclick="window.buscarRucSunat()" style="padding: 0 10px;">🔍 Buscar</button>
                        </div>
                    </div>
                    <div><label>Razón Social *</label><input id="cli-nombre" placeholder="Se llenará automáticamente" style="width:100%"></div>
                    <div class="w"><label>Dirección</label><input id="cli-dir" placeholder="Se llenará automáticamente" style="width:100%"></div>
                </div>
                <div style="text-align:right;">
                    <button class="pr" onclick="window.guardarCliente()">💾 Guardar Cliente</button>
                </div>
            </div>

            <div class="cd">
                <h3>Clientes Registrados</h3>
                <table>
                    <thead><tr><th>RUC</th><th>Razón Social</th><th>Dirección</th><th>Acciones</th></tr></thead>
                    <tbody id="tabla-clientes"><tr><td colspan="4" style="text-align:center;">Cargando clientes...</td></tr></tbody>
                </table>
            </div>
        `;
        window.cargarClientesTabla();
    };

    // --- FUNCIÓN DE BÚSQUEDA EN SUNAT (vía Latinfo) ---
    window.buscarRucSunat = function() {
        const ruc = document.getElementById('cli-ruc').value.trim();
        if (!ruc || ruc.length !== 11) {
            return alert("Por favor, ingrese un RUC válido de 11 dígitos.");
        }
        if (LATINFO_API_KEY === "PEGA_TU_API_KEY_AQUI") {
            return alert("Falta configurar la API Key de Latinfo en el código.");
        }

        document.getElementById('cli-status').textContent = "Consultando SUNAT...";
        
        // Llamada a la API de Latinfo
        fetch(\https://cors-anywhere.herokuapp.com/https://api.latinfo.dev/pe/ruc/${ruc}\
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${LATINFO_API_KEY}`
            }
        })
        .then(response => {
            if (!response.ok) {
                if (response.status === 404) throw new Error("RUC no encontrado en SUNAT.");
                if (response.status === 401) throw new Error("API Key de Latinfo inválida.");
                throw new Error("Error en la consulta: " + response.status);
            }
            return response.json();
        })
        .then(data => {
            // Latinfo devuelve los datos en 'data'
            if (data.razon_social) {
                document.getElementById('cli-nombre').value = data.razon_social;
            }
            if (data.direccion) {
                document.getElementById('cli-dir').value = data.direccion;
            } else if (data.tipo_via && data.nombre_via) {
                // Si viene desglosado, lo unimos
                const dirCompleta = `${data.tipo_via} ${data.nombre_via} ${data.numero || ''}, ${data.departamento || ''} ${data.provincia || ''}`;
                document.getElementById('cli-dir').value = dirCompleta.trim();
            }
            document.getElementById('cli-status').textContent = "Datos encontrados";
            alert("¡Datos cargados desde SUNAT!");
        })
        .catch(error => {
            alert(error.message);
            document.getElementById('cli-status').textContent = "Error en consulta";
        });
    };

    window.guardarCliente = function() {
        const ruc = document.getElementById('cli-ruc').value.trim();
        const nombre = document.getElementById('cli-nombre').value.trim();
        const dir = document.getElementById('cli-dir').value.trim();
        if (!ruc || !nombre) return alert("El RUC y la Razón Social son obligatorios.");
        if (!db) return alert("No hay conexión a Firebase.");

        document.getElementById('cli-status').textContent = "Guardando...";
        const id = 'CLI-' + Date.now();
        db.ref('logistica_clientes/' + id).set({ id, ruc, razonSocial: nombre, direccion: dir }).then(() => {
            alert("¡Cliente guardado!");
            document.getElementById('cli-ruc').value = '';
            document.getElementById('cli-nombre').value = '';
            document.getElementById('cli-dir').value = '';
            window.cargarClientesTabla();
            document.getElementById('cli-status').textContent = "Cliente registrado";
        }).catch(err => alert("Error al guardar: " + err.message));
    };

    window.cargarClientesTabla = function() {
        if (!db) return;
        db.ref('logistica_clientes').once('value').then(snap => {
            const data = snap.val() || {};
            const tbody = document.getElementById('tabla-clientes');
            const clientes = Object.values(data);
            if (clientes.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#888;">No hay clientes registrados.</td></tr>';
                return;
            }
            tbody.innerHTML = clientes.map(c => `
                <tr><td><b>${c.ruc || '-'}</b></td><td>${c.razonSocial}</td><td>${c.direccion || '-'}</td>
                <td><button class="sm dg" onclick="window.eliminarCliente('${c.id}')">Eliminar</button></td></tr>
            `).join('');
        });
    };

    window.eliminarCliente = function(id) {
        if (!confirm("¿Eliminar cliente?")) return;
        db.ref('logistica_clientes/' + id).remove().then(() => window.cargarClientesTabla());
    };
})();
