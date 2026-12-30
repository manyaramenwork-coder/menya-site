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
  #main.sm-on{overflow-anchor:none}
  #main:not(.sm-on) #sm-box{display:none}
  #sm-box{position:relative;display:grid;grid-template-columns:300px minmax(0,1fr);height:max(620px,calc(100vh - 150px));padding:0!important;overflow:hidden;border-radius:14px}
  .sm-side{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line);background:#fff}
  .sm-find{display:flex;align-items:center;gap:9px;margin:16px 16px 12px;border:2px solid var(--brand);border-radius:8px;padding:0 12px}
  .sm-find svg{width:18px;height:18px;flex:none;color:var(--brand)}
  .sm-q{border:0;background:none;outline:none;flex:1;min-width:0;padding:11px 0;font-size:15px;font-weight:600;color:#1e2320}
  .sm-q::placeholder{font-weight:400;color:#7b8078}
  .sm-f{display:flex;gap:6px;padding:0 16px 14px;flex-wrap:wrap;border-bottom:1px solid #eceee9}
  .sm-f button{border:1px solid #dcdfd9;background:#fff;border-radius:999px;padding:6px 11px;font-size:13px;color:#3d433b;cursor:pointer;display:inline-flex;align-items:center;gap:5px}
  .sm-f button.on{background:#262b28;border-color:#262b28;color:#fff}
  .sm-f i{width:8px;height:8px;border-radius:50%;background:var(--c)}
  .sm-list{overflow-y:auto;flex:1;min-height:0}
  .sm-it{width:100%;border:0;border-bottom:1px solid #eceee9;background:none;text-align:left;display:flex;gap:12px;padding:15px 16px;cursor:pointer;font-size:13px;line-height:1.55;color:#3d433b}
  .sm-it:hover{background:#f8f9f6}.sm-it.on{background:#fdf1ee}
  .sm-it>span{flex:1;min-width:0}
  .sm-it b{font-size:16px;font-weight:700;color:var(--c);margin-right:5px}
  .sm-it small{font-size:12px;color:#737a70}
  .sm-it p{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sm-it .th,.sm-ph{background-size:cover;background-position:center;background-color:#eee}
  .sm-it .th{width:64px;height:64px;border-radius:10px;flex:none;align-self:center}
  .sm-ok{font-weight:700;color:#1d2420}.sm-no{font-weight:700;color:#c62429}
  .sm-stage{position:relative;min-width:0;background:#e9f0e3;overflow:hidden}
  .sm-map{position:relative;width:100%;height:100%}
  .sm-all{position:absolute;right:58px;top:10px;z-index:5;border:0;border-radius:999px;background:#fff;color:#2d3726;font-size:13px;font-weight:600;padding:10px 16px;box-shadow:0 2px 10px #0003;cursor:pointer}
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
  .sm-pin.big .w{position:absolute;left:0;top:0;transform-origin:0 0;animation:smDrop .95s ease-in-out}
  .sm-pin.big .t{animation:smPop .25s .45s backwards}
  .sm-pin .r{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:4px solid var(--c);opacity:0;animation:smRing .8s .32s ease-out}
  .sm-pin .r2{animation-delay:.48s}
  @keyframes smDrop{0%{transform:translateY(-420px)}38%{transform:translateY(0) scale(1.25,.7)}54%{transform:translateY(-34px) scale(.92,1.1)}68%{transform:translateY(0) scale(1.14,.84)}80%{transform:translateY(-11px) scale(.97,1.04)}90%{transform:translateY(0) scale(1.05,.94)}100%{transform:none}}
  @keyframes smRing{0%{transform:scale(.2);opacity:.9}100%{transform:scale(2.1);opacity:0}}
  @keyframes smPop{0%{opacity:0}100%{opacity:1}}
  .sm-card{position:absolute;left:312px;top:12px;bottom:12px;width:340px;z-index:6;background:#fff;border-radius:12px;box-shadow:0 2px 14px #0000003d;overflow-y:auto;transform:translateX(-28px);opacity:0;visibility:hidden;transition:transform .3s cubic-bezier(.2,.9,.3,1),opacity .2s,visibility .3s;color:#1e2320}
  .sm-card.on{transform:none;opacity:1;visibility:visible}
  .sm-nar .sm-card{left:12px}
  .sm-hd{padding:16px 16px 14px;position:relative}
  .sm-hd .x{position:absolute;right:10px;top:8px;border:0;background:none;color:#1e2320;font-size:30px;line-height:1;cursor:pointer;padding:4px 8px;font-weight:300}
  .sm-tag{display:inline-block;background:var(--c);color:#fff;border-radius:999px;font-size:12px;font-weight:600;padding:3px 10px}
  .sm-hd strong{display:block;font-size:21px;font-weight:700;line-height:1.35;margin:9px 0 3px;letter-spacing:-.4px}
  .sm-hd p{margin:0;font-size:14px;line-height:1.65;color:#3d433b}
  .sm-phs{display:grid;grid-template-columns:3fr 2fr;gap:6px;padding:0 16px}
  .sm-ph{height:176px}.sm-ph:first-child{border-radius:12px 0 0 12px}.sm-ph:last-child{border-radius:0 12px 12px 0}
  .sm-ph{position:relative}
  .sm-up{position:absolute;left:8px;bottom:8px;border:0;border-radius:999px;background:#fff;color:#1e2320;font-size:12px;font-weight:600;padding:8px 12px;cursor:pointer;box-shadow:0 1px 6px #0004}
  .sm-up.del{left:auto;right:8px}.sm-up.busy{opacity:.5;pointer-events:none}
  .sm-up input{position:absolute;opacity:0;width:1px;height:1px}.sm-up:focus-within{outline:2px solid #1b63c6;outline-offset:2px}
  .sm-act{display:flex;gap:7px;padding:14px 16px 6px;overflow-x:auto}
  .sm-act>*{flex:none;border:0;border-radius:999px;background:#fbeae6;color:#a01b21;font-size:14px;font-weight:600;padding:10px 15px;text-decoration:none;cursor:pointer;white-space:nowrap}
  .sm-act .pl{background:#03a94d;color:#fff}.sm-act .pl:hover{background:#028f41}
  .sm-tb{display:flex;padding:0 8px;border-bottom:1px solid #e2e5df}
  .sm-tb button{border:0;background:none;padding:13px 0 11px;margin:0 12px;font-size:15px;color:#6b7268;cursor:pointer;border-bottom:2px solid transparent}
  .sm-tb button.on{color:#1e2320;font-weight:700;border-color:#1e2320}
  .sm-bd{padding:6px 16px 20px;font-size:14px;line-height:1.6}
  .sm-r{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #f0f2ed}
  .sm-r:last-child{border:0}
  .sm-r>span{flex:none;width:64px;color:#737a70}.sm-r>div{min-width:0;flex:1}.sm-r a{color:#a01b21}
  .sm-r small{display:block;font-size:13px;color:#737a70}
  .sm-wk{display:grid;grid-template-columns:34px minmax(0,1fr);gap:9px 10px;padding:14px 0}
  .sm-wk .td{font-weight:700;color:#c62429}
  .sm-wk small{display:block;color:#737a70;font-size:13px}
  .sm-ed{display:block;width:100%;margin-top:14px;border:1px solid #d5d9d1;background:#fff;border-radius:10px;padding:12px;font-size:14px;color:#1e2320;cursor:pointer}
  .sm-tabs button:focus-visible,#sm-box button:focus-visible,#sm-box a:focus-visible{outline:2px solid #1b63c6;outline-offset:2px}
  @media(max-width:760px){#sm-box{display:flex;flex-direction:column;height:auto}.sm-stage{height:52vh;min-height:320px;flex:none;order:1}.sm-card,.sm-nar .sm-card{order:2;position:static;width:auto;box-shadow:none;border-radius:0;border-bottom:8px solid #f0f2ed;display:none}.sm-card.on{display:block}.sm-side{order:3;border-right:0}.sm-list{overflow:visible}}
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
    await signAll(M.list);
  }
  /* ---------- 외관사진 (비공개 저장소 store-photos · 본사만) ---------- */
  const BUCKET = 'store-photos';
  async function signAll(l){
    const need = l.filter(s => s.photo); if (!need.length) return;
    try {
      const { data, error } = await SB.storage.from(BUCKET).createSignedUrls(need.map(s => s.photo), 12 * 3600);
      if (error) throw error;
      need.forEach(s => { const x = (data || []).find(v => v.path === s.photo); s.photoUrl = x && x.signedUrl || ''; });
    } catch (e) { console.warn('매장 사진 불러오기 실패', e); }
  }
  function shrink(file){
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { URL.revokeObjectURL(url); b ? ok(b) : no(new Error('사진을 줄이지 못했어요.')); }, 'image/jpeg', 0.84);
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('이 파일은 열 수 없어요. JPG나 PNG 사진으로 올려 주세요.')); };
      img.src = url;
    });
  }
  async function setPhoto(s, file){
    let path = '';
    if (file) {
      const blob = await shrink(file), p = `${s.id}/${crypto.randomUUID()}.jpg`;
      const up = await SB.storage.from(BUCKET).upload(p, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      path = p;
    }
    const { data, error } = await SB.rpc('store_photo_set', { p_store: s.id, p_path: path || null });
    if (error) { if (path) SB.storage.from(BUCKET).remove([path]).then(() => {}, () => {}); throw error; }
    if (data && data.old) SB.storage.from(BUCKET).remove([data.old]).then(() => {}, () => {});
    s.photo = path; s.photoUrl = ''; await signAll([s]);
    drawList(); if (M.sel === s.id && $('sm-card') && $('sm-card').classList.contains('on')) card(s);
  }
  const bg = u => `background-image:url('${h(u)}')`;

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
  const dayRow = (s, d) => { const b = (s.hours || [])[0]; return b && Array.isArray(b.businessHours) ? b.businessHours.find(v => { const k = String(v.day).replace(/\(.*\)/, ''); return k === d || k === '매일'; }) : null; };
  const mins = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? m[1] * 60 + +m[2] : null; };
  // 지금 상태: [색, 상태, 덧붙임]
  function nowOf(s){
    const t = todayOf(s); if (t[0]) return ['no', t[1], ''].map((v, i) => i === 0 && t[0] === 'un' ? '' : v);
    const x = dayRow(s, dowOf(M.today)); if (!x) return ['ok', '오늘 영업', ''];
    if (!x.businessHours) return ['no', '오늘 휴무', ''];
    const k = new Date(Date.now() + 9 * 36e5), n = k.getUTCHours() * 60 + k.getUTCMinutes();
    const a = mins(x.businessHours.start), b0 = mins(x.businessHours.end); if (a === null || b0 === null) return ['ok', '오늘 영업', ''];
    const b = b0 <= a ? b0 + 1440 : b0;
    if (n < a) return ['', '영업 전', `${x.businessHours.start}에 영업 시작`];
    if (n >= b) return ['', '영업 종료', ''];
    const br = (x.breakHours || []).map(v => [mins(v.start), mins(v.end), v]).filter(v => v[0] !== null && v[1] !== null);
    const inB = br.find(v => n >= v[0] && n < v[1]); if (inB) return ['no', '브레이크타임', `${inB[2].end}에 영업 시작`];
    const nx = br.find(v => v[0] > n); if (nx) return ['ok', '영업 중', `${nx[2].start}에 브레이크타임`];
    const lo = (x.lastOrderTimes || [])[0]; if (lo && mins(lo.time) > n) return ['ok', '영업 중', `${lo.time}에 라스트오더`];
    return ['ok', '영업 중', `${x.businessHours.end}에 영업 종료`];
  }
  const nowHtml = s => { const n = nowOf(s); return `<span class="${n[0] ? 'sm-' + n[0] : ''}">${h(n[1])}</span>${n[2] ? ' · ' + h(n[2]) : ''}`; };
  const PIC = ['/bg_0.jpg', '/bg_1.jpg'];
  const nmOf = s => s.naver_name || s.name;
  const placeUrl = s => /^https:\/\//.test(s.place_url || '') ? s.place_url : s.place_id ? (innerWidth > 760 ? `https://map.naver.com/p/entry/place/${encodeURIComponent(s.place_id)}` : `https://m.place.naver.com/restaurant/${encodeURIComponent(s.place_id)}/home`) : '';

  /* ---------- 목록 ---------- */
  const shown = () => M.list.filter(s => (!M.kind || kindOf(s) === M.kind) && (!M.q || (s.name + ' ' + (s.addr || '')).includes(M.q)));
  function drawList(){
    const box = $('sm-list'); if (!box) return;
    const ord = [...AREAS.map(a => a[0]), '위치 미등록'], own = s => kindOf(s) === 'own' ? 0 : 1;
    box.innerHTML = shown().sort((a, b) => own(a) - own(b) || ord.indexOf(areaOf(a)) - ord.indexOf(areaOf(b))).map(s => `<button class="sm-it ${M.sel === s.id ? 'on' : ''}" data-id="${s.id}" style="--c:${KIND[kindOf(s)][1]}"><span><b>${h(s.name)}</b><small>${KIND[kindOf(s)][0]}</small><p>${nowHtml(s)}</p><p>${h(s.addr || s.addr2) || '주소 미등록'}</p></span><span class="th" style="flex:none;${bg(s.photoUrl || PIC[s.id % 2])}"></span></button>`).join('') || '<div class="bi-empty">찾는 매장이 없어요.</div>';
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
    if (innerWidth <= 760) $('sm-stage').scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    if (!s.lat) { card(s); return; }
    if (!M.map) return card(s);
    const from = M.map.getCenter(), z0 = M.map.getZoom(), Z = 16;
    const far = Math.hypot((s.lat - from.lat()) * 111, (s.lng - from.lng()) * 89); // km
    // 상세 패널에 가리지 않게 핀을 남은 지도 가운데에 두기
    const px = 156543.03 * Math.cos(s.lat * Math.PI / 180) / Math.pow(2, Z), narrow = innerWidth <= 760;
    const cover = narrow ? 0 : Math.max(0, $('sm-card').offsetLeft + $('sm-card').offsetWidth - $('sm-stage').offsetLeft);
    const to = new naver.maps.LatLng(s.lat, s.lng - cover / 2 * px / 89000);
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
    await wait(820); if (!live()) return;
    card(s);
  }

  function card(s){
    const el = $('sm-card'); if (!el) return;
    const k = KIND[kindOf(s)], pu = placeUrl(s), ad = s.addr || s.addr2, today = dowOf(M.today);
    const tel = s.store_phone || '', ph = s.phone || '', fmt = v => h(window.mmTel ? mmTel(v) : v), no = v => String(v).replace(/[^0-9]/g, '');
    const row = (a, b) => b ? `<div class="sm-r"><span>${a}</span><div>${b}</div></div>` : '';
    const line = x => { if (!x) return '등록 없음'; if (!x.businessHours) return h(x.description || '휴무');
      const br = (x.breakHours || []).map(v => `${v.start}~${v.end} 브레이크타임`), lo = (x.lastOrderTimes || []).map(v => `${v.time} 라스트오더`);
      return `${h(x.businessHours.start)}~${h(x.businessHours.end)}${br.concat(lo).map(v => `<small>${h(v)}</small>`).join('')}`; };
    const future = (s.days || []).filter(d => d.day >= M.today).map(d => `${+d.day.slice(5, 7)}/${+d.day.slice(8, 10)}(${dowOf(d.day)})`).join(', ');
    const rest = s.skip ? '네이버 확인 제외' : ((s.regular || []).length ? '매주 ' + s.regular.map(h).join(', ') + '요일' : '정기휴무 등록 없음') + (future ? `<small>임시휴무 ${future}</small>` : '');
    const x = dayRow(s, today), TABS = {
      '홈': () => row('주소', ad ? h(ad) : '아직 등록 안 됨<small>주소를 등록하면 지도에 나타나요.</small>') + row('영업시간', x ? line(x) : '') + row('휴무', rest) + row('전화', tel && `<a href="tel:${no(tel)}">${fmt(tel)}</a>`) + row('안내', h(s.free)),
      '영업시간': () => dayRow(s, today) || dayRow(s, '월') ? `<div class="sm-wk">${['월', '화', '수', '목', '금', '토', '일'].map(d => `<span class="${d === today ? 'td' : ''}">${d}</span><div class="${d === today ? 'td' : ''}">${line(dayRow(s, d))}</div>`).join('')}</div>` + row('휴무', rest) : '<div class="sm-r"><div>아직 모인 영업시간이 없어요.<small>네이버 플레이스에서 확인해 주세요.</small></div></div>' + row('휴무', rest),
      '점주·담당': () => row('점주', h(s.owner) || '미입력') + row('연락처', ph ? `<a href="tel:${no(ph)}">${fmt(ph)}</a> · <a href="sms:${no(ph)}">문자</a>` : '미입력') + row('담당 SV', h(s.sv)) + row('오픈일', h(s.open)) + '<button class="sm-ed">매장 정보 전체 보기 · 수정</button>' };
    el.style.setProperty('--c', k[1]);
    el.innerHTML = `<div class="sm-hd"><button class="x" aria-label="닫기">×</button><span class="sm-tag">${k[0]}</span><strong>${h(nmOf(s))}</strong><p>${nowHtml(s)}</p></div>
      <div class="sm-phs"><div class="sm-ph" style="${bg(s.photoUrl || PIC[0])}"><label class="sm-up">${s.photoUrl ? '사진 바꾸기' : '외관사진 올리기'}<input type="file" accept="image/*"></label>${s.photo ? '<button class="sm-up del">지우기</button>' : ''}</div><div class="sm-ph" style="${bg(PIC[s.photoUrl ? 0 : 1])}"></div></div>
      <div class="sm-act">${pu ? `<a class="pl" href="${h(pu)}" target="_blank" rel="noopener">네이버 플레이스</a>` : ''}${tel || ph ? `<a href="tel:${no(tel || ph)}">${tel ? '매장 전화' : '점주 전화'}</a>` : ''}${ad ? '<button class="cp">주소 복사</button>' : ''}</div>
      <div class="sm-tb" role="group" aria-label="매장 정보">${Object.keys(TABS).map(t => `<button data-t="${t}">${t}</button>`).join('')}</div><div class="sm-bd"></div>`;
    const tab = t => { el.querySelector('.sm-bd').innerHTML = TABS[t](); el.querySelectorAll('.sm-tb button').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-pressed', b.dataset.t === t); });
      const ed = el.querySelector('.sm-ed'); if (ed) ed.onclick = () => { try { nhStore(s.id); } catch (e) { toast('휴무 정보를 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.'); } }; };
    tab('홈');
    el.querySelector('.sm-tb').onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); };
    el.querySelector('.x').onclick = () => el.classList.remove('on');
    const busy = async (f, okMsg, box) => { box.classList.add('busy'); toast(f ? '사진을 올리는 중이에요.' : '사진을 지우는 중이에요.'); try { await setPhoto(s, f); toast(okMsg); } catch (e) { box.classList.remove('busy'); toast('저장하지 못했어요: ' + (e.message || e)); } };
    const up = el.querySelector('.sm-up input'); up.onchange = () => { const f = up.files && up.files[0]; up.value = ''; if (f) busy(f, `${s.name} 외관사진을 저장했어요.`, up.parentElement); };
    const dl = el.querySelector('.sm-up.del'); if (dl) dl.onclick = () => { if (confirm(`${s.name} 외관사진을 지울까요?`)) busy(null, '사진을 지웠어요.', dl); };
    const cp = el.querySelector('.cp'); if (cp) cp.onclick = () => navigator.clipboard.writeText(ad).then(() => toast('주소를 복사했어요.'), () => toast('복사하지 못했어요.'));
    el.scrollTop = 0; el.classList.add('on');
  }
  const narrowBox = () => { const b = $('sm-box'); if (b && b.clientWidth) b.classList.toggle('sm-nar', b.clientWidth < 960); };
  addEventListener('resize', narrowBox);

  /* ---------- 화면 ---------- */
  async function openMap(){
    const box = $('sm-box'); if (!box) return;
    if (M.map) { try { M.map.destroy(); } catch (e) {} }
    Object.assign(M, { map: null, sel: 0, kind: '', q: '', bubbles: [], drop: null }); M.pins.clear(); const me = ++M.seq;
    box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 지도를 불러오는 중...</div>';
    try { await loadData(); } catch (e) { console.warn('매장 지도 자료 실패', e); if ($('sm-box') === box) box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 정보를 불러오지 못했어요. 새로고침해 주세요.</div>'; return; }
    if ($('sm-box') !== box || me !== M.seq) return;
    const n = k => M.list.filter(s => kindOf(s) === k).length;
    box.innerHTML = `<div class="sm-side"><label class="sm-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg><input class="sm-q" id="sm-q" type="search" placeholder="매장 이름·지역 찾기" aria-label="매장 찾기"></label>
        <div class="sm-f"><button data-k="">전체 ${M.list.length}</button>${Object.entries(KIND).map(([k, v]) => `<button data-k="${k}" style="--c:${v[1]}"><i></i>${v[0]} ${n(k)}</button>`).join('')}</div><div class="sm-list" id="sm-list"></div></div>
      <div class="sm-stage" id="sm-stage"><div class="sm-map" id="sm-map"><div class="sm-msg">지도를 불러오는 중...</div></div><button class="sm-all">전국 보기</button></div><div class="sm-card" id="sm-card"></div>`;
    narrowBox();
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
