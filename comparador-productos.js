/* Comparador x Producto - versión completa corregida */
(function () {
    console.log('Comparador por producto módulo cargado');
    var db = null;
    if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0) {
        db = firebase.database();
    }

    var KEY = 'cotiz-prod-v1';
    window.S = window.S || null;

    function blank() {
        return {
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
        };
    }

    try {
        var guardado = localStorage.getItem(KEY);
        window.S = guardado ? JSON.parse(guardado) : blank();
    } catch (e) {
        window.S = blank();
    }

    window.A = window.A || [];
    window.SM = window.SM || [];
    window.TOT = window.TOT || 0;
    window.REC = window.REC || '';

    function $id(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function hoy() { return new Date().toLocaleDateString('es-PE'); }
    function fm(n) {
        var s = window.S;
        return s.cur + ' ' + Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function sn(j) {
        var s = window.S;
        return (s.sup[j] && s.sup[j].n) ? s.sup[j].n : ('Proveedor ' + (j + 1));
    }

    function iconSVG(size, color) {
        return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<rect x="6" y="4" width="32" height="40" rx="3" stroke="' + color + '" stroke-width="2.4"/>' +
            '<path d="M13 28v8M20 21v15M27 25v11" stroke="' + color + '" stroke-width="2.8" stroke-linecap="round"/>' +
            '<path d="M15 13c0-1.7 1.3-3 3-3s3 1.3 3 3-1.3 2.7-3 3-3 1.3-3 3 1.3 3 3 3 3-1.3 3-3" stroke="' + color + '" stroke-width="2" stroke-linecap="round"/>' +
            '<circle cx="36" cy="20" r="6.5" stroke="' + color + '" stroke-width="2.4" fill="none"/>' +
            '<path d="M41 25l5 5" stroke="' + color + '" stroke-width="2.8" stroke-linecap="round"/>' +
            '</svg>';
    }

    var intervalo = setInterval(function () {
        var sb = document.querySelector('.sb');
        if (sb && !document.getElementById('menu-comparador-prod')) {
            clearInterval(intervalo);
            var nuevoBoton = document.createElement('a');
            nuevoBoton.id = 'menu-comparador-prod';
            nuevoBoton.innerHTML = '<span class="ic i1">' + iconSVG(20, 'currentColor') + '</span><span class="lb">Comparador x Producto</span>';
            nuevoBoton.onclick = function () {
                document.querySelectorAll('.sb a').forEach(function (a) { a.classList.remove('on'); });
                nuevoBoton.classList.add('on');
                window.mostrarComparadorProductos();
            };
            var btnLog = document.getElementById('menu-logistica');
            if (btnLog) btnLog.parentNode.insertBefore(nuevoBoton, btnLog.nextSibling);
            else sb.appendChild(nuevoBoton);

            function ponerTarjeta() {
                var hm = document.querySelector('.hm');
                if (hm && !document.getElementById('hc-comparador-prod')) {
                    var hc = document.createElement('div');
                    hc.id = 'hc-comparador-prod';
                    hc.className = 'hc';
                    hc.onclick = window.mostrarComparadorProductos;
                    hc.innerHTML = '<div class="hi" style="color:#0d9488;font-size:40px;">' + iconSVG(40, '#0d9488') +
                        '</div><h3>Comparador x Producto</h3><p>Matriz de precios por proveedor, mejor opción y alternativa por producto.</p><b>Cotizaciones</b>';
                    hm.appendChild(hc);
                }
            }
            ponerTarjeta();
            var obs = new MutationObserver(ponerTarjeta);
            obs.observe(document.getElementById('app'), { childList: true, subtree: true });
        }
    }, 500);

    window.mostrarComparadorProductos = function () {
        var app = document.getElementById('app');
        if (!app) return;
        var S = window.S;

        app.innerHTML = `
            <style>
                .cp-root { background: var(--bg, #0e1424); color: var(--tx, #e6eaf3); border: 1px solid var(--bd, #2a3555); border-radius: 12px; overflow: hidden; font-family: Inter, Arial, sans-serif; }
                .cp-header { background: #0a2a47; color: #fff; padding: 18px 24px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; border-bottom: 4px solid #e5a63a; }
                .cp-header h2 { font-family: Fraunces, Georgia, serif; font-size: 22px; margin: 0; color: #fff; }
                .cp-header p { margin: 2px 0 0; opacity: .8; font-size: 12.5px; }
                .cp-bar { display: flex; gap: 8px; flex-wrap: wrap; padding: 14px 24px; background: var(--cd, #18213a); border-bottom: 1px solid var(--bd, #2a3555); }
                .cp-bar button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 8px 13px; cursor: pointer; background: #e5a63a; color: #1b1405; }
                .cp-main { padding: 20px 24px 30px; display: grid; gap: 16px; background: var(--bg, #0e1424); }
                .cp-card { background: var(--cd, #18213a); border: 1px solid var(--bd, #2a3555); border-radius: 12px; padding: 16px 18px; }
                .cp-card h3 { font-family: Fraunces, Georgia, serif; font-size: 17px; margin: 0 0 12px; color: var(--ti, #a9bff0); }
                .cp-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
                .cp-grid label { display: block; font-size: 11px; font-weight: 600; color: var(--mu, #9aa5b8); text-transform: uppercase; margin-bottom: 4px; }
                .cp-grid input, .cp-grid select { width: 100%; font: inherit; padding: 7px 8px; border: 1px solid var(--bd, #2a3555); border-radius: 7px; background: #111a25; color: var(--tx, #e6eaf3); }
                .cp-wrap { overflow-x: auto; }
                .cp-wrap table { border-collapse: collapse; width: 100%; }
                .cp-wrap th, .cp-wrap td { padding: 6px 8px; border-bottom: 1px solid var(--bd, #2a3555); text-align: left; }
                .cp-wrap thead th { background: #0a2a47; color: #fff; font-size: 11px; text-transform: uppercase; }
                .cp-wrap thead th input { background: rgba(255,255,255,.12); border-color: rgba(255,255,255,.3); color: #fff; font-weight: 600; min-width: 120px; padding: 5px 6px; border-radius: 6px; }
                .cp-wrap td.n, .cp-wrap th.n { text-align: right; }
                .cp-wrap td input { min-width: 80px; border: 1px solid var(--bd, #2a3555); border-radius: 6px; background: #111a25; color: var(--tx, #e6eaf3); padding: 5px 6px; }
                .cp-wrap td.n input { text-align: right; }
                .cp-wrap td.best { background: #17372a; }
                .cp-wrap td.best input { color: #5fcf97; font-weight: 700; }
                .cp-wrap td.alt { background: #3a2e12; }
                .cp-wrap td.alt input { color: #f0c066; font-weight: 600; }
                .cp-x { background: none; border: 0; color: #d64545; padding: 2px 7px; font-size: 17px; cursor: pointer; }
                .cp-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
                .cp-kpi { border: 1px solid var(--bd, #2a3555); border-left: 5px solid #e5a63a; border-radius: 10px; padding: 12px 14px; background: #111a25; }
                .cp-kpi.win { border-left-color: #5fcf97; background: #17372a; }
                .cp-kpi small { color: var(--mu, #9aa5b8); font-weight: 600; text-transform: uppercase; font-size: 10.5px; }
                .cp-kpi b { display: block; font: 700 18px Fraunces, Georgia, serif; margin: 3px 0; color: var(--tx, #e6eaf3); }
                .cp-kpi span { color: var(--mu, #9aa5b8); font-size: 12.5px; }
                .cp-rec { background: #17372a; color: #5fcf97; border-radius: 10px; padding: 12px 14px; font-weight: 500; }
                .cp-b { color: #5fcf97; font-weight: 700; }
                .cp-a { color: #f0c066; font-weight: 600; }
                .cp-note { color: var(--mu, #9aa5b8); font-size: 12px; margin: 8px 0 0; }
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
                                    ${['S/', 'US$', '€'].map(function (c) { return '<option ' + (c === S.cur ? 'selected' : '') + '>' + c + '</option>'; }).join('')}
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

    window.cpUp = function () {
        var S = window.S;
        S.proj = $id('cp-proj').value;
        S.resp = $id('cp-resp').value;
        S.cur = $id('cp-cur').value;
        window.cpCalc();
    };

    window.cpGrid = function () {
        var S = window.S;
        var mx = $id('cp-mx');
        if (!mx) return;
        var h = '<thead><tr><th>Producto</th><th>Unidad</th><th class="n">Cantidad</th>' +
            S.sup.map(function (s, j) {
                return '<th><input value="' + esc(s.n) + '" oninput="window.S.sup[' + j + '].n=this.value;window.cpCalc()"> <button class="cp-x" onclick="window.cpDelSup(' + j + ')">×</button></th>';
            }).join('') + '<th></th></tr></thead><tbody>';
        h += S.items.map(function (it, i) {
            return '<tr><td><input value="' + esc(it.n) + '" style="min-width:160px" oninput="window.S.items[' + i + '].n=this.value;window.cpCalc()"></td>' +
                '<td><input value="' + esc(it.u) + '" style="min-width:60px;width:70px" oninput="window.S.items[' + i + '].u=this.value"></td>' +
                '<td class="n"><input type="number" min="0" step="any" value="' + it.q + '" oninput="window.S.items[' + i + '].q=+this.value||0;window.cpCalc()"></td>' +
                S.sup.map(function (s, j) {
                    return '<td class="n" id="cp-c' + i + '_' + j + '"><input type="number" min="0" step="any" value="' + esc(it.p[j]) + '" oninput="window.S.items[' + i + '].p[' + j + ']=this.value;window.cpCalc()"></td>';
                }).join('') +
                '<td><button class="cp-x" onclick="window.cpDelItem(' + i + ')">×</button></td></tr>';
        }).join('');
        h += '<tr><td colspan="3"><b>Tiempo de entrega (días)</b></td>' +
            S.sup.map(function (s, j) {
                return '<td><input value="' + esc(s.d) + '" oninput="window.S.sup[' + j + '].d=this.value;window.cpCalc()"></td>';
            }).join('') + '<td></td></tr>';
        h += '<tr><td colspan="3"><b>Condición de pago</b></td>' +
            S.sup.map(function (s, j) {
                return '<td><input value="' + esc(s.c) + '" oninput="window.S.sup[' + j + '].c=this.value;window.cpCalc()"></td>';
            }).join('') + '<td></td></tr></tbody>';
        mx.innerHTML = h;
    };

    window.cpAddItem = function () {
        window.S.items.push({ n: 'Producto ' + (window.S.items.length + 1), u: 'und', q: 1, p: window.S.sup.map(function () { return ''; }) });
        window.cpGrid(); window.cpCalc();
    };
    window.cpAddSup = function () {
        window.S.sup.push({ n: 'Proveedor ' + (window.S.sup.length + 1), d: '', c: '' });
        window.S.items.forEach(function (i) { i.p.push(''); });
        window.cpGrid(); window.cpCalc();
    };
    window.cpDelItem = function (i) { window.S.items.splice(i, 1); window.cpGrid(); window.cpCalc(); };
    window.cpDelSup = function (j) {
        if (window.S.sup.length < 2) return;
        window.S.sup.splice(j, 1);
        window.S.items.forEach(function (i) { i.p.splice(j, 1); });
        window.cpGrid(); window.cpCalc();
    };

    window.cpCalc = function () {
        var S = window.S;
        if (!S || !Array.isArray(S.items) || !Array.isArray(S.sup)) return;

        window.A = S.items.map(function (it, i) {
            var precios = (it.p || []).map(function (v, j) { return { j: j, p: parseFloat(v) }; })
                .filter(function (x) { return !isNaN(x.p) && x.p > 0; })
                .sort(function (a, b) { return a.p - b.p; });

            S.sup.forEach(function (s, j) {
                var c = $id('cp-c' + i + '_' + j);
                if (c) c.className = 'n';
            });

            if (precios[0]) {
                var minP = precios[0].p;
                var empatados = precios.filter(function (x) { return x.p == minP; });
                empatados.forEach(function (x) {
                    var c = $id('cp-c' + i + '_' + x.j);
                    if (c) c.className = 'n best';
                });
                var alt = precios.find(function (x) { return x.p > minP; }) || null;
                if (alt && empatados.length === 1) {
                    var c2 = $id('cp-c' + i + '_' + alt.j);
                    if (c2) c2.className = 'n alt';
                }
                return {
                    it: it,
                    best: { j: precios[0].j, p: minP },
                    tie: empatados.length > 1,
                    alt: empatados.length > 1 ? empatados[1] : alt,
                    n: precios.length
                };
            }
            return { it: it, best: null, n: 0 };
        });

        window.TOT = window.A.reduce(function (a, r) {
            return a + (r.best ? r.best.p * (r.it.q || 0) : 0);
        }, 0);

        window.SM = S.sup.map(function (s, j) {
            var tot = 0, cnt = 0, w = 0, wc = 0;
            window.A.forEach(function (r) {
                var p = parseFloat(r.it.p[j]);
                if (!isNaN(p) && p > 0) { cnt++; tot += p * (r.it.q || 0); }
                if (r.best && parseFloat(r.it.p[j]) == r.best.p) { w++; wc += r.best.p * (r.it.q || 0); }
            });
            return { j: j, tot: tot, cnt: cnt, w: w, wc: wc, full: cnt == S.items.length };
        });

        var completos = window.SM.filter(function (s) { return s.full; })
            .sort(function (a, b) { return a.tot - b.tot; });
        var F = completos[0];
        var win = window.SM.slice().sort(function (a, b) { return b.w - a.w || b.wc - a.wc; })[0];

        var recEl = $id('cp-rec'), kpisEl = $id('cp-kpis'), resEl = $id('cp-res'), supEl = $id('cp-sup');
        if (!recEl) return;

        if (!window.A.some(function (r) { return r.best; })) {
            window.REC = 'Ingrese precios para ver los resultados.';
            recEl.textContent = window.REC;
            kpisEl.innerHTML = resEl.innerHTML = supEl.innerHTML = '';
            try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
            return;
        }

        window.REC = 'Comprando cada producto a su mejor precio, el total es ' + fm(window.TOT) + '.' +
            (F ? ' Si prefiere un solo proveedor, la mejor opción es ' + sn(F.j) + ' con ' + fm(F.tot) +
                (F.tot > window.TOT ? ' (' + fm(F.tot - window.TOT) + ' más que dividir la compra).' : ' (coincide con la mejor combinación).')
                : ' Ningún proveedor cotizó todos los productos.');
        recEl.textContent = window.REC;

        kpisEl.innerHTML = [
            ['Total con mejores precios', fm(window.TOT), 'Mejor opción en cada producto', 1],
            ['Mejor proveedor único', F ? esc(sn(F.j)) : '—', F ? fm(F.tot) + ' · entrega ' + esc(S.sup[F.j].d || '—') + ' días' : 'Nadie cotizó todo'],
            ['Más mejores precios', esc(sn(win.j)), win.w + ' de ' + S.items.length + ' productos'],
            ['Ahorro por dividir compra', F ? fm(Math.max(0, F.tot - window.TOT)) : '—', F ? 'frente al proveedor único' : '']
        ].map(function (k) {
            return '<div class="cp-kpi ' + (k[3] ? 'win' : '') + '"><small>' + k[0] + '</small><b>' + k[1] + '</b><span>' + (k[2] || '') + '</span></div>';
        }).join('');

        resEl.innerHTML = '<thead><tr><th>Producto</th><th class="n">Cant.</th><th>Mejor opción</th><th class="n">Precio</th><th class="n">Subtotal</th><th>Alternativa</th><th class="n">Precio</th><th class="n">Dif. vs mejor</th></tr></thead><tbody>' +
            window.A.map(function (r) {
                return r.best ? '<tr><td><b>' + esc(r.it.n) + '</b></td><td class="n">' + r.it.q + ' ' + esc(r.it.u) + '</td><td class="cp-b">' + esc(sn(r.best.j)) + (r.tie ? ' (empate)' : '') + '</td><td class="n cp-b">' + fm(r.best.p) + '</td><td class="n">' + fm(r.best.p * r.it.q) + '</td>' +
                    (r.alt ? '<td class="cp-a">' + esc(sn(r.alt.j)) + '</td><td class="n cp-a">' + fm(r.alt.p) + '</td><td class="n">+' + ((r.alt.p / r.best.p - 1) * 100).toFixed(1) + '%</td>' : '<td colspan="3" class="cp-note">Sin alternativa cotizada</td>') + '</tr>' :
                    '<tr><td><b>' + esc(r.it.n) + '</b></td><td colspan="7" class="cp-note">Sin cotizaciones</td></tr>';
            }).join('') + '</tbody>';

        supEl.innerHTML = '<thead><tr><th>Proveedor</th><th class="n">Productos cotizados</th><th class="n">Mejores precios</th><th class="n">Total (sus precios)</th><th>Entrega</th><th>Pago</th><th>Estado</th></tr></thead><tbody>' +
            window.SM.map(function (s) {
                return '<tr><td><b>' + esc(sn(s.j)) + '</b></td><td class="n">' + s.cnt + ' / ' + S.items.length + '</td><td class="n">' + s.w + '</td><td class="n">' + (s.cnt ? fm(s.tot) : '—') + '</td><td>' + esc(S.sup[s.j].d || '—') + ' días</td><td>' + esc(S.sup[s.j].c || '—') + '</td><td>' + (s.full ? '<span class="cp-b">Cotización completa</span>' : 'Faltan ' + (S.items.length - s.cnt) + ' producto(s)') + '</td></tr>';
            }).join('') + '</tbody>';

        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    };

    window.cpSaveFirebase = function () {
        if (!db) return alert('Sin conexión');
        window.S.fecha = new Date().toISOString();
        window.S.id = window.S.id || ('COTP-' + Date.now().toString(36));
        db.ref('catalogo_cotizaciones_prod/' + window.S.id).set(window.S)
            .then(function () { alert('Cotización guardada en la nube (ID ' + window.S.id + ').'); })
            .catch(function (err) { alert('Error: ' + err.message); });
    };

    window.cpNewT = function () {
        if (!confirm('¿Crear una plantilla nueva? Se borrarán los datos actuales.')) return;
        window.S = {
            id: 'COTP-' + Date.now().toString(36), proj: '', resp: '', cur: window.S.cur,
            sup: [{ n: 'Proveedor 1', d: '', c: '' }, { n: 'Proveedor 2', d: '', c: '' }],
            items: [{ n: '', u: 'und', q: 1, p: ['', ''] }],
            fecha: new Date().toISOString()
        };
        window.mostrarComparadorProductos();
    };

    window.cpCargarProveedores = function () {
        if (!db) return alert('Sin conexión');
        db.ref('controlActivos/prov').once('value').then(function (snap) {
            var provs = Object.values(snap.val() || {});
            if (!provs.length) return alert('No hay proveedores en Proveedores.');
            if (window.S.sup.length === 3 && window.S.sup[0].n === 'Proveedor A') window.S.sup = [];
            provs.forEach(function (p, i) {
                var nom = p.nom || p.razonSocial || ('Proveedor ' + (i + 1));
                var cred = /(\d+)\s*d[ií]as/i.exec(p.pago || '');
                window.S.sup[i] = {
                    n: nom,
                    d: (window.S.sup[i] && window.S.sup[i].d) || 0,
                    c: p.pago || (cred ? cred[1] + ' días' : 'Contado')
                };
            });
            window.S.items.forEach(function (it) {
                while (it.p.length < window.S.sup.length) it.p.push('');
                it.p = it.p.slice(0, window.S.sup.length);
            });
            window.cpGrid(); window.cpCalc();
            alert('Se cargaron ' + provs.length + ' proveedores.');
        });
    };

    window.cpCargarCatalogo = function () {
        if (!db) return alert('Sin conexión');
        db.ref('catalogo_productos').once('value').then(function (snap) {
            var prods = Object.values(snap.val() || {});
            if (!prods.length) return alert('No hay productos en el catálogo comercial.');
            var cod = prompt('Escriba el CÓDIGO del producto (puede poner varios separados por coma):\nEj: LS-VW5, ANT-4G', prods[0].codigo);
            if (!cod) return;
            var codigos = cod.split(/[,\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
            var add = 0;
            codigos.forEach(function (c) {
                var p = prods.find(function (x) { return String(x.codigo).toLowerCase() === c.toLowerCase(); });
                if (!p) return;
                var prov = p.proveedor || 'Proveedor catálogo';
                var idxProv = window.S.sup.findIndex(function (s) { return String(s.n).toLowerCase() === prov.toLowerCase(); });
                if (idxProv < 0) {
                    window.S.sup.push({ n: prov, d: 0, c: 'Contado' });
                    idxProv = window.S.sup.length - 1;
                    window.S.items.forEach(function (it) { it.p.push(''); });
                }
                var precio = p.costo ? String(p.costo) : '';
                var exist = window.S.items.find(function (it) { return it.n.toLowerCase() === (p.codigo + ' - ' + (p.desc || '')).toLowerCase(); });
                if (exist) {
                    while (exist.p.length <= idxProv) exist.p.push('');
                    exist.p[idxProv] = precio;
                } else {
                    var arr = window.S.sup.map(function (_, j) { return j === idxProv ? precio : ''; });
                    window.S.items.push({ n: p.codigo + ' - ' + (p.desc || ''), u: p.unidad || 'und', q: 1, p: arr });
                }
                add++;
            });
            window.cpGrid(); window.cpCalc();
            alert(add ? 'Se cargaron ' + add + ' productos del catálogo.' : 'No se encontraron esos códigos.');
        });
    };

    window.cpToXlsx = function () {
        if (typeof XLSX === 'undefined') return alert('Librería XLSX no cargada.');
        window.cpUp();
        var S = window.S;
        var wb = XLSX.utils.book_new();

        var aoa1 = [
            ['COMPARATIVO DE COTIZACIONES POR PRODUCTO'],
            ['Proyecto', S.proj], ['Responsable', S.resp], ['Moneda', S.cur], ['Fecha', hoy()], [],
            ['Producto', 'Unidad', 'Cantidad'].concat(S.sup.map(function (s, j) { return sn(j); }))
        ];
        S.items.forEach(function (it) {
            aoa1.push([it.n, it.u, it.q].concat(it.p.map(function (v) { return parseFloat(v) > 0 ? parseFloat(v) : ''; })));
        });
        aoa1.push(['Entrega (días)', '', ''].concat(S.sup.map(function (s) { return s.d; })));
        aoa1.push(['Condición de pago', '', ''].concat(S.sup.map(function (s) { return s.c; })));
        var ws1 = XLSX.utils.aoa_to_sheet(aoa1);
        XLSX.utils.book_append_sheet(wb, ws1, 'Precios');

        var aoa2 = [
            ['MEJOR OPCIÓN Y ALTERNATIVA POR PRODUCTO'], [],
            ['Producto', 'Cantidad', 'Mejor opción', 'Precio', 'Subtotal', 'Alternativa', 'Precio alt.', 'Dif. vs mejor']
        ];
        window.A.forEach(function (x) {
            if (x.best) {
                aoa2.push([x.it.n, x.it.q, sn(x.best.j) + (x.tie ? ' (empate)' : ''), x.best.p, x.best.p * x.it.q,
                    x.alt ? sn(x.alt.j) : '—', x.alt ? x.alt.p : '', x.alt ? ((x.alt.p / x.best.p - 1) * 100).toFixed(1) + '%' : '']);
            } else {
                aoa2.push([x.it.n, x.it.q, 'Sin cotizaciones']);
            }
        });
        aoa2.push(['TOTAL CON MEJORES PRECIOS', '', '', '', window.TOT]);
        aoa2.push([]);
        aoa2.push(['Recomendación: ' + window.REC]);
        var ws2 = XLSX.utils.aoa_to_sheet(aoa2);
        XLSX.utils.book_append_sheet(wb, ws2, 'Mejor y alternativa');

        var aoa3 = [
            ['RESUMEN POR PROVEEDOR'], [],
            ['Proveedor', 'Productos cotizados', 'Mejores precios', 'Total (sus precios)', 'Entrega (días)', 'Condición de pago', 'Estado']
        ];
        window.SM.forEach(function (x) {
            aoa3.push([sn(x.j), x.cnt + ' / ' + S.items.length, x.w, x.cnt ? x.tot : '',
                S.sup[x.j].d, S.sup[x.j].c,
                x.full ? 'Cotización completa' : 'Faltan ' + (S.items.length - x.cnt) + ' producto(s)']);
        });
        var ws3 = XLSX.utils.aoa_to_sheet(aoa3);
        XLSX.utils.book_append_sheet(wb, ws3, 'Por proveedor');

        XLSX.writeFile(wb, 'Cotizacion_' + (S.proj || 'comparativo').replace(/[^\w-]+/g, '_') + '.xlsx');
    };

    window.cpToPDF = function () {
        window.cpUp();
        var S = window.S;
        var filasItems = S.items.map(function (it, i) {
            var r = window.A[i];
            return '<tr>' +
                '<td><b>' + esc(it.n) + '</b></td>' +
                '<td>' + it.q + ' ' + esc(it.u) + '</td>' +
                '<td>' + (r.best ? esc(sn(r.best.j)) + (r.tie ? ' (empate)' : '') : '—') + '</td>' +
                '<td>' + (r.best ? fm(r.best.p) : '—') + '</td>' +
                '<td>' + (r.best ? fm(r.best.p * it.q) : '—') + '</td>' +
                '</tr>';
        }).join('');

        var html = '<div style="font-family:Arial;color:#000;background:#fff;padding:12px;width:190mm;">' +
            '<div style="background:#0a2a47;color:#fff;padding:14px 18px;border-bottom:4px solid #e5a63a;display:flex;justify-content:space-between;align-items:center;">' +
            '<div><div style="font-size:20px;font-weight:700;">Comparador de Cotizaciones por Producto</div>' +
            '<div style="font-size:11px;opacity:.85;">Gerencia de Logística · Mejor opción y alternativa por ítem</div></div>' +
            '<div style="text-align:right;font-size:11px;">' + hoy() + '</div></div>' +
            '<div style="padding:10px 2px;font-size:11px;"><b>Proyecto:</b> ' + (esc(S.proj) || '—') +
            ' &nbsp;·&nbsp; <b>Responsable:</b> ' + (esc(S.resp) || '—') +
            ' &nbsp;·&nbsp; <b>Moneda:</b> ' + esc(S.cur) + '</div>' +
            '<div style="background:#e2f3ea;color:#1f7a4d;padding:8px 10px;border-radius:6px;font-weight:700;font-size:11px;margin-bottom:10px;">' + esc(window.REC) + '</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:10px;">' +
            '<thead><tr style="background:#0a2a47;color:#fff;">' +
            '<th style="padding:5px 6px;text-align:left;">Producto</th>' +
            '<th style="padding:5px 6px;text-align:center;">Cant.</th>' +
            '<th style="padding:5px 6px;text-align:left;">Mejor opción</th>' +
            '<th style="padding:5px 6px;text-align:right;">Precio</th>' +
            '<th style="padding:5px 6px;text-align:right;">Subtotal</th></tr></thead>' +
            '<tbody>' + filasItems + '</tbody></table>' +
            '<table style="width:100%;border-collapse:collapse;font-size:10px;">' +
            '<thead><tr style="background:#0a2a47;color:#fff;">' +
            '<th style="padding:5px 6px;text-align:left;">Proveedor</th>' +
            '<th style="padding:5px 6px;text-align:center;">Cotizados</th>' +
            '<th style="padding:5px 6px;text-align:center;">Mejores precios</th>' +
            '<th style="padding:5px 6px;text-align:right;">Total</th>' +
            '<th style="padding:5px 6px;text-align:left;">Entrega</th>' +
            '<th style="padding:5px 6px;text-align:left;">Pago</th></tr></thead>' +
            '<tbody>' + window.SM.map(function (s) {
                return '<tr><td style="padding:4px 6px;"><b>' + esc(sn(s.j)) + '</b></td>' +
                    '<td style="padding:4px 6px;text-align:center;">' + s.cnt + ' / ' + S.items.length + '</td>' +
                    '<td style="padding:4px 6px;text-align:center;">' + s.w + '</td>' +
                    '<td style="padding:4px 6px;text-align:right;">' + (s.cnt ? fm(s.tot) : '—') + '</td>' +
                    '<td style="padding:4px 6px;">' + esc(S.sup[s.j].d || '—') + ' días</td>' +
                    '<td style="padding:4px 6px;">' + esc(S.sup[s.j].c || '—') + '</td></tr>';
            }).join('') + '</tbody></table></div>';

        if (typeof html2pdf !== 'undefined') {
            var cont = document.createElement('div');
            cont.innerHTML = html;
            document.body.appendChild(cont);
            html2pdf().set({
                margin: 10,
                filename: 'Comparador_Productos_' + (S.proj || 'cotizacion').replace(/[^\w-]+/g, '_') + '.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).from(cont).save().then(function () { document.body.removeChild(cont); });
        } else {
            var w = window.open('', '_blank');
            w.document.write('<html><head><title>Comparador</title><style>@page{size:A4;margin:10mm}body{font-family:Arial;font-size:11px}table{width:100%;border-collapse:collapse}th,td{padding:5px 6px;border-bottom:1px solid #ddd;text-align:left}th{background:#0a2a47;color:#fff}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>' + html + '<script>window.onload=function(){window.print()}<\/script></body></html>');
            w.document.close();
        }
    };

})();
