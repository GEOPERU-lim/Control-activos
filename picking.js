// --- PDF con el formato del Packing List de Geosinergia (modelo Yanacocha) ---
    window.generarPDFPacking = function() {
        const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
        const fmt = n => Number.isInteger(n) ? String(n) : n.toFixed(2);
        const lista = n => n.length > 1 ? n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1] : n.join('');

        const num = val('pack-num') || 'BORRADOR';
        const cliente = val('pack-cliente') || '-';
        const ruc = val('pack-ruc') || '-';
        const oc = val('pack-oc') || '-';
        const guia = val('pack-guia') || '-';
        const dir = val('pack-dir') || '-';

        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        const fecha = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

        const equipos = window.packingData.equipos || [];
        const bultos = window.packingData.bultos || [];

        // Agrupa los equipos iguales en un solo item: cantidad + series separadas por coma
        const clave = e => (e.codOC || e.codigo || '') + '||' + (e.desc || '');
        const grupos = [];
        const idx = new Map();
        equipos.forEach(e => {
            const k = clave(e);
            if (!idx.has(k)) {
                idx.set(k, grupos.length);
                grupos.push({ desc: e.desc || e.codigo || '', series: [], cant: 0 });
            }
            const g = grupos[idx.get(k)];
            g.cant++;
            if (e.serie) g.series.push(e.serie);
        });

        const filasItems = grupos.map((g, i) => `
            <tr class="it">
                <td class="c">${i + 1}</td>
                <td class="c">${g.cant}</td>
                <td class="c">UND</td>
                <td class="ds">${esc(g.desc)}</td>
                <td class="c sr">${esc(g.series.join(', '))}</td>
            </tr>`).join('');

        const filasBultos = bultos.map((b, i) => {
            const items = [...new Set(b.equipos.map(e => idx.get(clave(e)) + 1))].sort((a, c) => a - c);
            return `
            <tr>
                <td class="c">${i + 1}</td>
                <td class="c">${esc(b.nombre)}</td>
                <td class="c">${lista(items)}</td>
                <td class="c">${b.largo} x ${b.ancho} x ${b.alto}</td>
                <td class="c">${fmt(b.peso)}</td>
            </tr>`;
        }).join('');

        const totalBultos = bultos.length;
        const pesoTotal = bultos.reduce((s, b) => s + (b.peso || 0), 0);

        const ventana = window.open('', '_blank');
        if (!ventana) return alert('El navegador bloqueó la ventana. Permita las ventanas emergentes para este sitio.');
        ventana.document.write(`<!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>Packing List ${esc(num)}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm; }
                    * { box-sizing: border-box; }
                    body { font-family: Calibri, Carlito, Arial, sans-serif; color: #000; font-size: 11px; margin: 0; }
                    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
                    td, th { border: 1px solid #000; padding: 3px 6px; font-size: 11px; font-weight: normal; vertical-align: middle; word-wrap: break-word; }
                    th { font-size: 10.5px; }
                    tr { page-break-inside: avoid; }
                    thead { display: table-header-group; }
                    .c { text-align: center; }
                    .top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
                    .top img { height: 54px; }
                    .top h1 { margin: 0 0 4px; font-size: 20px; text-align: right; }
                    .meta { width: 270px; margin-left: auto; }
                    .meta td { padding: 1px 6px; font-size: 10.5px; text-align: center; }
                    .meta td.l { border: 0; text-align: right; width: 105px; }
                    .sep { height: 0; }
                    .rem td { vertical-align: top; line-height: 1.45; }
                    html, body { height: auto; }
                    .pg { display: flex; flex-direction: column; min-height: 274mm; }
                    .mid { flex: 1 1 auto; display: flex; }
                    .mid table { flex: 1 1 auto; height: auto; }
                    tr.fill td { height: 100%; border-top: 0; padding: 0; }
                    tr.it td { border-bottom: 0; }
                    .it td { padding: 10px 6px; }
                    .it td.ds { text-align: left; white-space: pre-line; line-height: 1.45; }
                    .it td.sr { line-height: 1.5; }
                    .firma { height: 62px; text-align: center; }
                    .firma img { max-height: 56px; max-width: 100%; }
                </style>
            </head>
            <body>
              <div class="pg">
                <div class="top">
                    <img src="https://geoperu-lim.github.io/Control-activos/logo.png" alt="Logo" onerror="this.style.display='none'">
                    <div>
                        <h1>PACKING LIST</h1>
                        <table class="meta">
                            <tr><td class="l">Fecha</td><td>${fecha}</td></tr>
                            <tr><td class="l">Nro. documento</td><td><b>${esc(num)}</b></td></tr>
                        </table>
                    </div>
                </div>

                <table>
                    <tr>
                        <th style="width:50%; text-align:left;">Remitente:</th>
                        <th style="width:50%; text-align:left;">Destinatario:</th>
                    </tr>
                    <tr class="rem">
                        <td>
                            Geosinergia Servicios de Ingeniería Perú S.A.C.<br>
                            Calle Juan Alfaro 227, Miraflores, Lima - Perú<br>
                            Teléfono: +51 920 255 621<br>
                            contacto@geosinergia.com.pe
                        </td>
                        <td>
                            ${esc(cliente)}<br>
                            RUC: ${esc(ruc)}
                        </td>
                    </tr>
                </table>

                <table>
                    <tr>
                        <th class="c" style="width:25%;">Orden de Compra</th>
                        <th class="c" style="width:25%;">Guía de Remisión</th>
                        <th class="c" style="width:50%;">Dirección de entrega</th>
                    </tr>
                    <tr>
                        <td class="c">${esc(oc)}</td>
                        <td class="c">${esc(guia)}</td>
                        <td class="c">${esc(dir)}</td>
                    </tr>
                </table>

                <div class="mid">
                <table>
                    <thead>
                        <tr>
                            <th class="c" style="width:7%;">Item</th>
                            <th class="c" style="width:9%;">Cantidad</th>
                            <th class="c" style="width:10%;">Unidad de Medida</th>
                            <th class="c" style="width:50%;">Descripción</th>
                            <th class="c" style="width:24%;">Nro. de Serie</th>
                        </tr>
                    </thead>
                    <tbody>${filasItems}
                        <tr class="fill"><td></td><td></td><td></td><td></td><td></td></tr>
                    </tbody>
                </table>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th class="c" style="width:9%;">Bulto</th>
                            <th class="c" style="width:18%;">Tipo de Bulto</th>
                            <th class="c" style="width:27%;">Items incluidos</th>
                            <th class="c" style="width:30%;">Medidas (m)</th>
                            <th class="c" style="width:16%;">Peso (kg)</th>
                        </tr>
                    </thead>
                    <tbody>${filasBultos}</tbody>
                </table>

                <table>
                    <tr>
                        <th class="c" colspan="2" style="width:30%;">Detalle final</th>
                        <th class="c" style="width:42%;">Observaciones</th>
                        <th class="c" style="width:28%;">Revisado por</th>
                    </tr>
                    <tr>
                        <td style="width:22%;">Cantidad de Bultos :</td>
                        <td class="c" style="width:8%;">${totalBultos}</td>
                        <td rowspan="2"></td>
                        <td rowspan="2" class="firma">
                            <img src="https://geoperu-lim.github.io/Control-activos/firma.png" alt="" onerror="this.style.display='none'">
                        </td>
                    </tr>
                    <tr>
                        <td style="height:34px;">Peso Total (kg) :</td>
                        <td class="c">${fmt(pesoTotal)}</td>
                    </tr>
                </table>

              </div>
                <script>window.onload = function() { window.print(); }<\/script>
            </body>
            </html>
        `);
        ventana.document.close();
    };
})();
