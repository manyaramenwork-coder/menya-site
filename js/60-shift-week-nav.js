/* ==========================================================
   시프트 관리 · 주간 보기: 달을 넘어 주차 이어 넘기기 (2026-12-27)
   - 마지막 주차에서 › → 다음 달 1주차 / 1주차에서 ‹ → 지난달 마지막 주차
   - 45-org-stores.js는 고치지 않음. 거기서 막아 둔(disabled) 끝 화살표만 풀어서
     달 넘기기(dmShMonth) + 주차 고르기(dmShCw)로 이어 줌
   ========================================================== */
(function(){
  const $ = s => document.querySelector('#sh-body ' + s);
  let going = null; // { n: 1 | -1, from: 넘기기 전 달 글자 }

  function jump(n){
    const m = $('.dm-mnav b');
    if (going || !m || !window.dmShMonth) return; // 불러오는 중 연달아 누르면 달이 건너뛰는 것 방지
    going = { n, from: m.textContent };
    window.dmShMonth(n);
  }

  function sync(){
    if (going) {
      const m = $('.dm-mnav b');
      if (!m) going = null;                       // 불러오기 실패 · 다른 화면으로 나감
      else if (m.textContent !== going.from) {    // 새 달이 그려짐 → 맞는 주차로
        const n = going.n; going = null;
        window.dmShCw(n > 0 ? 0 : document.querySelectorAll('#sh-body .dm-wt button').length - 1);
      }
    }
    const b = document.querySelectorAll('#sh-body .dm-wnav button');
    if (b.length !== 2) return;
    [[b[0], -1, '이전 달 마지막 주'], [b[1], 1, '다음 달 1주차']].forEach(([el, n, label]) => {
      if (!el.disabled) return;
      el.disabled = false; el.title = label; el.setAttribute('aria-label', label);
      el.onclick = () => jump(n);
    });
  }

  new MutationObserver(sync).observe(document.body, { childList:true, subtree:true });
})();
