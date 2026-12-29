/* ==========================================================
   시프트 관리 · 주간 보기: 요일마다 이름 줄 맞추기 + 그 주 퇴사·입사 표시 (2026-12-29)
   - 주중에 그만두거나 들어온 사람도 그 주에는 7일 내내 같은 줄에 자리를 둠 → 다음 주부터는 안 나옴
   - 없는 날 칸: 퇴사 후 '12/31 퇴사' / 입사 전 '1/2 입사' / 그 외(매장 이동 등) '—'
   - 직원 / PT / 본사 지원 사이에 얇은 선 (구분은 시프트 데이터 shift_data의 kind)
   - 표시만 함: 근무 인원·휴무 계산·저장된 시프트에는 영향 없음. 화면과 '이미지로 공유'에 같이 적용
   - 45-org-stores.js는 고치지 않음. 퇴사일·입사일은 휴무 카운터 데이터(shift_counter)에서 읽음
     (매장 사원은 본인 자료만 읽혀서 다른 사람 칸은 '—'로 나옴)
   ========================================================== */
(function(){
  const pad = n => String(n).padStart(2, '0');
  const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
  const css = document.createElement('style');
  css.textContent = `.sl.gone{background:#f7f7f4;color:#a9afa1}.sl.gone:before{background:#dcdfd6}.sl.gone b{font-weight:500}.sl.gone .ro{color:#b5bbad;font-weight:400}
  .sl.gone.q .ro{color:#a3262c;font-weight:600}.sl.gone.j .ro{color:#2a56a8;font-weight:600}
  .sls .dm-gl{border-top:1px solid #cfd4c7;margin:4px 0;grid-column:1/-1}`;
  document.head.append(css);

  const keyOf = el => { const b = el.querySelector('b'); return b ? (b.firstChild ? b.firstChild.textContent : '') + '|' + el.style.getPropertyValue('--pc') : ''; };

  // 퇴사일·입사일 (빈 칸이 생긴 주에만 읽고 30초 동안 다시 씀)
  const mem = {};
  function people(ym){
    if (!mem[ym] || Date.now() - mem[ym].t > 30000) mem[ym] = { t: Date.now(), p: Promise.resolve(window.SB.rpc('shift_counter', { p_ym: ym })).then(r => (r && r.data && r.data.people) || []).catch(() => []) };
    return mem[ym].p;
  }

  // 직원·PT·본사 구분: 시프트를 불러올 때 지나가는 명단에서 이름별 구분만 적어 둠
  const kind = {}, GRP = { staff: 0, pt: 1, tmp: 1, sup: 2 };
  const grp = k => kind[k.split('|')[0]] ?? 0;
  function hook(){
    const S = window.SB; if (!S || !S.rpc || S._shKind) return;
    const o = S.rpc; S._shKind = true;
    S.rpc = function(fn){
      const q = o.apply(this, arguments);
      return fn !== 'shift_data' ? q : Promise.resolve(q).then(x => { ((x && x.data && x.data.roster) || []).forEach(p => { kind[p.name] = GRP[p.kind] ?? 0; }); return x; });
    };
  }

  function align(wk){
    wk.dataset.al = '1';
    const t = document.querySelector('#sh-body .dm-mnav b'), m = t && t.textContent.match(/(\d{4})년\s*(\d{1,2})월/); if (!m) return;
    const y = +m[1], mo = +m[2], pym = mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`, ym = `${y}-${pad(mo)}`;
    const cols = [...wk.querySelectorAll('.dm-col:not(.out)')].map(c => {
      const prev = c.classList.contains('prevm'), d = prev ? +c.querySelector('.dd b').textContent.split('/')[1] : +c.id.slice(3);
      const sls = c.querySelector('.sls'), map = new Map([...sls.querySelectorAll('.sl')].map(e => [keyOf(e), e]));
      return { prev, day: `${prev ? pym : ym}-${pad(d)}`, sls, map };
    });
    // 이름 순서 합치기: 앞 요일 순서를 기준으로, 새로 나온 사람은 바로 윗사람 다음 자리에
    const order = [];
    cols.forEach(c => { let at = -1; c.map.forEach((_, k) => { const i = order.indexOf(k); if (i < 0) order.splice(++at, 0, k); else at = i; }); });
    order.sort((a, b) => grp(a) - grp(b)); // 직원 → PT → 본사 (같은 구분 안에서는 순서 그대로)
    const holes = [], lines = order.some(k => grp(k) !== grp(order[0]));
    cols.forEach(c => {
      if (!lines && order.every(k => c.map.has(k)) && [...c.map.keys()].every((k, i) => k === order[i])) return;
      const ek = c.sls.querySelector('.dm-ek'); if (ek) ek.remove();
      order.forEach((k, i) => {
        if (i && grp(k) !== grp(order[i - 1])) { const l = document.createElement('div'); l.className = 'dm-gl'; c.sls.append(l); }
        let e = c.map.get(k);
        if (!e) {
          const src = cols.find(z => z.map.has(k)).map.get(k), nm = k.split('|')[0];
          e = document.createElement('div'); e.className = 'sl gone' + (src.classList.contains('dim') ? ' dim' : '');
          const b = document.createElement('b'), r = document.createElement('span'); b.textContent = b.title = nm; r.className = 'ro'; r.textContent = '—';
          e.append(b, r); holes.push({ e, r, nm, day: c.day });
        }
        c.sls.append(e);
      });
    });
    if (!holes.length || !window.SB) return;
    Promise.all([people(ym), cols.some(c => c.prev) ? people(pym) : []]).then(a => {
      const all = a.flat();
      holes.forEach(h => {
        const ps = all.filter(p => p.name === h.nm); if (!ps.length || new Set(ps.map(p => p.id)).size > 1) return; // 동명이인이면 표시 안 함
        const p = ps[0];
        if (p.out && h.day > p.out) { h.e.classList.add('q'); h.r.textContent = `${md(p.out)} 퇴사`; }
        else if (p.start && h.day < p.start) { h.e.classList.add('j'); h.r.textContent = `${md(p.start)} 입사`; }
      });
    });
  }

  const run = () => { hook(); const w = document.querySelector('#sh-view .dm-week:not([data-al])'); if (w) try { align(w); } catch (e) { console.warn(e); } };
  hook();
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
})();
