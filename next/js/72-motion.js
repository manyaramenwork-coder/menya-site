/* ==========================================================
   움직임 (2027-01-02) — next/css/motion.css 와 한 쌍. 모양은 모두 CSS, 여기서는 언제·어느 쪽으로만 정함
   ========================================================== */
(function(){
  const main = document.getElementById('main'), sub = document.getElementById('tn-sub'), sheet = document.getElementById('tn-sheet');
  if (!main) return;

  // 1) 화면 이동: 왼쪽 메뉴(#side)에 적힌 순서로 앞뒤를 정함
  let cur = window.__curPage || 'dash', off = 0;
  const order = p => [...document.querySelectorAll('#side a')].findIndex(a => a.dataset.p === p || (a.getAttribute('onclick') || '').includes("'" + p + "'"));
  function enter(p){
    const a = order(cur), b = order(p), x = p === cur || a < 0 || b < 0 ? 0 : b > a ? 38 : -38;
    cur = p;
    main.style.setProperty('--mx', x + 'px'); main.style.setProperty('--my', x ? '0px' : '14px');
    main.classList.remove('mo-pg'); void main.offsetWidth; main.classList.add('mo-pg');
    clearTimeout(off); off = setTimeout(() => main.classList.remove('mo-pg'), 1300);      // 그 뒤에 자료만 새로 그릴 때는 움직이지 않게
  }
  const base = go;
  go = function(p){ const r = base.apply(this, arguments); try { enter(window.__curPage || p); } catch (e) { console.warn('움직임', e); } return r; };

  // 2) 빨간 밑줄
  if (sub) {
    let shown = false;
    const ink = () => {
      const o = !sub.hidden && sub.querySelector('button.on'); if (!o) { shown = false; sub.classList.remove('mo-go'); return; }
      sub.classList.toggle('mo-go', shown);                                                // 처음 나타날 때는 바로 제자리에
      sub.style.setProperty('--ix', o.offsetLeft + 'px'); sub.style.setProperty('--iw', o.offsetWidth / 100);
      if (!shown) { void sub.offsetWidth; shown = true; }
    };
    if (matchMedia('(prefers-reduced-motion:no-preference)').matches) {
      sub.classList.add('mo-ink'); new MutationObserver(ink).observe(sub, { childList: true, attributes: true, attributeFilter: ['hidden'] });
      addEventListener('resize', ink); if (document.fonts) document.fonts.ready.then(ink); ink();
    }
  }

  // 3) 휴대폰 메뉴: 새로 펼친 묶음만 움직임
  if (sheet) {
    let last = '';
    new MutationObserver(() => { const g = sheet.querySelector('[data-s][aria-expanded=true]'), k = g ? g.dataset.s : '', b = sheet.querySelector('.tn-gs'); if (b && k !== last) b.classList.add('mo-new'); last = k; }).observe(sheet, { childList: true });
  }
})();
