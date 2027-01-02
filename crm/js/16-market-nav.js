/* 시장 분석 — 영업관리 메뉴·화면 전환에 연결. 14-add-boot.js보다 먼저 불러와야 함
   - 메뉴에서 빼거나 이름을 바꾸려면 아래 NAV_GROUPS.splice 줄과 TITLES 줄만 고치면 됨
   - 불러오는 순서: 16-market-base(공용·모양) → trend → near → cost → comp → nav(이 파일) → 14-add-boot
   - 다른 메뉴에 갔다가 바로 돌아오면 보던 결과를 그대로 두고, 네 화면끼리 옮겨 다니면 새로 그림
   - 워크스페이스의 같은 메뉴는 새 디자인(/next)에서만 뺐고, 기존 주소에는 전환할 때까지 그대로 있음
   - 권한: 영업관리에 들어올 수 있는 계정이면 메뉴가 보임. 자료를 볼 수 있는지는 서버가 최종 확인
   - 상권분석(#area)은 예비점주 상담용 보고서, 주변 경쟁점(#near)은 우리 매장 주변 변화 확인용이라 따로 둠 */
(function(){
  const V = { trend: 'trend', near: 'area', cost: 'cost', comp: 'comp' };
  const el = document.createElement('div'); el.id = 'an'; el.innerHTML = '<div id="main"></div>';
  Object.keys(V).forEach(k => { const s = document.createElement('section'); s.id = 'sec-' + k; s.className = 'sec'; s.hidden = true; document.querySelector('main.wrap').appendChild(s); if (!VIEWS.includes(k)) VIEWS.push(k); });
  Object.assign(IC, { trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>', near: IC.pin, cost: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12v6c0 1.700 3.600 3 8 3s8-1.300 8-3v-6"/>', comp: '<path d="M4 9h16l-1-5H5z"/><path d="M5 9v11h14V9"/><path d="M9 20v-5h6v5"/>', market: '<path d="M5 20v-7M12 20V4M19 20v-10"/>' });
  NAV_GROUPS.splice(1, 0, ['시장 분석', [['trend', '트렌드 분석', '네이버 검색 관심도 흐름'], ['near', '주변 경쟁점', '매장 주변 업소와 개업·폐업'], ['cost', '식자재 분석', '도·소매 시세'], ['comp', '경쟁사 분석', '경쟁 브랜드 출점·폐점']]]);
  GROUP_IC['시장 분석'] = 'market';
  Object.assign(TITLES, { trend: '트렌드 분석', near: '주변 경쟁점', cost: '식자재 분석', comp: '경쟁사 분석' });
  let drawn = '';
  const loadBase = load;
  load = function(reset){
    const k = state.view;
    if (!V[k]) { if (drawn) { document.getElementById('inv-modal')?.remove(); window.__curPage = ''; } return loadBase(reset); }
    const sec = $('sec-' + k); if (el.parentNode !== sec) sec.appendChild(el);
    if (drawn === k && el.firstChild.childElementCount) { window.__curPage = V[k]; return; }   // 돌아왔을 때 보던 결과 그대로
    drawn = k; AN.go(V[k]);
    const g = AN.GUIDES[k], hero = el.querySelector('.page-hero'); if (g && hero) hero.insertAdjacentHTML('afterend', AN.pageGuide(g[0], g[1], g[2]));
  };
})();
