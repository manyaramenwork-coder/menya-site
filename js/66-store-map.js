/* ==========================================================
   가맹점 현황 · 매장 지도 (2026-12-30)
   - '가맹점 현황' 위에 [매장 지도 | 휴무표] 탭을 붙임 (33-franchise-status.js 는 그대로)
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

  // 지도 핀 그릇 그림: /pin-ramen.webp, 못 불러오면 66-pin-bowl.js 의 작은 그림
  const BOWL_BG = 'url(/pin-ramen.webp) center/100% 100%' + (window.SM_BOWL ? `,url(${window.SM_BOWL}) center/100% 100%` : '');

  /* ---------- 스타일 ---------- */
  const st = document.createElement('style');
  st.textContent = `
  .sm-tabs{display:flex;align-items:stretch;gap:26px;margin:0 0 16px;border-bottom:1px solid #dfe2da}
  .sm-tabs strong{display:flex;font-size:21px;font-weight:700;letter-spacing:-.5px;color:#1e2320;align-items:center;padding-right:26px;margin:6px 0 10px;border-right:1px solid #dfe2da}
  .sm-tabs button{border:0;background:none;padding:12px 2px 13px;color:#5f665b;font-size:16px;font-weight:600;cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-1px}
  .sm-tabs button.on{border-color:var(--brand);color:#b51d23}
  .sm-tabs em{display:none;margin-left:auto;align-self:center;font-style:normal;font-size:14px;color:#5f665b}.sm-tabs em b{color:#b51d23;font-size:16px}
  #main.sm-on .sm-tabs em{display:block}
  #main.sm-pg .page-hero{display:none}
  .sm-tabs button{white-space:nowrap}.sm-tabs button:focus-visible{outline:0;background:#e9ebe4;border-radius:7px 7px 0 0}
  .sm-tabs #nh-status{margin:0 0 0 auto;align-self:center;padding:0;background:none;border:0;box-shadow:none}
  .sm-tabs #nh-status .bi-empty{padding:0;font-size:12px}
  .sm-tabs #nh-status button{padding:7px 12px;font-size:12px;border:1px solid #d3d7ce;border-radius:8px;margin:0;color:#2d3726}
  #sm-warn .nh-warn{margin:0 0 16px}#main.sm-on #sm-warn{display:none}
  #main.sm-pg .pg-guide{margin:18px 0 0}
  #main.sm-on .page-hero,#main.sm-on .pg-guide,#main.sm-on #nh-status,#main.sm-on #nh-today,#main.sm-on #nh-week{display:none!important}
  #main.sm-on{overflow-anchor:none}
  #main:not(.sm-on) #sm-box{display:none}
  #sm-box{display:grid;grid-template-columns:312px minmax(0,1fr);gap:12px;height:max(620px,calc(100vh - 248px));padding:0!important;margin:0;background:none!important;border:0!important;box-shadow:none!important;border-radius:0;overflow:visible}
  #sm-box.sm-open:not(.sm-nar){grid-template-columns:312px minmax(0,1fr) 336px}
  .sm-side,.sm-card,.sm-stage{border:1px solid #e2e5dd;border-radius:14px;background:#fff;overflow:hidden;min-height:0}
  .sm-side{display:flex;flex-direction:column}
  .sm-side h2{font-size:18px;font-weight:700;margin:18px 18px 12px;color:#1e2320;letter-spacing:-.3px}
  .sm-find{display:flex;align-items:center;gap:9px;margin:0 16px 12px;border:1px solid #d3d7ce;border-radius:9px;padding:0 12px}
  .sm-find:focus-within{border-color:#1e2320}
  .sm-find svg{width:18px;height:18px;flex:none;color:#4d5349}
  .sm-q{border:0;background:none;outline:none;flex:1;min-width:0;padding:11px 0;font-size:14px;color:#1e2320}
  .sm-q::placeholder{color:#737a70}
  .sm-f{display:flex;gap:4px;padding:0 16px 14px;border-bottom:1px solid #eceee9;flex-wrap:wrap}
  .sm-f button{border:1px solid #dcdfd9;background:#fff;border-radius:999px;padding:6px 7px;font-size:12px;letter-spacing:-.3px;color:#3d433b;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
  .sm-f button.on{background:#262b28;border-color:#262b28;color:#fff}
  .sm-f i,.sm-dot{width:8px;height:8px;border-radius:50%;background:var(--c);flex:none;display:inline-block}
  .sm-list{overflow-y:auto;flex:1;min-height:0}
  .sm-it{position:relative;width:100%;border:0;border-bottom:1px solid #eceee9;background:none;text-align:left;display:flex;gap:12px;padding:14px 16px 14px 18px;cursor:pointer;font-size:13px;line-height:1.55;color:#4d5349}
  .sm-it:hover{background:#f8f9f6}.sm-it.on{background:#fdf0ee}
  .sm-it.on::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--brand)}
  .sm-it>span:first-child{flex:1;min-width:0}
  .sm-it b{font-size:17px;font-weight:700;color:#1e2320;margin-right:7px;letter-spacing:-.4px}
  .sm-it p{margin:2px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sm-tag{display:inline-block;border:1px solid;border-radius:999px;font-size:11px;font-weight:600;padding:1px 8px;vertical-align:2px;color:var(--c);background:#fff}
  .sm-it .th{width:84px;height:64px;border-radius:9px;flex:none;align-self:center}
  .sm-it .th,.sm-ph{background-size:cover;background-position:center;background-color:#eee}
  .sm-st{display:inline-flex;align-items:center;gap:6px;color:#1e2320}.sm-st b{font-size:inherit;margin:0;letter-spacing:0;color:inherit;font-weight:700}
  .sm-st.ok{--c:#2c8a45}.sm-st.no{--c:#c62429;color:#a01b21}.sm-st.un{--c:#a3a99d;color:#5f665b}
  .sm-stage{position:relative;min-width:0;background:#e9f0e3}
  .sm-map{position:relative;width:100%;height:100%}
  .sm-all{position:absolute;right:58px;top:10px;z-index:5;border:0;border-radius:999px;background:#fff;color:#2d3726;font-size:13px;font-weight:600;padding:10px 16px;box-shadow:0 2px 10px #0003;cursor:pointer}
  .sm-msg{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font-size:13px;color:#5d6656;line-height:1.7;padding:20px}
  .sm-bub{--c:#c62429;transform:translate(-50%,-50%);display:flex;align-items:center;gap:7px;background:var(--c);color:#fff;border:3px solid #fff;border-radius:999px;padding:6px 13px 6px 7px;box-shadow:0 3px 12px #0004;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}
  .sm-bub b{background:#fff;color:var(--c);border-radius:999px;min-width:24px;height:24px;display:grid;place-items:center;font-size:13px}
  .sm-pin{position:absolute;left:0;top:0;cursor:pointer}
  .sm-pin .p{position:absolute;left:-23px;top:-53px;width:46px;height:46px;border-radius:50%;background:${BOWL_BG};box-shadow:0 0 0 2.5px var(--c);filter:drop-shadow(0 2px 3px #0005)}
  .sm-pin .o{position:absolute;left:-7px;top:-7px;width:14px;height:14px;box-sizing:border-box;border-radius:50%;background:var(--c);border:2.5px solid #fff;box-shadow:0 1px 4px #0006}
  .sm-pin .t{position:absolute;top:11px;left:0;transform:translateX(-50%);background:#fff;color:#2d3726;font-size:12px;font-weight:600;border-radius:999px;padding:3px 9px;white-space:nowrap;box-shadow:0 1px 5px #0003}
  .sm-pin.big .p{left:-46px;top:-102px;width:92px;height:92px;box-shadow:0 0 0 3.5px var(--c);filter:drop-shadow(0 4px 6px #0006)}
  .sm-pin.big .o{left:-10px;top:-10px;width:20px;height:20px;border-width:3.5px}
  .sm-pin.big .t{top:15px;background:var(--c);color:#fff;font-size:14px;padding:5px 13px}
  .sm-pin.big .w{position:absolute;left:0;top:0;transform-origin:0 -10px}
  .sm-pin.big.drop .w{animation:smDrop .95s ease-in-out}
  .sm-pin.big.hop .w{animation:smHop .72s ease-in-out}
  .sm-pin.big.drop .t{animation:smPop .25s .45s backwards}
  .sm-pin .r{position:absolute;left:-30px;top:-30px;width:60px;height:60px;border-radius:50%;border:4px solid var(--c);opacity:0;animation:smRing .8s .32s ease-out}
  .sm-pin .r2{animation-delay:.48s}
  @keyframes smDrop{0%{transform:translateY(-420px)}38%{transform:translateY(0) scale(1.25,.7)}54%{transform:translateY(-34px) scale(.92,1.1)}68%{transform:translateY(0) scale(1.14,.84)}80%{transform:translateY(-11px) scale(.97,1.04)}90%{transform:translateY(0) scale(1.05,.94)}100%{transform:none}}
  @keyframes smHop{0%{transform:scale(.5)}14%{transform:scale(.64,.42)}42%{transform:translateY(-30px) scale(.96,1.06)}64%{transform:translateY(0) scale(1.13,.85)}82%{transform:translateY(-8px) scale(.98,1.03)}100%{transform:none}}
  @keyframes smRing{0%{transform:scale(.2);opacity:.9}100%{transform:scale(2.1);opacity:0}}
  @keyframes smPop{0%{opacity:0}100%{opacity:1}}
  .sm-card{display:none;overflow-y:auto;color:#1e2320;padding:18px 18px 20px;position:relative}
  .sm-open .sm-card{display:block;animation:smIn .28s ease-out}
  .sm-nar.sm-open .sm-side{display:none}.sm-nar .sm-card{order:-1}
  @keyframes smIn{0%{opacity:0;transform:translateX(18px)}100%{opacity:1;transform:none}}
  .sm-card .x{position:absolute;right:12px;top:10px;border:0;background:none;color:#1e2320;font-size:32px;font-weight:300;line-height:1;cursor:pointer;padding:4px 8px}
  .sm-card .sm-tag{font-size:12px;padding:4px 11px;vertical-align:0}
  .sm-card strong{display:block;font-size:26px;font-weight:700;letter-spacing:-.8px;line-height:1.25;margin:11px 0 2px}
  .sm-card .ar{font-size:14px;color:#5f665b}
  .sm-now{display:flex;width:fit-content;margin:11px 0 14px;border-radius:999px;padding:6px 13px;font-size:14px;background:#f1f3ee}
  .sm-now.ok{background:#e4f3e7;color:#1c5c30}.sm-now.no{background:#fdebe8}
  .sm-ph{height:170px;border-radius:12px}
  .sm-full{display:block;position:relative;width:100%;border:0;padding:0;border-radius:12px;overflow:hidden;background:#eceee8;cursor:zoom-in;min-height:120px}
  .sm-full img{display:block;width:100%;height:auto;max-height:340px;object-fit:contain}
  .sm-full span{position:absolute;right:9px;bottom:9px;background:#1e2320cc;color:#fff;border-radius:999px;font-size:12px;font-weight:600;padding:5px 11px}
  .sm-big{border:0;padding:0;background:none;max-width:94vw;max-height:94vh;overflow:visible}
  .sm-big::backdrop{background:#0d100ee0}
  .sm-big img{display:block;max-width:94vw;max-height:88vh;border-radius:10px;cursor:zoom-out}
  .sm-big p{margin:10px 2px 0;color:#fff;font-size:14px;font-weight:600;text-align:center}
  .sm-big button{position:absolute;right:10px;top:10px;width:42px;height:42px;border:0;border-radius:50%;background:#1e2320cc;color:#fff;font-size:26px;line-height:1;cursor:pointer}
  .sm-pb{display:flex;justify-content:center;gap:7px;margin:10px 0 8px}
  .sm-up{display:inline-flex;align-items:center;gap:7px;border:1px solid #d3d7ce;border-radius:9px;background:#fff;color:#1e2320;font-size:13px;font-weight:600;padding:9px 15px;cursor:pointer;position:relative}
  .sm-up svg{width:16px;height:16px}.sm-up:hover,.sm-ed:hover{background:#f6f7f3}
  .sm-up.busy{opacity:.5;pointer-events:none}
  .sm-up input{position:absolute;opacity:0;width:1px;height:1px}.sm-up:focus-within{outline:2px solid #1b63c6;outline-offset:2px}
  .sm-card dl{display:grid;grid-template-columns:86px minmax(0,1fr);margin:0 0 4px;font-size:14px;line-height:1.5}
  .sm-card dt,.sm-card dd{margin:0;padding:9px 2px;border-bottom:1px solid #eceee9}.sm-card dt{color:#5f665b}
  .sm-card dd a{color:inherit}.sm-card dd small{display:block;font-size:13px;color:#5f665b}
  .sm-nv{display:flex;align-items:center;justify-content:center;gap:9px;background:#03a94d;color:#fff;border-radius:10px;padding:13px;font-weight:700;font-size:15px;text-decoration:none}
  .sm-nv:hover{background:#028f41}
  .sm-nv i{font-style:normal;background:#fff;color:#03a94d;border-radius:5px;width:21px;height:21px;display:grid;place-items:center;font-size:14px;font-weight:800}
  .sm-nv.none{background:#f1f3ee;color:#5f665b;font-weight:500;font-size:14px}
  .sm-ft{position:sticky;bottom:-20px;background:#fff;margin:0 -18px -20px;padding:12px 18px 18px;border-top:1px solid #eceee9}
  .sm-ed{display:block;width:100%;margin-top:8px;border:1px solid #c9cec3;background:#fff;border-radius:10px;padding:11px;font-size:14px;font-weight:600;color:#1e2320;cursor:pointer}
  #sm-box button:focus-visible,#sm-box a:focus-visible{outline:2px solid #1b63c6;outline-offset:2px}
  @media(max-width:760px){.sm-tabs{gap:0 18px;flex-wrap:wrap}.sm-tabs #nh-status{margin:0;flex:0 0 100%;order:9;padding:10px 0;border-top:1px solid #dfe2da}.sm-tabs strong{font-size:18px;padding-right:16px}.sm-tabs button{font-size:15px}#main.sm-on .sm-tabs em{display:none}#sm-box{display:flex;flex-direction:column;height:auto}.sm-stage{height:52vh;min-height:320px;flex:none;order:1}.sm-card,.sm-nar .sm-card{order:2;overflow:visible}.sm-ft{position:static;border:0;margin:8px 0 0;padding:0}.sm-side,.sm-nar.sm-open .sm-side{display:flex;order:3}.sm-list{overflow:visible}}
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
      s.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + NAVER_ID + '&submodules=geocoder,gl'; window.__nvGL = true;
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
    drawList(); if (M.sel === s.id && $('sm-card') && $('sm-box').classList.contains('sm-open')) card(s);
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
  const stHtml = (s, short) => { const n = nowOf(s); return `<span class="sm-st ${n[0] || 'un'}"><i class="sm-dot"></i><span><b>${h(n[1])}</b>${n[2] && !short ? ' · ' + h(n[2]) : ''}</span></span>`; };
  const PIC = ['/bg_0.jpg', '/bg_1.jpg'];

  const placeUrl = s => /^https:\/\//.test(s.place_url || '') ? s.place_url : s.place_id ? (innerWidth > 760 ? `https://map.naver.com/p/entry/place/${encodeURIComponent(s.place_id)}` : `https://m.place.naver.com/restaurant/${encodeURIComponent(s.place_id)}/home`) : '';

  /* ---------- 목록 ---------- */
  const shown = () => M.list.filter(s => (!M.kind || kindOf(s) === M.kind) && (!M.q || (s.name + ' ' + (s.addr || '')).includes(M.q)));
  function drawList(){
    const box = $('sm-list'); if (!box) return;
    const ord = [...AREAS.map(a => a[0]), '위치 미등록'], own = s => kindOf(s) === 'own' ? 0 : 1;
    box.innerHTML = shown().sort((a, b) => own(a) - own(b) || ord.indexOf(areaOf(a)) - ord.indexOf(areaOf(b))).map(s => `<button class="sm-it ${M.sel === s.id ? 'on' : ''}" data-id="${s.id}"><span><b>${h(s.name)}</b><span class="sm-tag" style="--c:${KIND[kindOf(s)][1]}">${KIND[kindOf(s)][0]}</span><p>${stHtml(s, 1)}</p><p>${h(s.addr || s.addr2) || '주소 미등록'}</p></span><span class="th" style="${bg(s.photoUrl || PIC[s.id % 2])}"></span></button>`).join('') || '<div class="bi-empty">찾는 매장이 없어요.</div>';
    document.querySelectorAll('.sm-f button').forEach(b => { b.classList.toggle('on', b.dataset.k === M.kind); b.setAttribute('aria-pressed', b.dataset.k === M.kind); });
  }

  /* ---------- 핀 · 지역 묶음 ---------- */
  const pinHtml = (s, big) => `<div class="sm-pin ${big ? 'big ' + big : ''}" style="--c:${KIND[kindOf(s)][1]}">${big ? '<span class="r"></span><span class="r r2"></span>' : ''}<span class="o"></span><div class="w"><div class="p"></div></div><span class="t">${h(s.name)}</span></div>`;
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
      naver.maps.Event.addListener(m, 'click', () => { if (l.length === 1) return pick(l[0].id); M.seq++; clear(); panel(false); fit(l, 14); });
      M.bubbles.push(m);
    });
    sync();
  }
  function sync(){
    if (!M.map) return;
    const near = M.map.getZoom() >= lv(9);
    M.pins.forEach((m, id) => { const on = near && M.sel !== id; if (!!m.getMap() !== on) m.setMap(on ? M.map : null); });
    M.bubbles.forEach(m => { if (!!m.getMap() === near) m.setMap(near ? null : M.map); });
  }
  /* 부드럽게 날아가기: 벡터 지도(gl)는 확대를 소수점으로 바꿀 수 있어, 화면마다 직접 움직여 먼 곳도 끊기지 않게 함.
     한 화면이 늦게 그려지면 그만큼 천천히 가고(건너뛰지 않음), 손으로 지도를 잡으면 멈춤 */
  const mx = (la, ln) => [(ln + 180) / 360, (1 - Math.log(Math.tan(la * Math.PI / 180) + 1 / Math.cos(la * Math.PI / 180)) / Math.PI) / 2];
  const unmx = (x, y) => new naver.maps.LatLng(Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI, x * 360 - 180);
  // 벡터 지도는 같은 숫자라도 한 단계 더 가깝게 보여서 맞춰 줌
  const TS = () => M.gl ? 512 : 256, lv = z => M.gl ? z - 1 : z;
  const jump = (c, z) => { M.map.setZoom(z, false); M.map.setCenter(c); };
  function fly(c1, z1){
    const map = M.map, me = M.seq, c0 = map.getCenter(), z0 = map.getZoom();
    if (calm()) { jump(c1, z1); return Promise.resolve(); }
    if (!M.gl) {
      const far = Math.hypot((c1.lat() - c0.lat()) * 111, (c1.lng() - c0.lng()) * 89);
      if (far > 4 && z0 > 9 && z1 > 9) {
        map.morph(new naver.maps.LatLng((c1.lat() + c0.lat()) / 2, (c1.lng() + c0.lng()) / 2), Math.max(7, Math.min(Math.round(z0), Math.round(14 - Math.log2(far)))), { duration: 550 });
        return wait(600).then(() => { if (me !== M.seq) return; map.morph(c1, Math.round(z1), { duration: 900 }); return wait(980); });
      }
      map.morph(c1, Math.round(z1), { duration: 900 }); return wait(980);
    }
    const W = Math.max(300, $('sm-stage').clientWidth), a = mx(c0.lat(), c0.lng()), b = mx(c1.lat(), c1.lng()), w0 = W / (TS() * 2 ** z0), w1 = W / (TS() * 2 ** z1), u = Math.hypot(b[0] - a[0], b[1] - a[1]), R = 1.4;
    let at, S;
    if (u < w0 * 1e-3) { S = Math.abs(Math.log(w1 / w0)) / R; at = q => [q, w0 * (w1 / w0) ** q]; }
    else {
      const rr = i => { const w = i ? w1 : w0, B = (w1 * w1 - w0 * w0 + (i ? -1 : 1) * R ** 4 * u * u) / (2 * w * R * R * u); return Math.log(Math.sqrt(B * B + 1) - B); };
      const r0 = rr(0); S = (rr(1) - r0) / R;
      at = q => { const s = q * S; return [w0 * (Math.cosh(r0) * Math.tanh(r0 + R * s) - Math.sinh(r0)) / (R * R) / u, w0 * Math.cosh(r0) / Math.cosh(r0 + R * s)]; };
    }
    const T = Math.max(500, Math.min(2600, Math.abs(S) * 330));
    return new Promise(ok => {
      let t = 0, last = 0, hand = false, done = false; const el = $('sm-map'), stop = () => { hand = true; };
      el.addEventListener('pointerdown', stop, { once: true }); el.addEventListener('wheel', stop, { once: true, passive: true });
      // 창이 가려지거나 너무 느리면 기다리지 않고 바로 도착
      const late = setTimeout(() => { if (done) return; if (!hand && me === M.seq && map === M.map && el.isConnected) jump(c1, z1); end(); }, T * 1.6 + 400);
      const end = () => { if (done) return; done = true; clearTimeout(late); el.removeEventListener('pointerdown', stop); el.removeEventListener('wheel', stop); ok(); };
      const step = now => {
        if (done) return;
        if (hand || me !== M.seq || map !== M.map || !el.isConnected) return end();
        t += last ? Math.min(40, now - last) : 0; last = now;
        const p = Math.min(1, t / T); if (p >= 1) { jump(c1, z1); return end(); }
        const q = p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2, v = at(q);
        jump(unmx(a[0] + (b[0] - a[0]) * v[0], a[1] + (b[1] - a[1]) * v[0]), Math.log2(W / (TS() * v[1])));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }
  function fit(l, max, now){
    const p = l.map(s => mx(s.lat, s.lng)), xs = p.map(v => v[0]), ys = p.map(v => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const st = $('sm-stage'), w = Math.max(120, st.clientWidth - 150), hh = Math.max(120, st.clientHeight - 170);
    let z = Math.max(lv(6), Math.min(lv(max || 14), Math.log2(Math.min(w / Math.max(1e-9, x1 - x0), hh / Math.max(1e-9, y1 - y0)) / TS())));
    if (!M.gl) z = Math.floor(z);
    const c = unmx((x0 + x1) / 2, (y0 + y1) / 2);
    return now ? jump(c, z) : fly(c, z);
  }
  // 정보 칸을 열고 닫으면 지도 크기를 다시 맞춤
  function panel(on){
    const b = $('sm-box'); if (!b) return;
    b.classList.toggle('sm-nar', b.clientWidth < 1040);
    b.classList.toggle('sm-open', on);
    resize();
  }
  function resize(){ const e = $('sm-map'); if (M.map && e && e.clientWidth) { const c = M.map.getCenter(); M.map.setSize(new naver.maps.Size(e.parentElement.clientWidth, e.parentElement.clientHeight)); M.map.setCenter(c); } }
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const b = $('sm-box'); if (b && M.view === 'map' && b.clientWidth) panel(b.classList.contains('sm-open')); }, 120); });
  function clear(){
    M.sel = 0; if (M.drop) { M.drop.setMap(null); M.drop = null; }
    drawList(); sync();
  }
  function home(now){ M.seq++; clear(); panel(false); const l = shown().filter(s => s.lat); if (l.length) fit(l, 8, now); }

  /* ---------- 날아가서 꽂기 ---------- */
  const wait = ms => new Promise(r => setTimeout(r, calm() ? 0 : ms));
  async function pick(id){
    const s = M.list.find(x => x.id === id); if (!s) return;
    const again = M.sel === id && M.drop, old = M.pins.get(id);
    // 이미 화면에 보이던 핀은 새로 떨어뜨리지 않고 그 자리에서 키움 (겹쳐 보이지 않게)
    const seen = !again && s.lat && M.map && old && old.getMap() && M.map.getBounds().hasLatLng(LL(s));
    if (!again) { clear(); M.sel = id; drawList(); sync(); }
    const me = ++M.seq, live = () => me === M.seq && M.map && $('sm-map');
    if (innerWidth <= 760) $('sm-stage').scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    else $('sm-box').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    const put = how => { M.drop = new naver.maps.Marker({ map: M.map, position: LL(s), icon: icon(pinHtml(s, how)), zIndex: 999, title: s.name }); };
    if (seen) put('hop');
    card(s); panel(true);
    if (!s.lat || !M.map) return;
    await fly(LL(s), M.gl ? 15.4 : 16); if (!live()) return;
    if (!M.drop) put('drop');
  }

  function card(s){
    const el = $('sm-card'); if (!el) return;
    const k = KIND[kindOf(s)], pu = placeUrl(s), ad = s.addr || s.addr2, today = dowOf(M.today);
    const tel = s.store_phone || '', ph = s.phone || '', fmt = v => h(window.mmTel ? mmTel(v) : v), no = v => String(v).replace(/[^0-9]/g, '');
    const row = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '';
    const future = (s.days || []).filter(d => d.day >= M.today).map(d => `${+d.day.slice(5, 7)}/${+d.day.slice(8, 10)}(${dowOf(d.day)})`).join(', ');
    const rest = s.skip ? '네이버 확인 제외' : ((s.regular || []).length ? '매주 ' + s.regular.map(h).join(', ') + '요일' : '정기휴무 없음') + (future ? `<small>임시휴무 ${future}</small>` : '');
    const x = dayRow(s, today), n = nowOf(s);
    const hr = x && x.businessHours, br = hr && (x.breakHours || []).map(v => h(`${v.start}~${v.end}`)).join(', '), lo = hr && (x.lastOrderTimes || []).map(v => h(v.time)).join(', ');
    const CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>';
    el.innerHTML = `<button class="x" aria-label="닫기">×</button><span class="sm-tag" style="--c:${k[1]}">${k[0]} 매장</span><strong>${h(s.name)}</strong><span class="ar">${areaOf(s)}</span>
      <div class="sm-now ${n[0]}">${stHtml(s)}</div>
      ${s.photoUrl ? `<button class="sm-full" aria-label="${h(s.name)} 외관사진 크게 보기"><img src="${h(s.photoUrl)}" alt="${h(s.name)} 외관"><span>크게 보기</span></button>` : `<div class="sm-ph" style="${bg(PIC[s.id % 2])}"></div>`}
      <div class="sm-pb"><label class="sm-up">${CAM}${s.photo ? '외관사진 변경' : '외관사진 올리기'}<input type="file" accept="image/*"></label>${s.photo ? '<button class="sm-up del">지우기</button>' : ''}</div>
      <dl>${row('영업시간', hr ? h(`${hr.start}~${hr.end}`) : x ? h(x.description || '휴무') : '')}${row('브레이크타임', br)}${row('라스트오더', lo)}${row('휴무', rest)}
        ${row('매장 전화', tel && `<a href="tel:${no(tel)}">${fmt(tel)}</a>`)}${row('점주', [h(s.owner), ph && `<a href="tel:${no(ph)}">${fmt(ph)}</a>`].filter(Boolean).join(' · '))}
        ${row('주소', ad ? h(ad) : '아직 등록 안 됨<small>주소를 등록하면 지도에 나타나요.</small>')}</dl>
      <div class="sm-ft">${pu ? `<a class="sm-nv" href="${h(pu)}" target="_blank" rel="noopener"><i>N</i>네이버 플레이스 보기</a>` : '<span class="sm-nv none">네이버 플레이스 없는 매장</span>'}
      <button class="sm-ed">매장 정보 전체 보기 · 수정</button></div>`;
    el.querySelector('.sm-ed').onclick = () => { try { nhStore(s.id); } catch (e) { toast('휴무 정보를 불러오는 중이에요. 잠시 뒤에 다시 눌러 주세요.'); } };
    const full = el.querySelector('.sm-full'); if (full) full.onclick = () => {
      const d = document.createElement('dialog'); d.className = 'sm-big'; d.setAttribute('aria-label', s.name + ' 외관사진');
      d.innerHTML = `<img src="${h(s.photoUrl)}" alt="${h(s.name)} 외관"><p>${h(s.name)}</p><button aria-label="닫기">×</button>`;
      d.onclick = e => { if (e.target.tagName !== 'P') d.close(); }; d.onclose = () => d.remove(); document.body.appendChild(d); d.showModal();
    };
    el.querySelector('.x').onclick = () => panel(false);
    const busy = async (f, okMsg, box) => { box.classList.add('busy'); toast(f ? '사진을 올리는 중이에요.' : '사진을 지우는 중이에요.'); try { await setPhoto(s, f); toast(okMsg); } catch (e) { box.classList.remove('busy'); toast('저장하지 못했어요: ' + (e.message || e)); } };
    const up = el.querySelector('.sm-up input'); up.onchange = () => { const f = up.files && up.files[0]; up.value = ''; if (f) busy(f, `${s.name} 외관사진을 저장했어요.`, up.parentElement); };
    const dl = el.querySelector('.sm-up.del'); if (dl) dl.onclick = () => { if (confirm(`${s.name} 외관사진을 지울까요?`)) busy(null, '사진을 지웠어요.', dl); };
    el.scrollTop = 0;
  }
  /* ---------- 화면 ---------- */
  async function openMap(){
    const box = $('sm-box'); if (!box) return;
    if (M.map) { try { M.map.destroy(); } catch (e) {} }
    box.classList.remove('sm-open'); Object.assign(M, { map: null, sel: 0, kind: '', q: '', bubbles: [], drop: null }); M.pins.clear(); const me = ++M.seq;
    box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 지도를 불러오는 중...</div>';
    try { await loadData(); } catch (e) { console.warn('매장 지도 자료 실패', e); if ($('sm-box') === box) box.innerHTML = '<div class="bi-empty" style="grid-column:1/-1;align-self:center">매장 정보를 불러오지 못했어요. 새로고침해 주세요.</div>'; return; }
    if ($('sm-box') !== box || me !== M.seq) return;
    const n = k => M.list.filter(s => kindOf(s) === k).length;
    box.innerHTML = `<div class="sm-side"><h2>매장 목록</h2><label class="sm-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg><input class="sm-q" id="sm-q" type="search" placeholder="매장 이름·지역 찾기" aria-label="매장 찾기"></label>
        <div class="sm-f"><button data-k="">전체 ${M.list.length}</button>${Object.entries(KIND).map(([k, v]) => `<button data-k="${k}" style="--c:${v[1]}"><i></i>${v[0]} ${n(k)}</button>`).join('')}</div><div class="sm-list" id="sm-list"></div></div>
      <div class="sm-stage" id="sm-stage"><div class="sm-map" id="sm-map"><div class="sm-msg">지도를 불러오는 중...</div></div><button class="sm-all">전국 보기</button></div><div class="sm-card" id="sm-card"></div>`;
    const cnt = document.querySelector('.sm-tabs em'); if (cnt) cnt.innerHTML = `영업 중인 매장 <b>${M.list.length}곳</b>`;
    panel(false); drawList();
    $('sm-list').onclick = e => { const b = e.target.closest('.sm-it'); if (b) pick(Number(b.dataset.id)); };
    const again = () => { M.seq++; clear(); panel(false); if (M.map) drawPins(); };
    box.querySelector('.sm-f').onclick = e => { const b = e.target.closest('button'); if (b) { M.kind = b.dataset.k; again(); if (M.map) home(); } };
    $('sm-q').oninput = e => { M.q = e.target.value.trim(); again(); };
    box.querySelector('.sm-all').onclick = () => M.map && home();
    try {
      await loadNaver(); await findMissing();
      if ($('sm-box') !== box || M.view !== 'map') return;
      const el = $('sm-map'); el.innerHTML = '';
      M.gl = !!window.__nvGL && (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })();
      M.map = new naver.maps.Map(el, { center: new naver.maps.LatLng(36.4, 127.7), zoom: lv(7), minZoom: lv(6), gl: M.gl, scaleControl: false, mapDataControl: false, zoomControl: true, zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT, style: naver.maps.ZoomControlStyle.SMALL } });
      naver.maps.Event.addListener(M.map, 'zoom_changed', sync);
      const cur = M.sel; // 지도가 뜨기 전에 누른 매장은 이어서 보여 줌
      drawList(); drawPins(); home(true); if (cur) pick(cur);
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
    const main = $('main'); if (main) main.classList.remove('sm-on', 'sm-pg');
    if (p === PAGE && can() && $('nh-status')) {
      $('nh-status').insertAdjacentHTML('beforebegin', `<div class="sm-tabs" role="group" aria-label="보기 방식"><strong role="heading" aria-level="1">가맹점 현황</strong><button data-v="map" onclick="smView('map')">매장 지도</button><button data-v="week" onclick="smView('week')">휴무표</button><em></em></div><section class="card" id="sm-box"></section>`);
      // 두 탭의 윗부분을 똑같이: 배너는 숨기고, 수집 상태는 제목 줄 오른쪽으로, 안내는 맨 아래로
      main.classList.add('sm-pg');
      const stt = $('nh-status'); stt.className = ''; main.querySelector('.sm-tabs').appendChild(stt);
      const wb = document.createElement('div'); wb.id = 'sm-warn'; main.querySelector('.sm-tabs').after(wb);
      const warn = () => { const w = stt.querySelector('.nh-warn'); if (w) wb.replaceChildren(w); else if (stt.querySelector('.nh-status') && !stt._w) wb.replaceChildren(); stt._w = !!w; };
      new MutationObserver(warn).observe(stt, { childList: true }); warn();
      const down = () => { const g = main.querySelector(':scope > .pg-guide'), w = $('nh-week'); if (!g || !w) return !w; w.after(g); return true; };
      if (!down()) { const ob = new MutationObserver(() => { if (down()) ob.disconnect(); }); ob.observe(main, { childList: true }); }
      setView('map');
    }
    return r;
  };
})();
