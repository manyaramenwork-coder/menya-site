/* ==========================================================
   대시보드 A안 (2027-01-01) — 모양 정리만, 내용은 각 파일이 그린 그대로
   - 제목: 처리할 발주 건수 (FC다움 미확인·진행중 + 파트너스 접수·발송 대기), 매장 계정은 인사말
   - 칸 제목 오른쪽에 '전체 보기'로 통일
   - 제때 공급 현황: 요약만 보이고 '자세히'를 누르면 순위·품목·확인 매장이 펼쳐짐
   ========================================================== */
(function(){
  const main = document.getElementById('main'); if (!main) return;
  const user = () => (typeof SESSION !== 'undefined' && SESSION && SESSION.user) || {};
  const hq = () => ['admin', 'hq'].includes(user().role);
  window.D27 = true;                                           // 공지 칸에 3줄 대신 7줄 (29·50번 파일)
  let open = false, sel = '', ART = {};
  const LINKS = {
    '본사 공지': [['전체 보기', "go('notice')"]],
    'FC다움 가맹점 공지': [['전체 보기', "go('fn-notice')"]],
    'FC다움 가맹점 발주': [['FC다움에서 처리 ↗', "window.open('https://fcdaum.com/comu/helpdesk/list','_blank','noopener')"], ['전체 보기', "go('fc-orders')"]],
    '파트너스 공지': [['새 공지', "npEdit('new')"], ['전체 보기', "go('mp-notices')"]],
    '파트너스 발주': [['전체 보기', "go('mp-orders')"]],
    '제때 공급 현황': [['자세히', 'd27Jt(this)']]
  };
  const IC = { '본사 공지': '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', 'FC다움 가맹점 공지': '<path d="M4 10v4h3l8 4V6l-8 4zM18 9.5a4 4 0 010 5"/>', '파트너스 공지': '<path d="M4 10v4h3l8 4V6l-8 4zM18 9.5a4 4 0 010 5"/>',
    'FC다움 가맹점 발주': '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', '파트너스 발주': '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>', '제때 공급 현황': '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>' };
  const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
  const setHtml = (el, t) => { if (el && el.__h !== t) { el.__h = t; el.innerHTML = t; } };

  function head(){
    const hero = main.querySelector('.page-hero'); if (!hero) return;
    hero.classList.add('d27');
    const now = new Date(Date.now() + 9 * 3600e3), day = '일월화수목금토'[now.getUTCDay()];
    setText(hero.querySelector('.eyebrow'), `${now.getUTCFullYear()}년 ${now.getUTCMonth() + 1}월 ${now.getUTCDate()}일 ${day}요일`);
    const h1 = hero.querySelector('h1'); if (!h1) return;
    const hello = `안녕하세요, ${typeof greetName === 'function' ? greetName() : ''}`;
    if (!hq()) return setHtml(h1, hello);
    const po = main.querySelector('.gmd-o .gmd-box'), fc = main.querySelector('.fcd');
    if (!fc || (po && !po.querySelector('.gmd-top') && !/못했어요/.test(po.textContent))) return setHtml(h1, hello);
    const sum = els => [...els].reduce((s, e) => s + (parseInt(e.textContent) || 0), 0);
    const n = sum(fc.querySelectorAll('.fcd-cnt b')) + (po ? sum(po.querySelectorAll('.gmd-top em')) : 0);
    setHtml(h1, n ? `처리할 발주가 <em>${n}건</em> 있어요.` : '처리할 발주가 없어요.');
  }
  function sections(){
    main.querySelectorAll(':scope > .dash-sec').forEach(s => {
      const hd = s.querySelector('.sec-head'), h2 = hd && hd.querySelector('h2'); if (!h2) return;
      if (h2.textContent.trim() === '바로가기') return s.remove();      // 상단 메뉴로 충분해서 뺌
      const name = h2.textContent.trim(), L = LINKS[name];
      if (IC[name] && !hd.querySelector('.d27-ic')) h2.insertAdjacentHTML('beforebegin', `<span class="d27-ic"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[name]}</svg></span>`);
      // 발주 칸: 처리할 건수를 제목 옆에, 있으면 칸 머리를 붉게
      if (/발주$/.test(name)) {
        const n = [...s.querySelectorAll('.fcd-cnt b,.gmd-top em')].reduce((a, e) => a + (parseInt(e.textContent) || 0), 0);
        let b = hd.querySelector('.d27-n'); if (n && !b) { h2.insertAdjacentHTML('afterend', '<span class="d27-n"></span>'); b = hd.querySelector('.d27-n'); }
        if (b) { if (n) setText(b, String(n)); else b.remove(); }
        if (s.classList.contains('hot') !== !!n) s.classList.toggle('hot', !!n);
      }
      if (L && !hd.querySelector('.d27-l')) hd.insertAdjacentHTML('beforeend', `<span class="d27-l">${L.map(([t, f]) => `<button type="button" onclick="${f}">${t}</button>`).join('')}</span>`);
      const grid = s.querySelector(':scope > .dash-grid');
      if (grid) { s.classList.add('d27-jt'); main.querySelectorAll(':scope > .d27-more').forEach(e => e.remove()); grid.classList.add('d27-more'); grid.hidden = !open; main.appendChild(grid); label(); }
    });
  }
  /* ---------- 그림 버튼 + 옆으로 펼쳐지는 칸 (2027-01-01) ----------
     칸은 각 파일이 그린 그대로 두고, 고른 것 하나만 보이게 함 */
  const P = (a, t) => `<path d="${a}" ${t || ''}/>`, RED = 'fill="var(--a-red)"', SOFT = 'fill="var(--a-soft)"', NO = 'fill="none"';
  ART = {
    '본사 공지': P('M12 30h9v14h-9a4 4 0 01-4-4v-6a4 4 0 014-4z', SOFT) + P('M21 30l24-13v40L21 44z', RED) + P('M16 44l3 12h7l-3-11') + P('M51 29a10 10 0 010 16M55 23a18 18 0 010 28', NO),
    'FC다움 가맹점 공지': P('M7 13h50v38H7z', SOFT) + P('M13 20h17v22H13z') + P('M36 20h15v13H36z', RED) + P('M36 38h15v7H36z') + P('M17 27h9M17 32h9M17 37h5', NO) + '<circle cx="21.5" cy="20" r="2.5" fill="var(--a-red)"/>' + P('M20 51l-4 8M44 51l4 8', NO),
    'FC다움 가맹점 발주': P('M8 22l24-11 24 11v25L32 58 8 47z', SOFT) + P('M8 22l24 11 24-11M32 33v25', NO) + P('M20 16.500l24 11v9l-7 3v-9L13 19.7z', RED) + P('M14 42l6 2.7', NO),
    '파트너스 공지': P('M13 8h25a4 4 0 014 4v40a4 4 0 01-4 4H13a4 4 0 01-4-4V12a4 4 0 014-4z', SOFT) + P('M22 51h7M15 32h13M15 38h9', NO) + P('M27 13h27a4 4 0 014 4v12a4 4 0 01-4 4H41l-7 6v-6h-7a4 4 0 01-4-4V17a4 4 0 014-4z', RED) + '<g fill="#fff" stroke="none"><circle cx="33" cy="23" r="2"/><circle cx="40.5" cy="23" r="2"/><circle cx="48" cy="23" r="2"/></g>',
    '파트너스 발주': P('M22 24h33l-5 20H26z', RED) + P('M6 13h9l10 35h27', NO) + P('M28 24l2 20M39 24v20M49 24l-3 20M24 34h28', NO) + P('M29 24V13h9v11M38 24v-7h9v7', SOFT) + '<circle cx="29" cy="54" r="4"/><circle cx="48" cy="54" r="4"/>',
    '제때 공급 현황': P('M5 17h32v28H5z', SOFT) + P('M37 25h11l10 10v10H37z', RED) + P('M42 30h5l5 5H42z') + P('M12 25h13M12 31h8', NO) + '<circle cx="17" cy="47" r="6"/><circle cx="47" cy="47" r="6"/><g fill="currentColor" stroke="none"><circle cx="17" cy="47" r="1.5"/><circle cx="47" cy="47" r="1.5"/></g>'
  };
  const num = (s, q) => [...s.querySelectorAll(q)].reduce((a, e) => a + (parseInt((e.textContent.match(/\d+/) || [])[0]) || 0), 0);
  function info(name, s){                                        // [버튼 아래 한 줄, 빨간 숫자]
    const wait = /불러오는 중/.test(s.textContent);
    if (wait) return ['불러오는 중', 0];
    if (name === '본사 공지') { const n = s.querySelectorAll('.ns-new').length; return [n ? '안 읽은 공지' : '모두 읽었어요', n]; }
    if (name === 'FC다움 가맹점 공지') { const n = num(s, '.fnn-dcb'); return [n ? '답변할 점주 댓글' : '새 댓글 없음', n]; }
    if (name === '파트너스 공지') { const n = num(s, '.gmd-n .gmd-row .mp-st.new'); return [n ? '답변할 댓글' : '새 댓글 없음', n]; }
    if (/발주$/.test(name)) { const n = num(s, '.fcd-cnt b,.gmd-top em'); return [n ? '처리할 발주' : '처리할 발주 없음', n]; }
    return ['매장 공급 금액', 0];
  }
  const nameOf = s => { const e = s.querySelector('.sec-head h2'); return e ? e.textContent.trim() : ''; };
  function tiles(){
    const L = [...main.querySelectorAll(':scope > .dash-sec')].filter(s => ART[nameOf(s)] && (user().role !== 'staff' || s.id === 'nt-dash-sec'));   // 사원은 본사 공지만
    let box = main.querySelector(':scope > .d27-t');
    if (L.length < 2) { if (box) box.remove(); return; }
    const names = L.map(nameOf);
    // 처음에는 처리할 FC다움 발주가 있으면 그 칸을, 없으면 첫 칸을 펼쳐 둠
    if (!names.includes(sel)) sel = (L.find(s => s.classList.contains('hot')) ? nameOf(L.find(s => s.classList.contains('hot'))) : names[0]);
    if (!box) { box = document.createElement('div'); box.className = 'd27-t'; box.setAttribute('role', 'tablist'); box.setAttribute('aria-label', '공지와 발주'); L[0].before(box); }
    L.forEach((s, i) => {
      const k = names[i], on = k === sel, [t, n] = info(k, s);
      let b = box.children[i];
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"></svg><b></b><small></small><i hidden></i>'; box.appendChild(b); }
      if (b.dataset.k !== k) { b.dataset.k = k; b.querySelector('svg').innerHTML = ART[k]; }
      setText(b.querySelector('b'), k.replace(' 가맹점', '').replace(' 현황', '')); setText(b.querySelector('small'), t);
      const e = b.querySelector('i'); setText(e, n ? String(n) : ''); if (e.hidden !== !n) e.hidden = !n;
      if (b.getAttribute('aria-selected') !== String(on)) b.setAttribute('aria-selected', String(on));
      if (s.classList.contains('d27-off') !== !on) s.classList.toggle('d27-off', !on);
    });
    while (box.children.length > L.length) box.lastChild.remove();
    const more = main.querySelector('.d27-more'); if (more && sel !== '제때 공급 현황' && !more.hidden) { open = false; more.hidden = true; label(); }
  }
  main.addEventListener('click', e => {
    const b = e.target.closest('.d27-t button'); if (!b) return;
    sel = b.dataset.k; tiles();
    const s = [...main.querySelectorAll(':scope > .dash-sec')].find(x => nameOf(x) === sel); if (!s) return;
    main.querySelectorAll('.d27-in').forEach(x => x.classList.remove('d27-in')); void s.offsetWidth; s.classList.add('d27-in');
    if (window.innerWidth <= 860) { const r = s.getBoundingClientRect(); if (r.top > window.innerHeight * .6) window.scrollBy({ top: r.top - window.innerHeight * .42, behavior: 'smooth' }); }
  });

  function label(){ const b = main.querySelector('.d27-jt .d27-l button'); if (b) { setText(b, open ? '접기' : '자세히'); b.setAttribute('aria-expanded', String(open)); } }
  window.d27Jt = function(){ open = !open; const g = main.querySelector('.d27-more'); if (g) { g.hidden = !open; if (open) g.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } label(); };

  /* 자료를 받는 동안: 옛 배너 대신 대시보드와 같은 자리에 빈 칸을 보여 줌 */
  window.d27Loading = function(){
    const now = new Date(Date.now() + 9 * 3600e3), line = '<i></i><i></i>';
    main.innerHTML = `<div class="d27-load" role="status" aria-label="대시보드를 불러오는 중">
      <div class="ld-d">${now.getUTCFullYear()}년 ${now.getUTCMonth() + 1}월 ${now.getUTCDate()}일 ${'일월화수목금토'[now.getUTCDay()]}요일</div>
      <div class="ld-h">안녕하세요, ${typeof greetName === 'function' ? greetName() : ''}</div>
      ${!hq() && user().role === 'staff' ? '' : '<div class="ld-s"><b></b><b></b></div>'}<div class="ld-g"><div>${line}</div><div>${line}</div><div>${line}</div><div>${line}</div></div></div>`;
  };

  // 대시보드로 갈 때 24번 파일이 그리는 옛 '불러오는 중' 화면을 그리자마자 바꿔 줌 (화면에 나오기 전이라 안 보임)
  const goBase = go;
  go = function(p){
    const r = goBase.apply(this, arguments);
    if (p === 'dash' && !main.querySelector('.dash-sec') && main.querySelector(':scope > .page-hero') && /불러오는 중/.test(main.textContent)) window.d27Loading();
    return r;
  };

  function run(){ if (!main.querySelector(':scope > .dash-sec')) return; try { head(); sections(); tiles(); } catch (e) { console.warn('대시보드 모양 실패', e); } }
  new MutationObserver(run).observe(main, { childList: true, subtree: true });
  run();
})();
