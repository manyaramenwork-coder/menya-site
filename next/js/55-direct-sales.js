/* ==========================================================
   직영점 매출 조회 — 새 디자인 전용 (2027-01-02, 직원 주소는 js/55-direct-sales.js)
   처음 만든 날 (2026-11-19) — 매출 관리 > 직영점 매출 조회
   - 매출 메뉴를 가맹점 매출 조회(17-sales, 쌍용·불당 뺌) / 직영점 매출 조회(이 파일)로 나눔
   - 매장: 쌍용점 · 불당점 / 탭: 매출 조회 · 배달 정산
   - 매출 조회: 기간을 골라 일별·월별로 봄
       쌍용점 = 홀·포장(포스) + 배달 순매출(인프라D 결제금액 + 배민 포장 − 마일리지 차감 전부 + 쿠팡이츠 정산 예정 금액, 2026-12-09)
       불당점 = 홀·포장(포스)만 (배달 자료 연결 안 됨)
   - 배달 정산 탭: 예전 '배달 매출' 화면(54-delivery-sales)을 그대로 탭 안에 그림. 쌍용점 · 관리자·본사만
   - 대시보드 '직영점 매출 조회 →' 는 window.DS_STORE / DS_TAB 를 정해 두고 go('direct-sales')
   ========================================================== */
