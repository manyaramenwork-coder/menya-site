/* ==========================================================
   상단 메뉴 (2027-01-01) — 왼쪽 메뉴를 위로
   - 왼쪽 메뉴(#side)는 화면에서만 숨기고 그대로 그림: 새 메뉴·권한 처리는 지금까지처럼 #side에 하면 됨
   - 이 파일은 다 그려진 #side를 읽어 7개 묶음 + 설정으로 다시 보여 주기만 함
     → 등급별로 #side에서 빠진 메뉴는 여기에도 안 나옴
   - 묶음 아래 한 줄: 같은 묶음 화면끼리 바로 이동
   - 왼쪽 위 이름: 사이트 이동 (관리자·본사만) / 매장 계정은 대시보드로
   - 좁은 화면(1100px 이하): 오른쪽 위 버튼 → 전체 메뉴
   ========================================================== */
(function(){
  const side = document.getElementById('side'), top = document.querySelector('.top'), wrap = document.querySelector('.wrap');
  if (!side || !top || !wrap) return;
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const V = '<svg class="tn-v" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';
  // 왼쪽 메뉴 제목 → [위쪽 묶음, 펼쳤을 때 소제목]
  const MAP = {
    '대시보드': ['대시보드', ''],
    '공지사항': ['소통', '공지·연락'], '연락망': ['소통', '공지·연락'], '상신·결재': ['소통', '상신·결재'],
    '직영점 관리': ['직영점', '직원·근무'], '인사관리': ['직영점', '직원·근무'],
    '가맹점': ['가맹점', ''], '가맹점 현황': ['가맹점', '매장'],
    '제때 관리': ['물류', '제때 관리'], '본사 발주·재고': ['물류', '본사 발주·재고'],
    '매뉴얼 관리': ['자료실', '매뉴얼'], '거래처·계정 관리': ['자료실', '거래처·계정'],
    '회사·조직 설정': ['설정', '회사'], '사용자 관리': ['설정', '사용자']
  };
  // 하위 메뉴 이름으로 따로 옮기는 것
  const ITEM = {
    '가맹점 매출 조회': ['가맹점', '매장'], '직영점 매출 조회': ['직영점', '매출'], '목표매출': ['직영점', '매출'],
    '가맹점 현황': ['가맹점', '매장'], '점주 계정': ['가맹점', '매장'],
    'FC다움 공지': ['가맹점', 'FC다움'], 'FC다움 발주': ['가맹점', 'FC다움']
  };
  const ORDER = ['대시보드', '소통', '직영점', '가맹점', '물류', '자료실', '설정'];
  const SITES = [['W', '#161616', 'MENYA WORKS', '본사·직영점 업무', ''],
    ['영', '#c62429', '영업관리', '상권·시장 분석, 샵인샵 영업', 'https://crm.menyamatsuri.work/'],
    ['P', '#1d2f4f', '멘야 파트너스', '점주님이 보는 화면', 'https://store.menyamatsuri.work/']];

  const user = () => (typeof SESSION !== 'undefined' && SESSION && SESSION.user) || null;
  const hq = () => { const u = user(); return !!u && (u.role === 'admin' || u.role === 'hq'); };
  const text = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
  const badge = el => { const b = el.querySelector('.nt-badge'); return b ? b.textContent.trim() : ''; };
  const pageOf = el => ((el.getAttribute('onclick') || '').match(/go\('([^']+)'/) || [])[1] || '';

  let active = 'dash', MODEL = [], FLAT = [], openKey = '', byHover = false, ht = 0;

  /* ---------- #side 읽기 ---------- */
  function read(){
    const by = {}; ORDER.forEach(k => { by[k] = []; });
    const add = (g, col, el, name) => {
      const page = pageOf(el);
      by[g].push({ g, col, el, name, page, badge: badge(el), href: el.getAttribute('href') || '',
        on: page ? page === active : el.classList.contains('on') });
    };
    side.querySelectorAll('.nav-items > .cat').forEach(cat => {
      if (cat.querySelector('.soon')) return;                 // 준비 중 메뉴는 완성될 때까지 숨김
      if (text(cat) === '브랜드 채널') return;                 // 대시보드 인사말 옆 그림 버튼으로 (71번 파일)
      if (text(cat) === '분석 시스템') return;                 // 2027-01-02 영업관리 '시장 분석'으로 옮김
      const name = text(cat), sub = cat.nextElementSibling && cat.nextElementSibling.classList.contains('sub') ? cat.nextElementSibling : null;
      const to = MAP[name] || ['자료실', name];
      if (!sub) return add(to[0], to[1], cat, name);
      sub.querySelectorAll('a').forEach(a => {
        const t = text(a) || a.textContent.trim(), m = ITEM[t];
        if (m) return add(m[0], m[1], a, t);
        add(to[0], name === '가맹점' ? '파트너스 앱' : to[1] || name, a, t);
      });
    });
    MODEL = ORDER.map(k => {
      const cols = []; by[k].forEach(i => { let c = cols.find(x => x[0] === i.col); if (!c) cols.push(c = [i.col, []]); c[1].push(i); });
      const pos = { '매장': 0, '직원·근무': 0 }; cols.sort((a, b) => (pos[a[0]] ?? 1) - (pos[b[0]] ?? 1));
      const items = cols.flatMap(c => c[1]);
      return { k, cols, items, on: items.some(i => i.on), n: items.reduce((s, i) => s + (parseInt(i.badge) || 0), 0) };
    }).filter(g => g.items.length);
    FLAT = MODEL.flatMap(g => g.items);
  }

  /* ---------- 그리기 ---------- */
  top.insertAdjacentHTML('afterbegin', '<div class="tn-l" id="tn-logo"></div><nav class="tn-m" id="tn-m" aria-label="주요 메뉴"></nav>');
  const userBox = top.querySelector('.user'), avEl = userBox.querySelector('.av');
  avEl.insertAdjacentHTML('beforebegin', '<button type="button" class="tn-pill" id="tn-set" data-g="설정" aria-haspopup="true" aria-expanded="false" hidden>설정</button><button type="button" class="tn-pill red" id="tn-new" hidden>상신하기</button>');
  userBox.appendChild(top.querySelector('.ham'));
  top.insertAdjacentHTML('beforeend', '<div class="tn-mega" id="tn-mega" hidden></div><div class="tn-sites" id="tn-sites" hidden></div>');
  wrap.insertAdjacentHTML('beforebegin', '<nav class="tn-sub" id="tn-sub" aria-label="같은 묶음 메뉴" hidden></nav>');
  document.getElementById('app').insertAdjacentHTML('beforeend', '<div class="tn-sheet" id="tn-sheet" role="dialog" aria-label="전체 메뉴" hidden></div>');
  const $ = id => document.getElementById(id);
  const idx = i => FLAT.indexOf(i);
  const item = (i, cls) => i.href
    ? `<a class="${cls || ''}" href="${h(i.href)}" target="_blank" rel="noopener">${h(i.name)}<em>↗</em></a>`
    : `<button type="button" class="${cls || ''} ${i.on ? 'on' : ''}" ${i.on ? 'aria-current="page"' : ''} data-i="${idx(i)}">${h(i.name)}${i.badge ? `<i>${h(i.badge)}</i>` : ''}</button>`;
  const single = g => g.items.length === 1 && !g.items[0].href;
  const put = (el, html) => { if (el.__h !== html) { el.__h = html; el.innerHTML = html; } };
  const siteList = () => '<p>사이트 이동</p>' + SITES.map(([a, c, n, d, u]) => {
    const inn = `<b class="tn-ic" style="background:${c}">${a}</b><span><strong>${n}</strong><small>${d}</small></span><em>${u ? '↗' : '현재'}</em>`;
    return u ? `<a href="${u}" target="_blank" rel="noopener">${inn}</a>` : `<button type="button" class="cur" data-home>${inn}</button>`; }).join('');

  function draw(){
    read();
    put($('tn-logo'), `<button type="button" id="tn-brand" ${hq() ? 'aria-haspopup="true" aria-expanded="false" title="사이트 이동"' : 'title="대시보드로"'}>MENYA WORKS<i>.</i>${hq() ? V : ''}</button>`);
    put($('tn-m'), MODEL.filter(g => g.k !== '설정').map(g =>
      `<button type="button" class="${g.on ? 'on' : ''}" data-g="${g.k}" ${g.k === '대시보드' || single(g) ? '' : 'aria-haspopup="true" aria-expanded="false"'}>${g.k}${g.n ? `<i class="tn-dot" title="${g.n}건"></i>` : ''}${g.k === '대시보드' || single(g) ? '' : V}</button>`).join(''));
    const set = MODEL.find(g => g.k === '설정');
    $('tn-set').hidden = !set; $('tn-set').classList.toggle('on', !!(set && set.on));
    $('tn-new').hidden = !FLAT.some(i => i.page === 'ap-mine') || typeof window.apNew !== 'function';
    // 같은 묶음 한 줄
    const cur = MODEL.find(g => g.on), list = cur ? cur.items.filter(i => !i.href) : [];
    const show = !!cur && cur.k !== '대시보드' && list.length > 1;
    $('tn-sub').hidden = !show;
    const before = $('tn-sub').__h;
    put($('tn-sub'), show ? list.map((i, n) => (n && list[n - 1].col !== i.col ? '<span class="tn-bar" aria-hidden="true"></span>' : '') + item(i)).join('') : '');
    if (show && before !== $('tn-sub').__h) { const o = $('tn-sub').querySelector('.on'); if (o) $('tn-sub').scrollLeft = o.offsetLeft - 24; }
    if (openKey) drawMega(openKey);
    if (!$('tn-sheet').hidden) drawSheet();
  }

  /* ---------- 펼침 메뉴 ---------- */
  function mark(){
    top.querySelectorAll('[data-g]').forEach(b => { const on = b.dataset.g === openKey; b.classList.toggle('op', on); if (b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', String(on)); });
  }
  // 2027-01-01: 한 묶음씩이 아니라 전체 카테고리를 한 번에 보여 줌. k = 지금 가리킨 묶음(제목만 강조)
  function drawMega(k){
    const L = MODEL.filter(g => g.k !== '대시보드'); if (!L.length) return closeAll();
    openKey = k;
    put($('tn-mega'), `<div class="tn-all" style="--n:${L.length}">` + L.map(g => `<section data-c="${g.k}"><h3>${g.k}</h3>${g.cols.map(([t, l]) =>
      `${g.cols.length > 1 ? `<h4>${h(t)}</h4>` : ''}${l.map(i => item(i)).join('')}`).join('')}</section>`).join('') + '</div>');
    $('tn-mega').querySelectorAll('[data-c]').forEach(e => e.classList.toggle('hot', e.dataset.c === k));
    $('tn-mega').hidden = false; $('tn-sites').hidden = true; mark();
  }
  function closeAll(){
    openKey = ''; byHover = false; clearTimeout(ht); $('tn-mega').hidden = true; $('tn-sites').hidden = true; mark();
    const b = $('tn-brand'); if (b && b.hasAttribute('aria-expanded')) b.setAttribute('aria-expanded', 'false');
  }
  const home = () => { closeAll(); closeSheet(); go('dash'); };
  function pick(e){
    const b = e.target.closest('[data-i]'), a = e.target.closest('a[href]');
    if (a) { closeAll(); closeSheet(); return; }
    if (e.target.closest('[data-home]')) return home();
    if (!b) return;
    const i = FLAT[+b.dataset.i]; closeAll(); closeSheet();
    if (i) i.el.click();                                       // 원래 왼쪽 메뉴를 누른 것과 똑같이 동작
  }
  top.addEventListener('click', e => {
    const g = e.target.closest('[data-g]');
    if (g) {
      const m = MODEL.find(x => x.k === g.dataset.g);
      if (m && (m.k === '대시보드' || single(m))) { closeAll(); m.items[0].el.click(); return; }
      // 마우스로 이미 펼쳐진 상태에서 누르면 닫히지 않고 그대로 고정
      if (openKey === g.dataset.g && !byHover) return closeAll();
      byHover = false; return drawMega(g.dataset.g);
    }
    if (e.target.closest('#tn-brand')) {
      if (!hq()) return home();
      const was = $('tn-sites').hidden; closeAll();
      if (was) { put($('tn-sites'), siteList()); $('tn-sites').hidden = false; $('tn-brand').setAttribute('aria-expanded', 'true'); }
      return;
    }
    if (e.target.closest('#tn-new')) { closeAll(); return window.apNew(); }
    if (e.target.closest('#tn-mega,#tn-sites')) return pick(e);
    closeAll();
  });
  /* 마우스를 올리면 펼치고, 메뉴 밖으로 나가면 닫음. 스치기만 할 때 열리지 않게 조금 기다림 */
  const mouse = e => e.pointerType === 'mouse' && window.innerWidth > 1100;
  const wait = (f, ms) => { clearTimeout(ht); ht = setTimeout(f, ms); };
  $('tn-m').addEventListener('pointerover', e => {
    const b = mouse(e) && e.target.closest('[data-g]'); if (!b) return;
    const k = b.dataset.g;
    if (k === '대시보드') { if (openKey && byHover) wait(closeAll, 250); return; }
    if (!$('tn-sites').hidden) return;
    wait(() => { if (!openKey) byHover = true; drawMega(k); }, openKey ? 60 : 140);
  });
  $('tn-mega').addEventListener('pointerover', e => { if (mouse(e)) clearTimeout(ht); });
  top.addEventListener('pointerleave', e => { if (mouse(e)) { clearTimeout(ht); if (openKey && byHover) wait(closeAll, 300); } });
  // 마우스로 누른 뒤 화면 캡처 등으로 돌아왔을 때 검은 테두리가 남지 않게
  top.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail > 0) b.blur(); });
  $('tn-sub').addEventListener('click', pick);
  document.addEventListener('click', e => { if (!e.target.closest('.top')) closeAll(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const k = openKey, s = !$('tn-sites').hidden; closeAll(); closeSheet();
    const f = k ? top.querySelector(`[data-g="${k}"]`) : s ? $('tn-brand') : null; if (f) f.focus();
  });

  /* ---------- 좁은 화면: 전체 메뉴 ---------- */
  const IC = { '대시보드': '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', '소통': '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', '직영점': '<path d="M4 9l2-5h12l2 5v2H4zM6 11v9h12v-9M10 20v-5h4v5"/>',
    '가맹점': '<circle cx="12" cy="5.5" r="2.5"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M12 8v4M6.5 15.7L12 12l5.5 3.7"/>', '물류': '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
    '분석': '<path d="M5 20v-7M12 20V4M19 20v-10"/>', '자료실': '<path d="M3 6h7l2 3h9v10H3z"/>', '설정': '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2.1 2.100M16.3 16.300l2.1 2.100M5.6 18.400l2.1-2.100M16.3 7.700l2.1-2.1"/>' };
  const icon = k => `<span class="tn-gi"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg></span>`;
  let sheetKey = '';
  function drawSheet(){
    put($('tn-sheet'), `<div class="tn-sh"><b>MENYA WORKS<i>.</i></b><button type="button" data-x>닫기</button></div><div class="tn-sb">` +
      MODEL.map(g => { const n = g.n ? `<i>${g.n}</i>` : '', op = sheetKey === g.k;
        return g.k === '대시보드' || single(g)
          ? `<div class="tn-gc"><button type="button" class="tn-g ${g.on ? 'on' : ''}" data-i="${idx(g.items[0])}">${icon(g.k)}<span>${g.k}${n}</span><svg class="tn-v go" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg></button></div>`
          : `<div class="tn-gc ${op ? 'op' : ''}"><button type="button" class="tn-g ${g.on ? 'on' : ''}" data-s="${g.k}" aria-expanded="${op}">${icon(g.k)}<span>${g.k}${n}</span>${V}</button>` +
            (op ? `<div class="tn-gs">${g.cols.map(([t, l]) => `${g.cols.length > 1 ? `<h4>${h(t)}</h4>` : ''}${l.map(i => item(i)).join('')}`).join('')}</div>` : '') + '</div>'; }).join('') +
      (hq() ? `<div class="tn-sites in">${siteList()}</div>` : '') + '</div>');
  }
  function openSheet(){ const c = MODEL.find(g => g.on); sheetKey = c ? c.k : ''; closeAll(); $('tn-sheet').hidden = false; drawSheet(); document.documentElement.classList.add('tn-lock'); top.querySelector('.ham').setAttribute('aria-expanded', 'true'); const x = $('tn-sheet').querySelector('[data-x]'); if (x) x.focus(); }
  function closeSheet(){ $('tn-sheet').hidden = true; document.documentElement.classList.remove('tn-lock'); const b = top.querySelector('.ham'); if (b) b.setAttribute('aria-expanded', 'false'); }
  $('tn-sheet').addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { closeSheet(); return top.querySelector('.ham').focus(); }
    const s = e.target.closest('[data-s]');
    if (s) { sheetKey = sheetKey === s.dataset.s ? '' : s.dataset.s; return drawSheet(); }
    pick(e);
  });
  toggleSide = function(){ $('tn-sheet').hidden ? openSheet() : closeSheet(); };
  closeSide = function(){ closeSheet(); closeAll(); };
  window.addEventListener('resize', () => { if (window.innerWidth > 1100 && !$('tn-sheet').hidden) closeSheet(); });

  /* ---------- 왼쪽 메뉴가 바뀔 때마다 따라감 ---------- */
  const base = renderSide;
  renderSide = function(a){ if (a) active = a; const r = base.apply(this, arguments); later(); return r; };
  let t = 0;
  const later = () => { if (t) return; t = setTimeout(() => { t = 0; try { draw(); } catch (e) { console.warn('상단 메뉴 실패', e); } }, 0); };
  new MutationObserver(later).observe(side, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  active = window.__curPage || 'dash';
  try { draw(); } catch (e) { console.warn('상단 메뉴 실패', e); }
})();
