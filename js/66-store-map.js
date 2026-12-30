/* ==========================================================
   가맹점 현황 · 매장 지도 (2026-12-30)
   - '가맹점 현황' 위에 [휴무표 | 매장 지도] 탭을 붙임 (33-franchise-status.js 는 그대로)
   - 위치: area_stores(좌표) → 없으면 등록된 주소를 네이버 주소 검색으로 찾음
   - 정보: naver_hours_data (휴무표와 같은 자료)
   - 보기: 관리자·본사만 (휴무표와 같음)
   ========================================================== */
(function(){
  const PAGE = 'nh-week', NAVER_ID = 'timg82m9f5';
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const M = { uid: '', view: 'week', map: null, list: [], today: '', sel: 0, seq: 0, kind: '', q: '', pins: new Map(), bubbles: [], drop: null };
  const can = () => !!(typeof SESSION !== 'undefined' && SESSION.user && (SESSION.user.role === 'admin' || SESSION.user.role === 'hq'));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);

  /* ---------- 종류 · 지역 ---------- */
  const KIND = { own: ['직영', '#c62429'], fc: ['가맹', '#2f6b4a'], dlv: ['딜리버리', '#d98a1f'] };
  const kindOf = s => s.type === '직영' ? 'own' : s.skip || s.delivery ? 'dlv' : 'fc';
  const AREAS = [['충청·대전', /충남|충북|충청|천안|아산|대전|세종/], ['수도권', /서울|경기|인천/], ['대구·경북', /대구|경북|경상북/], ['울산·부산·경남', /울산|부산|경남|경상남/], ['광주·전라', /광주|전남|전북|전라/], ['강원·제주', /강원|제주/]];
  const areaOf = s => { const a = AREAS.find(x => x[1].test(s.addr || s.addr2 || '')); return a ? a[0] : '위치 미등록'; };

  const BOWL = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12h17a8.5 8.5 0 0 1-5 7.2V21h-7v-1.8a8.5 8.5 0 0 1-5-7.2z" fill="#fff"/><path d="M8 9c0-1.5 1.4-1.7 1.4-3.2M12.3 9c0-1.5 1.4-1.7 1.4-3.2M18.5 3.5 15.8 9"/></svg>';

  /* ---------- 스타일 ---------- */
  const st = document.createElement('style');
  st.textContent = `
  .sm-tabs{display:flex;gap:6px;margin:0 0 14px}
  .sm-tabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:9px 18px;color:#5d6656;font-size:13px;font-weight:600;cursor:pointer}
  .sm-tabs button.on{background:var(--brand);border-color:var(--brand);color:#fff}
  #main.sm-on #nh-status,#main.sm-on #nh-today,#main.sm-on #nh-week{display:none!important}
  #main:not(.sm-on) #sm-box{display:none}
  #sm-box{display:grid;grid-template-columns:264px minmax(0,1fr);height:max(560px,calc(100vh - 190px));padding:0!important;overflow:hidden;border-radius:16px}
  .sm-side{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line);background:#fff}
  .sm-top{background:#c62429;color:#fff;padding:18px 18px 16px}
  .sm-top b{font-size:28px;font-weight:700;line-height:1;margin-right:4px}
  .sm-top p{margin:0 0 4px;font-size:12px;color:#ffdcd8}
  .sm-top .off{float:right;background:#fff;color:#a01b21;border-radius:999px;font-size:12px;font-weight:600;padding:5px 10px;margin-top:2px}
  .sm-f{display:flex;gap:5px;padding:12px 12px 8px;flex-wrap:wrap}
  .sm-f button{border:0;background:#f3f1ea;border-radius:999px;padding:6px 10px;font-size:12px;color:#4d5547;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
  .sm-f button.on{background:#2d3726;color:#fff}
  .sm-f i{width:8px;height:8px;border-radius:50%;background:var(--c)}
  .sm-q{margin:0 12px 8px;border:1px solid #dfe3d9;border-radius:9px;padding:9px 11px;font-size:13px;outline:none;min-width:0}
  .sm-q:focus{border-color:var(--brand)}
  .sm-list{overflow-y:auto;flex:1;min-height:0;padding:0 8px 12px}
  .sm-list h4{margin:12px 8px 4px;font-size:12px;font-weight:600;color:#8b6f47}
  .sm-it{width:100%;border:0;background:none;text-align:left;display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;cursor:pointer;font-size:13px;color:#2d3726}
  .sm-it:hover{background:#faf6ee}.sm-it.on{background:#fdebe6}
  .sm-it .ico{width:28px;height:28px;border-radius:50%;background:var(--c);display:grid;place-items:center;flex:none}
  .sm-it .ico svg{width:16px;height:16px}
  .sm-it b{font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sm-it em{font-style:normal;font-size:11px;font-weight:600;color:#a01b21;background:#fdebe6;border-radius:999px;padding:3px 7px}
  .sm-it.on em{background:#fff}
  .sm-stage{position:relative;min-width:0;background:#e9f0e3;overflow:hidden}
  .sm-map{position:relative;width:100%;height:100%}
  .sm-all{position:absolute;left:14px;top:14px;z-index:5;border:0;border-radius:999px;background:#fff;color:#2d3726;font-size:13px;font-weight:600;padding:10px 16px;box-shadow:0 2px 10px #0003;cursor:pointer}
  .sm-msg{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font-size:13px;color:#5d6656;line-height:1.7;padding:20px}
  .sm-bub{--c:#c62429;transform:translate(-50%,-50%);display:flex;align-items:center;gap:7px;background:var(--c);color:#fff;border:3px solid #fff;border-radius:999px;padding:6px 13px 6px 7px;box-shadow:0 3px 12px #0004;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}
  .sm-bub b{background:#fff;color:var(--c);border-radius:999px;min-width:24px;height:24px;display:grid;place-items:center;font-size:13px}
  .sm-pin{position:absolute;left:0;top:0;cursor:pointer}
  .sm-pin .p{position:absolute;left:-19px;top:-47px;width:38px;height:38px;background:var(--c);border:3px solid #fff;box-sizing:border-box;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:-2px 3px 7px #0004;display:grid;place-items:center}
  .sm-pin .p svg{width:20px;height:20px;transform:rotate(45deg)}
  .sm-pin .t{position:absolute;top:5px;left:0;transform:translateX(-50%);background:#fff;color:#2d3726;font-size:12px;font-weight:600;border-radius:999px;padding:3px 9px;white-space:nowrap;box-shadow:0 1px 5px #0003}
  .sm-pin.big .p{left:-29px;top:-71px;width:58px;height:58px;border-width:4px}
  .sm-pin.big .p svg{width:31px;height:31px}
  .sm-pin.big .t{background:var(--c);color:#fff;font-size:14px;padding:5px 13px}
  .sm-pin.big .w{position:absolute;left:0;top:0;animation:smDrop .62s cubic-bezier(.3,0,.6,1)}
  .sm-pin.big .t{animation:smPop .25s .45s backwards}
  .sm-pin .r{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:4px solid var(--c);opacity:0;animation:smRing .8s .32s ease-out}
  .sm-pin .r2{animation-delay:.48s}
  @keyframes smDrop{0%{transform:translateY(-420px)}52%{transform:translateY(0) scale(1.12,.84)}72%{transform:translateY(-20px)}88%{transform:translateY(0) scale(1.05,.95)}100%{transform:none}}
  @keyframes smRing{0%{transform:scale(.2);opacity:.9}100%{transform:scale(2.1);opacity:0}}
  @keyframes smPop{0%{opacity:0}100%{opacity:1}}
  .sm-card{position:absolute;right:16px;bottom:16px;width:300px;max-width:calc(100% - 32px);max-height:calc(100% - 32px);overflow:auto;z-index:6;background:#fff;border-radius:18px;box-shadow:0 10px 34px #0004;transform:translateY(calc(100% + 30px));visibility:hidden;transition:transform .38s cubic-bezier(.2,1.2,.4,1),visibility .38s}
  .sm-card.on{transform:none;visibility:visible}
  .sm-hd{background:var(--c);color:#fff;padding:16px 18px 15px;display:flex;gap:12px;align-items:center}
  .sm-hd .ico{width:44px;height:44px;border-radius:50%;background:#ffffff33;display:grid;place-items:center;flex:none}
  .sm-hd .ico svg{width:26px;height:26px}
  .sm-hd strong{display:block;font-size:18px;font-weight:700;line-height:1.3}
  .sm-hd small{font-size:12px;color:#fff}
  .sm-hd .x{margin-left:auto;align-self:flex-start;border:0;background:none;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:2px 4px}
  .sm-bd{padding:15px 18px 18px;font-size:13px;color:#2d3726}
  .sm-now{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 11px;font-weight:600;font-size:12px;background:#e5f3e8;color:#1f6238;margin-bottom:12px}
  .sm-now.no{background:#fdebe6;color:#a01b21}.sm-now.un{background:#f3f1ea;color:#5d6656}
  .sm-bd dl{display:grid;grid-template-columns:62px minmax(0,1fr);gap:7px 8px;margin:0 0 15px;line-height:1.5}
  .sm-bd dt{color:#7d7461}.sm-bd dd{margin:0}.sm-bd dd a{color:inherit}
  .sm-nv{display:flex;align-items:center;justify-content:center;gap:8px;background:#03a94d;color:#fff;border-radius:11px;padding:12px;font-weight:700;font-size:14px;text-decoration:none}
  .sm-nv:hover{background:#028f41}
  .sm-nv i{font-style:normal;background:#fff;color:#03a94d;border-radius:5px;width:19px;height:19px;display:grid;place-items:center;font-size:13px;font-weight:800}
  .sm-nv.none{background:#f3f1ea;color:#7d7461;font-weight:500;font-size:13px}
  .sm-more{display:block;width:100%;margin-top:8px;border:1px solid #dfe3d9;background:#fff;border-radius:11px;padding:10px;font-size:13px;color:#4d5547;cursor:pointer}
  .sm-tabs button:focus-visible,#sm-box button:focus-visible,#sm-box a:focus-visible{outline:2px solid #1b63c6;outline-offset:2px}
  @media(max-width:760px){#sm-box{display:flex;flex-direction:column-reverse;height:auto}.sm-stage{height:66vh;min-height:420px;flex:none}.sm-side{border-right:0}.sm-list{max-height:none;overflow:visible}.sm-card{right:10px;left:10px;bottom:10px;width:auto;max-width:none}}
  @media(prefers-reduced-motion:reduce){.sm-pin *,.sm-card{animation:none!important;transition:none!important}}
  `;
  document.head.appendChild(st);

  /* ---------- 네이버 지도 ---------- */
  let loading = null;
  function loadNaver(){
    if (window.naver && naver.maps && naver.maps.Service) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((ok, no) => {
      const fail = () => { loading = null; no(new Error('네이버 지도를 불러오지 못했어요.')); };
      const s = document.createElement('script');
      s.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + NAVER_ID + '&submodules=geocoder';
      s.onload = () => { const t = Date.now(); (function wait(){ if (window.naver && naver.maps && naver.maps.Service) ok(); else if (Date.now() - t > 8000) (window.naver && naver.maps && naver.maps.Map ? ok() : fail()); else setTimeout(wait, 100); })(); };
      s.onerror = fail;
      document.head.appendChild(s);
    });
    return loading;
  }
  const LL = s => new naver.maps.LatLng(s.lat, s.lng);

  async function loadData(){
    const [a, b] = await Promise.all([SB.rpc('naver_hours_data'), SB.from('area_stores').select('store_id,lat,lng,addr')]);
    if (a.error) throw a.error;
    const pos = new Map((b.data || []).map(r => [r.store_id, r]));
    M.today = a.data.today;
    M.list = (a.data.stores || []).map(s => { const p = pos.get(s.id) || {}; return { ...s, lat: p.lat, lng: p.lng, addr2: p.addr || '' }; });
  }
  // 좌표가 없는 매장: 등록된 주소로 찾기 (정보 수정에서 주소만 넣으면 지도에 나타남)
  function findMissing(){
    if (!naver.maps.Service) return Promise.resolve();
    return Promise.all(M.list.filter(s => !s.lat && s.addr).map(s => new Promise(ok => {
      const t = setTimeout(ok, 5000);
      naver.maps.Service.geocode({ query: s.addr }, (st, res) => {
        clearTimeout(t);
        const r = st === naver.maps.Service.Status.OK && res.v2 && res.v2.addresses && res.v2.addresses[0];
        if (r) { s.lat = Number(r.y); s.lng = Number(r.x); }
        ok();
      });
    })));
  }

  /* ---------- 오늘 영업 ---------- */
  const dowOf = d => DOW[new Date(d + 'T00:00:00Z').getUTCDay()];
  function todayOf(s){
    if (s.skip) return ['un', '네이버 휴무 확인 제외'];
    const t = (s.days || []).find(x => x.day === M.today);
    if (t) return ['no', '오늘 임시휴무'];
    if ((s.regular || []).includes(dowOf(M.today))) return ['no', '오늘 정기휴무'];
    if (s.err || !s.checked || Date.now() - new Date(s.checked).getTime() > 864e5) return ['un', '오늘 휴무 확인 안 됨'];
    return ['', '오늘 영업하는 날'];
  }
  function hoursOf(s){
    const b = (s.hours || [])[0]; if (!b || !Array.isArray(b.businessHours)) return '';
    const d = dowOf(M.today);
    const x = b.businessHours.find(v => { const k = String(v.day).replace(/\(.*\)/, ''); return k === d || k === '매일'; });
    if (!x) return '';
    return x.businessHours ? `${x.businessHours.start}~${x.businessHours.end}` + ((x.breakHours || []).length ? `<br>브레이크 ${x.breakHours.map(v => h(v.start + '~' + v.end)).join(', ')}` : '') : h(x.description || '휴무');
  }
  const placeUrl = s => /^https:\/\//.test(s.place_url || '') ? s.place_url : s.place_id ? (innerWidth > 760 ? `https://map.naver.com/p/entry/place/${encodeURIComponent(s.place_id)}` : `https://m.place.naver.com/restaurant/${encodeURIComponent(s.place_id)}/home`) : '';

  /* ---------- 목록 ---------- */
  const shown = () => M.list.filter(s => (!M.kind || kindOf(s) === M.kind) && (!M.q || (s.name + ' ' + (s.addr || '')).includes(M.q)));
  function drawList(){
    const box = $('sm-list'); if (!box) return;
    const g = new Map(); shown().forEach(s => { const a = areaOf(s); g.has(a) ? g.get(a).push(s) : g.set(a, [s]); });
    const ord = [...AREAS.map(a => a[0]), '위치 미등록'];
    box.innerHTML = [...g].sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0])).map(([a, l]) => `<h4>${a} ${l.length}</h4>` + l.map(s => {
      const off = todayOf(s)[0] === 'no';
      return `<button class="sm-it ${M.sel === s.id ? 'on' : ''}" data-id="${s.id}" style="--c:${KIND[kindOf(s)][1]}"><span class="ico">${BOWL}</span><b>${h(s.name)}</b>${off ? '<em>오늘 휴무</em>' : !s.lat ? '<em>위치 없음</em>' : ''}</button>`;
    }).join('')).join('') || '<div class="bi-empty">찾는 매장이 없어요.</div>';
    document.querySelectorAll('.sm-f button').forEach(b => { b.classList.toggle('on', b.dataset.k === M.kind); b.setAttribute('aria-pressed', b.dataset.k === M.kind); });
  }

  /* ---------- 핀 · 지역 묶음 ---------- */
  const pinHtml = (s, big) => `<div class="sm-pin ${big ? 'big' : ''}" style="--c:${KIND[kindOf(s)][1]}">${big ? '<span class="r"></span><span class="r r2"></span>' : ''}<div class="w"><div class="p">${BOWL}</div></div><span class="t">${h(s.name)}</span></div>`;
  const icon = html => ({ content: html, anchor: new naver.maps.Point(0, 0) });
  function drawPins(){
    [...M.pins.values(), ...M.bubbles].forEach(m => m.setMap(null)); M.pins.clear(); M.bubbles = [];
    const g = new Map();
    shown().filter(s => s.lat).forEach(s => {
      const m = new naver.maps.Marker({ position: LL(s), icon: icon(pinHtml(s)), title: s.name });
      naver.maps.Event.addListener(m, 'click', () => pick(s.id));
      M.pins.set(s.id, m);
      const a = areaOf(s); g.has(a) ? g.get(a).push(s) : g.set(a, [s]);
    });
    g.forEach((l, a) => {
      const c = l.some(s => kindOf(s) === 'own') ? '#c62429' : l.every(s => kindOf(s) === 'dlv') ? KIND.dlv[1] : KIND.fc[1];
      const m = new naver.maps.Marker({ position: new naver.maps.LatLng(l.reduce((t, s) => t + s.lat, 0) / l.length, l.reduce((t, s) => t + s.lng, 0) / l.length), icon: icon(`<div class="sm-bub" style="--c:${c}"><b>${l.length}</b>${a}</div>`), title: `${a} ${l.length}곳` });
      naver.maps.Event.addListener(m, 'click', () => { if (l.length === 1) return pick(l[0].id); clear(); M.seq++; fit(l, 14); });
      M.bubbles.push(m);
    });
    sync();
  }
  function sync(){
    if (!M.map) return;
    const near = M.map.getZoom() >= 9;
    M.pins.forEach((m, id) => { const on = near && !(M.drop && M.sel === id); if (!!m.getMap() !== on) m.setMap(on ? M.map : null); });
    M.bubbles.forEach(m => { if (!!m.getMap() === near) m.setMap(near ? null : M.map); });
  }
  function fit(l, max){
    const b = new naver.maps.LatLngBounds(LL(l[0]), LL(l[0])); l.forEach(s => b.extend(LL(s)));
    M.map.fitBounds(b, { top: 90, right: 60, bottom: 60, left: 60, maxZoom: max || 14 });
  }
  function clear(){
    M.sel = 0; if (M.drop) { M.drop.setMap(null); M.drop = null; }
    $('sm-card') && $('sm-card').classList.remove('on');
    drawList(); sync();
  }
  function home(){ clear(); M.seq++; const l = M.list.filter(s => s.lat); if (l.length) fit(l, 8); }

  /* ---------- 날아가서 꽂기 ---------- */
  const wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
  async function pick(id){
    const s = M.list.find(x => x.id === id); if (!s) return;
    clear(); M.sel = id; drawList();
    const me = ++M.seq, live = () => me === M.seq && M.map && $('sm-map');
    if (innerWidth <= 760) $('sm-stage').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
    if (!s.lat) { card(s); return; }
    if (!M.map) return card(s);
    const from = M.map.getCenter(), z0 = M.map.getZoom(), Z = 16;
    const far = Math.hypot((s.lat - from.lat()) * 111, (s.lng - from.lng()) * 89); // km
    // 카드에 가리지 않게 핀을 조금 위에 두기
    const px = 156543.03 * Math.cos(s.lat * Math.PI / 180) / Math.pow(2, Z), narrow = innerWidth <= 760, up = Math.max(0, $('sm-stage').clientHeight / 2 - 100);
    const to = new naver.maps.LatLng(s.lat - (narrow ? up : 0) * px / 111320, s.lng + (narrow ? 0 : 90) * px / 89000);
    if (calm()) { M.map.setCenter(to); M.map.setZoom(Z); }
    else {
      if (far > 4 && z0 > 9) { // 멀면 한 번 쑥 빠졌다가
        const out = Math.max(7, Math.min(z0, Math.round(14 - Math.log2(far))));
        M.map.morph(new naver.maps.LatLng((s.lat + from.lat()) / 2, (s.lng + from.lng()) / 2), out, { duration: 550, easing: 'easeOutCubic' });
        await wait(600); if (!live()) return;
      }
      M.map.morph(to, Z, { duration: 900, easing: 'easeOutCubic' });
      await wait(980); if (!live()) return;
    }
    M.drop = new naver.maps.Marker({ map: M.map, position: LL(s), icon: icon(pinHtml(s, true)), zIndex: 999, title: s.name });
    sync();
    await wait(520); if (!live()) return;
    card(s);
  }

  function card(s){
    const el = $('sm-card'); if (!el) return;
    const k = KIND[kindOf(s)], t = todayOf(s), pu = placeUrl(s), hr = hoursOf(s);
    const tel = s.store_phone || '', ph = s.phone || '', fmt = v => h(window.mmTel ? mmTel(v) : v), no = v => String(v).replace(/[^0-9]/g, '');
    const row = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '';
    el.style.setProperty('--c', k[1]);
    el.innerHTML = `<div class="sm-hd"><span class="ico">${BOWL}</span><div><strong>${h(s.name)}</strong><small>${k[0]} 매장 · ${areaOf(s)}</small></div><button class="x" aria-label="닫기">×</button></div>
      <div class="sm-bd"><span class="sm-now ${t[0]}">${t[1]}</span><dl>
        ${row('영업시간', hr)}${row('정기휴무', s.skip ? '' : (s.regular || []).length ? (s.regular || []).map(h).join(', ') + '요일' : '등록 없음')}
        ${row('매장 전화', tel && `<a href="tel:${no(tel)}">${fmt(tel)}</a>`)}
        ${row('점주', [h(s.owner), ph && `<a href="tel:${no(ph)}">${fmt(ph)}</a>`].filter(Boolean).join(' · '))}
        ${row('주소', h(s.addr || s.addr2) || '아직 등록 안 됨')}</dl>
        ${!s.lat ? '<p style="margin:-4px 0 14px;color:#a01b21;line-height:1.6">주소를 등록하면 지도에 나타나요.</p>' : ''}
        ${pu ? `<a class="sm-nv" href="${h(pu)}" target="_blank" rel="noopener"><i>N</i>네이버 플레이스 보기</a>` : '<span class="sm-nv none">네이버 플레이스 없는 매장</span>'}
        <button class="sm-more">매장 정보 전체 보기 · 수정</button></div>`;
    el.querySelector('.x').onclick = () => el.classList.remove('on');
    el.querySelector('.sm-more').onclick = () => { try { nhStore(s.id); } catch (e) { toast('휴무 정보를 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.'); } };
    el.classList.add('on');
  }

  /* ---------- 화면 ---------- */
  async function openMap(){
    const box = $('sm-box'); if (!box) return;
    if (M.map) { try { M.map.destroy(); } catch (e) {} }
    Object.assign(M, { map: null, sel: 0, kind: '', q: '', bubbles: [], drop: null }); M.pins.clear(); const me = ++M.seq;
    box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 지도를 불러오는 중...</div>';
    try { await loadData(); } catch (e) { console.warn('매장 지도 자료 실패', e); if ($('sm-box') === box) box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 정보를 불러오지 못했어요. 새로고침해 주세요.</div>'; return; }
    if ($('sm-box') !== box || me !== M.seq) return;
    const off = M.list.filter(s => todayOf(s)[0] === 'no').length, n = k => M.list.filter(s => kindOf(s) === k).length;
    box.innerHTML = `<div class="sm-side"><div class="sm-top"><span class="off">오늘 휴무 ${off}곳</span><p>영업 중인 매장</p><b>${M.list.length}</b>곳</div>
        <div class="sm-f"><button data-k="">전체</button>${Object.entries(KIND).map(([k, v]) => `<button data-k="${k}" style="--c:${v[1]}"><i></i>${v[0]} ${n(k)}</button>`).join('')}</div>
        <input class="sm-q" id="sm-q" type="search" placeholder="매장 이름·지역 찾기" aria-label="매장 찾기"><div class="sm-list" id="sm-list"></div></div>
      <div class="sm-stage" id="sm-stage"><div class="sm-map" id="sm-map"><div class="sm-msg">지도를 불러오는 중...</div></div><button class="sm-all">전국 보기</button><div class="sm-card" id="sm-card" aria-live="polite"></div></div>`;
    drawList();
    $('sm-list').onclick = e => { const b = e.target.closest('.sm-it'); if (b) pick(Number(b.dataset.id)); };
    const again = () => { M.seq++; clear(); if (M.map) drawPins(); };
    box.querySelector('.sm-f').onclick = e => { const b = e.target.closest('button'); if (b) { M.kind = b.dataset.k; again(); if (M.map) home(); } };
    $('sm-q').oninput = e => { M.q = e.target.value.trim(); again(); };
    box.querySelector('.sm-all').onclick = () => M.map && home();
    try {
      await loadNaver(); await findMissing();
      if ($('sm-box') !== box) return;
      const el = $('sm-map'); el.innerHTML = '';
      M.map = new naver.maps.Map(el, { center: new naver.maps.LatLng(36.4, 127.7), zoom: 7, minZoom: 6, scaleControl: false, mapDataControl: false, zoomControl: true, zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT, style: naver.maps.ZoomControlStyle.SMALL } });
      naver.maps.Event.addListener(M.map, 'zoom_changed', sync);
      drawList(); drawPins(); home();
    } catch (e) {
      console.warn('매장 지도 실패', e);
      if ($('sm-map')) $('sm-map').innerHTML = '<div class="sm-msg">지도를 불러오지 못했어요.<br>새로고침해도 같으면 알려 주세요. 매장을 누르면 정보는 볼 수 있어요.</div>';
    }
  }
  function setView(v){
    M.view = v; const main = $('main'); if (!main) return;
    main.classList.toggle('sm-on', v === 'map');
    document.querySelectorAll('.sm-tabs button').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (v === 'map') openMap(); else M.seq++;
  }
  window.smView = setView;

  const goSm = go;
  go = function(p, t){
    const r = goSm.apply(this, arguments);
    const main = $('main'); if (main) main.classList.remove('sm-on');
    if (p === PAGE && can() && $('nh-status')) {
      $('nh-status').insertAdjacentHTML('beforebegin', `<div class="sm-tabs" role="group" aria-label="보기 방식"><button data-v="week" onclick="smView('week')">휴무표</button><button data-v="map" onclick="smView('map')">매장 지도</button></div><section class="card" id="sm-box"></section>`);
      setView('week');
    }
    return r;
  };
})();