(function(){
  const PAGE = 'direct-sales', DV_STORE_ID = 1;
  const STORES = [['sv', '쌍용점', /쌍용/], ['bd', '불당점', /불당/]];
  const won = n => Math.round(n || 0).toLocaleString('ko-KR');
  const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dow = d => '일월화수목금토'[new Date(d + 'T00:00:00').getDay()];
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
  const ymAddL = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) + k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + String(m).padStart(2, '0'); };
  const lastDay = ym => ym + '-' + String(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate()).padStart(2, '0');
  const canSales = () => !window.mmCan || mmCan('sales');
  const canDv = () => !!(window.dvCan && dvCan());
  const DS = { store: 'sv', tab: 'sales', a: '', b: '', view: 'day', dv: null, dvKey: '' };

  const st = document.createElement('style');
  st.textContent = `
  #main:has(>.dsx){position:relative;isolation:isolate}
  .dsx,.dsx-h{font-family:"Pretendard Variable",Pretendard,sans-serif}
  .dsx-h{position:relative;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;min-height:88px;margin-bottom:46px;color:#fff8ef}
  .dsx-h::before{content:"";position:absolute;z-index:-1;inset:var(--dt,-30px) calc(50% - 50vw) -24px;background:linear-gradient(90deg,#2f1b10 30%,rgba(47,27,16,.86) 55%,rgba(47,27,16,.5)),url(/next/sign-wood.webp) right 0 bottom -60px/2000px auto,#2f1b10}
  .dsx-h h1{margin:0;font-size:32px;font-weight:700;letter-spacing:-.03em;color:inherit}.dsx-h p{margin:7px 0 0;font-size:15px;color:rgba(255,255,255,.8)}
  .dsx-st{display:flex;gap:4px;padding:5px;border-radius:99px;background:rgba(0,0,0,.28)}.dsx-st button{border:0;background:none;border-radius:99px;padding:11px 24px;font-weight:600;font-size:16px;line-height:1.2;font-family:inherit;color:rgba(255,255,255,.78);cursor:pointer}.dsx-st button:hover{color:#fff}.dsx-st button.on{background:#fff;color:var(--n-ink)}
  .dsx-b{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 18px}.dsx-b .sp{flex:1}
  .dsx-g{display:flex;gap:3px;padding:4px;border-radius:99px;background:var(--n-soft2)}.dsx-g button{border:0;background:none;border-radius:99px;padding:9px 17px;font-weight:600;font-size:14px;line-height:1.2;font-family:inherit;color:var(--n-sub);cursor:pointer;white-space:nowrap}.dsx-g button:hover{color:var(--n-ink)}.dsx-g button.on{background:#fff;color:var(--n-ink);box-shadow:0 1px 4px rgba(50,28,20,.14)}
  .dsx-d{display:flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:99px;background:#fff;border:1px solid var(--n-edge);color:var(--n-sub)}.dsx-d input{border:0!important;background:none!important;padding:0!important;height:auto!important;min-height:0!important;width:122px;font-weight:500;font-size:14px;line-height:1.2;font-family:inherit;color:var(--n-ink);box-shadow:none!important}
  .dsx :is(button,input):focus-visible,.dsx-h button:focus-visible{outline:2px solid var(--n-red);outline-offset:2px}
  .dsx-c{background:#fff;border-radius:18px;box-shadow:0 10px 30px rgba(50,28,20,.08);padding:26px 28px;margin-bottom:18px}
  .dsx-s{display:grid;grid-template-columns:minmax(270px,1fr) 2.3fr;gap:34px;align-items:center}
  .dsx-s .lb{font-size:15px;color:var(--n-sub)}.dsx-s .tt{font-size:38px;font-weight:700;letter-spacing:-.035em;color:var(--n-ink);margin:3px 0 6px;white-space:nowrap}.dsx-s .tt small{font-size:22px;font-weight:600}
  .dsx-up{font-size:14.5px;color:var(--n-sub)}.dsx-up b{font-weight:700;color:#1f7a3f}.dsx-up b.dn{color:var(--n-red)}
  .dsx-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:22px}.dsx-k>div{background:var(--n-card);border-radius:13px;padding:14px 17px}.dsx-k span{font-size:14px;color:var(--n-sub)}.dsx-k b{display:block;font-size:21px;font-weight:700;letter-spacing:-.02em;color:var(--n-ink);margin:2px 0 1px}.dsx-k small{font-size:13px;color:var(--n-sub)}
  .dsx-ch{display:flex;align-items:flex-end;gap:5px;height:172px;border-bottom:1px solid var(--n-edge)}.dsx-ch>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative}.dsx-ch i{display:block;width:100%;max-width:26px;border-radius:4px 4px 0 0;background:#b01f24}.dsx-ch i.g{background:#d9913a;margin-bottom:2px}.dsx-ch i.g+i{border-radius:0}.dsx-ch>div:hover i{filter:brightness(1.12)}
  .dsx-ch em{position:absolute;left:50%;transform:translateX(-50%);font-weight:700;font-size:13px;line-height:1;font-family:inherit;white-space:nowrap;color:var(--n-ink);margin-bottom:6px;bottom:var(--t)}
  .dsx-tip{position:absolute;z-index:3;bottom:calc(var(--t) + 8px);left:50%;transform:translateX(-50%);display:none;background:#24150d;color:#fff;font-size:13px;line-height:1.6;padding:8px 12px;border-radius:9px;white-space:nowrap;text-align:left}.dsx-ch>div:hover .dsx-tip{display:block}.dsx-ch:hover em{opacity:0}.dsx-ch>div:nth-last-child(-n+4) .dsx-tip{left:auto;right:0;transform:none}.dsx-ch>div:nth-child(-n+3) .dsx-tip{left:0;transform:none}
  .dsx-x{display:flex;gap:5px;margin-top:7px}.dsx-x span{flex:1;min-width:0;text-align:center;font-size:12.5px;color:var(--n-sub);white-space:nowrap}.dsx-x .w{color:var(--n-red)}
  .dsx-l{display:flex;gap:16px;justify-content:flex-end;font-size:13px;color:var(--n-sub);margin-bottom:12px}.dsx-l i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;background:#b01f24}.dsx-l i.g{background:#d9913a}
  .dsx-m{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.dsx-m h2{margin:0;font-size:19px;font-weight:700;color:var(--n-ink)}.dsx-m button{border:1px solid var(--n-edge);background:#fff;border-radius:99px;padding:10px 18px;font-weight:600;font-size:14px;line-height:1.2;font-family:inherit;color:var(--n-ink);cursor:pointer}.dsx-m button:hover{background:var(--n-card)}
  .dsx-w{overflow-x:auto}#app #main .dsx-t{width:100%;border-collapse:collapse;font-size:15px;color:var(--n-ink);font-variant-numeric:tabular-nums}
  #app #main .dsx-t :is(th,td){padding:13px 14px;text-align:right;white-space:nowrap;border:0;background:none;color:var(--n-ink);font-size:15px;height:auto}#app #main .dsx-t :is(th,td):first-child{text-align:left}#app #main .dsx-t thead th{font-size:13.5px;font-weight:600;color:var(--n-sub);background:var(--n-card)}#app #main .dsx-t thead th:first-child{border-radius:11px 0 0 11px}#app #main .dsx-t thead th:last-child{border-radius:0 11px 11px 0}
  #app #main .dsx-t tbody td{border-bottom:1px solid var(--n-line)}#app #main .dsx-t tr,#app #main .dsx-t tbody tr:nth-child(n){background:none}#app #main .dsx-t tbody tr:hover td{background:var(--n-head)}#app #main .dsx-t .we{color:var(--n-red)}#app #main .dsx-t .na{color:#b9aca3}#app #main .dsx-t .mi{color:var(--n-red)}#app #main .dsx-t u{text-decoration:none;font-size:13px;color:var(--n-sub);margin-left:6px}#app #main .dsx-t td:last-child{font-weight:700}
  #app #main .dsx-t tfoot td{font-weight:700;border-top:2px solid var(--n-ink);background:none;color:var(--n-ink)}
  .dsx-n{font-size:13.5px;line-height:1.75;color:var(--n-sub);margin:16px 0 0}.dsx-n b{color:var(--n-ink);font-weight:600}
  .dsx .empty{padding:60px 0;text-align:center;font-size:15px;color:var(--n-sub)}
  @media(max-width:900px){.dsx-h{min-height:0;margin-bottom:38px}.dsx-h h1{font-size:25px}.dsx-h p{font-size:14px}.dsx-h::before{inset:-28px calc(50% - 50vw) -18px}.dsx-s{grid-template-columns:1fr;gap:24px}.dsx-s .tt{font-size:32px}.dsx-c{padding:20px 18px}.dsx-b .dsx-g,.dsx-st{max-width:100%;overflow-x:auto}.dsx-b .sp{display:none}.dsx-g button{padding:9px 14px}.dsx-ch,.dsx-x{gap:2px}.dsx-k{grid-template-columns:1fr 1fr}.dsx-k>div{padding:12px 13px}.dsx-k b{font-size:18px}#app #main .dsx-t :is(th,td):first-child{position:sticky;left:0;background:#fff}#app #main .dsx-t thead th:first-child{background:var(--n-card)}}
  `;
  document.head.appendChild(st);

  // ---------- 데이터 ----------
  // 최근 14개월은 dash_sales(빠름), 그보다 옛날 기간이나 이미 전체를 받아 둔 때는 sales_data(SALES)
  let DT = { stores: [], rows: [] }, DT_AT = 0;
  async function loadSalesDs(a){
    const t = kst(), old = ymAddL(a.slice(0, 7), -1) + '-01' < ymAddL(t.slice(0, 7), -13) + '-01';   // 비교할 지난달까지 넣어서 셈
    if (!old) {
      if (DT_AT && Date.now() - DT_AT < 10 * 60e3) return;
      const { data, error } = await window.SB.rpc('dash_sales'); if (error) throw error;
      DT = (data && data.sales) || { stores: [], rows: [] }; DT_AT = Date.now(); return;
    }
    if (!SALES.rows.length) {
      const { data, error } = await window.SB.rpc('sales_data'); if (error) throw error;
      Object.assign(META, data.meta || {});
      SALES = data.sales || { stores: [], rows: [] };
      S_MIN = SALES.rows.length ? SALES.rows[0][0] : ''; S_MAX = SALES.rows.length ? SALES.rows[SALES.rows.length - 1][0] : '';
    }
    DT = SALES; DT_AT = 0;
  }
  async function loadDv(a, b){
    const key = a + '~' + b + '@' + (window.DV_DASH_AT || 0);
    if (DS.dv && DS.dvKey === key) return DS.dv;
    const { data, error } = await window.SB.rpc('delivery_data', { p_store: DV_STORE_ID, p_from: a, p_to: b });
    if (error) throw error;
    DS.dv = data || { days: [] }; DS.dvKey = key;
    return DS.dv;
  }
  const storeIdx = code => { const s = STORES.find(x => x[0] === code); return s ? (DT.stores || []).findIndex(n => s[2].test(n)) : -1; };
  const storeName = code => (STORES.find(x => x[0] === code) || [])[1] || '';

  function range(k){
    const t = kst(), ym = t.slice(0, 7);
    if (k === 'prev') { const p = ymAddL(ym, -1); return [p + '-01', lastDay(p)]; }
    if (k === 'q3') return [ymAddL(ym, -2) + '-01', t];
    if (k === 'y1') return [ymAddL(ym, -11) + '-01', t];
    if (k === 'year') return [t.slice(0, 4) + '-01-01', t];
    return [ym + '-01', t];
  }

  // ---------- 화면 ----------
  function page(){
    if (!STORES.some(s => s[0] === DS.store)) DS.store = 'sv';
    if (DS.tab === 'dv' && !(DS.store === 'sv' && canDv())) DS.tab = 'sales';
    const tabs = [['sales', '매출 조회']].concat(DS.store === 'sv' && canDv() ? [['dv', '배달 정산']] : []);
    const seg = (id, cls, opts, cur, fn) => `<div class="${cls}" id="${id}" role="group">${opts.map(([k, t]) => `<button class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}" onclick="${fn}('${k}')">${t}</button>`).join('')}</div>`;
    const dv = DS.tab === 'dv';
    if (!DS.a) { [DS.a, DS.b] = range('cur'); DS.q = 'cur'; }
    document.getElementById('main').innerHTML = `<header class="dsx-h"><div><h1>직영점 매출 조회</h1><p>${DS.store === 'sv' ? '홀·포장에 배달 순매출까지 합친 금액이에요.' : '홀·포장 매출이에요.'}</p></div>${seg('ds-store', 'dsx-st', STORES.map(s => [s[0], s[0] === 'sv' ? '쌍용본점' : s[1]]), DS.store, 'dsStore')}</header>
      <div class="dsx"><div class="dsx-b">${dv ? '' : seg('ds-q', 'dsx-g', [['cur', '이번 달'], ['prev', '지난 달'], ['q3', '최근 3개월'], ['year', '올해'], ['y1', '최근 1년']], DS.q, 'dsRange') +
      `<div class="dsx-d"><input type="date" id="d1" aria-label="시작일" value="${DS.a}" onchange="dsPick()"><span>~</span><input type="date" id="d2" aria-label="종료일" value="${DS.b}" onchange="dsPick()"></div>` + seg('ds-view', 'dsx-g', [['day', '일별'], ['month', '월별']], DS.view, 'dsView')}<span class="sp"></span>${tabs.length > 1 ? seg('ds-tab', 'dsx-g', [['sales', '매출'], ['dv', '배달 정산']], DS.tab, 'dsTab') : ''}</div><div id="ds-body"></div></div>` + pageFoot();
    fit();
    const body = document.getElementById('ds-body');
    if (dv) { window.dvRender(body); return; }
    body.innerHTML = '<div id="res"><div class="dsx-c"><div class="empty">불러오는 중이에요</div></div></div>';
    run();
  }

  // 윗부분 띠가 메뉴 줄 바로 아래에서 시작하도록
  function fit(){
    const h = document.querySelector('.dsx-h'), t = document.querySelector('.top'), u = document.querySelector('.tn-sub'); if (!h || !t) return;
    const sub = u && u.offsetHeight ? u.offsetHeight + (t.contains(u) && getComputedStyle(u).position !== 'absolute' ? 0 : t.offsetHeight) : t.offsetHeight;
    h.style.setProperty('--dt', -Math.max(0, Math.round(h.getBoundingClientRect().top + scrollY - sub)) + 'px');
  }
  addEventListener('resize', fit);

  async function run(){
    const res = document.getElementById('res'); if (!res) return;
    const d1 = document.getElementById('d1'), d2 = document.getElementById('d2');
    let a = d1.value, b = d2.value; if (a && b && a > b) [a, b] = [b, a];
    if (!a || !b) { res.innerHTML = '<div class="dsx-c"><div class="empty">기간을 골라 주세요.</div></div>'; return; }
    DS.a = a; DS.b = b;
    const code = DS.store, my = (DS.seq = (DS.seq || 0) + 1);
    let dv = null, dvErr = '';
    try {
      const jobs = [loadSalesDs(a)];
      if (code === 'sv') jobs.push(loadDv(a, b).then(x => { dv = x; }).catch(e => { dvErr = (e && e.message) || '불러오지 못했어요'; }));
      await Promise.all(jobs);
    } catch (e) { if (my === DS.seq) res.innerHTML = `<div class="dsx-c"><div class="empty">매출을 불러오지 못했어요. ${esc((e && e.message) || '')}</div></div>`; return; }
    if (my !== DS.seq || !document.getElementById('res')) return;
    draw(a, b, dv, dvErr);
  }

  function draw(a, b, dv, dvErr){
    const res = document.getElementById('res'), code = DS.store, idx = storeIdx(code), name = storeName(code);
    if (idx < 0) { res.innerHTML = `<div class="dsx-c"><div class="empty">매출 데이터에서 ${name}을 찾지 못했어요.</div></div>`; LAST = null; return; }
    const withDv = code === 'sv';
    // 날짜별로 모음
    const g = {}, at = d => g[d] || (g[d] = { hall: 0, bills: 0, hasHall: false, n: 0, sales: 0, hasOrd: false, pick: 0, pickN: 0, hasPick: false, fee: 0, hasLed: false, cp: 0, cpN: 0, cpF: 0, hasCp: false });
    let lastHall = '';
    DT.rows.forEach(r => { if (r[1] !== idx || r[0] < a || r[0] > b) return; const o = at(r[0]); o.hall += r[5]; o.bills += r[2]; o.hasHall = true; if (r[0] > lastHall) lastHall = r[0]; });
    let bal = null;
    if (withDv && dv) (dv.days || []).forEach(x => {
      if (x.d < a || x.d > b) return;
      const o = at(x.d);
      if (x.hasOrders) { o.hasOrd = true; o.sales += x.sales || 0; o.n += x.n || 0; }
      if (x.hasLedger) { o.hasLed = true; o.fee += (x.usedCall || 0) + (x.usedOther || 0); }
      if (x.hasPickup) { o.hasPick = true; o.pick += x.pick || 0; o.pickN += x.pickN || 0; }
      if (x.hasCp) { const g2 = (x.cpD || 0) + (x.cpP || 0); o.hasCp = true; o.cp += g2; o.cpN += (x.cpDN || 0) + (x.cpPN || 0); o.cpF += g2 - (x.cpDS || 0) - (x.cpPS || 0); }
      if (x.balance != null) bal = { d: x.d, v: x.balance };
    });
    const net = o => o.sales + o.pick + o.cp - o.fee - o.cpF;   // 2026-12-09 쿠팡이츠: 매출액 − 쿠팡 수수료
    const month = DS.view === 'month';
    const groups = {};
    Object.keys(g).forEach(d => {
      const k = month ? d.slice(0, 7) : d, o = g[d];
      const t = groups[k] || (groups[k] = { hall: 0, bills: 0, hasHall: false, n: 0, sales: 0, hasOrd: false, pick: 0, pickN: 0, hasPick: false, fee: 0, hasLed: false, cp: 0, cpN: 0, cpF: 0, hasCp: false, days: 0 });
      ['hall', 'bills', 'n', 'sales', 'pick', 'pickN', 'fee', 'cp', 'cpN', 'cpF'].forEach(f => { t[f] += o[f]; });
      ['hasHall', 'hasOrd', 'hasPick', 'hasLed', 'hasCp'].forEach(f => { t[f] = t[f] || o[f]; });
      t.days++;
    });
    const keys = Object.keys(groups).sort().reverse();
    const T = Object.values(g).reduce((s, o) => { s.hall += o.hall; s.bills += o.bills; s.n += o.n; s.sales += o.sales; s.pick += o.pick; s.pickN += o.pickN; s.fee += o.fee; s.cp += o.cp; s.cpN += o.cpN; s.cpF += o.cpF; return s; }, { hall: 0, bills: 0, n: 0, sales: 0, pick: 0, pickN: 0, fee: 0, cp: 0, cpN: 0, cpF: 0 });
    const tNet = net(T), tAll = T.hall + (withDv ? tNet : 0), days = Object.keys(g).length;
    const lab = k => month ? k.replace('-', '년 ').replace(' 0', ' ') + '월' : `${md(k)} (${dow(k)})`;
    const any = f => Object.values(g).some(o => o[f]);
    const C = withDv ? [['홀·포장', o => o.hasHall ? won(o.hall) : null, won(T.hall)],
      any('hasOrd') && ['배달', o => o.hasOrd ? won(o.sales) + (o.n ? `<u>${o.n}건</u>` : '') : null, won(T.sales)],
      any('hasPick') && T.pickN && ['배민 포장', o => o.hasPick ? (o.pickN ? won(o.pick) + `<u>${o.pickN}건</u>` : '0') : null, won(T.pick)],
      any('hasCp') && ['쿠팡이츠', o => o.hasCp ? (o.cpN || o.cp ? won(o.cp) + (o.cpN ? `<u>${o.cpN}건</u>` : '') : '0') : null, won(T.cp)],
      (T.fee + T.cpF > 0) && ['배달 수수료', o => o.hasLed || o.hasCp ? (o.fee + o.cpF ? '−' + won(o.fee + o.cpF) : '0') : null, '−' + won(T.fee + T.cpF), 'mi'],
      (any('hasOrd') || any('hasPick') || any('hasCp')) && ['배달 순매출', o => o.hasOrd || o.hasPick || o.hasLed || o.hasCp ? won(net(o)) : null, won(tNet)],
      ['합계', o => won(o.hall + net(o)), won(tAll)]].filter(Boolean)
      : [['영수건수', o => o.bills ? won(o.bills) + '건' : null, T.bills ? won(T.bills) + '건' : '-'], ['객단가', o => o.bills ? won(o.hall / o.bills) : null, T.bills ? won(T.hall / T.bills) : '-'], ['홀·포장 매출', o => won(o.hall), won(T.hall)]];
    const html = `<table class="dsx-t"><thead><tr><th>${month ? '월' : '날짜'}</th>${C.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${keys.map(k => `<tr><td class="${!month && /[토일]/.test(dow(k)) ? 'we' : ''}">${lab(k)}</td>${C.map(c => { const v = c[1](groups[k]); return v == null ? '<td class="na">-</td>' : `<td class="${c[3] || ''}">${v}</td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>합계</td>${C.map(c => `<td>${c[2]}</td>`).join('')}</tr></tfoot></table>`;
    const head = withDv ? [month ? '월' : '날짜', '홀·포장', '영수건수', '배달 건수', '배달 총매출', '배민 포장 건수', '배민 포장', '쿠팡이츠 건수', '쿠팡이츠', '배달 수수료', '배달 순매출', '합계'] : [month ? '월' : '날짜', '홀·포장 순매출', '영수건수', '객단가'];
    const body = keys.map(k => { const o = groups[k]; return withDv ? [k, o.hall, o.bills, o.n, o.sales, o.pickN, o.pick, o.cpN, o.cp, -(o.fee + o.cpF), net(o), o.hall + net(o)] : [k, o.hall, o.bills, o.bills ? Math.round(o.hall / o.bills) : 0]; });
    LAST = { head, body };
    // 어디까지 들어왔는지
    let cov = `홀·포장은 <b>${lastHall ? md(lastHall) : '-'}</b>까지 들어왔어요.`;
    if (withDv) {
      if (dvErr) cov += ` 배달 자료는 불러오지 못했어요 (${esc(dvErr)}).`;
      else {
        const last = f => Object.keys(g).filter(d => g[d][f]).sort().pop();
        const L = [['배달 주문', 'hasOrd'], ['적립금', 'hasLed'], ['배민 포장', 'hasPick'], ['쿠팡이츠', 'hasCp']].map(([n, f]) => [n, last(f)]).filter(x => x[1]);
        cov += L.length ? ' 배달 자료는 ' + L.map(x => `${x[0]} <b>${md(x[1])}</b>`).join(' · ') + '까지예요.' : ' 이 기간의 배달 자료는 아직 안 올라왔어요.';
        if (bal) cov += ` 마일리지 잔액은 <b>${won(bal.v)}원</b>이에요 (${md(bal.d)} 기준).`;
      }
    }
    // 지난달 같은 기간과 비교 (한 달 안에서 1일부터 볼 때, 홀·포장만)
    let cmp = '';
    if (a.slice(8) === '01' && a.slice(0, 7) === b.slice(0, 7) && lastHall) {
      const pm = ymAddL(a.slice(0, 7), -1), full = b === lastDay(a.slice(0, 7)) && lastHall === b, pe = full ? lastDay(pm) : [pm + lastHall.slice(7), lastDay(pm)].sort()[0];
      let pv = 0, first = ''; DT.rows.forEach(r => { if (r[1] !== idx) return; if (!first) first = r[0]; if (r[0] >= pm + '-01' && r[0] <= pe) pv += r[5]; });
      if (pv && first <= pm + '-01') { const p = Math.round((T.hall / pv - 1) * 100); cmp = `홀·포장 <b class="${p < 0 ? 'dn' : ''}">${p < 0 ? '▼' : '▲'} ${Math.abs(p)}%</b> ${full ? '그 전달 대비' : '지난달 같은 기간 대비'}`; }
    }
    // 그래프: 62일까지는 하루씩, 그보다 길면 달마다
    const byM = month || (new Date(b) - new Date(a)) / 864e5 > 62, bars = [];
    if (byM) for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = ymAddL(m, 1)) bars.push([m, 0, 0]);
    else { const e = a.slice(0, 7) === b.slice(0, 7) && a.slice(8) === '01' ? lastDay(a.slice(0, 7)) : b; for (let t = Date.parse(a); t <= Date.parse(e); t += 864e5) bars.push([new Date(t).toISOString().slice(0, 10), 0, 0]); }
    const bi = Object.fromEntries(bars.map((x, i) => [x[0], i]));
    Object.keys(g).forEach(d => { const x = bars[bi[byM ? d.slice(0, 7) : d]]; if (x) { x[1] += g[d].hall; x[2] += withDv ? net(g[d]) : 0; } });
    const mx = Math.max(1, ...bars.map(x => x[1] + Math.max(0, x[2]))), step = Math.ceil(bars.length / (innerWidth < 900 ? 8 : 31)), H = v => (v / mx * 86).toFixed(1);
    const top = bars.findIndex(x => x[1] + Math.max(0, x[2]) === mx);
    const chart = `<div>${withDv ? '<div class="dsx-l"><span><i></i>홀·포장</span><span><i class="g"></i>배달</span></div>' : ''}<div class="dsx-ch">${bars.map((x, i) => `<div style="--bi:${i};--t:${H(x[1] + Math.max(0, x[2]))}%">${i === top && mx > 1 ? `<em>${won(mx / 1e4)}만원</em>` : ''}${x[1] || x[2] ? `<span class="dsx-tip"><b>${byM ? lab2(x[0]) : md(x[0]) + ' (' + dow(x[0]) + ')'}</b><br>홀·포장 ${won(x[1])}원${withDv ? `<br>배달 ${x[2] ? won(x[2]) + '원' : '-'}` : ''}</span>` : ''}${x[2] > 0 ? `<i class="g" style="height:${H(x[2])}%"></i>` : ''}${x[1] > 0 ? `<i style="height:${H(x[1])}%"></i>` : ''}</div>`).join('')}</div><div class="dsx-x">${bars.map((x, i) => `<span class="${!byM && /[토일]/.test(dow(x[0])) ? 'w' : ''}">${i % step ? '' : byM ? +x[0].slice(5) + '월' : bars.length > 31 ? md(x[0]) : +x[0].slice(8)}</span>`).join('')}</div></div>`;
    const ttl = a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(5, 7)}월 매출` : (x => a.slice(0, 4) === b.slice(0, 4) ? `${md(a)} ~ ${md(b)} 매출` : `${x(a)} ~ ${x(b)} 매출`)(d => d.slice(2).replace(/-/g, '.'));
    const K = (withDv ? [['홀·포장', won(T.hall) + '원', `영수 ${won(T.bills)}건`], ['배달 순매출', T.sales + T.pick + T.cp ? won(tNet) + '원' : '-', T.sales + T.pick + T.cp ? `수수료 ${won(T.fee + T.cpF)}원 뺀 금액` : '아직 자료 없음']] : [['영수건수', T.bills ? won(T.bills) + '건' : '-', ''], ['객단가', T.bills ? won(T.hall / T.bills) + '원' : '-', '']])
      .concat([['하루 평균', (days ? won(tAll / days) : 0) + '원', `영업 ${days}일`]]);
    if (!keys.length) { res.innerHTML = `<div class="dsx-c"><div class="empty">이 기간에 들어온 매출이 없어요.</div></div>`; return; }
    res.innerHTML = `<section class="dsx-c"><div class="dsx-s"><div><div class="lb">${ttl}${lastHall ? ` (${md(lastHall)}까지)` : ''}</div><div class="tt">${won(tAll)}<small>원</small></div><div class="dsx-up">${cmp}</div></div>${chart}</div>
      <div class="dsx-k">${K.map(x => `<div><span>${x[0]}</span><b>${x[1]}</b>${x[2] ? `<small>${x[2]}</small>` : ''}</div>`).join('')}</div></section>
      <section class="dsx-c"><div class="dsx-m"><h2>${month ? '월별' : '일별'} 매출</h2><button onclick="dlCsv('직영점_매출_${name}')">엑셀용 파일 받기</button></div><div class="dsx-w">${html}</div>
      <p class="dsx-n">${cov}${withDv ? '<br>배달 순매출은 배달·포장 매출에서 배달료와 수수료를 모두 뺀 금액이에요. 아직 안 올린 날은 - 로 보여요.' : ''}</p></section>`;
  }
  const lab2 = m => m.replace('-', '년 ').replace(' 0', ' ') + '월';

  window.dsStore = k => { if (k === DS.store) return; DS.store = k; if (k !== 'sv') DS.tab = 'sales'; page(); };
  window.dsTab = k => { if (k === DS.tab) return; DS.tab = k; page(); };
  const mark = (id, k) => document.querySelectorAll('#' + id + ' button').forEach(b => { const on = b.getAttribute('onclick').includes(`'${k}'`); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  window.dsView = k => { DS.view = k; mark('ds-view', k); run(); };
  window.dsRange = k => { const [a, b] = range(k); document.getElementById('d1').value = a; document.getElementById('d2').value = b; DS.q = k; mark('ds-q', k); if ((k === 'year' || k === 'y1') && DS.view === 'day') { DS.view = 'month'; mark('ds-view', 'month'); } if ((k === 'cur' || k === 'prev') && DS.view === 'month') { DS.view = 'day'; mark('ds-view', 'day'); } run(); };
  window.dsPick = () => { DS.q = ''; mark('ds-q', '-'); run(); };
  window.dsRun = run;

  const goDs = go;
  go = function(p, t){
    if (p === PAGE) {
      if (!canSales()) { toast('이 메뉴를 볼 권한이 없어요. 관리자에게 문의해주세요.'); return goDs('dash'); }
      if (window.DS_STORE) { DS.store = window.DS_STORE; window.DS_STORE = null; }
      if (window.DS_TAB) { DS.tab = window.DS_TAB; window.DS_TAB = null; }
      DS.dvKey = '';   // 화면 들어올 때마다 배달 자료는 새로 받음
      closeSide(); renderSide(p); window.__curPage = p; page(); window.scrollTo(0, 0); return;
    }
    return goDs(p, t);
  };
})();
