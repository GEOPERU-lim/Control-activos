/* Módulo de Logística - Entrega 1: Catálogo */
(function() {
    console.log("Módulo Logística cargado correctamente");
    
    // Esperar a que el menú principal esté listo
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-logistica')) {
            clearInterval(intervalo);
            
            // 1. Agregar el botón al menú lateral
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-logistica';
            nuevoBoton.innerHTML = '<span class="ic i1">📦</span><span class="lb">Logística</span>';
            nuevoBoton.onclick = () => {
                // Quitar la selección de los otros botones
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                mostrarCatalogo();
            };
            
            // Insertarlo debajo de Proveedores
            const btnProveedores = document.querySelector('.sb a[data-v="v"]');
            if (btnProveedores) {
                btnProveedores.parentNode.insertBefore(nuevoBoton, btnProveedores.nextSibling);
            } else {
                sb.appendChild(nuevoBoton);
            }
        }
    }, 500);

    function mostrarCatalogo() {
        const app = document.getElementById('app');
        if (!app) return;
        
        app.innerHTML = `
            <div class="top">
                <h2>Logística - Catálogo</h2>
                <span class="bd">Fase 1: Prueba de instalación</span>
            </div>
            <div class="cd">
                <h3>¡El módulo está conectado!</h3>
                <p class="mu">El archivo <b>logistica.js</b> se cargó correctamente desde GitHub.</p>
                <p>El siguiente paso será activar el botón para importar tu Excel <b>inv511.xls</b> y cargar tus 785 series.</p>
                <button class="pr" onclick="alert('Próximamente: Importador de Excel')">Probar botón de importación</button>
            </div>
        `;
    }
})();
