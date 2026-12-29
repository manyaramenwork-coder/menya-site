/* ==========================================================
   시프트 관리 · 이미지로 공유: 달이 겹치는 주의 지난달 칸도 또렷하게 (2026-12-29)
   - 화면의 지난달 칸은 지금처럼 흐리게 두고, 이미지에서만 이번 달과 같은 색 + '지난달' 글자 빼기
   - 45-org-stores.js는 고치지 않음. 이미지로 찍기 직전(html2canvas)에 이미지용 복사본만 손봄
   ========================================================== */
(function(){
  const SRC = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; // 45-org-stores.js와 같은 버전
  const L = ['#8a5a00','#ffefcc'], D = ['#284f99','#e1eafb'], O = ['#fff','#c62429'];
  const BADGE = { F:['#2b7a3a','#eef7ef'], L, LW:L, LV:L, D, DW:D, DV:D, O, H:O, V:['#fff','#7a4fa0'], SK:['#fff','#4f6b7d'] };

  function fix(box){
    // 제목의 매장 이름은 빨간색 (주간·월간 모두)
    const h = [...box.children].find(d => d.style && d.style.fontSize === '19px'), m = h && h.textContent.match(/^(.+?)( (?:예상 )?시프트)$/);
    if (m) { h.textContent = m[2]; const r = document.createElement('span'); r.style.color = '#c62429'; r.textContent = m[1]; h.prepend(r); }
    const cols = box && box.querySelectorAll ? box.querySelectorAll('.dm-col.prevm') : [];
    if (!cols.length) return;
    // 고칠 수 있는 화면에서 찍으면 이번 달 칸은 색 배지(.ro 아님) → 지난달 칸도 배지로. 보기 전용이면 둘 다 글자 그대로
    const badge = !!box.querySelector('.dm-col:not(.prevm) .sl > span:not(.ro)');
    cols.forEach(c => {
      c.style.opacity = '1';
      const w = c.querySelector('.dd span'); if (w) w.textContent = w.textContent.replace(' · 지난달', '');
      if (badge) c.querySelectorAll('.sl').forEach(el => {
        const ro = el.querySelector('.ro'), k = Object.keys(BADGE).find(z => el.classList.contains(z)); if (!ro || !k) return;
        ro.style.cssText = `margin-left:auto;font-size:11px;font-weight:600;padding:3px 7px;border-radius:5px;color:${BADGE[k][0]};background:${BADGE[k][1]}`;
      });
    });
  }

  // 미리보기 창 크게 (620px → 화면에 맞춰 최대 1280px), 버튼은 아래에 고정, 이미지를 누르면 새 탭에서 원본 크기 (2026-12-29)
  const css = document.createElement('style');
  css.textContent = `.dm-mbox.wide:has(img[alt$="시프트 이미지"]){width:min(1280px,96vw);max-height:95vh}
  .dm-mbox:has(img[alt$="시프트 이미지"]) .dm-mfoot{position:sticky;bottom:-18px;background:#fff;margin:10px -20px -18px;padding:12px 20px;border-top:1px solid #eceee7}
  .dm-mbox img[alt$="시프트 이미지"]{cursor:zoom-in}`;
  document.head.append(css);
  document.addEventListener('click', e => { const i = e.target; if (i && i.matches && i.matches('.dm-mbox img[alt$="시프트 이미지"]')) window.open(i.src, '_blank'); });

  const load = () => window.html2canvas ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = SRC; s.onload = ok; s.onerror = no; document.head.append(s);
  });

  const shot = window.dmShShot; if (!shot) return;
  window.dmShShot = async btn => {
    if (btn) btn.disabled = true;
    try {
      await load();
      const h = window.html2canvas;
      if (h && !h._prevm) { const w = (box, opt) => { try { fix(box); if (window.dmShBandInto) window.dmShBandInto(box); } catch (e) { console.warn(e); } return h(box, opt); }; w._prevm = true; window.html2canvas = w; }
    } catch (e) { /* 불러오기 실패 안내는 원래 함수가 함 */ }
    return shot(btn);
  };
})();
