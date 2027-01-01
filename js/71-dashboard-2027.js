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
  let open = false;
  const LINKS = {
    '본사 공지': [['전체 보기', "go('notice')"]],
    'FC다움 가맹점 공지': [['전체 보기', "go('fn-notice')"]],
    'FC다움 가맹점 발주': [['FC다움에서 처리 ↗', "window.open('https://fcdaum.com/comu/helpdesk/list','_blank','noopener')"], ['전체 보기', "go('fc-orders')"]],
    '파트너스 공지': [['새 공지', "npEdit('new')"], ['전체 보기', "go('mp-notices')"]],
    '파트너스 발주': [['전체 보기', "go('mp-orders')"]],
    '제때 공급 현황': [['자세히', 'd27Jt(this)']]
  };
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
      const L = LINKS[h2.textContent.trim()];
      if (L && !hd.querySelector('.d27-l')) hd.insertAdjacentHTML('beforeend', `<span class="d27-l">${L.map(([t, f]) => `<button type="button" onclick="${f}">${t}</button>`).join('')}</span>`);
      const grid = s.querySelector(':scope > .dash-grid');
      if (grid) { s.classList.add('d27-jt'); main.querySelectorAll(':scope > .d27-more').forEach(e => e.remove()); grid.classList.add('d27-more'); grid.hidden = !open; main.appendChild(grid); label(); }
    });
  }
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

  function run(){ if (!main.querySelector(':scope > .dash-sec')) return; try { head(); sections(); } catch (e) { console.warn('대시보드 모양 실패', e); } }
  new MutationObserver(run).observe(main, { childList: true, subtree: true });
  run();
})();
