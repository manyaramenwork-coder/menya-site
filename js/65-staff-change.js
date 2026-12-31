/* ==========================================================
   근무 형태 변경일 + 시프트 이미지에 인원현황 (2026-12-29)
   1) 직원 현황 > 직원 정보 창: 구분·근무 형태·출근 요일을 바꾸면 '변경일' 칸이 나옴
      → 변경일 전은 예전 근무 형태, 그날부터 새 근무 형태로 휴무를 계산 (staff.chg에 이력으로 저장)
   2) 시프트 '이미지로 공유'(주간) 위쪽에 인원현황 한 줄: 인원·직원·PT·본사 지원·최근 변동(그 주와 지난주)
      월요일처럼 전원이 쉬는 날은 '런치 0 · 디너 0' 대신 '매장 휴무'
   3) 매장 이동일이 지난 직원은 새 매장 직원 목록에 '쌍용점에서 이동'으로 표시 (목록 구분은 서버 staff_data)
   4) 휴무 카운터: 같은 매장이 날짜별로 쪼개져 나오면 매장 이름 하나로
   - 45-org-stores.js는 고치지 않음. 화면에는 영향 없고 이미지용 복사본에만 넣음
   ========================================================== */
(function(){
  const WD = ['월','화','수','목','금','토','일'], SLOT = { L:'런치', D:'디너', F:'풀타임' };
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const md = s => `${+s.slice(5, 7)}/${+s.slice(8, 10)}`;
  const addD = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const L = {}; // 지나가는 자료: staff(직원 목록) · roster(달별 시프트 명단) · store

  function hook(){
    const S = window.SB; if (!S || !S.rpc || S._stChg) return;
    const o = S.rpc; S._stChg = true;
    S.rpc = function(fn, a){
      if (fn === 'staff_save' && a && a.p && a.p.id && window.dmF && +window.dmF.id === +a.p.id && window.dmF._chg !== undefined) a.p.chg_from = window.dmF._chg;
      const q = o.apply(this, arguments);
      if (fn === 'staff_data') return Promise.resolve(q).then(r => { L.staff = (r && r.data && r.data.list) || []; return r; });
      if (fn === 'shift_data') return Promise.resolve(q).then(r => { if (r && r.data) { L.store = +a.p_store; (L.roster = L.roster || {})[a.p_store + '|' + a.p_ym] = r.data.roster || []; } return r; });
      return q;
    };
  }

  // ---------- 1) 변경일 칸 ----------
  const sig = p => JSON.stringify([p.kind, p.kind === 'staff' ? p.wk || 6 : null, p.kind === 'pt' ? [...(p.days || [])].sort() : [], p.kind === 'pt' ? p.slot : null]);
  const work = p => p.kind === 'staff' ? `주${p.wk || 6}일` : `${(p.days || []).length === 7 ? '매일' : [...(p.days || [])].sort().map(i => WD[i]).join('·')} ${SLOT[p.slot] || ''}`.trim();
  function form(){
    const F = window.dmF, n = document.getElementById('st-n'); if (!F || !n || !F.id || !['staff', 'pt'].includes(F.kind)) return;
    const fg = n.closest('.dm-fg'); if (!fg || fg.dataset.chg) return; fg.dataset.chg = '1';
    const p = (L.staff || []).find(x => x.id === F.id); if (!p) return;
    const last = (p.chg || []).slice(-1)[0], diff = sig(p) !== sig(F);
    if (!diff && !last) { delete F._chg; return; }
    if (F._diff !== diff) { F._diff = diff; F._chg = diff ? today() : last.from; }
    const st = [...fg.querySelectorAll('label.f2')].find(l => /^입사일/.test(l.textContent.trim())); if (!st) return;
    const from = diff ? p : last, k = x => x.kind === 'pt' ? 'PT ' : '직원 ';
    const d = document.createElement('div'); d.className = 'f2 wide';
    d.innerHTML = `<span>근무 형태 변경일 <em>(${esc(k(from) + work(from))} → ${esc(k(F) + work(F))})</em></span><input type="date" style="max-width:200px" value="${esc(F._chg)}"><em class="dm-note2">이 날짜부터 새 근무 형태로 휴무를 계산해요. 비우면 지난달까지 전부 새 근무 형태로 다시 계산돼요. 이미 채워진 시프트 칸은 바뀌지 않아요.</em>`;
    d.querySelector('input').onchange = e => { F._chg = e.target.value; };
    st.before(d);
  }

  // ---------- 2) 이미지 위 인원현황 ----------
  const at = (p, day) => { const e = (p.chg || []).find(c => day < c.from); return e ? { ...p, ...e } : p; }; // 그날의 근무 형태
  async function band(){
    const wk = document.querySelector('#sh-view .dm-week'), t = document.querySelector('#sh-body .dm-mnav b'), m = t && t.textContent.match(/(\d{4})년\s*(\d{1,2})월/);
    if (!wk || !m || !L.store) return '';
    const y = +m[1], mo = +m[2], ym = `${y}-${pad(mo)}`, pym = mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`;
    const cols = [...wk.querySelectorAll('.dm-col[id^="shc"]')]; if (!cols.length) return '';
    const last = cols[cols.length - 1], dd = +last.id.slice(3), end = `${ym}-${pad(dd)}`;
    const mon = addD(end, -[...wk.children].indexOf(last)), lo = addD(mon, -7);
    const C = await Promise.all([ym, pym].map(x => Promise.resolve(window.SB.rpc('shift_counter', { p_ym: x })).then(r => (r && r.data) || {}).catch(() => ({}))));
    const info = {}, stores = { ...(C[1].stores || {}), ...(C[0].stores || {}) };
    [C[1], C[0]].forEach(c => (c.people || []).forEach(p => { info[p.id] = p; }));
    const R = L.roster[L.store + '|' + ym] || [], RP = L.roster[L.store + '|' + pym] || [];
    const on = R.filter(p => (p.active || []).includes(dd)).map(p => at({ ...p, chg: (info[p.id] || {}).chg, mv: (info[p.id] || {}).mv }, end));
    const helper = p => p.kind === 'sup' || p.cc || (p.mv && p.mv.type === 'sup' && +p.mv.to === L.store);
    const S = on.filter(p => !helper(p) && p.kind === 'staff'), P = on.filter(p => !helper(p) && p.kind !== 'staff'), H = on.filter(helper);
    // 최근 변동: 지난주 월요일 ~ 이번 주 마지막 날
    const inW = d => d && d >= lo && d <= end, ev = [], here = new Set([...R, ...RP].map(p => p.id)), nm = id => stores[id] || '다른 매장';
    Object.values(info).forEach(p => {
      const v = p.mv, mvIn = v && v.type === 'move' && +v.to === L.store;
      if (!here.has(p.id) && !mvIn) return;
      if (+p.home !== L.store && !mvIn) return;
      if (p.out && p.out < mon && inW(p.start)) return; // 들어왔다가 이번 주 전에 이미 그만둔 사람은 뺌
      if (inW(p.start)) ev.push([p.start, p.name, `${md(p.start)} 입사`, '#2a56a8']);
      if (inW(p.out)) ev.push([p.out, p.name, `${md(p.out)} 퇴사`, '#a3262c']);
      if (v && v.type === 'move' && inW(v.date)) ev.push([v.date, p.name, mvIn ? `${md(v.date)} ${nm(p.home)}에서 이동` : `${md(v.date)} ${nm(v.to)}으로 이동`, '#6b3f93']);
      (p.chg || []).forEach((c, i, a) => { if (!inW(c.from)) return;
        const n = a[i + 1] || L.roster[L.store + '|' + ym].find(x => x.id === p.id) || p, k = c.kind !== n.kind;
        ev.push([c.from, p.name, `${md(c.from)}부터 ${k && c.kind === 'pt' ? 'PT' : work(c)} → ${k ? (n.kind === 'pt' ? 'PT' : `직원 ${work(n)}`) : work(n)}`, '#2a56a8']); });
    });
    ev.sort((a, b) => a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0);
    const pr = (n, s) => `<span style="display:inline-block;white-space:nowrap;margin-right:12px"><b style="font-weight:600">${esc(n)}</b> <span style="color:#8a9181;font-size:11.5px">${esc(s)}</span></span>`;
    const cell = (h, n, b, f) => `<div style="flex:${f};min-width:0;padding:11px 14px;border-left:1px solid #e3e6dd"><div style="font-size:11.5px;color:#6b7364;margin-bottom:5px;line-height:20px">${h}${n == null ? '' : ` <b style="font-size:15px;color:#2f372a;margin-left:3px">${n}명</b>`}</div><div style="font-size:12.5px;line-height:1.7">${b}</div></div>`;
    const none = '<span style="color:#b5bbad">없음</span>';
    return `<div style="padding:11px 18px 11px 16px;flex:none"><div style="font-size:11.5px;color:#6b7364;margin-bottom:3px;line-height:20px">매장 인원 · ${md(end)} 기준</div><div style="font-size:25px;font-weight:700;line-height:1.3">${S.length + P.length}<span style="font-size:13px;font-weight:500;margin-left:2px">명</span></div></div>`
      + cell('직원', S.length, S.map(p => pr(p.name, work(p))).join('') || none, 2.4)
      + (P.length ? cell('PT', P.length, P.map(p => pr(p.name, work(p))).join(''), 1.35) : '')
      + (H.length ? cell(H.some(p => p.kind !== 'sup') ? '지원 · 겸직' : '본사 지원', H.length, H.map(p => pr(p.name, p.kind === 'sup' ? p.rank || '본사' : `${p.from || ''} ${p.cc ? '겸직' : '지원'}`.trim())).join(''), 1.4) : '')
      + (ev.length ? cell('최근 변동', null, ev.map(e => `<div style="white-space:nowrap"><b style="font-weight:600">${esc(e[1])}</b> <b style="color:${e[3]};font-weight:600">${esc(e[2])}</b></div>`).join(''), 1.9) : '');
  }

  const shot = window.dmShShot;
  if (shot) window.dmShShot = async btn => {
    if (btn) btn.disabled = true;
    let html = ''; try { hook(); html = await band(); } catch (e) { console.warn('인원현황', e); }
    window._shBand = html;
    return shot(btn);
  };
  // 이미지로 찍기 직전에 복사본 위에 넣음 (63번 파일이 html2canvas를 준비한 뒤 부름)
  window.dmShBandInto = box => {
    // 근무자가 한 명도 없고 쉬는 사람만 있는 날 = 매장 휴무
    box.querySelectorAll('.dm-week .dm-col').forEach(c => {
      const n = c.querySelector('.n'), sl = [...c.querySelectorAll('.sl:not(.gone):not(.N)')]; if (!n || !sl.length) return;
      if ([...n.querySelectorAll('b')].every(b => b.textContent.trim() === '0') && sl.every(e => e.classList.contains('O') || e.classList.contains('V'))) { n.style.height = n.offsetHeight + 'px'; n.innerHTML = '<span style="color:#c62429;font-weight:700;font-size:12px;line-height:17px">매장 휴무</span>'; }
    });
    const w = box && box.querySelector && box.querySelector('.dm-week'); if (!w || !window._shBand) return;
    const d = document.createElement('div'); d.style.cssText = 'display:flex;border:1px solid #e3e6dd;border-radius:10px;background:#fafaf7;margin-bottom:12px;overflow:hidden';
    d.innerHTML = window._shBand; w.before(d);
  };

  // ---------- 3) 직원 현황: 옮겨 온 직원 표시 ----------
  function moved(){
    const B = document.getElementById('st-body'); if (!B) return;
    (L.staff || []).forEach(p => {
      if (!p.moved_from) return;
      const btn = B.querySelector(`.dm-nm[onclick="dmStEdit(${p.id})"]`), tr = btn && btn.closest('tr'); if (!tr || tr.dataset.mv) return; tr.dataset.mv = '1';
      const nmTd = btn.closest('td'), cc = nmTd.querySelector('small.dm-chip.mv'), e = tr.querySelector('.dm-mvb'); if (e) e.remove();
      if (cc) { const own = (p.cc || []).indexOf(+p.mv.to), a = cc.textContent.replace(/^겸직\s*/, '').split('·'); if (own >= 0) a.splice(own, 1); a.length ? cc.textContent = '겸직 ' + a.join('·') : cc.remove(); }
      const chip = [...tr.querySelectorAll('.dm-chip.mv')].find(x => !nmTd.contains(x)); if (chip) chip.textContent = `${md(p.mv.date)} ${p.moved_from}에서 이동`;
    });
  }
  // ---------- 4) 휴무 카운터 근무 매장 정리 ----------
  function segs(){
    document.querySelectorAll('#sh-body .dm-sgs').forEach(g => {
      const a = [...g.querySelectorAll('.dm-sg')]; if (a.length < 2) return;
      const n = a.map(x => x.textContent.trim().replace(/\s+[\d~]+$/, '')); if (new Set(n).size > 1) return;
      a.slice(1).forEach(x => x.remove()); a[0].textContent = n[0];
    });
  }

  hook();
  new MutationObserver(() => { hook(); form(); ccPick(); moved(); segs(); }).observe(document.body, { childList: true, subtree: true });
  // ---------- 겸직 매장: 버튼 → 고르는 칸 (직영점이 늘어나도 여러 곳을 고를 수 있게) ----------
  function ccPick(){
    const F = window.dmF, bs = [...document.querySelectorAll('#dm-modal .dm-dsel button[onclick^="dmStCc("]')]; if (!F || !bs.length) return;
    const box = bs[0].parentElement, all = bs.map(b => [+b.getAttribute('onclick').match(/\d+/)[0], b.textContent.trim()]), cc = (F.cc || []).map(Number);
    const on = all.filter(a => cc.includes(a[0])), off = all.filter(a => !cc.includes(a[0]));
    box.className = 'dm-cc';
    box.innerHTML = `<select aria-label="겸직 매장 고르기" ${off.length ? '' : 'disabled'} onchange="if(this.value)dmStCc(+this.value)"><option value="">${!off.length ? '모두 골랐어요' : on.length ? '매장 더 고르기' : '없음 (이 매장만)'}</option>${off.map(a => `<option value="${a[0]}">${esc(a[1])}</option>`).join('')}</select>`
      + on.map(a => `<span class="dm-cc-on">${esc(a[1])}<button type="button" aria-label="${esc(a[1])} 빼기" onclick="dmStCc(${a[0]})">✕</button></span>`).join('');
  }
  const css = document.createElement('style');
  css.textContent = `.dm-dsel{flex-wrap:wrap}.dm-cc{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.f2 .dm-cc select{width:calc(50% - 7px);min-width:170px}.dm-cc-on{display:inline-flex;align-items:center;background:#2d3726;color:#fff;font-size:12.5px;font-weight:600;border-radius:8px;height:38px;padding:0 4px 0 13px;white-space:nowrap}.dm-cc-on button{border:0;background:none;color:#c9d2c3;font-size:12px;padding:9px 9px;cursor:pointer}.dm-cc-on button:hover{color:#fff}`;
  document.head.appendChild(css);
})();
