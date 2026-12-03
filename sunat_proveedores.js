/* Módulo de Búsqueda SUNAT para Proveedores */
(function() {
    // ⚠️ PEGA TU API KEY DE LATINFO AQUÍ ⚠️
    const LATINFO_API_KEY = "lat_68197c2de8650883092fc6a01cb476fcc37ce6220d34aa132e7d24d218b81caf"; 

    // Esperar a que el formulario de proveedores se abra
    const observer = new MutationObserver(() => {
        const dialog = document.querySelector('dialog[open]');
        if (!dialog) return;

        // Buscar si el diálogo tiene el campo de RUC de proveedores
        const rucInput = dialog.querySelector('#p_ruc');
        if (rucInput && !dialog.querySelector('#btn-buscar-sunat')) {
            
            // Crear el botón de búsqueda
            const btn = document.createElement('button');
            btn.id = 'btn-buscar-sunat';
            btn.className = 'sm pr';
            btn.innerHTML = '🔍 Buscar SUNAT';
            btn.style.marginLeft = '5px';
            btn.style.marginTop = '5px';
            
            // Insertarlo al lado del campo RUC
            rucInput.parentNode.style.display = 'flex';
            rucInput.parentNode.style.flexWrap = 'wrap';
            rucInput.parentNode.appendChild(btn);

            btn.onclick = function() {
                const ruc = rucInput.value.trim();
                if (!ruc || ruc.length !== 11) {
                    return alert("Ingrese un RUC válido de 11 dígitos.");
                }
                if (LATINFO_API_KEY === "PEGA_TU_API_KEY_AQUI") {
                    return alert("Falta configurar la API Key de Latinfo.");
                }

                btn.textContent = '⏳ Buscando...';
                btn.disabled = true;

                fetch(\https://cors-anywhere.herokuapp.com/https://api.latinfo.dev/pe/ruc/${ruc}\`, {`
                    method: 'GET',
                    headers: { 'Authorization': `Bearer ${LATINFO_API_KEY}` }
                })
                .then(res => {
                    if (!res.ok) {
                        if (res.status === 404) throw new Error("RUC no encontrado en SUNAT.");
                        if (res.status === 401) throw new Error("API Key inválida.");
                        throw new Error("Error en consulta: " + res.status);
                    }
                    return res.json();
                })
                .then(data => {
                    // Llenar los campos del formulario de proveedores
                    const nombreInput = dialog.querySelector('#p_nom');
                    const dirInput = dialog.querySelector('#p_dir');
                    
                    if (data.razon_social && nombreInput) nombreInput.value = data.razon_social;
                    if (data.direccion && dirInput) dirInput.value = data.direccion;
                    
                    alert("¡Datos cargados desde SUNAT!");
                })
                .catch(err => alert(err.message))
                .finally(() => {
                    btn.textContent = '🔍 Buscar SUNAT';
                    btn.disabled = false;
                });
            };
        }
    });

    observer.observe(document.body, { childList: true, subtree: true });
})();
