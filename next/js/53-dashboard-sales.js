
/* ==========================================================
   대시보드 맨 위: 직영점 매출 (2026-11-18, 2027-01-01 두 매장으로)
   ★ 2027-01-01: 쌍용본점·불당점을 같은 칸으로 나란히. 아래 svHtml 참고
     - 집계는 어제까지. 이번 달 자료가 아직 없으면(매달 1일 등) 지난달을 보여 줌
     - 불당점 배달: 자료가 하나도 없으면 '시작 전'. delivery_data(79)에 자료가 쌓이면 자동으로 나옴
     - 전월 대비: 지난달이 온전히 있을 때만 (새 매장은 첫 매출 다음 다음 달부터)
     - 배달 내역(총매출·배민 포장·쿠팡·수수료·마일리지 잔액)은 직영점 매출 조회에서 봄
   -- 아래는 예전 기록 --
   - 순매출 기준, 배달 매출은 아직 집계 전이라 제외
   - 이번 달 누적 · 전월 같은 기간 대비 · 최근 매출일 · 일별 막대(최근 매출일 강조)
   - 매출은 다음 날 들어오므로 비교 기간은 '이번 달 마지막으로 들어온 날'까지
   - '매출 조회' → 매장별 매출 조회에 쌍용점이 선택된 채로 이동 (2026-11-19부터 직영점 매출 조회로)
   - 데이터: dash_sales (2027-01-02부터, 그 전에는 sales_data)
   - 2026-11-18 배달 추가: delivery_data(54-delivery-sales)의 순 배달매출을 더해 홀·포장 + 배달로 보여 줌. 두 자료는 각자 들어온 날까지
   - 2026-11-19 배민 포장(픽업) 추가: 포스·인프라D 어디에도 안 잡히는 배민 앱 결제 픽업. 따로 한 줄 + 막대 세 번째 색
   - 2026-11-19 모양 바꿈(방금 시안): 막대 그래프 없앰
       위: 홀·포장 | 배달 순매출(배달 총매출 + 배민 포장 − 수수료) 크게 나란히, 각자 전월 같은 날짜 대비
       가운데: 배달 내역 4칸(배달 총매출 · 배민 포장 · 배달 수수료 · 마일리지 잔액)
       아래: 쌍용점 합계(홀·포장 + 배달 순매출) 한 줄, 어제 한 줄
       배달 전월 대비는 지난달 배달 자료(주문·적립금)가 있을 때만 나옴
       '직영점 매출 조회 →' 로 이동 (55-direct-sales)
   - 2026-12-09 쿠팡이츠: 배달 순매출에 쿠팡이츠(매출액 − 쿠팡 수수료)를 더함, 배달 내역에 쿠팡이츠 칸, 수수료 칸은 마일리지 + 쿠팡 수수료
   ========================================================== */
