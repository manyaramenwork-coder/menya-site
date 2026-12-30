/* ==========================================================
   직영점 관리 > 예상 시프트 (2026-12-30)
   - 채용·퇴사하면 요일별·날짜별 인원이 어떻게 되는지 짜보는 화면. 주간(기본 요일) → 한 달 자동 채움 → 월간에서 하루씩 고침
   - 주차별로 따로 고치기, 여행·휴가처럼 오래 빠지는 기간 넣기 (2026-12-30 추가)
   - 실제 시프트에는 쓰지 않음: shift_counter(읽기 전용)만 읽고, 짜는 중인 내용은 이 기기(localStorage)에 자동 저장
   - 💾 저장 / 📂 불러오기: 서버(shift_plans)에 이름 붙여 저장 → 본사와 그 매장 관리자가 같이 봄 (2026-12-30 추가)
     ※ shift_data는 안 열어 본 달을 새로 만들기 때문에 여기서 부르지 않음
   - 본사·관리자·매장 관리자만 (매장 관리자는 자기 매장만: dm_boot)
   ========================================================== */
(function(){
  const WD = ['월','화','수','목','금','토','일'], KEY = 'dm-plan-v2-', OLD = 'dm-plan-v1-';
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const role = () => (typeof SESSION !== 'undefined' && SESSION && SESSION.user && SESSION.user.role) || '';
  const can = () => ['admin', 'hq', 'store'].includes(role());
  const say = m => { if (typeof toast === 'function') toast(m); };
  const ymAdd = (ym, n) => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`; };
  const nDays = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
  const dow = (ym, d) => (new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1, d)).getUTCDay() + 6) % 7;
  const nowYm = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  // 코드는 시프트 관리와 같음 (LW·DW 런치·디너 근무 / L·D 반휴 / LV·DV 반차 / V 월차 / SK 병가) + X 빠짐. PT·지원은 L·D = 런치·디너
  const NORM = { staff: { F:'F', LW:'LW', DW:'DW', L:'L', D:'D', H:'L', LV:'F', DV:'F', O:'O', V:'O', SK:'O', N:'N' },
    pt: { F:'F', L:'L', LW:'L', LV:'L', H:'L', D:'D', DW:'D', DV:'D', O:'O', V:'O', SK:'O', N:'N' } };
  const LUN = ['F', 'L', 'LW', 'LV'], DIN = ['F', 'D', 'DW', 'DV'];
  const P = { stores: [], cur: null, view: 'week', wk: 0, ym: null, base: null, st: null, seq: 0, cache: {} };

  async function rpc(fn, a){ const { data, error } = await window.SB.rpc(fn, a || {}); if (error) throw error; return data; }
  const counter = ym => (P.cache[ym] = P.cache[ym] || rpc('shift_counter', { p_ym: ym }).catch(e => { delete P.cache[ym]; throw e; }));

  // ---------- 저장 (이 기기에만) ----------
  const blank = () => ({ sims: [], real: {}, n: 0, plan: null, dirty: false });
  function load(){ try { const v2 = localStorage.getItem(KEY + P.cur), v1 = v2 ? null : localStorage.getItem(OLD + P.cur);
    const raw = JSON.parse(v2 || v1 || '{}'); P.st = Object.assign(blank(), raw);
    if (raw.dirty === undefined) P.st.dirty = !!((raw.sims || []).length || Object.keys(raw.real || {}).length); // 저장 기능 전에 짜던 내용
    if (v1) { const up = c => ({ L:'LW', D:'DW' }[c] || c); [...P.st.sims, ...Object.values(P.st.real)].forEach(x => { if (x.kind !== 'staff') return; if (x.pat) x.pat = x.pat.map(up); Object.keys(x.ov || {}).forEach(k => { x.ov[k] = up(x.ov[k]); }); }); } } catch (e) { P.st = blank(); } }
  function save(clean){ P.st.dirty = !clean; try { localStorage.setItem(KEY + P.cur, JSON.stringify(P.st)); } catch (e) {} }

  // ---------- 지금 직원: 그 달 명단 + 평소 요일 ----------
  function patOf(cells, ym, sid, kind){ // 요일마다 가장 많이 나온 근무
    const c = Array.from({ length: 7 }, () => ({}));
    cells.forEach(([d, s, k]) => { if (+s !== sid) return; const n = NORM[kind][k] || 'N', w = c[dow(ym, d)]; w[n] = (w[n] || 0) + 1; });
    return c.map(w => Object.keys(w).sort((a, b) => w[b] - w[a])[0] || null);
  }
  async function loadBase(){
    const seq = ++P.seq, sid = P.cur, now = nowYm(), nx = ymAdd(now, 1);
    const [M, A, B] = await Promise.all([counter(P.ym), counter(nx), counter(now)]);
    if (seq !== P.seq) return false;
    const src = [[nx, A], [now, B]], rows = [];
    const past = (list, id) => src.map(([ym, C]) => { const p = (C[list] || []).find(x => x.id === id); return p && patOf(p.cells || [], ym, sid, p.kind === 'staff' ? 'staff' : 'pt'); }).filter(Boolean);
    (M.people || []).forEach(p => {
      const mine = (p.cells || []).filter(c => +c[1] === sid); if (!mine.length) return;
      const home = p.mv && p.mv.type === 'move' ? [+p.home, +p.mv.to] : [+p.home], pt = p.kind === 'pt';
      const cand = past('people', p.id).filter(x => x.some(k => k && k !== 'N'));
      if (!home.includes(sid) && !cand.length) return; // 겸직인데 이 매장 근무가 없는 사람
      // 휴무 요일이 들어 있는 달을 우선 (새로 만든 달은 전부 출근으로 채워져 있음)
      const c = pt ? null : cand.find(x => x.includes('O')) || cand[0];
      const pat = WD.map((_, i) => pt ? ((p.days || []).includes(i) ? (p.slot || 'F') : 'N') : (c && c[i]) || 'F');
      rows.push({ id: 'r' + p.id, name: p.name, kind: pt ? 'pt' : 'staff', wk: pt ? null : p.wk || 6, pat, days: new Set(mine.map(x => x[0])) });
    });
    // 바이저가 이 매장에 주 3일 이상 나오면 '본사 지원'으로 같이 보여줌
    (M.svs || []).forEach(h => { // 근무가 들어 있는 가장 최근 달 하나만 봄 (매장을 옮겨 다니므로)
      const m = src.map(([ym, C]) => [ym, ((C.svs || []).find(x => x.id === h.id) || {}).cells || []]).find(([, c]) => c.some(k => !['O', 'N', 'V'].includes(k[2])));
      const c = m && patOf(m[1], m[0], sid, 'pt');
      if (c && c.filter(k => k && !'ON'.includes(k)).length >= 3) rows.push({ id: 'h' + h.id, name: h.name, kind: 'sup', wk: null, pat: c.map(k => k || 'N'), days: null }); });
    const o = { staff: 0, pt: 1, sup: 2 }; rows.sort((a, b) => o[a.kind] - o[b.kind]);
    P.base = rows; return true;
  }

  // ---------- 계산 ----------
  const inDay = (r, d) => !r.days || r.days.has(d);
  function rows(){
    const real = P.base.map(r => { const e = P.st.real[r.id] || {}; return { ...r, pat: e.pat || r.pat, ov: e.ov || {}, away: e.away || [], gone: !!e.gone }; });
    const sims = P.st.sims.map(s => ({ ...s, sim: true, days: null }));
    const g = k => [...real.filter(r => r.kind === k), ...sims.filter(r => r.kind === k)];
    return [...g('staff'), ...g('pt'), ...g('sup')];
  }
  const wkRows = list => list.filter(r => inDay(r, nDays(P.ym))); // 주간: 그 달 말일에 있는 사람 기준
  const key = d => `${P.ym}-${pad(d)}`, awayOf = (r, k) => (r.away || []).find(a => k >= a.from && k <= a.to);
  // 그날 근무: 따로 고친 날 > 기간으로 넣은 것 > 기본 요일
  const baseAt = (r, d) => { const a = awayOf(r, key(d)); return a ? a.code || 'X' : r.pat[dow(P.ym, d)]; };
  const codeAt = (r, d) => !inDay(r, d) ? '' : (r.ov && r.ov[key(d)]) || baseAt(r, d);
  const md = k => `${+k.slice(5, 7)}/${+k.slice(8)}`, awayTxt = r => (r.away || []).map(a => `${md(a.from)}~${md(a.to)} ${TXT[a.code || 'X']}`).join(', ');
  const weeks = () => { const o = dow(P.ym, 1), n = Math.ceil((o + nDays(P.ym)) / 7); return Array.from({ length: n }, (_, w) => WD.map((_, i) => { const d = w * 7 + i + 1 - o; return d >= 1 && d <= nDays(P.ym) ? d : 0; })); };
  const cnt = (codes, k) => codes.filter(c => (k === 'L' ? LUN : DIN).includes(c)).length;
  const workOf = c => ['F', 'V', 'LV', 'DV'].includes(c) ? 1 : ['L', 'D', 'LW', 'DW'].includes(c) ? .5 : 0;
  // 본사 지원 줄 이름: 본사 사람이 누르면 본인 이름부터
  const supName = no => { let n = ''; try { if (['admin', 'hq'].includes(SESSION.user.role)) n = SESSION.user.name || ''; } catch (e) {} return n && ![...P.base, ...P.st.sims].some(r => r.name.startsWith(n)) ? n.slice(0, 12) : `본사 지원 ${no}`; };
  const offOf = (r, cs) => r.kind !== 'staff' ? 0 : cs.reduce((a, c) => a + (c === 'O' ? 1 : c === 'L' || c === 'D' ? .5 : 0), 0);
  // 기준 휴무: 주6일 = 월요일 수, 주5일 = 토·일 수 (빠지는 기간·재직 전후는 뺌)
  const offNeed = (r, ds, cs) => ds.filter((d, i) => cs[i] && cs[i] !== 'X' && (r.wk === 6 ? dow(P.ym, d) === 0 : dow(P.ym, d) >= 5)).length;
  const work = r => {
    if (r.kind === 'sup') return '본사 지원';
    if (r.kind === 'staff') return `주${r.wk}일`;
    const on = r.pat.map((c, i) => c !== 'N' && c !== 'O' ? i : -1).filter(i => i >= 0); if (!on.length) return Object.keys(r.ov || {}).length ? '날짜별로 지정' : '나오는 요일을 골라 주세요';
    const k = new Set(on.map(i => r.pat[i])), t = k.size === 1 ? { F:' 풀타임', L:' 런치', D:' 디너' }[[...k][0]] : '';
    return (on.length > 3 ? `주${on.length}일` : on.map(i => WD[i]).join('·')) + t;
  };

  // ---------- 화면 ----------
  const TXT = { F:'출근', LW:'런치', DW:'디너', L:'런치만(반휴)', D:'디너만(반휴)', LV:'런치만(반차)', DV:'디너만(반차)', O:'휴무', V:'월차', SK:'병가', N:'—', X:'빠짐' };
  const SHORT = { F:'출', LW:'런', DW:'디', L:'런½', D:'디½', LV:'런차', DV:'디차', O:'휴', V:'월', SK:'병', N:'—', X:'✈' };
  const LIST = { staff: ['F', 'O', 'V', 'LW', 'DW', 'L', 'D', 'LV', 'DV', 'SK', 'X'], pt: ['N', 'F', 'L', 'D', 'O', 'X'], sup: ['N', 'F', 'L', 'D', 'O', 'V', 'X'] };
  const txt = (r, c, sh) => r.kind !== 'staff' && 'FLD'.includes(c) ? (sh ? { F:'풀', L:'런', D:'디' } : { F: r.kind === 'pt' ? '풀타임' : '출근', L:'런치', D:'디너' })[c] : (sh ? SHORT : TXT)[c];
  // 칸: 보이는 글자 위에 투명한 목록을 얹음 (좁은 월간 칸에서도 누르면 전체 목록이 나옴)
  const cellSel = (r, c, call, ov, sh) => `<span class="c ${c} ${ov ? 'ov' : ''}">${txt(r, c, sh)}${r.gone ? '' : `<select aria-label="${esc(r.name)} 근무" onchange="${call}">${LIST[r.kind].map(k => `<option value="${k}" ${k === c ? 'selected' : ''}>${txt(r, k)}</option>`).join('')}</select>`}</span>`;
  const nameCell = r => `<td class="nm"><div>${r.sim ? `<input class="pl-in" value="${esc(r.name)}" maxlength="12" aria-label="이름" onchange="dmPl.name('${r.id}',this.value)">` : `<b>${esc(r.name)}</b>`}<button class="pl-x" title="${r.gone ? '다시 넣기' : '빼보기'}" onclick="dmPl.del('${r.id}')">${r.gone ? '↺' : '✕'}</button>${r.gone ? '' : `<button class="pl-aw" title="여러 날을 한 번에 휴무·월차 등으로 넣기" onclick="dmPl.away('${r.id}')">📅 기간</button>`}</div><small>${esc(work(r))}</small>${r.sim && r.kind !== 'sup' ? '<i class="pl-tag">채용 예정</i>' : r.gone ? '<i class="pl-tag g">빼봄</i>' : ''}${!r.gone && awayTxt(r) ? `<i class="pl-tag g aw">📅 ${awayTxt(r)}</i>` : ''}</td>`;
  const diff = (a, b) => a === b ? '' : `<i class="${a > b ? 'up' : 'dn'}">${a > b ? '+' : '−'}${Math.abs(a - b)}</i>`;

  function weekTable(){
    const all = wkRows(rows()), on = all.filter(r => !r.gone), base = wkRows(P.base);
    const sum = (t, k) => `<tr class="plsum"><td class="nm">${t} <small>(지금보다)</small></td>${WD.map((_, i) => { const a = cnt(on.map(r => r.pat[i]), k), b = cnt(base.map(r => r.pat[i]), k); return `<td>${a}${diff(a, b)}</td>`; }).join('')}<td></td></tr>`;
    return `<table class="pl-t wk"><thead><tr><th class="nm">이름</th>${WD.map((w, i) => `<th class="${i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${w}</th>`).join('')}<th>주 휴무</th></tr></thead><tbody>${all.map(r => {
      const off = offOf(r, r.pat), need = r.kind === 'staff' ? 7 - r.wk : null;
      return `<tr class="${r.sim ? 'sim' : ''} ${r.gone ? 'gone' : ''}">${nameCell(r)}${r.pat.map((c, i) => `<td>${cellSel(r, c, `dmPl.set('${r.id}',${i},this.value)`)}</td>`).join('')}<td class="off ${need != null && off !== need && !r.gone ? 'bad' : ''}">${need == null ? '—' : `${off}/${need}일`}</td></tr>`; }).join('')}${sum('런치', 'L')}${sum('디너', 'D')}</tbody></table>`;
  }
  function oneWeek(){ // 고른 주차만 따로 고치는 표
    const ds = weeks()[P.wk - 1], all = rows().filter(r => ds.some(d => d && inDay(r, d))), on = all.filter(r => !r.gone), hol = window.DM_HOL || {}, base = P.base.map(r => ({ ...r, ov: {} }));
    const sum = (t, k) => `<tr class="plsum"><td class="nm">${t} <small>(지금보다)</small></td>${ds.map(d => { if (!d) return '<td></td>'; const a = cnt(on.map(r => codeAt(r, d)), k), b = cnt(base.map(r => codeAt(r, d)), k); return `<td>${a}${diff(a, b)}</td>`; }).join('')}<td></td></tr>`;
    return `<table class="pl-t wk"><thead><tr><th class="nm">이름</th>${ds.map((d, i) => { const h = d && hol[key(d)]; return `<th class="${h || i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${d ? `${+P.ym.slice(5)}/${d} ` : ''}${WD[i]}${h ? `<small>${esc(h)}</small>` : ''}</th>`; }).join('')}<th>이 주 휴무</th></tr></thead><tbody>${all.map(r => {
      const cs = ds.map(d => d ? codeAt(r, d) : ''), off = offOf(r, cs), need = r.kind === 'staff' && cs.every(c => c && c !== 'X') ? 7 - r.wk : null;
      return `<tr class="${r.sim ? 'sim' : ''} ${r.gone ? 'gone' : ''}">${nameCell(r)}${ds.map((d, i) => `<td>${cs[i] ? cellSel(r, cs[i], `dmPl.setD('${r.id}',${d},this.value)`, r.ov && r.ov[key(d)]) : `<span class="na">${d ? '' : '다른 달'}</span>`}</td>`).join('')}<td class="off ${need != null && off !== need && !r.gone ? 'bad' : ''}">${need == null ? (r.kind === 'staff' && off ? off + '일' : '—') : `${off}/${need}일`}</td></tr>`; }).join('')}${sum('런치', 'L')}${sum('디너', 'D')}</tbody></table>`;
  }
  function monthTable(){
    const N = nDays(P.ym), D = Array.from({ length: N }, (_, i) => i + 1), all = rows(), on = all.filter(r => !r.gone), hol = window.DM_HOL || {};
    const w = d => dow(P.ym, d) === 0 && d > 1 ? 'w' : '';
    const avg = (list, k) => D.reduce((a, d) => a + cnt(list.map(r => codeAt(r, d)), k), 0) / N, base = P.base.map(r => ({ ...r, ov: {} }));
    const sum = (t, k) => { const a = avg(on, k), b = avg(base, k); const v = D.map(d => cnt(on.map(r => codeAt(r, d)), k)), u = D.map(d => cnt(base.map(r => codeAt(r, d)), k)), open = v.filter((x, i) => x || u[i]);
      return `<tr class="plsum"><td class="nm">${t}</td>${v.map((x, i) => `<td class="${w(i + 1)} ${x < u[i] ? 'low' : ''}" title="지금 ${u[i]}명">${x}</td>`).join('')}<td class="w plav" colspan="2">평균 ${a.toFixed(1)}명<small>지금 ${b.toFixed(1)} · 최소 ${open.length ? Math.min(...open) : 0}명</small></td></tr>`; };
    return `<table class="pl-t mo"><thead><tr><th class="nm">이름</th>${D.map(d => { const i = dow(P.ym, d), h = hol[`${P.ym}-${pad(d)}`]; return `<th class="${w(d)} ${h || i === 6 ? 'sun' : i === 5 ? 'sat' : ''}" ${h ? `title="${esc(h)}"` : ''}>${d}<small>${WD[i]}</small></th>`; }).join('')}<th class="w t">근무</th><th class="t">휴무</th></tr></thead><tbody>${all.map(r => {
      const cs = D.map(d => codeAt(r, d)), wd = cs.reduce((a, c) => a + workOf(c), 0), off = offOf(r, cs), vc = cs.filter(c => c === 'V').length, sk = cs.filter(c => c === 'SK').length;
      const need = r.kind === 'staff' && r.wk >= 5 && r.wk <= 6 ? offNeed(r, D, cs) : null, bad = need != null && need !== off && !r.gone;
      return `<tr class="${r.sim ? 'sim' : ''} ${r.gone ? 'gone' : ''}">${nameCell(r)}${D.map((d, i) => `<td class="${w(d)}">${cs[i] ? cellSel(r, cs[i], `dmPl.setD('${r.id}',${d},this.value)`, r.ov && r.ov[key(d)], true) : ''}</td>`).join('')}<td class="w t">${wd}일${vc || sk ? `<small>${[vc ? `월차 ${vc}` : '', sk ? `병가 ${sk}` : ''].filter(Boolean).join(' ')}</small>` : ''}</td><td class="t ${bad ? 'bad' : ''}">${r.kind === 'staff' ? `${off}일${bad ? `<small>기준 ${need}일</small>` : ''}` : '—'}</td></tr>`; }).join('')}${sum('런치', 'L')}${sum('디너', 'D')}</tbody></table>`;
  }
  const table = () => P.view === 'month' ? monthTable() : P.wk ? oneWeek() : weekTable();
  const wkTxt = () => { const ds = weeks()[P.wk - 1].filter(Boolean); return `${P.wk}주차 ${+P.ym.slice(5)}/${ds[0]}~${+P.ym.slice(5)}/${ds[ds.length - 1]}`; };
  const ymTxt = () => `${+P.ym.slice(0, 4)}년 ${+P.ym.slice(5)}월`;

  function draw(){
    const el = document.getElementById('pl-body'); if (!el) return;
    const sc = el.querySelector('.pl-sc'), x = sc ? sc.scrollLeft : 0;
    el.innerHTML = `<div class="pl-bar">
      ${P.stores.length > 1 ? `<div class="pl-seg">${P.stores.map(s => `<button class="${s.id === P.cur ? 'on' : ''}" onclick="dmPl.store(${s.id})">${esc(s.name)}</button>`).join('')}</div>` : `<b class="pl-one">${esc((P.stores[0] || {}).name || '')}</b>`}
      <div class="pl-seg"><button class="${P.view === 'week' ? 'on' : ''}" onclick="dmPl.view('week')">주간</button><button class="${P.view === 'month' ? 'on' : ''}" onclick="dmPl.view('month')">월간</button></div>
      <div class="pl-ym"><button onclick="dmPl.ym(-1)" aria-label="이전 달">‹</button><b>${ymTxt()}</b><button onclick="dmPl.ym(1)" aria-label="다음 달">›</button></div>
      <span style="flex:1"></span><button class="dmb" onclick="dmPl.reset()">↺ 처음부터</button><button class="dmb" onclick="dmPl.shot(this)">📷 이미지로 저장</button><button class="dmb" onclick="dmPl.openList()">📂 불러오기</button><button class="dmb pri" onclick="dmPl.saveAsk()">💾 저장</button></div>
      <div class="pl-now ${P.st.dirty ? 'd' : ''}">${P.st.plan ? `<b>${esc(P.st.plan.name)}</b> ${P.st.dirty ? '고친 내용이 아직 저장되지 않았어요' : '저장됨 · 본사와 매장이 같이 봐요'}` : P.st.dirty ? '아직 저장하지 않은 안이에요. <b>💾 저장</b>을 눌러야 매장·본사에서 같이 볼 수 있어요' : '지금 직원 그대로예요. 매장·본사에서 저장한 안은 <b>📂 불러오기</b>에서 볼 수 있어요'}</div>
      ${P.view === 'week' ? `<div class="pl-bar pl-wk"><button class="${P.wk ? '' : 'on'}" onclick="dmPl.wk(0)">기본 요일 <small>한 달 전체</small></button>${weeks().map((ds, i) => { const f = ds.filter(Boolean), ch = P.base && [...P.st.sims, ...Object.values(P.st.real)].some(x => f.some(d => (x.ov || {})[key(d)] || awayOf(x, key(d)))); return `<button class="${P.wk === i + 1 ? 'on' : ''}" onclick="dmPl.wk(${i + 1})">${i + 1}주차 <small>${f[0]}~${f[f.length - 1]}일</small>${ch ? '<i title="따로 고친 주"></i>' : ''}</button>`; }).join('')}</div>` : ''}
      <section class="card pl-card">${P.base ? `<div class="pl-sc">${table()}</div>` : '<div class="dm-empty">불러오는 중...</div>'}</section>
      <div class="pl-bar"><button class="dmb dark" onclick="dmPl.add('staff',6)">+ 주6일 직원</button><button class="dmb dark" onclick="dmPl.add('staff',5)">+ 주5일 직원</button><button class="dmb dark" onclick="dmPl.add('pt')">+ PT</button><button class="dmb" onclick="dmPl.add('sup')">+ 본사 지원</button></div>
      <p class="pl-note">${P.view === 'week' && !P.wk ? '칸을 누르면 휴무·월차·런치·디너·반휴 등을 고를 수 있어요. 여기서 고른 요일대로 <b>한 달 전체</b>가 채워져요. 한 주만 다르게 하려면 위에서 주차를 고르세요.' : `칸을 누르면 목록이 나와요. <b>${P.view === 'week' ? '이 주만' : '그날만'}</b> 따로 바뀌어요(테두리 표시).`} 여러 날을 한 번에 넣으려면 이름 옆 <b>📅 기간</b>을 눌러 주세요.<br>런치·디너는 근무 0.5일, 반휴는 근무 0.5일·휴무 0.5일, 월차·반차는 근무일로 세요 (시프트 관리와 같아요). 짜는 중인 내용은 이 기기에 자동으로 남고, 실제 시프트에는 영향이 없어요.</p>`;
    const s2 = el.querySelector('.pl-sc'); if (s2) s2.scrollLeft = x;
  }
  async function refresh(){
    P.base = null; draw();
    try { if (await loadBase()) draw(); }
    catch (e) { const c = document.querySelector('.pl-card'); if (c) c.innerHTML = `<div class="dm-empty">불러오지 못했어요: ${esc((e && e.message) || '다시 시도해 주세요')}</div>`; }
  }

  async function page(){
    document.getElementById('main').innerHTML = (typeof simpleHero === 'function' ? simpleHero(['직영점 관리', '예상 시프트'], 'SHIFT PLAN', '예상 시프트 짜보기', '채용하면 인원이 어떻게 되는지 미리 짜보는 곳이에요. 실제 시프트에는 영향이 없어요.') : '') + '<div id="pl-body"></div>';
    P.cache = {};
    try {
      const b = await rpc('dm_boot'); P.stores = (b.direct || []).map(s => ({ id: +s.id, name: s.name }));
      if (!P.stores.length) { document.getElementById('pl-body').innerHTML = '<section class="card"><div class="dm-empty">볼 수 있는 직영점이 없어요.</div></section>'; return; }
      if (!P.stores.some(s => s.id === P.cur)) { let v = 0; try { v = +localStorage.getItem('dm-store'); } catch (e) {} P.cur = P.stores.some(s => s.id === v) ? v : P.stores[0].id; }
      P.ym = P.ym || ymAdd(nowYm(), 1); load(); await refresh();
    } catch (e) { const el = document.getElementById('pl-body'); if (el) el.innerHTML = `<section class="card"><div class="dm-empty">불러오지 못했어요: ${esc((e && e.message) || '다시 시도해 주세요')}</div></section>`; }
  }

  // ---------- 동작 ----------
  function box(title, sub, body, foot){
    if (window.dmClose) window.dmClose();
    const m = document.createElement('div'); m.id = 'dm-modal';
    m.innerHTML = `<div class="dm-mbg" onclick="dmClose()"></div><div class="dm-mbox" role="dialog" aria-modal="true" aria-label="${title}"><div class="dm-mh"><strong>${title}</strong><button class="dm-x" onclick="dmClose()" aria-label="닫기">✕</button></div><div class="dm-msub">${sub}</div><div class="dm-mbody">${body}</div><div class="dm-mfoot">${foot}</div></div>`;
    document.body.append(m);
  }
  // 고칠 대상: 가상 직원은 그대로, 지금 직원은 바꾼 부분만 따로 저장
  function edit(id){
    const s = P.st.sims.find(x => x.id === id); if (s) { s.ov = s.ov || {}; return s; }
    const r = P.base.find(x => x.id === id); if (!r) return null;
    const e = P.st.real[id] = P.st.real[id] || {}; e.ov = e.ov || {}; e.kind = r.kind; return e;
  }
  // 새 직원 쉬는 요일: 매장 휴무일 먼저, 그다음 사람이 많은 평일
  function autoOff(n){
    const on = wkRows(rows()).filter(r => !r.gone), st = on.filter(r => r.kind === 'staff');
    const c = WD.map((_, i) => ({ i, closed: st.length > 0 && st.every(r => r.pat[i] === 'O'), n: cnt(on.map(r => r.pat[i]), 'L') + cnt(on.map(r => r.pat[i]), 'D') - (i > 4 ? 100 : 0) }));
    const o = c.sort((a, b) => b.closed - a.closed || b.n - a.n || a.i - b.i).slice(0, n).map(x => x.i);
    return WD.map((_, i) => o.includes(i) ? 'O' : 'F');
  }
  window.dmPl = {
    store(id){ P.cur = id; load(); refresh(); },
    view(v){ P.view = v; draw(); },
    ym(n){ P.ym = ymAdd(P.ym, n); P.wk = Math.min(P.wk, weeks().length); refresh(); },
    wk(n){ P.wk = n; draw(); },
    away(id){ // 빠지는 기간 넣기·지우기
      const r = rows().find(x => x.id === id); if (!r) return; if (window.dmClose) window.dmClose();
      const m = document.createElement('div'); m.id = 'dm-modal';
      m.innerHTML = `<div class="dm-mbg" onclick="dmClose()"></div><div class="dm-mbox" role="dialog" aria-modal="true" aria-label="기간 한 번에 넣기"><div class="dm-mh"><strong>${esc(r.name)} · 기간 한 번에 넣기</strong><button class="dm-x" onclick="dmClose()" aria-label="닫기">✕</button></div><div class="dm-msub">여행처럼 여러 날을 한 번에 넣어요. 달이 넘어가도 돼요. 넣은 뒤에 하루씩 따로 바꿀 수도 있어요.</div>
        <div class="dm-mbody">${(r.away || []).map((a, i) => `<div class="pl-al"><b>${a.from} ~ ${a.to} · ${TXT[a.code || 'X']}</b><button class="dmb sm" onclick="dmPl.awayDel('${id}',${i})">지우기</button></div>`).join('')}
        <div class="pl-af"><label>첫날<input type="date" id="pl-f" value="${P.ym}-01"></label><label>마지막 날<input type="date" id="pl-e" value="${P.ym}-${pad(nDays(P.ym))}"></label></div>
        <div class="pl-ac">${(r.kind === 'staff' ? ['O', 'V', 'SK', 'X'] : ['O', 'X']).map((k, i) => `<label><input type="radio" name="pl-c" value="${k}" ${i ? '' : 'checked'}><span>${TXT[k]}</span></label>`).join('')}</div><p class="pl-note">휴무는 휴무 일수에 들어가고, '빠짐'은 휴무로 세지 않고 인원에서만 빠져요.</p></div>
        <div class="dm-mfoot"><button class="dmb" onclick="dmClose()">닫기</button><button class="dmb pri" onclick="dmPl.awayAdd('${id}')">넣기</button></div></div>`;
      document.body.append(m); },
    awayAdd(id){ const f = document.getElementById('pl-f').value, t = document.getElementById('pl-e').value, code = (document.querySelector('input[name="pl-c"]:checked') || {}).value || 'O'; if (!f || !t || f > t) return say('날짜를 확인해 주세요.');
      const e = edit(id); if (!e) return; e.away = [...(e.away || []).filter(a => a.to < f || a.from > t), { from: f, to: t, code }].sort((a, b) => a.from < b.from ? -1 : 1);
      Object.keys(e.ov || {}).forEach(k => { if (k >= f && k <= t) delete e.ov[k]; }); save(); window.dmClose(); draw(); say(`${md(f)}~${md(t)} ${TXT[code]}로 넣었어요.`); },
    awayDel(id, i){ const e = edit(id); if (!e || !e.away) return; e.away.splice(i, 1); save(); draw(); this.away(id); },
    add(kind, wk){ if (!P.base) return; P.st.n++; const no = P.st.sims.filter(s => s.kind === kind).length + 1;
      P.st.sims.push({ id: 's' + P.st.n, name: kind === 'sup' ? supName(no) : `새 ${kind === 'pt' ? 'PT' : '직원'} ${no}`, kind, wk: wk || null, away: [], pat: kind !== 'staff' ? WD.map(() => 'N') : autoOff(7 - wk), ov: {} }); save(); draw(); if (kind === 'sup') say('이름을 고치고, 지원 가는 날만 런치·디너·출근으로 바꿔 주세요.'); if (kind === 'pt') say(P.view === 'week' ? '나오는 요일을 골라 주세요.' : '주간에서 나오는 요일을 고르면 한 달이 채워져요.'); },
    del(id){ const i = P.st.sims.findIndex(s => s.id === id); if (i >= 0) P.st.sims.splice(i, 1); else { const e = edit(id); e.gone = !e.gone; } save(); draw(); },
    name(id, v){ const s = P.st.sims.find(x => x.id === id); if (s && v.trim()) { s.name = v.trim(); save(); } draw(); },
    set(id, i, c){ const e = edit(id), b = P.base.find(x => x.id === id); if (!e) return; e.pat = e.pat || b.pat.slice(); e.pat[i] = c; save(); draw(); },
    setD(id, d, c){ const e = edit(id), r = rows().find(x => x.id === id); if (!e || !r) return; if (c === baseAt(r, d)) delete e.ov[key(d)]; else e.ov[key(d)] = c; save(); draw(); },
    reset(){ if (!confirm(`짜던 내용을 지우고 지금 직원 상태로 돌아갈까요?${P.st.plan ? '\n(저장해 둔 안은 지워지지 않아요)' : ''}`)) return; P.st = blank(); save(true); draw(); },
    // ---------- 저장 · 불러오기 (본사·매장 같이 보기) ----------
    saveAsk(){
      const pl = P.st.plan, sims = P.st.sims.filter(s => s.kind !== 'sup').length, def = pl ? pl.name : `${+P.ym.slice(5)}월${sims ? ` ${sims}명 채용` : ''}`;
      box('예상 시프트 저장', '저장하면 본사와 이 매장 관리자가 같이 볼 수 있어요. 실제 시프트에는 영향이 없어요.', `<label class="pl-sl">이름<input id="pl-sn" maxlength="40" value="${esc(def)}" placeholder="예: 1월 규리 여행 · 2명 채용"></label>`,
        `<button class="dmb" onclick="dmClose()">닫기</button>${pl ? `<button class="dmb" onclick="dmPl.saveDo(this,true)">새로 하나 더 저장</button><button class="dmb pri" onclick="dmPl.saveDo(this)">덮어쓰기</button>` : '<button class="dmb pri" onclick="dmPl.saveDo(this,true)">저장</button>'}`);
      const i = document.getElementById('pl-sn'); i.focus(); i.select(); },
    async saveDo(btn, fresh){
      const name = document.getElementById('pl-sn').value.trim(); if (!name) return say('이름을 적어 주세요.');
      const pl = fresh ? null : P.st.plan, store = P.cur, bs = [...btn.parentElement.children]; bs.forEach(b => { b.disabled = true; });
      try {
        const { sims, real, n } = P.st;
        const d = await rpc('shift_plan_save', { p_store: store, p_name: name, p_data: { sims, real, n, ym: P.ym }, p_id: pl ? pl.id : null, p_rev: pl ? pl.rev : null });
        if (P.cur === store) { P.st.plan = d; save(true); draw(); } if (window.dmClose) window.dmClose(); say('저장했어요. 본사와 매장에서 불러오기로 볼 수 있어요.');
      } catch (e) { bs.forEach(b => { b.disabled = false; }); say((e && e.message) || '저장하지 못했어요.'); } },
    async openList(){
      box('저장한 예상 시프트', `${esc((P.stores.find(x => x.id === P.cur) || {}).name || '')} · 본사와 매장이 같이 봐요`, '<div id="pl-ls" class="dm-empty sm">불러오는 중...</div>', '<button class="dmb" onclick="dmClose()">닫기</button>');
      try { P.list = await rpc('shift_plan_list', { p_store: P.cur }); }
      catch (e) { const el = document.getElementById('pl-ls'); if (el) el.textContent = '불러오지 못했어요: ' + ((e && e.message) || '다시 시도해 주세요'); return; }
      const el = document.getElementById('pl-ls'); if (!el) return; el.className = '';
      el.innerHTML = P.list.length ? P.list.map(x => `<div class="pl-al"><div><b>${esc(x.name)}</b>${P.st.plan && P.st.plan.id === x.id ? '<i class="pl-tag">열려 있음</i>' : ''}<small>${x.data.ym ? `${+x.data.ym.slice(0, 4)}년 ${+x.data.ym.slice(5)}월 · ` : ''}${esc(x.by || '')} · ${esc(x.at)} 저장</small></div><span><button class="dmb sm dark" onclick="dmPl.openDo(${x.id})">열기</button> <button class="dmb sm" onclick="dmPl.delDo(${x.id})">삭제</button></span></div>`).join('') : '<div class="dm-empty sm">아직 저장한 안이 없어요.</div>'; },
    openDo(id){
      const x = (P.list || []).find(y => y.id === id); if (!x) return;
      if (P.st.dirty && !confirm('지금 짜던 내용 중 저장하지 않은 것이 있어요. 버리고 열까요?')) return;
      const d = JSON.parse(JSON.stringify(x.data || {})); P.st = Object.assign(blank(), { sims: d.sims || [], real: d.real || {}, n: d.n || 0, plan: { id: x.id, name: x.name, rev: x.rev } });
      if (/^\d{4}-\d{2}$/.test(d.ym || '')) P.ym = d.ym; P.wk = 0; save(true); if (window.dmClose) window.dmClose(); refresh(); },
    async delDo(id){
      const x = (P.list || []).find(y => y.id === id); if (!x || !confirm(`'${x.name}'을(를) 지울까요? 본사와 매장 모두에서 없어지고 되돌릴 수 없어요.`)) return;
      try { await rpc('shift_plan_del', { p_id: id }); if (P.st.plan && P.st.plan.id === id) { P.st.plan = null; save(); draw(); } say('지웠어요.'); this.openList(); } catch (e) { say((e && e.message) || '지우지 못했어요.'); } },
    async shot(btn){
      if (!P.base) return; btn.disabled = true; let box;
      try {
        if (!window.html2canvas) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; s.onload = ok; s.onerror = () => no(new Error('이미지 도구를 불러오지 못했어요')); document.head.append(s); });
        const st = P.stores.find(s => s.id === P.cur), sims = P.st.sims.filter(s => s.kind !== 'sup').map(s => `${s.name} ${work(s)}`), gone = [...rows().filter(r => r.gone).map(r => r.name), ...rows().filter(r => !r.gone && awayTxt(r)).map(r => `${r.name} ${awayTxt(r)}`)];
        box = document.createElement('div'); box.className = 'pl-shot'; box.style.cssText = `position:absolute;left:-10000px;top:0;width:${P.view === 'week' ? 1060 : 1480}px;background:#fff;padding:24px 22px;color:#2f372a`;
        box.innerHTML = `<div style="display:inline-block;font-size:12.5px;font-weight:700;color:#6b3f93;background:#efe6f8;border-radius:6px;padding:4px 10px;margin-bottom:8px">짜본 시프트 · 확정 아님</div><div style="font-size:19px;font-weight:700;margin-bottom:4px"><span style="color:#c62429">${esc(st.name)}</span> 예상 시프트</div><div style="font-size:13px;color:#6b7364;margin-bottom:14px">${P.st.plan ? `<b style="color:#2f372a">${esc(P.st.plan.name)}</b> · ` : ''}${ymTxt()} ${P.view === 'month' ? '· 월간' : P.wk ? wkTxt().replace(' ', ' · ') : '기준 · 요일별'}${sims.length ? ' · 채용: ' + esc(sims.join(', ')) : ''}${gone.length ? ' · 변동: ' + esc(gone.join(', ')) : ''}</div>${table()}`;
        box.querySelectorAll('.pl-in').forEach(i => { const b = document.createElement('b'); b.textContent = i.getAttribute('value'); i.replaceWith(b); });
        box.querySelectorAll('.pl-x,.pl-aw').forEach(x => x.remove()); box.querySelectorAll('tr.gone').forEach(x => x.remove());
        box.querySelectorAll('.c select').forEach(x => x.remove()); box.querySelectorAll('.c.ov').forEach(x => x.classList.remove('ov'));
        document.body.append(box); if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const cv = await window.html2canvas(box, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 1600 });
        const blob = await new Promise(r => cv.toBlob(r, 'image/png')), url = URL.createObjectURL(blob);
        const name = `예상시프트_${st.name}_${P.view === 'month' ? ymTxt() : P.wk ? ymTxt() + P.wk + '주차' : '기본요일'}.png`.replace(/\s+/g, '');
        if (window.dmClose) window.dmClose();
        const m = document.createElement('div'); m.id = 'dm-modal';
        m.innerHTML = `<div class="dm-mbg" onclick="dmClose()"></div><div class="dm-mbox wide" role="dialog" aria-modal="true" aria-label="예상 시프트 이미지"><div class="dm-mh"><strong>예상 시프트 이미지</strong><button class="dm-x" onclick="dmClose()" aria-label="닫기">✕</button></div><div class="dm-mbody"><img src="${url}" alt="예상 시프트 이미지" style="width:100%;border:1px solid #e3e6dd;border-radius:8px"></div><div class="dm-mfoot"><button class="dmb pl-cp">이미지 복사</button><a class="dmb pri" href="${url}" download="${esc(name)}">저장</a></div></div>`;
        document.body.append(m);
        const cp = m.querySelector('.pl-cp'); if (!(navigator.clipboard && window.ClipboardItem)) cp.remove();
        else cp.onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); say('이미지를 복사했어요. 카톡에 붙여넣어 주세요.'); } catch (e) { say('복사가 안 되면 저장을 눌러 주세요.'); } };
      } catch (e) { say('이미지를 만들지 못했어요: ' + ((e && e.message) || '다시 시도해 주세요')); }
      finally { if (box) box.remove(); btn.disabled = false; }
    }
  };

  // ---------- 메뉴 · 주소 ----------
  function menu(active){
    if (!can()) return;
    document.querySelectorAll('#side .sub.js-dm:not(.js-dm-staff)').forEach(sub => {
      const a = [...sub.querySelectorAll('a')].find(x => x.textContent.trim() === '시프트 관리'); if (!a || sub.querySelector('.js-plan')) return;
      a.insertAdjacentHTML('afterend', `<a role="button" tabindex="0" class="js-plan ${active === 'dm-plan' ? 'on' : ''}" onclick="go('dm-plan')">예상 시프트</a>`);
      if (active === 'dm-plan') { sub.classList.add('open'); if (sub.previousElementSibling) sub.previousElementSibling.classList.add('open'); }
    });
  }
  const sideBase = renderSide;
  renderSide = function(active){ const r = sideBase.apply(this, arguments); try { menu(active); } catch (e) { console.warn('예상 시프트 메뉴', e); } return r; };
  try { menu(window.__curPage); } catch (e) {}
  const goBase = go;
  go = function(p, t){
    if (p !== 'dm-plan') return goBase(p, t);
    if (!can() || !window.SB) { say('이 메뉴는 본사와 매장 관리자만 볼 수 있어요.'); return goBase('dash'); }
    const f = document.getElementById('mm-fly'); if (f) f.hidden = true;
    document.documentElement.classList.remove('mm-on-dash');
    if (typeof closeSide === 'function') closeSide();
    window.__curPage = p; renderSide(p); window.scrollTo(0, 0); page();
  };

  const css = document.createElement('style');
  css.textContent = `
  .pl-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 12px}.pl-one{font-size:16px}
  .pl-seg{display:flex;background:#e9ece2;border-radius:9px;padding:3px}.pl-seg button{border:0;background:none;padding:7px 14px;border-radius:7px;font-weight:600;font-size:12.5px;color:#6b7364;cursor:pointer;font-family:inherit;white-space:nowrap}.pl-seg .on{background:#fff;color:#2f372a}
  .pl-ym{display:flex;align-items:center;gap:8px;border:1px solid #dfe3d9;background:#fff;border-radius:9px;padding:2px 6px;font-size:13px}.pl-ym button{border:0;background:none;font-size:17px;padding:4px 9px;cursor:pointer;color:#6b7364}
  .pl-card{padding:0!important;overflow:hidden;margin-bottom:12px}.pl-sc{overflow-x:auto}.pl-note{color:#8a9181;font-size:12px;line-height:1.8;margin:0}
  .pl-t{width:100%;border-collapse:collapse;table-layout:fixed;font-size:13px}.pl-t.wk{min-width:760px}.pl-t.mo{min-width:1240px}
  .pl-t th{background:#fafaf7;border-bottom:1px solid #e3e6dd;padding:9px 0;font-size:12.5px;text-align:center;font-weight:700}.pl-t th small{display:block;font-weight:400;font-size:10.5px}.pl-t .sun{color:#c62429}.pl-t .sat{color:#2a56a8}
  .pl-t td{border-bottom:1px solid #f0f2ec;text-align:center;padding:4px 3px}.pl-t .nm{width:190px;text-align:left;padding:7px 8px 7px 16px;position:sticky;left:0;background:#fff;z-index:1}.pl-t th.nm{background:#fafaf7}
  .pl-t .nm div{display:flex;align-items:center;gap:4px}.pl-t .nm small{color:#8a9181;font-size:11px}.pl-t .nm b{font-size:13px}
  .pl-in{width:78px;border:0;border-bottom:1px dashed #cdb8e3;background:none;font:inherit;font-weight:700;font-size:13px;padding:1px 0;color:#2f372a}.pl-x{border:0;background:none;color:#b5bbad;cursor:pointer;font-size:12px;padding:2px 5px}.pl-x:hover{color:#c62429}
  .pl-tag{font-style:normal;font-size:10px;background:#efe6f8;color:#6b3f93;border-radius:4px;padding:1px 5px;margin-left:5px;font-weight:600;white-space:nowrap}.pl-tag.g{background:#fdecec;color:#a3262c}
  .pl-ac{display:flex;gap:6px;margin:12px 0 8px}.pl-ac label{flex:1;cursor:pointer}.pl-ac input{position:absolute;opacity:0}.pl-ac span{display:block;text-align:center;border:1px solid #dfe3d9;border-radius:8px;padding:9px 0;font-size:13px;font-weight:600}.pl-ac input:checked+span{background:#2d3726;color:#fff;border-color:#2d3726}
  .pl-t .c select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;font-size:14px;color:#2f372a}.pl-t .c select option{color:#2f372a;background:#fff}.pl-t.wk .c:has(select):after{content:'';position:absolute;right:9px;top:50%;width:5px;height:5px;margin-top:-4px;border:solid currentColor;border-width:0 1.4px 1.4px 0;transform:rotate(45deg);opacity:.45}.pl-t .c:has(select:focus-visible){outline:2px solid #2a56a8;outline-offset:1px}
  .pl-t .c{position:relative;display:block;width:100%;border:0;border-radius:6px;padding:9px 0;font-weight:600;font-size:12.5px;font-family:inherit;cursor:pointer;text-align:center;line-height:1.3}.pl-t.mo .c{padding:7px 0;font-size:11.5px;border-radius:5px}.pl-t.mo td{padding:3px 1.5px}
  .pl-t .c.F{background:#eef7ef;color:#2b7a3a}.pl-t .c.O{background:#c62429;color:#fff}.pl-t .c.L,.pl-t .c.LW,.pl-t .c.LV{background:#ffefcc;color:#8a5a00}.pl-t .c.D,.pl-t .c.DW,.pl-t .c.DV{background:#e1eafb;color:#284f99}.pl-t .c.V{background:#7a4fa0;color:#fff}.pl-t .c.SK{background:#4f6b7d;color:#fff}.pl-t.mo .c.L,.pl-t.mo .c.D,.pl-t.mo .c.LV,.pl-t.mo .c.DV{font-size:10px;letter-spacing:-.5px}.pl-t.wk .c.L,.pl-t.wk .c.D,.pl-t.wk .c.LV,.pl-t.wk .c.DV{font-size:11.5px}.pl-t .c.N{background:none;color:#c3c8ba}.pl-t .c.ov{box-shadow:inset 0 0 0 2px #6b3f93}
  .pl-t .c.X{background:repeating-linear-gradient(135deg,#eceee7 0 6px,#f6f7f2 6px 12px);color:#8a9181}.pl-t .na{color:#c3c8ba;font-size:11px}.pl-t .low{color:#c62429!important}
  .pl-aw{border:1px solid #dfe3d9;background:#fff;color:#6b7364;border-radius:5px;font-size:10.5px;padding:2px 5px;cursor:pointer;font-family:inherit;white-space:nowrap}.pl-aw:hover{border-color:#a3262c;color:#a3262c}.pl-tag.aw{display:inline-block;margin:2px 0 0;white-space:nowrap}
  .pl-wk{gap:6px}.pl-wk button{position:relative;border:1px solid #dfe3d9;background:#fff;border-radius:8px;padding:7px 12px;font:600 12.5px/1.3 inherit;font-family:inherit;color:#3c4537;cursor:pointer}.pl-wk button small{font-weight:400;color:#8a9181;font-size:11px;margin-left:3px}.pl-wk .on{background:#2d3726;border-color:#2d3726;color:#fff}.pl-wk .on small{color:#c9d2c3}.pl-wk i{position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#6b3f93}
  .pl-now{font-size:12px;color:#6b7364;background:#f0f2ea;border-radius:8px;padding:8px 13px;margin-bottom:12px}.pl-now b{color:#2f372a}.pl-now.d{background:#fff6e2;color:#8a5a00}.pl-al small{display:block;color:#8a9181;font-size:11px;margin-top:2px}.pl-al span{white-space:nowrap;margin-left:10px}.pl-sl{display:grid;gap:6px;font-size:12px;color:#6b7364}.pl-sl input{border:1px solid #dfe3d9;border-radius:8px;min-height:42px;padding:0 12px;font:inherit;font-size:14px;color:#2f372a}
  .pl-al{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#f7f8f4;border-radius:8px;margin-bottom:8px;font-size:13px}.pl-af{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pl-af label{font-size:12px;color:#6b7364;display:grid;gap:5px}.pl-af input{border:1px solid #dfe3d9;border-radius:8px;min-height:40px;padding:0 10px;font:inherit;font-size:14px;width:100%}
  .pl-t tr.sim td{background:#fbf8fe}.pl-t tr.gone td{opacity:.4}.pl-t tr.gone td.nm{opacity:.65}.pl-t tr.gone .c{cursor:default}.pl-t .w{border-left:2px solid #dfe3d9}.pl-t .t{width:54px;font-weight:700;font-size:12.5px}.pl-t .t small,.pl-t .plav small{display:block;font-size:10px;font-weight:400;color:#8a9181}
  .pl-t .off{font-weight:600;color:#6b7364}.pl-t .bad{color:#b35c00!important}.pl-t .plsum td{background:#fafaf7;font-weight:700;font-size:15px;border:0;padding:9px 0}.pl-t.mo .plsum td{font-size:13px}.pl-t .plsum td.nm{font-size:12.5px;padding-left:16px}.pl-t .plsum td.plav{font-size:12px}
  .pl-t .plsum i{font-style:normal;font-size:11.5px;margin-left:4px}.pl-t .up{color:#2b7a3a}.pl-t .dn{color:#c62429}.pl-shot .nm{position:static!important}
  .pl-t td.nm,.pl-t td,.pl-t th{color:#2f372a}.pl-t td.nm{padding:7px 8px 7px 16px!important}.pl-t th.sun{color:#c62429}.pl-t th.sat{color:#2a56a8}.pl-t td.off{color:#6b7364}
  @media(max-width:860px){.pl-t .nm{width:128px;padding-left:10px}.pl-in{width:66px}.pl-t.wk{min-width:600px}}`;
  document.head.append(css);
})();
