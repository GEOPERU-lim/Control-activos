/* Módulo Comparador de Cotizaciones (integrado al sistema) */
(function() {
    console.log('Comparador de cotizaciones módulo cargado');
    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const KEY_LS = 'cotiz-v1';

    const blank = () => ({
        id: 'COT-' + Date.now().toString(36),
        proj: '', prod: '', qty: 100, cur: 'S/', tax: 18, resp: '',
        w: [35, 25, 15, 10, 15],
        rows: [
            { n: 'Proveedor A', p: 10.5, f: 120, d: 7, c: 30, g: 12, q: 4, o: '' },
            { n: 'Proveedor B', p: 9.8, f: 200, d: 15, c: 0, g: 6, q: 3, o: '' },
            { n: 'Proveedor C', p: 11.2, f: 0, d: 5, c: 45, g: 24, q: 5, o: '' }
        ],
        fecha: new Date().toISOString()
    });

    let S = blank();
    try { const s = localStorage.getItem(KEY_LS); if (s) S = JSON.parse(s); } catch (e) {}
    let R = [], r_ = [];
    window._cqProvs = [];

    const fm = n => S.cur + ' ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // ---------- Icono SVG tipo gráfico + lupa + $ ----------
    const iconSVG = (size, color) => `
        <svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="6" y="6" width="30" height="36" rx="3" stroke="${color}" stroke-width="2.4"/>
            <path d="M16 26v8M22 20v14M28 24v10" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M12 36h18" stroke="${color}" stroke-width="2" stroke-linecap="round" opacity=".6"/>
            <circle cx="34" cy="22" r="7" stroke="${color}" stroke-width="2.6" fill="none"/>
            <path d="M39 27l5 5" stroke="${color}" stroke-width="2.8" stroke-linecap="round"/>
        </svg>`;

    // ---------- Menú lateral y tarjeta ----------
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-comparador')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-comparador';
            nuevoBoton.innerHTML = `<span class="ic i1">${iconSVG(20, 'currentColor')}</span><span class="lb">Comparador</span>`;
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarComparadorCotizaciones();
            };
            const btnLog = document.getElementById('menu-logistica');
            if (btnLog) btnLog.parentNode.insertBefore(nuevoBoton, btnLog.nextSibling);
            else sb.appendChild(nuevoBoton);

            const ponerTarjeta = () => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-comparador')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-comparador';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarComparadorCotizaciones;
                    hc.innerHTML = `<div class="hi" style="color:#c8891a; font-size:40px;">${iconSVG(40, '#c8891a')}</div><h3>Comparador de Cotizaciones</h3><p>Evaluación multicriterio de proveedores para Gerencia.</p><b>Cotizaciones</b>`;
                    hm.appendChild(hc);
                }
            };
            ponerTarjeta();
            const obs = new MutationObserver(ponerTarjeta);
            obs.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    // ---------- Pantalla principal ----------
    window.mostrarComparadorCotizaciones = function() {
        const app = document.getElementById('app');
        if (!app) return;

        app.innerHTML = `
            <style>
                .cq-wrap { color: var(--tx); }
                .cq-card { background: var(--cd); border: 1px solid var(--bd); border-radius: 10px; padding: 16px 18px; margin-bottom: 16px; }
                .cq-card h3 { margin: 0 0 10px; color: var(--ti); font-size: 14px; }
                .cq-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
                .cq-grid label { display: block; font-size: 11px; color: var(--mu); text-transform: uppercase; margin-bottom: 4px; }
                .cq-grid input, .cq-grid select { width: 100%; padding: 7px 9px; background: var(--cd); color: var(--tx); border: 1px solid var(--bd); border-radius: 7px; }
                .cq-wrap table { width: 100%; border-collapse: collapse; min-width: 900px; }
                .cq-wrap th, .cq-wrap td { padding: 6px 8px; border-bottom: 1px solid var(--bd); text-align: left; white-space: nowrap; }
                .cq-wrap thead th { background: #12203b; color: #fff; font-size: 11px; text-transform: uppercase; }
                .cq-wrap td input, .cq-wrap td select { width: 100%; min-width: 70px; padding: 5px 6px; background: var(--cd); color: var(--tx); border: 1px solid var(--bd); border-radius: 6px; }
                .cq-wrap td.n input { text-align: right; }
                .cq-x { background: none; border: 0; color: #d64545; font-size: 18px; cursor: pointer; }
                .cq-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
                .cq-kpi { border: 1px solid var(--bd); border-left: 5px solid #c8891a; border-radius: 10px; padding: 10px 12px; background: var(--hv); }
                .cq-kpi small { color: var(--mu); text-transform: uppercase; font-size: 10.5px; font-weight: 600; }
                .cq-kpi b { display: block; font-size: 17px; margin: 3px 0; color: var(--ti); }
                .cq-kpi.win { border-left-color: #237a46; background: #dff3e6; }
                .cq-rank { display: grid; gap: 8px; }
                .cq-rk { display: grid; grid-template-columns: 32px 190px 1fr 60px; gap: 10px; align-items: center; }
                .cq-rk .pos { width: 28px; height: 28px; border-radius: 50%; background: #2a4d8f; color: #fff; display: grid; place-items: center; font-weight: 700; }
                .cq-rk:first-child .pos { background: #c8891a; color: #1b1405; }
                .cq-track { height: 18px; background: var(--hv); border: 1px solid var(--bd); border-radius: 6px; overflow: hidden; }
                .cq-fill { height: 100%; background: linear-gradient(90deg, #2a4d8f, #c8891a); }
                .cq-rec { background: #dff3e6; color: #1f6b3d; border-radius: 10px; padding: 10px 14px; font-weight: 500; }
                .cq-best { background: #dff3e6; color: #1f6b3d; font-weight: 700; }
                .cq-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
            </style>

            <div class="top">
                <h2>Comparador de Cotizaciones</h2>
                <span class="bd">Gerencia de Logística · Evaluación multicriterio de proveedores</span>
            </div>

            <div class="cq-wrap">
                <div class="cq-actions">
                    <button class="pr" onclick="window.cqAddRow()">+ Proveedor</button>
                    <button class="pr" onclick="window.cqDoPrint()">🖨 Imprimir / PDF</button>
                    <button class="pr" onclick="window.cqToXlsx()">⬇ Excel</button>
                    <button onclick="window.cqSaveFirebase()">💾 Guardar en la nube</button>
                    <button onclick="window.cqNewT()">Nueva plantilla</button>
                    <button onclick="window.cqCargarProveedores()">🔗 Traer proveedores</button>
                    <button onclick="window.cqCargarCatalogoComercial()">📦 Traer costos del catálogo</button>
                </div>

                <div class="cq-card">
                    <h3>Datos de la compra</h3>
                    <div class="cq-grid">
                        <div><label>Proyecto / Requerimiento</label><input id="cq-proj" oninput="window.cqUp()" value="${esc(S.proj)}"></div>
                        <div><label>Producto o servicio</label><input id="cq-prod" oninput="window.cqUp()" value="${esc(S.prod)}" list="cq-prod-list"></div>
                        <div><label>Cantidad</label><input id="cq-qty" type="number" min="1" oninput="window.cqUp()" value="${S.qty}"></div>
                        <div><label>Moneda</label>
                            <select id="cq-cur" onchange="window.cqUp()">
                                ${['S/', 'US$', '€'].map(c => `<option ${c === S.cur ? 'selected' : ''}>${c}</option>`).join('')}
                            </select>
                        </div>
                        <div><label>IGV / IVA (%)</label><input id="cq-tax" type="number" min="0" oninput="window.cqUp()" value="${S.tax}"></div>
                        <div><label>Responsable</label><input id="cq-resp" oninput="window.cqUp()" value="${esc(S.resp)}"></div>
                    </div>
                    <datalist id="cq-prod-list"></datalist>
                </div>

                <div class="cq-card">
                    <h3>Criterios y ponderación <span class="mu" style="font-size:12px;">(deben sumar 100%)</span></h3>
                    <div class="cq-grid">
                        <div><label>Costo total</label><input id="cq-w0" type="number" oninput="window.cqUp()" value="${S.w[0]}"></div>
                        <div><label>Tiempo de entrega</label><input id="cq-w1" type="number" oninput="window.cqUp()" value="${S.w[1]}"></div>
                        <div><label>Condición de pago</label><input id="cq-w2" type="number" oninput="window.cqUp()" value="${S.w[2]}"></div>
                        <div><label>Garantía</label><input id="cq-w3" type="number" oninput="window.cqUp()" value="${S.w[3]}"></div>
                        <div><label>Calidad / Experiencia</label><input id="cq-w4" type="number" oninput="window.cqUp()" value="${S.w[4]}"></div>
                        <div><label>Suma</label><input id="cq-wsum" disabled></div>
                    </div>
                </div>

                <div class="cq-card">
                    <h3>Cotizaciones recibidas</h3>
                    <div style="overflow-x:auto;">
                        <table>
                            <thead>
                                <tr>
                                    <th>Proveedor</th><th>Precio unitario</th><th>Flete / otros</th><th>Entrega (días)</th>
                                    <th>Crédito (días)</th><th>Garantía (meses)</th><th>Calidad (1-5)</th><th>Observaciones</th><th></th>
                                </tr>
                            </thead>
                            <tbody id="cq-rows"></tbody>
                        </table>
                    </div>
                    <p class="mu" style="font-size:12px;margin-top:8px;">Crédito = 0 significa pago al contado. Precio unitario sin impuestos.</p>
                </div>

                <div class="cq-card">
                    <h3>Resultados</h3>
                    <div class="cq-rec" id="cq-rec"></div>
                    <br>
                    <div class="cq-kpis" id="cq-kpis"></div>
                </div>

                <div class="cq-card">
                    <h3>Ranking ponderado</h3>
                    <div class="cq-rank" id="cq-rank"></div>
                </div>

                <div class="cq-card">
                    <h3>Cuadro comparativo</h3>
                    <div style="overflow-x:auto;">
                        <table id="cq-cmp"></table>
                    </div>
                    <p class="mu" style="font-size:12px;">Las celdas verdes marcan la mejor oferta en cada criterio. Puntaje: 0–100 por criterio, ponderado según los pesos definidos.</p>
                </div>
            </div>
        `;

        window.cqRows();
        window.cqCalc();
        window.cqCargarListas();
    };

    // ---------- Carga enlazada ----------
    window.cqCargarListas = function() {
        if (!db) return;
        Promise.all([
            db.ref('catalogo_productos').once('value'),
            db.ref('controlActivos/prov').once('value')
        ]).then(([sp, sv]) => {
            const prods = Object.values(sp.val() || {});
            const provs = Object.values(sv.val() || {});
            const dl = document.getElementById('cq-prod-list');
            if (dl) dl.innerHTML = prods.map(p => `<option value="${esc(p.codigo)}">${esc(p.desc || p.codigo)}</option>`).join('');
            window._cqProvs = provs;
            window.cqRows();
        });
    };

    window.cqCargarProveedores = function() {
        if (!db) return alert('Sin conexión');
        db.ref('controlActivos/prov').once('value').then(snap => {
            const provs = Object.values(snap.val() || {});
            if (!provs.length) return alert('No hay proveedores registrados.');
            provs.forEach((p, i) => {
                if (!S.rows[i]) S.rows.push({ n: '', p: 0, f: 0, d: 0, c: 0, g: 0, q: 3, o: '' });
                S.rows[i].n = p.nom || p.razonSocial || S.rows[i].n;
                const m = /(\d+)\s*d[ií]as/i.exec(p.pago || '');
                if (m) S.rows[i].c = Number(m[1]);
                S.rows[i].o = `RUC: ${p.ruc || '—'} · ${p.tel || ''} ${p.mail || ''}`.trim();
            });
            window.cqRows();
            window.cqCalc();
        });
    };

    window.cqCargarCatalogoComercial = function() {
        if (!db) return alert('Sin conexión');
        db.ref('catalogo_productos').once('value').then(snap => {
            const prods = Object.values(snap.val() || {});
            if (!prods.length) return alert('No hay productos en el catálogo comercial.');
            const cod = prompt('Escriba o pegue el CÓDIGO del producto del catálogo comercial:\n(Ej: LS-VW5)', prods[0].codigo);
            if (!cod) return;
            const p = prods.find(x => String(x.codigo).toLowerCase() === cod.toLowerCase());
            if (!p) return alert('Código no encontrado.');
            S.prod = `${p.codigo} - ${p.desc}`;
            const c = Number(p.costo) || 0;
            const mon = p.moneda || 'S/';
            if (S.rows.length === 1 && !S.rows[0].p) {
                S.rows[0].p = c;
                S.rows[0].n = p.proveedor || S.rows[0].n;
            } else if (!S.rows.some(r => r.n === p.proveedor)) {
                S.rows.push({ n: p.proveedor || 'Proveedor catálogo', p: c, f: 0, d: 0, c: 0, g: 0, q: 3, o: 'Costo vigente catálogo ' + mon });
            }
            document.getElementById('cq-prod').value = S.prod;
            if (mon === 'US$' && S.cur !== 'US$') { S.cur = 'US$'; document.getElementById('cq-cur').value = 'US$'; }
            window.cqRows();
            window.cqCalc();
        });
    };

    // ---------- Operaciones ----------
    window.cqUp = function() {
        S.proj = $('cq-proj').value; S.prod = $('cq-prod').value;
        S.resp = $('cq-resp').value; S.cur = $('cq-cur').value;
        S.qty = +$('cq-qty').value || 0; S.tax = +$('cq-tax').value || 0;
        S.w = [0, 1, 2, 3, 4].map(i => +$('cq-w' + i).value || 0);
        window.cqCalc();
    };

    window.cqRows = function() {
        const t = document.getElementById('cq-rows');
        if (!t) return;
        t.innerHTML = S.rows.map((r, i) => `
            <tr>
                <td><input value="${esc(r.n)}" list="cq-prov-list" oninput="window.cqEd(${i},'n',this.value,1)"></td>
                ${['p', 'f', 'd', 'c', 'g', 'q'].map(k => `<td class="n"><input type="number" step="any" value="${r[k]}" oninput="window.cqEd(${i},'${k}',this.value)"></td>`).join('')}
                <td><input value="${esc(r.o)}" oninput="window.cqEd(${i},'o',this.value,1)"></td>
                <td><button class="cq-x" onclick="window.cqDel(${i})">×</button></td>
            </tr>
        `).join('') + `<datalist id="cq-prov-list">${(window._cqProvs || []).map(p => `<option value="${esc(p.nom)}">`).join('')}</datalist>`;
    };

    window.cqEd = function(i, k, v, txt) {
        S.rows[i][k] = txt ? v : (+v || 0);
        window.cqCalc();
    };

    window.cqAddRow = function() {
        S.rows.push({ n: 'Proveedor ' + (S.rows.length + 1), p: 0, f: 0, d: 0, c: 0, g: 0, q: 3, o: '' });
        window.cqRows();
        window.cqCalc();
    };

    window.cqDel = function(i) {
        S.rows.splice(i, 1);
        window.cqRows();
        window.cqCalc();
    };

    window.cqCalc = function() {
        const ws = S.w.reduce((a, b) => a + b, 0);
        const wsumEl = $('cq-wsum');
        if (wsumEl) { wsumEl.value = ws + '%'; wsumEl.style.color = ws === 100 ? '' : '#d64545'; }

        R = S.rows.map(r => {
            const sub = r.p * S.qty + r.f;
            return { ...r, sub, tot: sub * (1 + S.tax / 100) };
        }).filter(r => r.tot > 0);

        const recEl = $('cq-rec'), kpisEl = $('cq-kpis'), rankEl = $('cq-rank'), cmpEl = $('cq-cmp');
        if (!recEl || !kpisEl || !rankEl || !cmpEl) return;

        if (!R.length) {
            kpisEl.innerHTML = rankEl.innerHTML = cmpEl.innerHTML = '';
            recEl.textContent = 'Ingrese al menos una cotización.';
            return;
        }

        const mn = a => Math.min(...a), mx = a => Math.max(...a);
        const mT = mn(R.map(r => r.tot)), mD = mn(R.map(r => r.d || 9e9));
        const mC = mx(R.map(r => r.c)), mG = mx(R.map(r => r.g)), mQ = mx(R.map(r => r.q));

        R.forEach(r => {
            r.s = [mT / r.tot * 100, r.d ? mD / r.d * 100 : 100, mC ? (r.c / mC) * 100 : 100, mG ? r.g / mG * 100 : 100, mQ ? r.q / mQ * 100 : 100];
            r.score = ws ? r.s.reduce((a, v, i) => a + v * S.w[i], 0) / ws : 0;
        });

        r_ = R.slice().sort((a, b) => b.score - a.score);
        const W = r_[0];
        const top = (f, mode) => { const v = R.map(f); const b = mode ? mx(v) : mn(v); return R.filter(r => f(r) == b); };
        const bc = top(r => r.tot), bd = top(r => r.d || 9e9), bp = top(r => r.c, 1), bg = top(r => r.g, 1);
        const nm = a => a.map(r => esc(r.n)).join(' / ');

        recEl.innerHTML = `<b>Recomendación:</b> adjudicar a <b>${esc(W.n)}</b> — puntaje ${W.score.toFixed(1)}/100, total ${fm(W.tot)}, entrega en ${W.d} días, ${W.c ? 'crédito a ' + W.c + ' días' : 'pago al contado'}${W.g ? ', garantía ' + W.g + ' meses' : ''}.`;

        kpisEl.innerHTML = [
            ['Mejor recomendada', nm([W]), W.score.toFixed(1) + ' pts', 1],
            ['Menor costo total', nm(bc), fm(bc[0].tot)],
            ['Entrega más rápida', nm(bd), bd[0].d + ' días'],
            ['Mejor condición de pago', nm(bp), bp[0].c ? bp[0].c + ' días de crédito' : 'Todos al contado'],
            ['Mayor garantía', nm(bg), bg[0].g + ' meses']
        ].map(k => `<div class="cq-kpi ${k[3] ? 'win' : ''}"><small>${k[0]}</small><b>${k[1]}</b><span>${k[2]}</span></div>`).join('');

        rankEl.innerHTML = r_.map((r, i) => `
            <div class="cq-rk">
                <div class="pos">${i + 1}</div>
                <div><b>${esc(r.n)}</b></div>
                <div class="cq-track"><div class="cq-fill" style="width:${r.score}%"></div></div>
                <b>${r.score.toFixed(1)}</b>
            </div>
        `).join('');

        const cell = (r, set, txt) => `<td class="${set.includes(r) ? 'cq-best' : ''}">${txt}</td>`;
        const rowsDef = [
            ['Precio unitario', r => fm(r.p), null],
            ['Flete / otros', r => fm(r.f), null],
            ['Subtotal', r => fm(r.sub), null],
            [`Total con impuestos (${S.tax}%)`, r => fm(r.tot), bc],
            ['Entrega (días)', r => r.d, bd],
            ['Condición de pago', r => r.c ? r.c + ' días crédito' : 'Contado', bp],
            ['Garantía (meses)', r => r.g, bg],
            ['Calidad (1-5)', r => r.q, top(r => r.q, 1)],
            ['Puntaje ponderado', r => r.score.toFixed(1), [W]],
            ['Posición', r => r_.indexOf(r) + 1, [W]],
            ['Observaciones', r => esc(r.o), null]
        ];

        cmpEl.innerHTML = '<thead><tr><th>Criterio</th>' + R.map(r => `<th>${esc(r.n)}</th>`).join('') + '</tr></thead><tbody>' +
            rowsDef.map(d => '<tr><td><b>' + d[0] + '</b></td>' + R.map(r => cell(r, d[2] || [], d[1](r))).join('') + '</tr>').join('') + '</tbody>';

        try { localStorage.setItem(KEY_LS, JSON.stringify(S)); } catch (e) {}
    };

    window.cqSaveFirebase = function() {
        if (!db) return alert('Sin conexión');
        S.fecha = new Date().toISOString();
        S.id = S.id || ('COT-' + Date.now().toString(36));
        db.ref('catalogo_cotizaciones/' + S.id).set(S)
            .then(() => alert('Cotización guardada en la nube con ID ' + S.id))
            .catch(err => alert('Error al guardar: ' + err.message));
    };

    window.cqNewT = function() {
        if (!confirm('¿Crear una plantilla nueva? Se borrarán los datos actuales.')) return;
        S = blank();
        S.rows = [{ n: 'Proveedor 1', p: 0, f: 0, d: 0, c: 0, g: 0, q: 3, o: '' }];
        S.proj = '';
        window.mostrarComparadorCotizaciones();
    };

    window.cqDoPrint = function() {
        window.cqUp();
        window.print();
    };

    window.cqToXlsx = function() {
        window.cqUp();
        const h = [
            ['COMPARATIVO DE COTIZACIONES'], ['Proyecto', S.proj], ['Producto', S.prod],
            ['Cantidad', S.qty], ['Moneda', S.cur], ['Responsable', S.resp],
            ['Fecha', new Date().toLocaleDateString('es-PE')], []
        ];
        const cols = ['Posición', 'Proveedor', 'Precio unitario', 'Flete/otros', 'Subtotal', 'Total con impuestos', 'Entrega (días)', 'Crédito (días)', 'Garantía (meses)', 'Calidad', 'Puntaje', 'Observaciones'];
        const body = r_.map((r, i) => [i + 1, r.n, r.p, r.f, r.sub, r.tot, r.d, r.c, r.g, r.q, +r.score.toFixed(1), r.o]);
        const ws = XLSX.utils.aoa_to_sheet([...h, cols, ...body, [], ['Pesos %', 'Costo', 'Entrega', 'Pago', 'Garantía', 'Calidad'], ['', ...S.w], [], ['Recomendación', r_[0] ? r_[0].n : '']]);
        ws['!cols'] = cols.map((c, i) => ({ wch: i == 1 || i == 11 ? 24 : 16 }));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Comparativo');
        XLSX.writeFile(wb, `Cotizacion_${(S.proj || 'comparativo').replace(/[^\w-]+/g, '_')}.xlsx`);
    };
})();
