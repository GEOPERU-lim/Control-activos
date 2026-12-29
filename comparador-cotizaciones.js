/* Módulo Comparador de Cotizaciones por Producto (modo oscuro integrado) */
(function() {
    console.log('Comparador por producto módulo cargado');
    let db = null;
    if (typeof firebase !== 'undefined' && firebase.apps.length > 0) { db = firebase.database(); }

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const KEY = 'cotiz-prod-v1';
    const today = () => new Date().toLocaleDateString('es-PE');

    const blank = () => ({
        id: 'COTP-' + Date.now().toString(36),
        proj: '', resp: '', cur: 'S/',
        sup: [
            { n: 'Proveedor A', d: 7, c: 'Contado' },
            { n: 'Proveedor B', d: 10, c: 'Crédito 30 días' },
            { n: 'Proveedor C', d: 5, c: 'Crédito 15 días' }
        ],
        items: [
            { n: 'Producto 1', u: 'und', q: 100, p: ['10.50', '9.80', '11.20'] },
            { n: 'Producto 2', u: 'und', q: 50, p: ['25.00', '26.50', ''] },
            { n: 'Producto 3', u: 'kg', q: 200, p: ['4.20', '4.00', '3.90'] }
        ],
        fecha: new Date().toISOString()
    });

    let S = blank();
    try { const s = localStorage.getItem(KEY); if (s) S = JSON.parse(s); } catch (e) {}
    let A = [], SM = [], TOT = 0, REC = '';

    const fm = n => S.cur + ' ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sn = j => S.sup[j].n || ('Proveedor ' + (j + 1));

    // Icono SVG: pantalla + $ + barras + lupa
    const iconSVG = (size, color) => `
        <svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="6" y="4" width="32" height="40" rx="3" stroke="${color}" stroke-width="2.4"/>
            <path d="M13 28v8M20 21v15M27 25v11" stroke="${color}" stroke-width="2.8" stroke-linecap="round"/>
            <path d="M15 13c0-1.7 1.3-3 3-3s3 1.3 3 3-1.3 2.7-3 3-3 1.3-3 3 1.3 3 3 3 3-1.3 3-3" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
            <circle cx="36" cy="20" r="6.5" stroke="${color}" stroke-width="2.4" fill="none"/>
            <path d="M41 25l5 5" stroke="${color}" stroke-width="2.8" stroke-linecap="round"/>
        </svg>`;

    // Menú lateral + tarjeta de Inicio
    const intervalo = setInterval(() => {
        const sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-comparador-prod')) {
            clearInterval(intervalo);
            const nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-comparador-prod';
            nuevoBoton.innerHTML = `<span class="ic i1">${iconSVG(20, 'currentColor')}</span><span class="lb">Comparador x Producto</span>`;
            nuevoBoton.onclick = () => {
                document.querySelectorAll('.sb a').forEach(a => a.classList.remove('on'));
                nuevoBoton.classList.add('on');
                window.mostrarComparadorProductos();
            };
            const btnLog = document.getElementById('menu-logistica');
            if (btnLog) btnLog.parentNode.insertBefore(nuevoBoton, btnLog.nextSibling);
            else sb.appendChild(nuevoBoton);

            const ponerTarjeta = () => {
                const hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-comparador-prod')) {
                    const hc = document.createElement('div');
                    hc.id = 'hc-comparador-prod';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarComparadorProductos;
                    hc.innerHTML = `<div class="hi" style="color:#0d9488; font-size:40px;">${iconSVG(40, '#0d9488')}</div><h3>Comparador x Producto</h3><p>Matriz de precios por proveedor, mejor opción y alternativa por producto.</p><b>Cotizaciones</b>`;
                    hm.appendChild(hc);
                }
            };
            ponerTarjeta();
            const obs = new MutationObserver(ponerTarjeta);
            obs.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    // Pantalla principal en modo oscuro integrado
    window.mostrarComparadorProductos = function() {
        const app = document.getElementById('app');
        if (!app) return;
        app.innerHTML = `
            <style>
                .cp-root {
                    --cp-bg: var(--bg, #0e1424);
                    --cp-card: var(--cd, #18213a);
                    --cp-ink: var(--tx, #e6eaf3);
                    --cp-mut: var(--mu, #9aa5b8);
                    --cp-line: var(--bd, #2a3555);
                    --cp-acc: #0b3d66;
                    --cp-gold: #e5a63a;
                    --cp-ok: #5fcf97;
                    --cp-okbg: #17372a;
                    --cp-alt: #3a2e12;
                    --cp-altt: #f0c066;
                    --cp-hd: #0a2a47;
                    --cp-in: #111a25;
                    background: var(--cp-bg);
                    color: var(--cp-ink);
                    border: 1px solid var(--cp-line);
                    border-radius: 12px;
                    overflow: hidden;
                    font-family: Inter, Arial, sans-serif;
                }
                .cp-header {
                    background: var(--cp-hd);
                    color: #fff;
                    padding: 18px 24px;
                    display: flex;
                    flex-wrap: wrap;
                    gap: 12px;
                    align-items: center;
                    justify-content: space-between;
                    border-bottom: 4px solid var(--cp-gold);
                }
                .cp-header h2 {
                    font-family: Fraunces, Georgia, serif;
                    font-size: 22px;
                    margin: 0;
                    color: #fff;
                }
                .cp-header p { margin: 2px 0 0; opacity: .8; font-size: 12.5px; }
                .cp-bar {
                    display: flex; gap: 8px; flex-wrap: wrap; padding: 14px 24px;
                    background: var(--cp-card); border-bottom: 1px solid var(--cp-line);
                }
                .cp-bar button {
                    font: inherit; font-weight: 600; border: 0; border-radius: 8px;
                    padding: 8px 13px; cursor: pointer; background: var(--cp-gold); color: #1b1405;
                }
                .cp-bar button:hover { filter: brightness(1.08); }
                .cp-main {
                    padding: 20px 24px 30px; display: grid; gap: 16px; background: var(--cp-bg);
                }
                .cp-card {
                    background: var(--cp-card); border: 1px solid var(--cp-line);
                    border-radius: 12px; padding: 16px 18px;
                }
                .cp-card h3 {
                    font-family: Fraunces, Georgia, serif; font-size: 17px; margin: 0 0 12px;
                    color: var(--ti, #a9bff0);
                }
                .cp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
                .cp-grid label {
                    display: block; font-size: 11px; font-weight: 600; color: var(--cp-mut);
                    text-transform: uppercase; margin-bottom: 4px;
                }
                .cp-grid input, .cp-grid select {
                    width: 100%; font: inherit; padding: 7px 8px; border: 1px solid var(--cp-line);
                    border-radius: 7px; background: var(--cp-in); color: var(--cp-ink);
                }
                .cp-wrap { overflow-x: auto; }
                .cp-wrap table { border-collapse: collapse; width: 100%; }
                .cp-wrap th, .cp-wrap td {
                    padding: 6px 8px; border-bottom: 1px solid var(--cp-line); text-align: left;
                }
                .cp-wrap thead th {
                    background: var(--cp-hd); color: #fff; font-size: 11px; text-transform: uppercase;
                }
                .cp-wrap thead th input {
                    background: rgba(255,255,255,.12); border-color: rgba(255,255,255,.3);
                    color: #fff; font-weight: 600; min-width: 120px; padding: 5px 6px; border-radius: 6px;
                }
                .cp-wrap td.n, .cp-wrap th.n { text-align: right; }
                .cp-wrap td input {
                    min-width: 80px; border: 1px solid var(--cp-line); border-radius: 6px;
                    background: var(--cp-in); color: var(--cp-ink); padding: 5px 6px;
                }
                .cp-wrap td.n input { text-align: right; }
                .cp-wrap td.best { background: var(--cp-okbg); }
                .cp-wrap td.best input { color: var(--cp-ok); font-weight: 700; }
                .cp-wrap td.alt { background: var(--cp-alt); }
                .cp-wrap td.alt input { color: var(--cp-altt); font-weight: 600; }
                .cp-x { background: none; border: 0; color: #d64545; padding: 2px 7px; font-size: 17px; cursor: pointer; }
                .cp-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
                .cp-kpi {
                    border: 1px solid var(--cp-line); border-left: 5px solid var(--cp-gold);
                    border-radius: 10px; padding: 12px 14px; background: var(--cp-in);
                }
                .cp-kpi.win { border-left-color: var(--cp-ok); background: var(--cp-okbg); }
                .cp-kpi small { color: var(--cp-mut); font-weight: 600; text-transform: uppercase; font-size: 10.5px; }
                .cp-kpi b { display: block; font: 700 18px Fraunces, Georgia, serif; margin: 3px 0; color: var(--cp-ink); }
                .cp-kpi span { color: var(--cp-mut); font-size: 12.5px; }
                .cp-rec {
                    background: var(--cp-okbg); color: var(--cp-ok); border-radius: 10px;
                    padding: 12px 14px; font-weight: 500;
                }
                .cp-b { color: var(--cp-ok); font-weight: 700; }
                .cp-a { color: var(--cp-altt); font-weight: 600; }
                .cp-note { color: var(--cp-mut); font-size: 12px; margin: 8px 0 0; }
            </style>

            <div class="cp-root">
                <div class="cp-header">
                    <div>
                        <h2>Comparador de Cotizaciones por Producto</h2>
                        <p>Gerencia de Logística · Mejor opción y alternativa por ítem</p>
                    </div>
                </div>
                <div class="cp-bar">
                    <button onclick="window.cpAddItem()">+ Producto</button>
                    <button onclick="window.cpAddSup()">+ Proveedor</button>
                    <button onclick="window.cpCargarProveedores()">🔗 Traer proveedores</button>
                    <button onclick="window.cpCargarCatalogo()">📦 Traer productos del catálogo</button>
                    <button onclick="window.cpToPDF()">⬇ Descargar PDF</button>
                    <button onclick="window.cpToXlsx()">⬇ Descargar Excel</button>
                    <button onclick="window.cpSaveFirebase()">💾 Guardar en la nube</button>
                    <button onclick="window.cpNewT()">Nueva plantilla</button>
                </div>
                <div class="cp-main">
                    <div class="cp-card">
                        <div class="cp-grid">
                            <div><label>Proyecto / Requerimiento</label><input id="cp-proj" oninput="window.cpUp()" value="${esc(S.proj)}"></div>
                            <div><label>Responsable</label><input id="cp-resp" oninput="window.cpUp()" value="${esc(S.resp)}"></div>
                            <div><label>Moneda</label>
                                <select id="cp-cur" onchange="window.cpUp()">
                                    ${['S/', 'US$', '€'].map(c => `<option ${c === S.cur ? 'selected' : ''}>${c}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div class="cp-card">
                        <h3>1. Ingrese precios por producto</h3>
                        <div class="cp-wrap"><table id="cp-mx"></table></div>
                        <p class="cp-note">Deje en blanco si no cotizó ese producto. <b class="cp-b">Verde</b> = mejor precio · <b class="cp-a">Ámbar</b> = alternativa.</p>
                    </div>
                    <div class="cp-card">
                        <h3>2. Resultados</h3>
                        <div class="cp-rec" id="cp-rec"></div>
                        <div style="height:12px"></div>
                        <div class="cp-kpis" id="cp-kpis"></div>
                    </div>
                    <div class="cp-card">
                        <h3>3. Mejor opción y alternativa por producto</h3>
                        <div class="cp-wrap"><table id="cp-res"></table></div>
                    </div>
                    <div class="cp-card">
                        <h3>4. Resumen por proveedor</h3>
                        <div class="cp-wrap"><table id="cp-sup"></table></div>
                    </div>
                </div>
            </div>
        `;
        window.cpGrid();
        window.cpCalc();
    };

    window.cpUp = function() {
        S.proj = $('cp-proj').value;
        S.resp = $('cp-resp').value;
        S.cur = $('cp-cur').value;
        window.cpCalc();
    };

    window.cpGrid = function() {
        const mx = $('cp-mx');
        if (!mx) return;
        let h = '<thead><tr><th>Producto</th><th>Unidad</th><th class="n">Cantidad</th>' +
            S.sup.map((s, j) => `<th><input value="${esc(s.n)}" oninput="S.sup[${j}].n=this.value;window.cpCalc()"> <button class="cp-x" onclick="window.cpDelSup(${j})">×</button></th>`).join('') +
            '<th></th></tr></thead><tbody>';
        h += S.items.map((it, i) => `<tr>
            <td><input value="${esc(it.n)}" style="min-width:160px" oninput="S.items[${i}].n=this.value;window.cpCalc()"></td>
            <td><input value="${esc(it.u)}" style="min-width:60px;width:70px" oninput="S.items[${i}].u=this.value"></td>
            <td class="n"><input type="number" min="0" step="any" value="${it.q}" oninput="S.items[${i}].q=+this.value||0;window.cpCalc()"></td>` +
            S.sup.map((s, j) => `<td class="n" id="cp-c${i}_${j}"><input type="number" min="0" step="any" value="${esc(it.p[j])}" oninput="S.items[${i}].p[${j}]=this.value;window.cpCalc()"></td>`).join('') +
            `<td><button class="cp-x" onclick="window.cpDelItem(${i})">×</button></td></tr>`).join('');
        h += '<tr><td colspan="3"><b>Tiempo de entrega (días)</b></td>' +
            S.sup.map((s, j) => `<td><input value="${esc(s.d)}" oninput="S.sup[${j}].d=this.value;window.cpCalc()"></td>`).join('') +
            '<td></td></tr>';
        h += '<tr><td colspan="3"><b>Condición de pago</b></td>' +
            S.sup.map((s, j) => `<td><input value="${esc(s.c)}" oninput="S.sup[${j}].c=this.value;window.cpCalc()"></td>`).join('') +
            '<td></td></tr></tbody>';
        mx.innerHTML = h;
    };

    window.cpAddItem = function() {
        S.items.push({ n: 'Producto ' + (S.items.length + 1), u: 'und', q: 1, p: S.sup.map(() => '') });
        window.cpGrid(); window.cpCalc();
    };
    window.cpAddSup = function() {
        S.sup.push({ n: 'Proveedor ' + (S.sup.length + 1), d: '', c: '' });
        S.items.forEach(i => i.p.push(''));
        window.cpGrid(); window.cpCalc();
    };
    window.cpDelItem = function(i) {
        S.items.splice(i, 1);
        window.cpGrid(); window.cpCalc();
    };
    window.cpDelSup = function(j) {
        if (S.sup.length < 2) return;
        S.sup.splice(j, 1);
        S.items.forEach(i => i.p.splice(j, 1));
        window.cpGrid(); window.cpCalc();
    };

    window.cpCargarProveedores = function() {
        if (!db) return alert('Sin conexión');
        db.ref('controlActivos/prov').once('value').then(snap => {
            const provs = Object.values(snap.val() || {});
            if (!provs.length) return alert('No hay proveedores en Proveedores.');
            if (S.sup.length === 3 && S.sup[0].n === 'Proveedor A') S.sup = [];
            provs.forEach((p, i) => {
                const nom = p.nom || p.razonSocial || ('Proveedor ' + (i + 1));
                const cred = /(\d+)\s*d[ií]as/i.exec(p.pago || '');
                S.sup[i] = { n: nom, d: S.sup[i]?.d || 0, c: p.pago || (cred ? cred[1] + ' días' : 'Contado') };
            });
            S.items.forEach(it => {
                while (it.p.length < S.sup.length) it.p.push('');
                it.p = it.p.slice(0, S.sup.length);
            });
            window.cpGrid(); window.cpCalc();
            alert('Se cargaron ' + provs.length + ' proveedores.');
        });
    };

    window.cpCargarCatalogo = function() {
        if (!db) return alert('Sin conexión');
        db.ref('catalogo_productos').once('value').then(snap => {
            const prods = Object.values(snap.val() || {});
            if (!prods.length) return alert('No hay productos en el catálogo comercial.');
            const cod = prompt('Escriba el CÓDIGO del producto (puede poner varios separados por coma):\nEj: LS-VW5, ANT-4G', prods[0].codigo);
            if (!cod) return;
            const codigos = cod.split(/[,\n;]+/).map(x => x.trim()).filter(Boolean);
            let add = 0;
            codigos.forEach(c => {
                const p = prods.find(x => String(x.codigo).toLowerCase() === c.toLowerCase());
                if (!p) return;
                const prov = p.proveedor || 'Proveedor catálogo';
                let idxProv = S.sup.findIndex(s => String(s.n).toLowerCase() === prov.toLowerCase());
                if (idxProv < 0) {
                    S.sup.push({ n: prov, d: 0, c: 'Contado' });
                    idxProv = S.sup.length - 1;
                    S.items.forEach(it => it.p.push(''));
                }
                const precio = p.costo ? String(p.costo) : '';
                const exist = S.items.find(it => it.n.toLowerCase() === (p.codigo + ' - ' + (p.desc || '')).toLowerCase());
                if (exist) {
                    while (exist.p.length <= idxProv) exist.p.push('');
                    exist.p[idxProv] = precio;
                } else {
                    const arr = S.sup.map((_, j) => j === idxProv ? precio : '');
                    S.items.push({ n: p.codigo + ' - ' + (p.desc || ''), u: p.unidad || 'und', q: 1, p: arr });
                }
                add++;
            });
            window.cpGrid(); window.cpCalc();
            alert(add ? 'Se cargaron ' + add + ' productos del catálogo.' : 'No se encontraron esos códigos.');
        });
    };

    window.cpCalc = function() {
        A = S.items.map((it, i) => {
            const o = it.p.map((v, j) => ({ j, p: parseFloat(v) })).filter(x => x.p > 0).sort((a, b) => a.p - b.p);
            S.sup.forEach((s, j) => { const c = $('cp-c' + i + '_' + j); if (c) c.className = 'n'; });
            if (o[0]) {
                const t = o.filter(x => x.p == o[0].p);
                t.forEach(x => { const c = $('cp-c' + i + '_' + x.j); if (c) c.className = 'n best'; });
                const al = o.find(x => x.p > o[0].p) || null;
                if (al && t.length === 1) { const c = $('cp-c' + i + '_' + al.j); if (c) c.className = 'n alt'; }
                return { it, best: o[0], tie: t.length > 1, alt: t.length > 1 ? t[1] : al, n: o.length };
            }
            return { it, best: null, n: 0 };
        });

        TOT = A.reduce((a, r) => a + (r.best ? r.best.p * r.it.q : 0), 0);
        SM = S.sup.map((s, j) => {
            let tot = 0, cnt = 0, w = 0, wc = 0;
            A.forEach(r => {
                const p = parseFloat(r.it.p[j]);
                if (p > 0) { cnt++; tot += p * r.it.q; }
                if (r.best && parseFloat(r.it.p[j]) == r.best.p) { w++; wc += r.best.p * r.it.q; }
            });
            return { j, tot, cnt, w, wc, full: cnt == S.items.length };
        });

        const full = SM.filter(s => s.full).sort((a, b) => a.tot - b.tot);
        const F = full[0];
        const win = SM.slice().sort((a, b) => b.w - a.w || b.wc - a.wc)[0];

        const recEl = $('cp-rec'), kpisEl = $('cp-kpis'), resEl = $('cp-res'), supEl = $('cp-sup');
        if (!recEl) return;

        if (!A.some(r => r.best)) {
            REC = 'Ingrese precios para ver los resultados.';
            recEl.textContent = REC;
            kpisEl.innerHTML = resEl.innerHTML = supEl.innerHTML = '';
            try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
            return;
        }

        REC = `Comprando cada producto a su mejor precio, el total es ${fm(TOT)}.` +
            (F ? ` Si prefiere un solo proveedor, la mejor opción es ${sn(F.j)} con ${fm(F.tot)}` +
                (F.tot > TOT ? ` (${fm(F.tot - TOT)} más que dividir la compra).` : ' (coincide con la mejor combinación).')
                : ' Ningún proveedor cotizó todos los productos.');
        recEl.textContent = REC;

        kpisEl.innerHTML = [
            ['Total con mejores precios', fm(TOT), 'Mejor opción en cada producto', 1],
            ['Mejor proveedor único', F ? esc(sn(F.j)) : '—', F ? fm(F.tot) + ' · entrega ' + esc(S.sup[F.j].d || '—') + ' días' : 'Nadie cotizó todo'],
            ['Más mejores precios', esc(sn(win.j)), win.w + ' de ' + S.items.length + ' productos'],
            ['Ahorro por dividir compra', F ? fm(Math.max(0, F.tot - TOT)) : '—', F ? 'frente al proveedor único' : '']
        ].map(k => `<div class="cp-kpi ${k[3] ? 'win' : ''}"><small>${k[0]}</small><b>${k[1]}</b><span>${k[2] || ''}</span></div>`).join('');

        resEl.innerHTML = '<thead><tr><th>Producto</th><th class="n">Cant.</th><th>Mejor opción</th><th class="n">Precio</th><th class="n">Subtotal</th><th>Alternativa</th><th class="n">Precio</th><th class="n">Dif. vs mejor</th></tr></thead><tbody>' +
            A.map(r => r.best ? `<tr><td><b>${esc(r.it.n)}</b></td><td class="n">${r.it.q} ${esc(r.it.u)}</td><td class="cp-b">${esc(sn(r.best.j))}${r.tie ? ' (empate)' : ''}</td><td class="n cp-b">${fm(r.best.p)}</td><td class="n">${fm(r.best.p * r.it.q)}</td>` +
                (r.alt ? `<td class="cp-a">${esc(sn(r.alt.j))}</td><td class="n cp-a">${fm(r.alt.p)}</td><td class="n">+${((r.alt.p / r.best.p - 1) * 100).toFixed(1)}%</td>` : '<td colspan="3" class="cp-note">Sin alternativa cotizada</td>') + '</tr>' :
                `<tr><td><b>${esc(r.it.n)}</b></td><td colspan="7" class="cp-note">Sin cotizaciones</td></tr>`).join('') + '</tbody>';

        supEl.innerHTML = '<thead><tr><th>Proveedor</th><th class="n">Productos cotizados</th><th class="n">Mejores precios</th><th class="n">Total (sus precios)</th><th>Entrega</th><th>Pago</th><th>Estado</th></tr></thead><tbody>' +
            SM.map(s => `<tr><td><b>${esc(sn(s.j))}</b></td><td class="n">${s.cnt} / ${S.items.length}</td><td class="n">${s.w}</td><td class="n">${s.cnt ? fm(s.tot) : '—'}</td><td>${esc(S.sup[s.j].d || '—')} días</td><td>${esc(S.sup[s.j].c || '—')}</td><td>${s.full ? '<span class="cp-b">Cotización completa</span>' : 'Faltan ' + (S.items.length - s.cnt) + ' producto(s)'}</td></tr>`).join('') + '</tbody>';

        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    };

    window.cpSaveFirebase = function() {
        if (!db) return alert('Sin conexión');
        S.fecha = new Date().toISOString();
        S.id = S.id || ('COTP-' + Date.now().toString(36));
        db.ref('catalogo_cotizaciones_prod/' + S.id).set(S)
            .then(() => alert('Cotización guardada en la nube (ID ' + S.id + ').'))
            .catch(err => alert('Error: ' + err.message));
    };

    window.cpNewT = function() {
        if (!confirm('¿Crear una plantilla nueva? Se borrarán los datos actuales.')) return;
        S = {
            id: 'COTP-' + Date.now().toString(36), proj: '', resp: '', cur: S.cur,
            sup: [{ n: 'Proveedor 1', d: '', c: '' }, { n: 'Proveedor 2', d: '', c: '' }],
            items: [{ n: '', u: 'und', q: 1, p: ['', ''] }],
            fecha: new Date().toISOString()
        };
        window.mostrarComparadorProductos();
    };

    window.cpToXlsx = function() {
        if (typeof XLSX === 'undefined') return alert('Librería XLSX no cargada.');
        window.cpUp();
        const wb = XLSX.utils.book_new();

        const aoa1 = [['COMPARATIVO DE COTIZACIONES POR PRODUCTO'], ['Proyecto', S.proj], ['Responsable', S.resp], ['Moneda', S.cur], ['Fecha', today()], [],
            ['Producto', 'Unidad', 'Cantidad', ...S.sup.map((s, j) => sn(j))]];
        S.items.forEach(it => aoa1.push([it.n, it.u, it.q, ...it.p.map(v => parseFloat(v) > 0 ? parseFloat(v) : '')]));
        aoa1.push(['Entrega (días)', '', '', ...S.sup.map(s => s.d)]);
        aoa1.push(['Condición de pago', '', '', ...S.sup.map(s => s.c)]);
        const ws1 = XLSX.utils.aoa_to_sheet(aoa1);
        ws1['!cols'] = [{ wch: 32 }, { wch: 10 }, { wch: 12 }, ...S.sup.map(() => ({ wch: 20 }))];
        XLSX.utils.book_append_sheet(wb, ws1, 'Precios');

        const aoa2 = [['MEJOR OPCIÓN Y ALTERNATIVA POR PRODUCTO'], [],
            ['Producto', 'Cantidad', 'Mejor opción', 'Precio', 'Subtotal', 'Alternativa', 'Precio alt.', 'Dif. vs mejor']];
        A.forEach(x => {
            if (x.best) aoa2.push([x.it.n, x.it.q, sn(x.best.j) + (x.tie ? ' (empate)' : ''), x.best.p, x.best.p * x.it.q, x.alt ? sn(x.alt.j) : '—', x.alt ? x.alt.p : '', x.alt ? ((x.alt.p / x.best.p - 1) * 100).toFixed(1) + '%' : '']);
            else aoa2.push([x.it.n, x.it.q, 'Sin cotizaciones']);
        });
        aoa2.push(['TOTAL CON MEJORES PRECIOS', '', '', '', TOT]);
        aoa2.push([]); aoa2.push(['Recomendación: ' + REC]);
        const ws2 = XLSX.utils.aoa_to_sheet(aoa2);
        ws2['!cols'] = [{ wch: 32 }, { wch: 10 }, { wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 22 }, { wch: 14 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(wb, ws2, 'Mejor y alternativa');

        const aoa3 = [['RESUMEN POR PROVEEDOR'], [],
            ['Proveedor', 'Productos cotizados', 'Mejores precios', 'Total (sus precios)', 'Entrega (días)', 'Condición de pago', 'Estado']];
        SM.forEach(x => aoa3.push([sn(x.j), x.cnt + ' / ' + S.items.length, x.w, x.cnt ? x.tot : '', S.sup[x.j].d, S.sup[x.j].c, x.full ? 'Cotización completa' : 'Faltan ' + (S.items.length - x.cnt) + ' producto(s)']));
        const ws3 = XLSX.utils.aoa_to_sheet(aoa3);
        ws3['!cols'] = [{ wch: 24 }, { wch: 20 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 22 }, { wch: 28 }];
        XLSX.utils.book_append_sheet(wb, ws3, 'Por proveedor');

        XLSX.writeFile(wb, `Cotizacion_${(S.proj || 'comparativo').replace(/[^\w-]+/g, '_')}.xlsx`);
    };

    window.cpToPDF = function() {
        window.cpUp();
        const filasItems = S.items.map((it, i) => {
            const r = A[i];
            return `<tr>
                <td><b>${esc(it.n)}</b></td>
                <td>${it.q} ${esc(it.u)}</td>
                <td>${r.best ? esc(sn(r.best.j)) + (r.tie ? ' (empate)' : '') : '—'}</td>
                <td>${r.best ? fm(r.best.p) : '—'}</td>
                <td>${r.best ? fm(r.best.p * it.q) : '—'}</td>
            </tr>`;
        }).join('');

        const html = `
            <div style="font-family:Arial;color:#000;background:#fff;padding:12px;width:190mm;">
                <div style="background:#0a2a47;color:#fff;padding:14px 18px;border-bottom:4px solid #e5a63a;display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-size:20px;font-weight:700;">Comparador de Cotizaciones por Producto</div>
                        <div style="font-size:11px;opacity:.85;">Gerencia de Logística · Mejor opción y alternativa por ítem</div>
                    </div>
                    <div style="text-align:right;font-size:11px;">${today()}</div>
                </div>
                <div style="padding:10px 2px;font-size:11px;">
                    <b>Proyecto:</b> ${esc(S.proj) || '—'} &nbsp;·&nbsp; <b>Responsable:</b> ${esc(S.resp) || '—'} &nbsp;·&nbsp; <b>Moneda:</b> ${esc(S.cur)}
                </div>
                <div style="background:#e2f3ea;color:#1f7a4d;padding:8px 10px;border-radius:6px;font-weight:700;font-size:11px;margin-bottom:10px;">${esc(REC)}</div>
                <table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:10px;">
                    <thead><tr style="background:#0a2a47;color:#fff;">
                        <th style="padding:5px 6px;text-align:left;">Producto</th>
                        <th style="padding:5px 6px;text-align:center;">Cant.</th>
                        <th style="padding:5px 6px;text-align:left;">Mejor opción</th>
                        <th style="padding:5px 6px;text-align:right;">Precio</th>
                        <th style="padding:5px 6px;text-align:right;">Subtotal</th>
                    </tr></thead>
                    <tbody>${filasItems}</tbody>
                </table>
                <table style="width:100%;border-collapse:collapse;font-size:10px;">
                    <thead><tr style="background:#0a2a47;color:#fff;">
                        <th style="padding:5px 6px;text-align:left;">Proveedor</th>
                        <th style="padding:5px 6px;text-align:center;">Cotizados</th>
                        <th style="padding:5px 6px;text-align:center;">Mejores precios</th>
                        <th style="padding:5px 6px;text-align:right;">Total</th>
                        <th style="padding:5px 6px;text-align:left;">Entrega</th>
                        <th style="padding:5px 6px;text-align:left;">Pago</th>
                    </tr></thead>
                    <tbody>${SM.map(s => `<tr>
                        <td style="padding:4px 6px;"><b>${esc(sn(s.j))}</b></td>
                        <td style="padding:4px 6px;text-align:center;">${s.cnt} / ${S.items.length}</td>
                        <td style="padding:4px 6px;text-align:center;">${s.w}</td>
                        <td style="padding:4px 6px;text-align:right;">${s.cnt ? fm(s.tot) : '—'}</td>
                        <td style="padding:4px 6px;">${esc(S.sup[s.j].d || '—')} días</td>
                        <td style="padding:4px 6px;">${esc(S.sup[s.j].c || '—')}</td>
                    </tr>`).join('')}</tbody>
                </table>
            </div>
        `;

        if (typeof html2pdf !== 'undefined') {
            const cont = document.createElement('div');
            cont.innerHTML = html;
            document.body.appendChild(cont);
            html2pdf().set({
                margin: 10,
                filename: `Comparador_Productos_${(S.proj || 'cotizacion').replace(/[^\w-]+/g, '_')}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).from(cont).save().then(() => document.body.removeChild(cont));
        } else {
            const w = window.open('', '_blank');
            w.document.write(`<html><head><title>Comparador</title><style>@page{size:A4;margin:10mm}body{font-family:Arial;font-size:11px}table{width:100%;border-collapse:collapse}th,td{padding:5px 6px;border-bottom:1px solid #ddd;text-align:left}th{background:#0a2a47;color:#fff}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>${html}<script>window.onload=function(){window.print()}<\/script></body></html>`);
            w.document.close();
        }
    };
})();
