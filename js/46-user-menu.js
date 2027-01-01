/* ==========================================================
   이름 메뉴 (2027-01-01) — 오른쪽 위 동그라미 → 내 사진 바꾸기 · 앱 설치 · 로그아웃
   - 예전 46-skin2.js에서 '2 심플' 화면 스타일을 지우고 이 메뉴만 남김
   ========================================================== */
(function(){
  try { localStorage.removeItem('mm_skin'); } catch (e) {}

  /* ---------- 이름 사각형 메뉴 ---------- */
  let photoFn = null;
  function pop(){ return document.getElementById('mm-skin-pop'); }
  function closePop(){ const p = pop(); if (p) p.hidden = true; const a = document.querySelector('.top .av'); a && a.setAttribute('aria-expanded', 'false'); }
  function openPop(a){
    let p = pop();
    if (!p) {
      document.body.insertAdjacentHTML('beforeend', `<div id="mm-skin-pop" role="menu" hidden>
        <div class="msp-who"></div>
        <button type="button" class="msp-item" data-act="install" hidden>앱 설치</button>
        <button type="button" class="msp-item" data-act="photo">내 사진 바꾸기</button>
        <button type="button" class="msp-item" data-act="out">로그아웃</button></div>`);
      p = pop();
      p.addEventListener('click', e => {
        e.stopPropagation();
        const act = e.target.closest('[data-act]'); if (!act) return;
        closePop();
        if (act.dataset.act === 'photo' && photoFn) photoFn();
        if (act.dataset.act === 'install' && typeof mmInstall === 'function') mmInstall();
        if (act.dataset.act === 'out' && typeof logout === 'function') logout();
      });
    }
    const u = (typeof SESSION !== 'undefined' && SESSION && SESSION.user) || window.CURRENT_USER || {};
    const nm = a.dataset.n || u.name || '';
    p.querySelector('.msp-who').innerHTML = `<b></b><small></small>`;
    p.querySelector('.msp-who b').textContent = nm || '내 계정';
    p.querySelector('.msp-who small').textContent = [u.org, u.role].filter(Boolean).join(' · ');
    p.querySelector('[data-act="photo"]').hidden = !photoFn;
    const inst = document.getElementById('app-install');
    p.querySelector('[data-act="install"]').hidden = !inst || inst.hidden;
    const r = a.getBoundingClientRect();
    p.style.top = Math.round(r.bottom + 8) + 'px';
    p.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
    p.hidden = false;
    a.setAttribute('aria-expanded', 'true');
    const first = p.querySelector('button:not([hidden])'); first && first.focus();
  }
  function hook(){
    const a = document.querySelector('.top .av'); if (!a) return;
    if (a.onclick && a.onclick.__skin) return;
    if (a.onclick) photoFn = a.onclick;
    const f = function(e){ e && e.stopPropagation && e.stopPropagation(); const p = pop(); (p && !p.hidden) ? closePop() : openPop(a); };
    f.__skin = true;
    a.onclick = f;
    a.classList.add('mm-av-top'); a.setAttribute('role', 'button'); a.tabIndex = 0;
    a.setAttribute('aria-haspopup', 'menu'); a.setAttribute('aria-expanded', 'false');
    a.title = '내 메뉴'; a.setAttribute('aria-label', '내 메뉴 열기 (사진 · 로그아웃)');
    if (!a.onkeydown) a.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); a.onclick(); } };
  }
  if (typeof setTopUser === 'function') {
    const base = setTopUser;
    setTopUser = function(){ const r = base.apply(this, arguments); try { hook(); } catch (e) {} return r; };
  }
  try { hook(); } catch (e) {}
  document.addEventListener('click', e => { const p = pop(); if (p && !p.hidden && !p.contains(e.target)) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  window.addEventListener('resize', closePop);

  const st = document.createElement('style');
  st.textContent = `
  #mm-skin-pop{position:fixed;z-index:8000;width:236px;background:#fffdfa;border-radius:16px;box-shadow:0 16px 44px rgba(0,0,0,.17);padding:8px;font-size:15px;color:#161616}
  #mm-skin-pop[hidden]{display:none}
  .msp-who{padding:10px 12px 12px;border-bottom:1px solid #e7e0d8;margin-bottom:6px;display:flex;flex-direction:column;gap:2px}
  .msp-who b{font-weight:600}.msp-who small{font-size:13px;color:#6b615a}
  .msp-item{display:block;width:100%;text-align:left;border:0;background:none;padding:11px 12px;border-radius:10px;font-size:15px;color:#161616;cursor:pointer}
  .msp-item:hover{background:#f1ebe4}
  .msp-item[hidden]{display:none}`;
  document.head.appendChild(st);
})();
