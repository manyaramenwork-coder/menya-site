/* 출결관리: 근태기록 정정 신청서 사진 + '누락·정정' 탭 (2026-12-25)
   - 사진은 직원·날짜별 1장. 올리기·지우기는 본사만, 보기는 본사 / 해당 매장 관리자 / 본인 (서버가 확인)
   - 정정 여부는 따로 체크하지 않음: 오션에서 고치면 다음 수집 때 '직접 입력'으로 들어와 저절로 완료
   - 본사 인원(직원 등록의 '본사')은 달력에는 보이고 누락·정정에서는 뺌 */
(function(){
  const BUCKET = 'attendance-forms', FIX = {f:'all'};
  const fk = (n, d) => attKey(n) + '|' + d;
  const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const md = d => `${+d.slice(5,7)}/${+d.slice(8)} (${DOW[new Date(d).getDay()]})`;
  const CLIP = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m21 11-9 9a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.9-2.9l8.3-8.2"/></svg>';

  const st = document.createElement('style'); st.textContent = `
  .af-clip{display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:700;color:#2a56a8;align-self:center}.af-clip svg{width:13px;height:13px}.af-clip.no{color:#8a4b00;background:#ffe7c2;border-radius:4px;padding:2px 5px;white-space:nowrap}
  .af-box{border-top:1px solid #eceee7;margin-top:12px;padding-top:12px;font-size:12px;color:#5e6a52}
  .af-box>b{display:block;font-size:13px;color:#1f2a18;margin-bottom:8px}.af-in{display:flex;gap:14px;align-items:center}
  .af-th{width:84px;height:112px;border:1px solid #e0e4d8;border-radius:8px;background:#f6f7f3;padding:0;overflow:hidden;flex:none;cursor:zoom-in;font-size:10px;color:#929b86}
  .af-th img{width:100%;height:100%;object-fit:cover;display:block}
  .af-bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
  .af-b{display:inline-flex;align-items:center;gap:5px;border:1px solid #e0e4d8;background:#fff;border-radius:8px;padding:8px 14px;font-size:12px;min-height:40px;cursor:pointer;color:#1f2a18}
  .af-b.p{background:#c62429;border-color:#c62429;color:#fff;font-weight:700}.af-b.busy{opacity:.5;pointer-events:none}.af-b svg{width:14px;height:14px}
  .af-b input{position:absolute;opacity:0;width:1px;height:1px}.af-b:focus-within{outline:2px solid #3a6bb5;outline-offset:2px}
  .af-ov{position:fixed;inset:0;z-index:9500;background:#141a12e6;overflow:auto;padding:56px 12px 24px;text-align:center}
  .af-ov img{max-width:min(100%,900px);height:auto;border-radius:6px;background:#fff}.af-ov button{position:fixed;top:10px;right:12px;min-height:40px;border:0;border-radius:8px;padding:8px 16px;background:#fff;font-weight:700;font-size:13px}
  .af-pp{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}
  .af-p{display:flex;justify-content:space-between;align-items:center;gap:8px;border:1px solid #eceee7;border-radius:9px;padding:11px 14px;background:#fff;text-align:left;min-height:44px}
  .af-p.on{border-color:#c62429;background:#fdf3f2}.af-p b{font-size:13px}.af-p small{display:block;font-size:10px;color:#929b86;margin-top:2px}.af-p em{font-style:normal;font-size:16px;font-weight:700;white-space:nowrap}
  .af-fl{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
  .af-row{display:grid;grid-template-columns:110px 1fr auto;gap:12px;align-items:center;border:1px solid #eceee7;border-radius:9px;padding:11px 14px;background:#fff;cursor:pointer}
  .af-row:hover{border-color:#e3c4c4;background:#fffaf9}.af-row>div>b{display:block;font-size:13px}.af-row small{font-size:11px;color:#7d8574}
  .af-r{display:flex;gap:6px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
  .af-s{font-size:11px;font-weight:700;border-radius:5px;padding:4px 8px;white-space:nowrap}.af-s.need{background:#fdf1f0;color:#c62429}.af-s.noform{background:#ffe7c2;color:#8a4b00}.af-s.done{background:#eaf3de;color:#3b6d11}.af-s.late{background:#c62429;color:#fff}
  .modal-bg:has(>.p-modal){grid-template-columns:minmax(0,1fr)}.emp-head .mini-chk{margin-left:auto;font-size:11px;color:#7d8574;white-space:nowrap}.p-modal{max-width:100%;box-sizing:border-box;max-height:calc(100vh - 32px);overflow:auto}
  @media(max-width:860px){.af-row{grid-template-columns:1fr auto}.af-row .af-m{grid-column:1/-1;grid-row:2}.att-bar-l{flex-wrap:wrap;gap:8px}.att-bar-l .btn{flex:1;padding:8px 6px;min-height:40px;font-size:12px;white-space:nowrap}.att-tabs.st{width:100%}.att-tabs.st button,.att-tabs.vw button{padding:9px 4px;white-space:nowrap;font-size:12px}}`;
  document.head.appendChild(st);

  /* ---------- 불러오기 ---------- */
  async function load(){
    const { data, error } = await SB.rpc('att_form_data'); if (error) throw error;
    ATF.can = !!data.can; ATF.hq = new Set(data.hq || []); ATF.out = new Set(data.out || []); ATF.forms = {};
    (data.forms || []).forEach(([n, d, path, by, at]) => { ATF.forms[n + '|' + d] = {path, by, at}; });
  }
  async function signed(path){
    const { data, error } = await SB.storage.from(BUCKET).createSignedUrl(path, 600);
    if (error) throw error; return data.signedUrl;
  }

  /* ---------- 날짜 창 안의 신청서 칸 ---------- */
  const pick = (name, d, label, cls) => `<label class="af-b ${cls || ''}">${label}<input type="file" accept="image/*" data-n="${esc(name)}" data-d="${d}" onchange="atfPick(this)"></label>`;
  window.atfBox = function(name, d){
    const f = ATF.forms[fk(name, d)];
    if (!f && !ATF.can) return '';
    return `<div class="af-box"><b>정정 신청서</b>${f ? `<div class="af-in"><button type="button" class="af-th" data-path="${esc(f.path)}" onclick="atfZoom(this.dataset.path)" aria-label="신청서 크게 보기">불러오는 중</button>
      <div>${esc(f.at.slice(0, 10))} 올림${f.by ? ' · ' + esc(f.by) : ''}<div class="af-bt"><button type="button" class="af-b" data-path="${esc(f.path)}" onclick="atfZoom(this.dataset.path)">크게 보기</button>${ATF.can ? pick(name, d, '사진 바꾸기') + `<button type="button" class="af-b" data-n="${esc(name)}" data-d="${d}" onclick="atfDel(this)">지우기</button>` : ''}</div></div></div>`
      : `아직 올린 신청서가 없어요.<div class="af-bt">${pick(name, d, CLIP + '신청서 사진 올리기', 'p')}</div>`}</div>`;
  };
  const showBase = showPunch;
  showPunch = function(name, d){
    showBase(name, d);
    const th = document.querySelector('#p-modal .af-th'); if (!th) return;
    signed(th.dataset.path).then(u => { const i = new Image(); i.alt = '정정 신청서'; i.onload = () => th.replaceChildren(i); i.onerror = () => { th.textContent = '사진을 열 수 없어요'; }; i.src = u; }).catch(() => { th.textContent = '사진을 열 수 없어요'; });
  };
  window.atfZoom = async function(path){
    try {
      const u = await signed(path), o = document.createElement('div'); o.className = 'af-ov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', '정정 신청서');
      const i = new Image(), b = document.createElement('button'); i.alt = '정정 신청서'; i.src = u; b.textContent = '닫기';
      const key = e => { if (e.key === 'Escape') close(); }, close = () => { o.remove(); document.removeEventListener('keydown', key); };
      o.onclick = e => { if (e.target !== i) close(); }; document.addEventListener('keydown', key);
      o.append(b, i); document.body.appendChild(o); b.focus();
    } catch (e) { toast('사진을 열지 못했어요.'); }
  };

  /* ---------- 올리기 · 지우기 (본사) ---------- */
  function shrink(file){
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { URL.revokeObjectURL(url); b ? ok(b) : no(new Error('사진을 줄이지 못했어요.')); }, 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('이 파일은 열 수 없어요. JPG나 PNG 사진으로 올려 주세요.')); };
      img.src = url;
    });
  }
  const redraw = (name, d) => { drawAtt(); if (document.querySelector('#p-modal .p-modal')) showPunch(name, d); };
  window.atfPick = async function(el){
    const file = el.files && el.files[0], name = el.dataset.n, d = el.dataset.d, lb = el.closest('.af-b');
    if (!file) return;
    lb.classList.add('busy'); toast('신청서를 올리는 중이에요.');
    let path = '';
    try {
      const blob = await shrink(file), p = `${d.slice(0, 7)}/${crypto.randomUUID()}.jpg`;
      const up = await SB.storage.from(BUCKET).upload(p, blob, {contentType:'image/jpeg'}); if (up.error) throw up.error;
      path = p;
      const { data, error } = await SB.rpc('att_form_set', {p_name:name, p_date:d, p_path:p}); if (error) throw error;
      path = '';
      if (data.old) SB.storage.from(BUCKET).remove([data.old]).then(() => {}, () => {});
      ATF.forms[fk(name, d)] = {path:p, by:data.by || '', at:data.at};
      redraw(name, d); toast(`${name} ${md(d)} 신청서를 저장했어요.`);
    } catch (e) {
      if (path) SB.storage.from(BUCKET).remove([path]).then(() => {}, () => {});
      lb.classList.remove('busy'); el.value = ''; toast('올리지 못했어요: ' + (e.message || e));
    }
  };
  window.atfDel = async function(b){
    const name = b.dataset.n, d = b.dataset.d;
    if (!confirm(`${name} ${md(d)} 신청서를 지울까요? 되돌릴 수 없어요.`)) return;
    b.disabled = true;
    const { data, error } = await SB.rpc('att_form_del', {p_name:name, p_date:d});
    if (error) { b.disabled = false; return toast('지우지 못했어요: ' + error.message); }
    if (data) await SB.storage.from(BUCKET).remove([data]).catch(() => {});
    delete ATF.forms[fk(name, d)]; redraw(name, d); toast('신청서를 지웠어요.');
  };

  /* ---------- 누락·정정 계산 ---------- */
  const FIXED_HOL = ['01-01','03-01','05-05','06-06','08-15','10-03','10-09','12-25'];
  function due(d){ // 발생일 다음 날부터 3영업일째 되는 날
    const t = new Date(d + 'T00:00:00Z'); let n = 0;
    while (n < 3) { t.setUTCDate(t.getUTCDate() + 1); const w = t.getUTCDay(); if (w && w !== 6 && !FIXED_HOL.includes(t.toISOString().slice(5, 10))) n++; }
    return t.toISOString().slice(0, 10);
  }
  function calc(m){
    const now = today(), ret = ATT_STATE.ret, rows = [], seen = new Set();
    const ok = e => !attHq(e.name) && (ret || !ATF.out.has(attKey(e.name)));
    const add = (e, d, r) => {
      const f = ATF.forms[fk(e.name, d)], w = attW(e, d), i = r ? dayInfo(r) : {cls:'miss', label:'출퇴근 기록 없음'};
      if (!f && r && attOpen(e.name, d, r)) return; // 오늘은 아직 퇴근 전일 수 있음
      const bad = i.cls === 'miss';
      if (!bad && !w.m && !f) return;
      const s = bad ? 'need' : f ? 'done' : 'noform';
      const list = PMAP[e.name + '|' + d] || [], man = list.filter(p => p.au === '직접 입력').map(p => `${p.ty} ${p.t}`).join(', ');
      rows.push({n:e.name, d, s, f, late:!f && now > due(d), t: bad ? i.label : man ? man + ' 직접 입력' : w.m ? '직접 입력' : '정상 기록'});
    };
    const emps = attEmps(m).filter(ok);
    emps.forEach(e => Object.keys(e.days).forEach(d => { seen.add(fk(e.name, d)); add(e, d, e.days[d]); }));
    // 양쪽 다 안 찍은 날: 신청서만 있는 경우 (매장 탭에서는 소속 매장 기준)
    (ATT[m] || []).filter(ok).forEach(e => Object.keys(ATF.forms).forEach(k => {
      const [n, d] = k.split('|');
      if (n === attKey(e.name) && d.startsWith(m) && !seen.has(k) && !e.days[d] && (!ATT_STATE.store || e.own === ATT_STATE.store)) add(e, d, null);
    }));
    rows.sort((a, b) => b.d.localeCompare(a.d) || a.n.localeCompare(b.n, 'ko'));
    return {rows, emps};
  }
  const LB = {need:'정정 필요', noform:'신청서 없음', done:'완료'};
  window.atfF = v => { FIX.f = v; drawFix(); };
  window.atfP = b => { FIX.p = FIX.p === b.dataset.n ? null : b.dataset.n; drawFix(); };
  function drawFix(){
    document.querySelectorAll('.att-tabs.vw button').forEach(b => b.classList.toggle('on', b.dataset.v === 'fix'));
    const m = document.getElementById('a-month').value, {rows, emps} = calc(m), n = s => rows.filter(r => r.s === s).length;
    if (!rows.some(r => r.n === FIX.p)) FIX.p = null;
    const by = [...new Set(rows.map(r => r.n))].map(x => { const a = rows.filter(r => r.n === x), e = emps.find(y => y.name === x); return {x, c:a.length, need:a.filter(r => r.s === 'need').length, days:e ? Object.keys(e.days).length : 0}; }).sort((a, b) => b.c - a.c || a.x.localeCompare(b.x, 'ko'));
    const list = rows.filter(r => (FIX.f === 'all' || r.s === FIX.f) && (!FIX.p || r.n === FIX.p));
    document.getElementById('res').innerHTML = `
     <section class="card"><div class="emp-head"><div><h3>${m.replace('-','년 ')}월 직원별 누락·정정</h3><small>매장 직원만 세요. 이름을 누르면 그 직원 것만 볼 수 있어요.</small></div>${attRet()}</div>
      ${by.length ? `<div class="af-pp">${by.map(p => `<button type="button" class="af-p ${FIX.p === p.x ? 'on' : ''}" aria-pressed="${FIX.p === p.x}" data-n="${esc(p.x)}" onclick="atfP(this)"><span><b>${esc(p.x)}</b><small>근무 ${p.days}일${p.need ? ` · 정정 필요 ${p.need}` : ''}${p.c - p.need ? ` · 정정함 ${p.c - p.need}` : ''}</small></span><em>${p.c}건</em></button>`).join('')}</div>` : '<div class="empty">이 달에는 누락·정정이 없어요.</div>'}</section>
     ${rows.length ? `<section class="card"><div class="emp-head"><div><h3>${FIX.p ? esc(FIX.p) + ' ' : ''}누락·정정 목록</h3><small>오션에서 고치면 다음 수집 때 저절로 바뀌어요.</small></div></div>
      <div class="af-fl">${[['all','전체',rows.length],['need',LB.need,n('need')],['noform',LB.noform,n('noform')],['done',LB.done,n('done')]].map(([k,t,c]) => `<button type="button" class="chip ${FIX.f === k ? 'on' : ''}" aria-pressed="${FIX.f === k}" onclick="atfF('${k}')">${t} ${c}</button>`).join('')}</div>
      ${list.length ? `<div class="chk-list">${list.map(r => `<div class="af-row" role="button" tabindex="0" data-n="${esc(r.n)}" data-d="${r.d}"><div><b>${esc(r.n)}</b><small>${md(r.d)}</small></div><div class="af-m"><small>${esc(r.t)} · ${r.f ? '신청서 있음' : '신청서 없음'}</small></div><div class="af-r">${r.late ? '<span class="af-s late">기한 지남</span>' : ''}<span class="af-s ${r.s}">${LB[r.s]}</span>${!r.f && ATF.can ? pick(r.n, r.d, CLIP + '올리기') : ''}</div></div>`).join('')}</div>` : '<div class="empty">해당하는 기록이 없어요.</div>'}</section>` : ''}`;
    document.querySelectorAll('.af-row').forEach(r => {
      const open = e => { if (!e.target.closest('.af-b')) showPunch(r.dataset.n, r.dataset.d); };
      r.onclick = open; r.onkeydown = e => { if (e.key === 'Enter' && e.target === r) open(e); };
    });
  }

  /* ---------- 달력 클립 표시 · 탭 붙이기 ---------- */
  const drawBase = drawAtt;
  drawAtt = function(){
    const fix = ATT_STATE.view === 'fix', hqb = document.querySelector('.att-tabs.st button[data-s="-1"]');
    if (fix && ATT_STATE.store === -1) ATT_STATE.store = 0; // 누락·정정에는 본사 탭이 없음
    if (hqb) hqb.style.display = fix ? 'none' : '';
    drawBase();
    if (ATT_STATE.view === 'fix') return drawFix();
    if (ATT_STATE.view !== 'cal') return;
    const m = document.getElementById('a-month').value, name = ATT_STATE.emp; if (!name || !document.querySelector('.cal')) return;
    const [y, mo] = m.split('-').map(Number), first = new Date(y, mo - 1, 1).getDay(), now = today();
    const emp = attEmpAll(m, name), mark = attRole() !== 'staff' && !attHq(name); // 본사가 고친 날은 사진이 없어도 클립 표시 (2026-12-31)
    [...document.querySelectorAll('.cal .cal-c')].slice(first).forEach((c, i) => {
      const d = `${m}-${String(i + 1).padStart(2, '0')}`, f = ATF.forms[fk(name, d)];
      if (f) c.insertAdjacentHTML('beforeend', `<span class="af-clip" title="정정 신청서 있음">${CLIP}</span>`);
      else if (mark && emp && emp.days[d] && attIn(emp, d) && attW(emp, d).m) c.insertAdjacentHTML('beforeend', `<span class="af-clip no" title="본사가 고친 날 · 신청서 사진 없음">${CLIP}없음</span>`);
      // 양쪽 다 안 찍은 날도 본사는 눌러서 신청서를 올릴 수 있음
      if (!c.onclick && d <= now && (f || ATF.can)) { c.classList.add('clk'); c.onclick = () => showPunch(name, d); }
    });
  };
  const pageBase = pageAttendance;
  pageAttendance = function(){
    const v = ATT_STATE.view; if (v === 'fix') ATT_STATE.view = 'cal';
    pageBase.apply(this, arguments);
    const tabs = document.querySelector('#main .att-tabs.vw'); if (!tabs) return;
    if (attRole() !== 'staff') {
      tabs.insertAdjacentHTML('beforeend', `<button role="tab" data-v="fix" onclick="ATT_STATE.view='fix';drawAtt()">누락·정정</button>`);
      if (v === 'fix') { ATT_STATE.view = 'fix'; drawAtt(); }
    }
    load().then(() => { if (document.contains(tabs)) drawAtt(); }).catch(e => { console.warn(e); toast('정정 신청서를 불러오지 못했어요. 새로고침해 주세요.'); });
  };
})();
