    window.recibirKitEnPicking = function(items, nombreKit) {
        if (!window.pickingData || !Array.isArray(window.pickingData.equipos)) {
            window.pickingData = { doc: '', cliente: '', oc: '', guia: '', equipos: [] };
        }
        if (!confirm(`Se agregarán ${items.length} componentes del kit "${nombreKit}" de forma desglosada al Picking. ¿Continuar?`)) return;

        items.forEach(it => {
            const codigo = it.codigo || 'S/C';
            const desc = it.desc || codigo;
            const cantidad = Number(it.cantidad) || 1;
            const unidad = it.unidad || 'UND';
            const existente = window.pickingData.equipos.find(e => e.esManual && e.tieneSerie === false && e.codigo === codigo && e.desc === desc);
            if (existente) {
                existente.cantidad += cantidad;
                existente.unidad = unidad;
                recalcularComponentes(existente);
            } else {
                window.pickingData.equipos.push({
                    codigo, serie: 'S/N', desc, esManual: true,
                    tieneSerie: false, unidad, cantidad, componentes: []
                });
            }
        });

        if (typeof window.mostrarPicking === 'function') {
            window.pickingEditando = window.pickingEditando || null;
            window.mostrarPicking();
            setTimeout(() => {
                window.renderizarTablaPicking();
                const app = document.getElementById('app');
                if (app) app.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        }
    };
