/* ==========================================================
   대시보드 A안 (2027-01-01) — 모양 정리만, 내용은 각 파일이 그린 그대로
   - 제목: 처리할 발주 건수 (FC다움 미확인·진행중 + 파트너스 접수·발송 대기), 매장 계정은 인사말
   - 칸 제목 오른쪽에 '전체 보기'로 통일
   - 제때 공급 현황: 매장 순위 / 품목 비중 그림, '자세히'를 누르면 순위·품목·확인 매장이 펼쳐짐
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

  /* ---------- 인사말: 시간·요일·날짜에 맞춰 들어올 때마다 다르게 ----------
     {n} = 이름. 문구를 더하거나 빼려면 아래 목록만 고치면 됨 */
  const HI = {
    dawn: ['이른 시간부터 고생 많으세요, {n}', '새벽 공기가 차요. 따뜻하게 입으세요, {n}'],
    morning: ['좋은 아침이에요, {n}', '오늘도 힘차게 시작해 볼까요, {n}', '안녕하세요, {n}', '따뜻한 커피 한 잔 어떠세요, {n}', '오늘 할 일부터 살펴볼까요, {n}'],
    lunch: ['점심은 맛있게 드셨어요, {n}?', '맛있는 점심 드세요, {n}', '점심 먹고 잠깐 쉬어 가세요, {n}'],
    noon: ['나른한 오후네요. 힘내세요, {n}', '안녕하세요, {n}', '오후도 잘 부탁드려요, {n}', '잠깐 스트레칭 어떠세요, {n}', '커피 한 잔 하고 이어서 해요, {n}', '오늘 일은 잘 풀리고 있나요, {n}?'],
    evening: ['오늘도 고생 많으셨어요, {n}', '저녁은 챙겨 드셨어요, {n}?', '오늘 하루도 수고하셨어요, {n}', '이제 슬슬 마무리해 볼까요, {n}'],
    night: ['늦은 시간까지 고생 많으세요, {n}', '오늘은 푹 쉬세요, {n}'],
    mon: ['새로운 한 주예요. 화이팅, {n}', '월요일도 가볍게 시작해요, {n}'], fri: ['드디어 금요일이에요, {n}', '한 주 동안 고생 많으셨어요, {n}'], week: ['주말에도 고생 많으세요, {n}', '즐거운 주말이에요, {n}'],
    first: ['새로운 달이 시작됐어요, {n}'], newyear: ['새해 복 많이 받으세요, {n}', '2027년도 잘 부탁드려요, {n}'], xmas: ['메리 크리스마스, {n}'],
    shop: ['오늘 국물도 진하게 우러났나요, {n}?', '오늘도 맛있는 라멘 부탁드려요, {n}']      // 매장 계정에만
  };
  let hi = '', hiAt = 0;
  function greet(){
    if (!hi) {
      const t = new Date(Date.now() + 9 * 3600e3), H = t.getUTCHours(), w = t.getUTCDay(), md = (t.getUTCMonth() + 1) * 100 + t.getUTCDate();
      const time = H < 6 ? 'dawn' : H < 11 ? 'morning' : H < 14 ? 'lunch' : H < 18 ? 'noon' : H < 22 ? 'evening' : 'night';
      let L = [...HI[time], ...HI[time]];                       // 시간대 인사가 가장 자주 나오게
      if (w === 1 && H < 12) L.push(...HI.mon); if (w === 5 && H >= 12) L.push(...HI.fri); if (w === 0 || w === 6) L.push(...HI.week);
      if (t.getUTCDate() === 1) L.push(...HI.first); if (md === 1225) L.push(...HI.xmas, ...HI.xmas); if (!hq()) L.push(...HI.shop);
      if (md <= 103) L = [...L, ...HI.newyear, ...HI.newyear, ...HI.newyear];
      let last = ''; try { last = localStorage.getItem('mm_hi') || ''; } catch (e) {}
      L = L.filter(x => x !== last); hi = L[Math.floor(Math.random() * L.length)]; hiAt = Date.now();
      try { localStorage.setItem('mm_hi', hi); } catch (e) {}
    }
    return hi.replace('2027년', new Date(Date.now() + 9 * 3600e3).getUTCFullYear() + '년').replace(/\{n\}(\??)/, (_, q) => `<span>${typeof greetName === 'function' ? greetName() : ''}${q}</span>`);
  }

  /* ---------- 브랜드 채널 바로가기: 대시보드 맨 아래 한 줄 ----------
     주소·권한은 왼쪽 메뉴(#side)의 '브랜드 채널'을 그대로 읽음 → 메뉴에 없는 등급에는 안 나옴 */
  const CH = { '홈페이지': '<path d="M10 11h44a3 3 0 013 3v34a3 3 0 01-3 3H10a3 3 0 01-3-3V14a3 3 0 013-3z" fill="var(--a-soft)"/><path d="M7 22v-8a3 3 0 013-3h44a3 3 0 013 3v8z" fill="var(--a-red)"/><path d="M14 29h17v14H14zM37 30h12M37 36h8" fill="#fff"/><g fill="#fff" stroke="none"><circle cx="14" cy="16.500" r="1.900"/><circle cx="20" cy="16.500" r="1.900"/><circle cx="26" cy="16.500" r="1.900"/></g><path d="M40 39l15 6-6.500 2.500L46 54z" fill="#fff"/>',
    '블로그': '<path d="M12 8h31a3 3 0 013 3v42a3 3 0 01-3 3H12a3 3 0 01-3-3V11a3 3 0 013-3z" fill="var(--a-soft)"/><path d="M16 15h14v10H16z" fill="#fff"/><path d="M16 32h19M16 39h13M16 46h9" fill="none"/><path d="M51 19l7 7-20 20-9 2 2-9z" fill="var(--a-red)"/><path d="M46 24l7 7" fill="none"/>',
    '인스타그램': '<path d="M15 7h33a3 3 0 013 3v43a3 3 0 01-3 3H15a3 3 0 01-3-3V10a3 3 0 013-3z" fill="#fff"/><path d="M18 13h27v27H18z" fill="var(--a-soft)"/><circle cx="26" cy="21" r="3.500" fill="var(--a-red)"/><path d="M18 37l8-8 6 6 6-8 7 8v5H18z" fill="#fff"/><path d="M47 60c-8-5.500-12-9.500-12-14a6 6 0 0112-2 6 6 0 0112 2c0 4.500-4 8.500-12 14z" fill="var(--a-red)"/>',
    '유튜브': '<path d="M9 10h46a3 3 0 013 3v32a3 3 0 01-3 3H9a3 3 0 01-3-3V13a3 3 0 013-3z" fill="var(--a-soft)"/><path d="M6 39h52v6a3 3 0 01-3 3H9a3 3 0 01-3-3z" fill="#fff"/><circle cx="32" cy="24.500" r="9.500" fill="var(--a-red)"/><path d="M29.500 20.300l6.500 4.200-6.500 4.200z" fill="#fff" stroke-width="1.500"/><path d="M13 43.500h20M39 43.500h12M24 56h16M32 48v8" fill="none"/>' };
  function channels(){
    const cat = [...document.querySelectorAll('#side .nav-items > .cat')].find(c => /^\s*브랜드 채널/.test(c.textContent)), sub = cat && cat.nextElementSibling;
    const L = sub && sub.classList.contains('sub') ? [...sub.querySelectorAll('a[href]')].filter(a => !a.textContent.includes('플레이스')) : [];   // 플레이스는 매출 카드에 있음
    let nav = main.querySelector(':scope > .d27-ch'); if (!L.length) { if (nav) nav.remove(); return; }
    if (!nav) { nav = document.createElement('nav'); nav.className = 'd27-ch'; nav.setAttribute('aria-label', '브랜드 채널'); main.appendChild(nav); }
    setHtml(nav, L.map(a => { const t = a.textContent.replace(/[↗\s]+$/, '').trim(), k = Object.keys(CH).find(x => t.includes(x));
      return `<a href="${a.getAttribute('href')}" target="_blank" rel="noopener" title="${t} (새 창)"><span><svg viewBox="0 0 64 64" aria-hidden="true">${CH[k] || CH['홈페이지']}</svg></span><b>${k || t}</b><i aria-hidden="true">↗</i></a>`; }).join(''));
  }

  function head(){
    const hero = main.querySelector('.page-hero'); if (!hero) return;
    hero.classList.add('d27');
    channels();
    const now = new Date(Date.now() + 9 * 3600e3), day = '일월화수목금토'[now.getUTCDay()];
    setText(hero.querySelector('.eyebrow'), `${now.getUTCFullYear()}년 ${now.getUTCMonth() + 1}월 ${now.getUTCDate()}일 ${day}요일`);
    const h1 = hero.querySelector('h1'); if (!h1) return;
    const hello = greet();
    setHtml(h1, hello);
    // 인사말 아래 한 줄: 처리할 발주
    let sub = hero.querySelector('.d27-sub'); if (!sub) { sub = document.createElement('div'); sub.className = 'd27-sub'; h1.after(sub); }
    if (!hq()) return setHtml(sub, '오늘도 좋은 하루 보내세요.');
    const po = main.querySelector('.gmd-o .gmd-box'), fc = main.querySelector('.fcd');
    if (!fc || (po && !po.querySelector('.gmd-top') && !/못했어요/.test(po.textContent))) return setHtml(sub, '오늘 처리할 일을 확인하고 있어요.');
    const sum = els => [...els].reduce((s, e) => s + (parseInt(e.textContent) || 0), 0);
    const nf = sum(fc.querySelectorAll('.fcd-cnt b')), np = po ? sum(po.querySelectorAll('.gmd-top em')) : 0, n = nf + np;
    // 바로 가는 링크: FC다움은 처리하는 곳(FC다움 사이트)으로 새 창, 파트너스는 이 사이트의 발주 화면
    const link = (nf ? `<a href="https://fcdaum.com/comu/helpdesk/list" target="_blank" rel="noopener" title="FC다움에서 처리하기 (새 창)">FC다움 ${nf}건 <span aria-hidden="true">↗</span></a>` : '') +
      (np ? `<button type="button" onclick="go('mp-orders')">파트너스 ${np}건 <span aria-hidden="true">→</span></button>` : '');
    setHtml(sub, n ? `오늘 처리할 발주가 <em>${n}건</em> 있어요.<span>${link}</span>` : '처리할 발주를 모두 끝냈어요.');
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
      if (grid) { s.classList.add('d27-jt'); jtBox(s); main.querySelectorAll(':scope > .d27-more').forEach(e => e.remove()); grid.classList.add('d27-more'); grid.hidden = !open; main.appendChild(grid); label(); }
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
    if (e.detail > 0) b.blur();                                 // 마우스로 눌렀을 때 검은 테두리가 남지 않게 (키보드로 옮길 때는 그대로 보임)
    sel = b.dataset.k; tiles();
    const s = [...main.querySelectorAll(':scope > .dash-sec')].find(x => nameOf(x) === sel); if (!s) return;
    main.querySelectorAll('.d27-in').forEach(x => x.classList.remove('d27-in')); void s.offsetWidth; s.classList.add('d27-in');
    if (window.innerWidth <= 860) { const r = s.getBoundingClientRect(); if (r.top > window.innerHeight * .6) window.scrollBy({ top: r.top - window.innerHeight * .42, behavior: 'smooth' }); }
  });

  /* ---------- 제때 공급: 매장 순위(막대) / 품목 비중(원그래프) (2027-01-01) ----------
     숫자는 대시보드가 이미 받은 DASH.jt 그대로 (부가세 제외). 누를 때마다 처음부터 움직임 */
  const JC = ['#c62429', '#d9912f', '#2b78b8', '#6b8f2a', '#cfc5ba'];
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const man = v => v >= 1e4 ? Math.round(v / 1e4).toLocaleString('ko-KR') + '만원' : Math.round(v).toLocaleString('ko-KR') + '원';
  const pName = t => { const k = String(t).match(/=\s*([^=]+)$/); return (k ? k[1] : String(t).replace(/[(_].*$/, '')).replace(/^멘야마쯔리\s*/, '').trim(); };
  let jm = 'rank'; try { if (localStorage.getItem('mm_jt_mode') === 'item') jm = 'item'; } catch (e) {}
  function jtRank(J){
    const L = J.stores.slice(0, 5), top = Math.max(1, +L[0][1]);
    return `<div class="jt-r">${L.map((r, i) => `<button type="button" data-st="${esc(r[0])}" style="--i:${i}"><em>${i + 1}</em><b>${esc(String(r[0]).replace(/^멘야마쯔리\s+/, ''))}</b><span><i style="width:${Math.max(2, r[1] / top * 100).toFixed(1)}%"></i></span><u>${man(+r[1])}</u></button>`).join('')}</div>`;
  }
  function jtItem(J){
    const L = J.prods.slice(0, 4).map(p => [pName(p[1]), +p[2]]), rest = J.supply - L.reduce((a, p) => a + p[1], 0);
    if (rest > 0) L.push(['그 외 품목', rest]);
    const R = 62, C = 2 * Math.PI * R; let at = 0;
    const arc = L.map(([n, v], i) => { const w = v / J.supply * C, g = L.length > 1 ? Math.min(2.5, w / 2) : 0, o = at; at += w;
      return `<circle data-i="${i}" r="${R}" cx="80" cy="80" stroke="${rest > 0 && i === L.length - 1 ? JC[4] : JC[i]}" stroke-dasharray="${(w - g).toFixed(2)} ${(C - w + g).toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"/>`; }).join('');
    const pc = v => Math.round(v / J.supply * 100) + '%';
    return `<div class="jt-p"><div class="jt-o"><svg viewBox="0 0 160 160" role="img" aria-label="품목별 공급가 비중"><mask id="jtm" maskUnits="userSpaceOnUse" x="0" y="0" width="160" height="160"><circle class="jt-m" r="${R}" cx="80" cy="80" pathLength="100"/></mask><g mask="url(#jtm)">${arc}</g></svg><div><b>${pc(L[0][1])}</b><small>${esc(L[0][0])}</small></div></div>
      <ul>${L.map(([n, v], i) => `<li data-i="${i}" data-p="${pc(v)}" data-n="${esc(n)}" style="--i:${i}"><i style="background:${rest > 0 && i === L.length - 1 ? JC[4] : JC[i]}"></i><b>${esc(n)}</b><u>${man(v)}</u><em>${pc(v)}</em></li>`).join('')}</ul></div>`;
  }
  function jtDraw(box){
    const J = (typeof DASH !== 'undefined' && DASH && DASH.jt) || null;
    if (!J || !(J.supply > 0) || !J.stores.length || !J.prods.length) { box.innerHTML = '<div class="jt-e">이번 달 제때 자료가 아직 없어요.</div>'; return; }
    box.innerHTML = `<div class="jt-h"><div><small>${esc(typeof META !== 'undefined' && META.dashLabel || '')} 공급가</small><b>${Math.round(J.supply).toLocaleString('ko-KR')}원</b><small>매장 ${J.stores.length}곳 · 주문 ${J.orders}건 · 부가세 제외</small></div>
      <span class="sv-seg" role="group" aria-label="공급 현황 보기"><button type="button" data-j="rank" aria-pressed="${jm === 'rank'}">매장 순위</button><button type="button" data-j="item" aria-pressed="${jm === 'item'}">품목 비중</button></span></div>${jm === 'rank' ? jtRank(J) : jtItem(J)}`;
  }
  function jtBox(s){ if (s.querySelector(':scope > .d27-jv')) return; const b = document.createElement('div'); b.className = 'd27-jv'; s.appendChild(b); jtDraw(b); }
  main.addEventListener('click', e => {
    const m = e.target.closest('.d27-jv [data-j]'), r = e.target.closest('.jt-r [data-st]');
    if (r) return openStore(r.dataset.st);
    if (!m || m.dataset.j === jm) return;
    jm = m.dataset.j; try { localStorage.setItem('mm_jt_mode', jm); } catch (x) {}
    const b = m.closest('.d27-jv'); jtDraw(b); b.querySelector(`[data-j=${jm}]`).focus({ preventScroll: true });
  });
  const jtPick = e => {                                         // 조각이나 줄에 올리면 가운데 숫자가 바뀜
    const x = e.target.closest && e.target.closest('.jt-p [data-i]'), box = e.target.closest && e.target.closest('.jt-p'); if (!box || (!x && e.type !== 'mouseout')) return;
    const i = x && e.type !== 'mouseout' ? x.dataset.i : null, li = box.querySelector(`li[data-i="${i || 0}"]`);
    setText(box.querySelector('.jt-o b'), li.dataset.p); setText(box.querySelector('.jt-o small'), li.dataset.n);
    box.querySelectorAll('[data-i]').forEach(k => k.classList.toggle('dim', i !== null && k.dataset.i !== i));
  };
  ['mouseover', 'mouseout', 'click'].forEach(t => main.addEventListener(t, jtPick));

  function label(){ const b = main.querySelector('.d27-jt .d27-l button'); if (b) { setText(b, open ? '접기' : '자세히'); b.setAttribute('aria-expanded', String(open)); } }
  window.d27Jt = function(){ open = !open; const g = main.querySelector('.d27-more'); if (g) { g.hidden = !open; if (open) g.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } label(); };

  /* 자료를 받는 동안: 옛 배너 대신 대시보드와 같은 자리에 빈 칸을 보여 줌 */
  window.d27Loading = function(){
    const now = new Date(Date.now() + 9 * 3600e3), line = '<i></i><i></i>';
    main.innerHTML = `<div class="d27-load" role="status" aria-label="대시보드를 불러오는 중">
      <div class="ld-d">${now.getUTCFullYear()}년 ${now.getUTCMonth() + 1}월 ${now.getUTCDate()}일 ${'일월화수목금토'[now.getUTCDay()]}요일</div>
      <div class="ld-h">${greet()}</div>
      <div class="ld-p">오늘 처리할 일을 확인하고 있어요.</div>
      ${!hq() && user().role === 'staff' ? '' : '<div class="ld-s"><b></b><b></b></div>'}<div class="ld-g"><div>${line}</div><div>${line}</div><div>${line}</div><div>${line}</div></div></div>`;
  };

  /* 매달 1~7일에는 제때 공급을 지난달 기준으로 (월초에는 며칠치뿐이라 순위가 뜻이 없음)
     서버 함수 dash_jt_last. 1.5초 안에 못 받으면 원래대로 이번 달 숫자 */
  function jtLast(){
    const sb = window.SB; if (!sb || sb.__jtLast) return; sb.__jtLast = true;
    const rpc = sb.rpc.bind(sb);
    sb.rpc = function(name){
      if (name !== 'dash_data' || new Date(Date.now() + 9 * 3600e3).getUTCDate() > 7) return rpc.apply(null, arguments);
      return Promise.all([rpc.apply(null, arguments), Promise.race([Promise.resolve(rpc('dash_jt_last')).catch(() => null), new Promise(z => setTimeout(z, 1500))])]).then(([r, l]) => {
        const d = l && !l.error && l.data;
        if (r && r.data && r.data.meta && !r.data.meta.dashPrev && d && d.jt && d.jt.supply > 0) { r.data.jt = d.jt; r.data.meta.dashLabel = d.label; }
        return r;
      });
    };
  }

  // 대시보드로 갈 때 24번 파일이 그리는 옛 '불러오는 중' 화면을 그리자마자 바꿔 줌 (화면에 나오기 전이라 안 보임)
  const goBase = go;
  go = function(p){
    if (p === 'dash') { jtLast(); if (window.svWarm) window.svWarm(); }
    if (p === 'dash' && Date.now() - hiAt > 4000) hi = '';       // 대시보드에 새로 들어올 때마다 다른 인사
    const r = goBase.apply(this, arguments);
    if (p === 'dash' && !main.querySelector('.dash-sec') && main.querySelector(':scope > .page-hero') && /불러오는 중/.test(main.textContent)) window.d27Loading();
    return r;
  };

  function run(){ if (!main.querySelector(':scope > .dash-sec')) return; try { head(); sections(); tiles(); } catch (e) { console.warn('대시보드 모양 실패', e); } }
  new MutationObserver(run).observe(main, { childList: true, subtree: true });
  run();
})();