(function(){
  const won = n => Math.round(n || 0).toLocaleString('ko-KR');
  const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dim = ym => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
  const prevYm = ym => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1; if (!m) { m = 12; y--; } return y + '-' + String(m).padStart(2, '0'); };
  const dow = d => '일월화수목금토'[new Date(d + 'T00:00:00').getDay()];
  const can = () => !window.mmCan || mmCan('sales');
  const PLACE = { sv: 'https://naver.me/xExWvsyT', bd: 'https://map.naver.com/p/entry/place/3733868962' };      // 네이버 플레이스 (불당점 번호는 store_naver에 저장된 것)
  const STORES = [['sv', '쌍용본점', /쌍용/, 1], ['bd', '불당점', /불당/, 79]];
  const addDay = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const inMon = (d, ym) => d.slice(0, 7) === ym;
  const dayNo = d => +d.slice(8, 10);

  // 하루 배달 순매출 = 배달 총매출 + 배민 포장 + 쿠팡이츠 정산액 − 마일리지 차감 (주문·적립금 두 파일이 다 있는 날만 배달 총매출로 셈)
  const dNetOf = x => (x.hasOrders && x.hasLedger ? (x.sales || 0) - (x.usedCall || 0) - (x.usedOther || 0) : 0) +
    (x.hasPickup ? x.pick || 0 : 0) + (x.hasCp ? (x.cpDS || 0) + (x.cpPS || 0) : 0);
  const dHas = x => (x.hasOrders && x.hasLedger) || x.hasPickup || x.hasCp;

  function calc([key, name, re, sid], bm, yd){
    const ix = SVS.stores.findIndex(s => re.test(s)); if (ix < 0) return null;
    const rows = SVS.rows.filter(r => r[1] === ix && r[0] <= yd), pm = prevYm(bm);
    const o = { key, name, cur: 0, end: '', first: '', hY: null, d: 0, dEnd: '', dAny: false, dY: null, cmp: null, from: '' };
    rows.forEach(r => {
      if (r[5] > 0 && (!o.first || r[0] < o.first)) o.first = r[0];
      if (inMon(r[0], bm)) { o.cur += r[5]; if (r[0] > o.end) o.end = r[0]; }
      if (r[0] === yd) o.hY = (o.hY || 0) + r[5];
    });
    const days = ((SV_DV[sid] && SV_DV[sid].days) || []).filter(x => x.d <= yd);
    o.dAny = days.some(dHas);
    // 자료별로 들어온 마지막 날이 다름 (배달대행 파일 · 배민 포장 · 쿠팡이츠)
    const both = x => x.hasOrders && x.hasLedger;
    const KIND = [[both, x => (x.sales || 0) - (x.usedCall || 0) - (x.usedOther || 0)], [x => x.hasPickup, x => x.pick || 0], [x => x.hasCp, x => (x.cpDS || 0) + (x.cpPS || 0)]];
    const endOf = has => days.reduce((m, x) => inMon(x.d, bm) && has(x) && x.d > m ? x.d : m, '');
    o.oEnd = endOf(both); o.oUse = days.some(both);
    days.forEach(x => { if (!dHas(x)) return; if (inMon(x.d, bm)) { o.d += dNetOf(x); if (x.d > o.dEnd) o.dEnd = x.d; } if (x.d === yd) o.dY = dNetOf(x); });
    o.total = o.cur + o.d;
    // 막대: 어제까지 최근 14일. h 홀·포장, d 배달(자료 없으면 null), part 배달대행 파일이 아직 안 올라온 날
    const byH = {}, byD = {}; rows.forEach(r => { byH[r[0]] = (byH[r[0]] || 0) + r[5]; }); days.forEach(x => { if (dHas(x)) byD[x.d] = dNetOf(x); });
    const lastBoth = days.reduce((m, x) => both(x) && x.d > m ? x.d : m, '');
    o.bars = Array.from({ length: 14 }, (_, i) => { const d = addDay(yd, i - 13); return { d, h: byH[d] ?? null, v: byD[d] ?? null, part: o.oUse && d > lastBoth }; });
    // 월별 막대: 최근 12개월
    const mh = {}, mv = {}; Object.keys(byH).forEach(d => { const m = d.slice(0, 7); mh[m] = (mh[m] || 0) + byH[d]; }); Object.keys(byD).forEach(d => { const m = d.slice(0, 7); mv[m] = (mv[m] || 0) + byD[d]; });
    o.mons = []; for (let m = bm, i = 0; i < 12; i++, m = prevYm(m)) o.mons.unshift({ m, h: mh[m] ?? null, v: mv[m] ?? null, part: m === bm && o.end && dayNo(o.end) < dim(bm) ? dayNo(o.end) : 0 });
    // 전월 대비: 지난달 자료가 1일부터 온전히 있을 때만
    if (o.first && o.first.slice(0, 7) < pm || o.first === pm + '-01') {
      if (o.end) {
        let prev = 0; rows.forEach(r => { if (inMon(r[0], pm) && dayNo(r[0]) <= dayNo(o.end)) prev += r[5]; });
        let now = o.cur, lab = '홀·포장 ';
        // 배달까지 견주려면 두 달 모두 자료가 있어야 함
        const pd = days.filter(x => inMon(x.d, pm) && dHas(x)), full = pd.length && o.dEnd && dayNo(pd[0].d) === 1;
        if (!o.dAny) lab = '';
        else if (full) { lab = ''; now += o.d; KIND.forEach(([has, val]) => { const e = endOf(has); if (e) pd.forEach(x => { if (has(x) && dayNo(x.d) <= dayNo(e)) prev += val(x); }); }); }
        if (prev > 0) o.cmp = { p: Math.round((now - prev) / prev * 100), lab: `${lab}전월 ${dayNo(o.end) >= dim(bm) ? '' : '같은 기간 '}대비` };
      }
    } else if (o.first) { let y = +o.first.slice(0, 4), m = +o.first.slice(5, 7) + (o.first.slice(8) === '01' ? 1 : 2); if (m > 12) m -= 12; o.from = m + '월부터'; }
    return o;
  }

  let svMode = 'day'; try { if (localStorage.getItem('mm_sv_mode') === 'mon') svMode = 'mon'; } catch (e) {}
  window.svSet = function(k){                                  // 일별 ↔ 월별 (두 매장 같이 바뀌고, 고른 것을 기억함)
    svMode = k; try { localStorage.setItem('mm_sv_mode', k); } catch (e) {}
    const t = document.querySelector('.sv-two'); if (!t) return; t.dataset.m = k;
    t.querySelectorAll('.sv-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === k)));
  };

  function svHtml(){
    const yd = addDay(kst(), -1);
    const idx = STORES.map(s => SVS.stores.findIndex(n => s[2].test(n)));
    let last = ''; SVS.rows.forEach(r => { if (idx.includes(r[1]) && r[0] <= yd && r[0] > last) last = r[0]; });
    if (!last) return '<div class="sv-empty">직영점 매출 자료가 아직 없어요.</div>';
    const bm = last.slice(0, 7), mon = +bm.slice(5);
    const L = STORES.map(s => calc(s, bm, yd)).filter(Boolean);
    // 배달은 배달대행 파일을 올린 날까지로 표시 (쿠팡이츠만 더 최근까지 들어오는 경우가 많음)
    const upTo = o => { const e = o.oUse ? o.oEnd : o.dEnd; return e && e !== o.end ? ` (${dayNo(e)}일까지)` : !e && o.dEnd ? ' (일부)' : ''; };
    const yHall = o => o.hY == null ? (o.key === 'bd' && dow(yd) === '월' ? '휴무' : '집계 전') : won(o.hY + (o.dY || 0));
    const c = (t, v, off, tip) => `<div${tip ? ` title="${tip}"` : ''}><span>${t}</span><b${off ? ' class="off"' : ''}>${v}</b></div>`;
    // 두 매장 막대는 같은 눈금 (높이를 그대로 견줄 수 있게)
    const sum = b => (b.h || 0) + Math.max(0, b.v || 0), at = t => t.replace(/"/g, '&quot;');
    const man = n => Math.round(n / 1e4).toLocaleString() + '만원';
    const tail = (b, x) => ` 홀·포장 ${man(b.h || 0)}${b.v != null ? ` · 배달 ${man(b.v)}` : ''}${x}`;
    const MODE = {
      day: { list: o => o.bars, name: '최근 14일', avg: '하루 평균', when: b => `${+b.d.slice(5, 7)}월 ${dayNo(b.d)}일 ${dow(b.d)}`, lab: (b, i) => i === 13 ? '어제' : dayNo(b.d), we: b => '토일'.includes(dow(b.d)),
        none: (o, b) => o.first && b.d < o.first ? '오픈 전' : o.key === 'bd' && dow(b.d) === '월' ? '휴무' : '자료 없음', note: b => b.part ? ' (배달 집계 중)' : '', full: () => true },
      mon: { list: o => o.mons, name: '최근 12개월', avg: '한 달 평균', when: b => `${b.m.slice(0, 4)}년 ${+b.m.slice(5)}월`, lab: b => +b.m.slice(5) + '월', we: () => false,
        none: (o, b) => o.first && b.m < o.first.slice(0, 7) ? '오픈 전' : '자료 없음', note: b => b.part ? ` (${b.part}일까지)` : '', full: (o, b) => !b.part && b.m !== o.first.slice(0, 7) }
    };
    const chart = (o, k) => { const M = MODE[k], B = M.list(o), on = B.filter(sum); if (!on.length) return '';
      const top = Math.max(1, ...L.flatMap(x => M.list(x).map(sum))), best = on.reduce((a, b) => sum(b) > sum(a) ? b : a);
      const fl = on.filter(b => M.full(o, b)), base = `<b>${M.name}</b>${fl.length ? ` ${M.avg} ${man(fl.reduce((a, b) => a + sum(b), 0) / fl.length)}` : ''}`;   // 평균에서 다 차지 않은 달은 뺌
      const say = b => sum(b) ? `<b>${M.when(b)} ${man(sum(b))}</b>${tail(b, M.note(b))}` : `<b>${M.when(b)}</b> ${M.none(o, b)}`;
      return `<div class="sv-c m-${k}" data-base="${at(base)}"><div class="sv-say" aria-live="polite">${base}</div>
        <div class="sv-b" role="img" aria-label="${o.name} ${M.name} 매출 막대. 가장 많은 때 ${M.when(best)} ${man(sum(best))}">${B.map((b, i) => {
          const H = (b.h || 0) / top * 100, D = Math.max(0, b.v || 0) / top * 100;
          return `<div class="sv-d" style="--i:${i}" data-say="${at(say(b))}"><div class="sv-v${k === 'mon' && b.part ? ' pt' : ''}">${b === best ? `<em>${man(sum(b))}</em>` : ''}${D ? `<i class="dl" style="height:${D.toFixed(1)}%"></i>` : ''}${H ? `<i class="hl${D ? '' : ' cap'}" style="height:${H.toFixed(1)}%"></i>` : ''}</div><small class="${M.we(b) ? 'we' : ''}">${M.lab(b, i)}</small></div>`; }).join('')}</div>
        <div class="sv-lg">${L.some(x => x.dAny) ? '<span><i class="hl"></i>홀·포장</span><span><i class="dl"></i>배달</span>' : ''}</div></div>`; };
    const seg = `<span class="sv-seg" role="group" aria-label="막대 기준">${[['day', '일별'], ['mon', '월별']].map(([k, t]) => `<button type="button" data-m="${k}" aria-pressed="${svMode === k}" onclick="svSet('${k}')">${t}</button>`).join('')}</span>`;
    const SHOP = '<svg class="sv-ic" viewBox="0 0 64 64" aria-hidden="true"><path d="M11 28v27h42V28" fill="#fff"/><path d="M8 12h48l4 16a7 7 0 01-14 0 7 7 0 01-14 0 7 7 0 01-14 0 7 7 0 01-14 0z" fill="#c62429"/><path d="M18 12l-2 16M32 12v16M46 12l2 16" fill="none"/><path d="M17 38h14v17H17z" fill="#f6e3d3"/><path d="M36 38h12v9H36z" fill="#f6e3d3"/></svg>';
    const card = o => `<div class="sv-st">
      <div class="sv-h">${SHOP}<h2>${o.name}</h2>${PLACE[o.key] ? `<a class="sv-pl" href="${PLACE[o.key]}" target="_blank" rel="noopener" title="${o.name} 네이버 플레이스 열기 (새 창)" aria-label="${o.name} 네이버 플레이스 열기 (새 창)"><svg viewBox="0 0 64 64" aria-hidden="true"><path fill-rule="evenodd" d="M32 5a21 21 0 0121 21c0 13-13 24-18 31a4 4 0 01-6 0C24 50 11 39 11 26A21 21 0 0132 5zm0 13a8 8 0 100 16 8 8 0 000-16z"/></svg><span>플레이스</span></a>` : ''}${seg}<a role="button" tabindex="0" onclick="svGo('${o.key}')">매출 조회</a></div>
      <div class="sv-row"><div class="sv-n"><span>${mon}월 매출${o.end ? ` (${dayNo(o.end)}일까지)` : ''}</span>
      <b class="sv-big">${o.end || o.d ? won(o.total) + '원' : '집계 전'}</b>
      <span class="sv-cmp">${o.cmp ? `<em class="${o.cmp.p > 0 ? 'up' : o.cmp.p < 0 ? 'dn' : ''}">${o.cmp.p > 0 ? '▲ ' : o.cmp.p < 0 ? '▼ ' : ''}${Math.abs(o.cmp.p)}%</em> ${o.cmp.lab}` : o.from ? `전월 대비는 ${o.from} 표시` : '&nbsp;'}</span></div>${chart(o, 'day')}${chart(o, 'mon')}</div>
      <div class="sv-k">${c('홀·포장', o.end ? won(o.cur) : '집계 전', !o.end)}${
        o.dAny ? c('배달 순매출' + upTo(o), o.dEnd ? won(o.d) : '집계 전', !o.dEnd, '배달 총매출 + 배민 포장 + 쿠팡이츠 − 수수료') : c('배달 순매출', '시작 전', true)}${
        c('어제' + (!o.dAny || o.hY == null ? '' : o.dY == null ? ' (홀·포장만)' : o.oUse && o.oEnd < yd ? ' (배달 집계 중)' : ''), yHall(o), o.hY == null)}</div></div>`;
    return `<div class="sv-two n${L.length}" data-m="${svMode}">${L.map(card).join('')}</div>`;      // 직영점 합계는 2027-01-01에 뺌
  }

  // 매출 데이터: dash_sales = sales_data와 같은 계산으로 직영점 최근 14개월만 (2027-01-02, 전체를 받으면 2초 넘게 걸림). 30분 지나면 다시 받음
  // 배달: delivery_data (월별 막대 때문에 1년 전 같은 달 1일 ~ 오늘). 배달 매출 화면에서 저장하면 DV_DASH_AT=0 이 되어 다시 받음
  let SV_AT = 0, SV_DV = {}, SVS = { stores: [], rows: [] }; window.DV_DASH_AT = 0;
  // 대시보드에 들어가는 순간 다른 자료와 같이 받기 시작 (71번 파일이 부름). 관리자만 — 다른 등급은 권한을 확인한 뒤에 받음. 받는 중이면 새로 받지 않고 같이 기다림
  let svP = null;
  const svLoad = () => svP || (svP = svFetch().finally(() => { svP = null; }));
  window.svWarm = () => { const u = typeof SESSION !== 'undefined' && SESSION && SESSION.user; if (window.SB && u && u.role === 'admin') svLoad().catch(() => {}); };
  async function svFetch(){
    const today = kst();
    const dvP = (window.DV_DASH_AT && Date.now() - window.DV_DASH_AT < 30 * 60e3) ? null
      : Promise.all(STORES.map(x => window.SB.rpc('delivery_data', { p_store: x[3], p_from: (+today.slice(0, 4) - 1) + today.slice(4, 7) + '-01', p_to: today })
          .then(({ data, error }) => { if (!error && data) { SV_DV[x[3]] = data; return 1; } }).catch(() => {}))).then(r => { if (r[0]) window.DV_DASH_AT = Date.now(); });
    if (!(SV_AT && Date.now() - SV_AT < 30 * 60e3 && SVS.rows.length)) {
      const { data, error } = await window.SB.rpc('dash_sales'); if (error) throw error;
      Object.assign(META, data.meta || {});
      SVS = data.sales || { stores: [], rows: [] };
      SV_AT = Date.now();
    }
    if (dvP) await dvP;
  }

  // 막대 위에 마우스를 올리거나 손가락으로 누르면 그날 금액
  const pickDay = e => { const t = e.target.closest && e.target.closest('.sv-d'), c = e.target.closest && e.target.closest('.sv-c'); if (!c) return;
    c.querySelectorAll('.sv-d.on').forEach(x => x.classList.remove('on')); c.classList.toggle('pick', !!t); if (t) t.classList.add('on');
    c.querySelector('.sv-say').innerHTML = t ? t.dataset.say : c.dataset.base; };
  document.addEventListener('pointerover', pickDay); document.addEventListener('pointerdown', pickDay);
  document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.sv-c'); if (c && e.pointerType === 'mouse' && !c.contains(e.relatedTarget)) { c.classList.remove('pick'); c.querySelectorAll('.on').forEach(x => x.classList.remove('on')); c.querySelector('.sv-say').innerHTML = c.dataset.base; } });

  window.svGo = function(k){ window.DS_STORE = k || 'sv'; window.DS_TAB = 'sales'; go('direct-sales'); };

  // 맨 위 자리 지키기: 다른 칸들이 나중에 순서를 바꿔도 매출 칸을 첫 번째로 되돌리고 번호를 다시 매김
  function svPlace(){
    const main = document.getElementById('main'), s = document.getElementById('sv-dash-sec');
    if (!main || !s) return;
    const first = main.querySelector('.dash-sec:not(#sv-dash-sec)');
    if (first && (first.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING)) first.before(s);
    let n = 0;
    main.querySelectorAll('.dash-sec .sec-n').forEach(x => { const t = String(++n); if (x.textContent !== t) x.textContent = t; });
  }

  const pageDashboardSv = pageDashboard;
  pageDashboard = function(){
    const r = pageDashboardSv.apply(this, arguments);
    try {
      const main = document.getElementById('main');
      if (!main || !can() || document.getElementById('sv-dash-sec')) return r;
      const s = document.createElement('section'); s.className = 'dash-sec'; s.id = 'sv-dash-sec';
      s.innerHTML = secHead('1', '직영점 매출', null, '') + '<div class="sv-box"><div class="sv-two sv-wait" role="status" aria-label="매출을 불러오는 중">' + STORES.map(x => `<div><strong>${x[1]}</strong><i></i><i></i><i></i></div>`).join('') + '</div></div>';
      const first = main.querySelector('.dash-sec');
      if (first) first.before(s); else (main.querySelector('.page-hero') || main.firstChild).after(s);
      svPlace();
      const ob = new MutationObserver(() => { if (!document.getElementById('sv-dash-sec')) return ob.disconnect(); svPlace(); });
      ob.observe(main, { childList: true, subtree: true }); setTimeout(() => ob.disconnect(), 20000);
      svLoad().then(() => {
        const b = document.querySelector('#sv-dash-sec .sv-box'); if (b) b.innerHTML = svHtml();
      }).catch(e => {
        const b = document.querySelector('#sv-dash-sec .sv-box');
        if (b) b.innerHTML = `<div class="sv-empty">매출을 불러오지 못했어요. ${(e && e.message) || ''}</div>`;
      });
    } catch (e) { console.warn('대시보드 쌍용점 매출 실패', e); }
    return r;
  };
})();
