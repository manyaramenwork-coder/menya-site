/* 출결관리: 타임카드 엑셀 (2026-12-25)
   - 요약 시트 1장 + 매장 직원별 시트(이름_12월). 본사 인원은 뺌. 본사 계정에서만 받을 수 있음 (서버 timecard_data가 확인)
   - 출퇴근은 찍힌 시각 그대로, 휴무·반휴는 시프트. 월차·반차·휴게는 대표님이 직접 적음 (시프트에 월차로 된 날은 비고에만 표시)
   - 색 없이 글자로만 표시: 누락 / 확인 필요 / 출근 정정(본사) / 퇴근 정정(본사) */
(function(){
  const LIB = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
  const WD = ['일','월','화','수','목','금','토'], R1 = 8;
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), ok = t => /^\d{2}:\d{2}$/.test(t || '');
  let libP = null;
  function lib(){
    if (window.ExcelJS) return Promise.resolve();
    return libP ||= new Promise((y, n) => { const s = document.createElement('script'); s.src = LIB; s.onload = y; s.onerror = () => { libP = null; s.remove(); n(new Error('엑셀 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')); }; document.head.appendChild(s); });
  }
  async function call(fn, p){ const { data, error } = await SB.rpc(fn, p); if (error) throw error; return data; }

  /* 하루 한 줄로 정리 */
  function dayRow(rec, list, code, form, pt, past, isToday){
    const o = {in:null, out:null, kind:'', note:[], miss:0, chk:0};
    const fin = [], man = [...new Set(list.filter(p => p.au === '직접 입력').map(p => p.ty))];
    if (rec) {
      const i = ok(rec[0]) ? rec[0] : '', t = ok(rec[1]) ? rec[1] : '';
      o.in = i || '누락'; o.out = t || '누락'; o.kind = '출근';
      if (pt) o.kind = {L:'런치', D:'디너'}[code] || '출근';
      else if (['L','D','H'].includes(code)) o.kind = '반휴';
      else if (['LV','DV'].includes(code)) o.note.push('시프트: 반차');
      if (['O','V','SK'].includes(code)) { o.kind = '확인 필요'; o.chk = 1; o.note.push(`시프트는 ${{O:'휴무', V:'월차', SK:'병가'}[code]}인데 지문 있음`); }
      const times = ty => [...new Set(list.filter(p => p.ty === ty).map(p => p.t))].sort();
      const ins = times('출근'), outs = times('퇴근');
      if (!t) {
        const slip = i && list.some(p => p.ty === '출근' && mins(p.t) - mins(i) >= 180); // 퇴근 때 '출근'을 누름
        if (isToday && !slip) { o.out = null; o.note.push('오늘 집계 중'); }
        else { o.miss = 1; const w = i ? list.filter(p => p.ty !== '퇴근' && mins(p.t) - mins(i) >= 180).map(p => p) : []; if (w.length) { const z = w[w.length - 1]; o.note.push(`${z.t}에 '${z.ty}'으로 잘못 찍음`.replace("귀'으로", "귀'로")); } }
      }
      if (!i) o.miss = 1;
      const near = i ? ins.filter(x => mins(x) - mins(i) < 180) : [];
      if (!man.includes('출근') && near.length > 1 && mins(near[near.length - 1]) - mins(near[0]) > 3) o.note.push(`출근 ${near.length}번 찍음 (${near.join(', ')})`);
      if (!man.includes('퇴근') && outs.length > 1 && mins(outs[outs.length - 1]) - mins(outs[0]) > 3) { o.chk = 1; o.note.push(`퇴근 ${outs.length}번 찍음 (${outs.join(', ')})`); }
      man.forEach(ty => fin.push(`${ty} 정정(본사)`));
    } else if (past) {
      if (code === 'O') o.kind = '휴무';
      else if (code === 'SK') o.kind = '병가';
      else if (code === 'V') o.note.push('시프트: 월차');
      else if (code && code !== 'N') { o.kind = '확인 필요'; o.chk = 1; o.note.push('시프트는 출근인데 지문 없음'); }
    }
    if (man.length) fin.push(form ? '신청서 있음' : '신청서 없음'); else if (form) fin.push(o.miss ? '신청서 있음(정정 전)' : '신청서 있음');
    o.note = o.note.concat(fin).join(' · ');
    return o;
  }

  function build(m, att, punch, staff, F){
    const [y, mo] = m.split('-').map(Number), nd = new Date(y, mo, 0).getDate(), now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const hq = new Set(F.hq || []), forms = new Set((F.forms || []).map(f => f[0] + '|' + f[1])), pm = {};
    punch.forEach(([d, t, n, ty, au]) => { if (d.startsWith(m)) (pm[attKey(n) + '|' + d] ||= []).push({t, ty, au}); });
    Object.values(pm).forEach(v => v.sort((a, b) => a.t.localeCompare(b.t)));
    const byK = {}, ord = {};
    staff.forEach((s, i) => { const p = byK[s.k]; if (!p || (p.out && !s.out)) { byK[s.k] = s; ord[s.k] = i; } });
    return (att[m] || []).filter(e => Object.keys(e.days).length && !hq.has(attKey(e.name))).map(e => {
      const k = attKey(e.name), s = byK[k], pt = !!s && s.kind === 'pt', w = Object.values(e.w || {})[0], st = (s && s.store) || e.own || (w && w.s && w.s[0]);
      const out = s ? s.out && s.out <= now ? s.out : '' : e.status === '퇴사' ? '-' : '';
      const days = Array.from({length: nd}, (_, i) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`; return dayRow(e.days[d], pm[k + '|' + d] || [], s ? s.m[i + 1] || '' : '', forms.has(k + '|' + d), pt, d < now, d === now); });
      return {name:e.name, store:st ? attSN(st) : '', kind:pt ? '파트' : '직원', rank:pt ? '파트타이머' : (s && s.rank) || '직원', out, days, ord:s ? ord[k] : 999, last:now.startsWith(m) ? now : ''};
    }).sort((a, b) => a.ord - b.ord || a.name.localeCompare(b.name, 'ko'));
  }

  async function book(m, P){
    const [y, mo] = m.split('-').map(Number), wb = new ExcelJS.Workbook(), nd = P[0].days.length, R2 = R1 + nd - 1;
    const ln = {style:'thin', color:{argb:'FF9AA090'}}, B = {top:ln, left:ln, right:ln, bottom:ln}, mid = {horizontal:'center', vertical:'middle'}, lft = {horizontal:'left', vertical:'middle'};
    const put = (ws, a, v, o = {}) => { const c = ws.getCell(a); c.value = v; c.font = {name:'맑은 고딕', size:o.size || 10, bold:!!o.b}; c.alignment = o.al || mid; if (!o.nb) c.border = B; if (o.bg) c.fill = {type:'pattern', pattern:'solid', fgColor:{argb:o.bg}}; if (o.nf) c.numFmt = o.nf; return c; };
    const HEAD = 'FFE9EBE4', page = ws => { ws.pageSetup = {paperSize:9, orientation:'portrait', fitToPage:true, fitToWidth:1, fitToHeight:1, horizontalCentered:true, margins:{left:.4, right:.4, top:.5, bottom:.5, header:.2, footer:.2}}; };
    const sn = n => `${n.replace(/[\[\]:*?\/\\']/g, '')}_${mo}월`, cnt = (p, f) => p.days.filter(f).length;
    const COLS = [['근무일', p => cnt(p, d => d.in != null || d.out != null)], ...['휴무','반휴','월차','반차','병가'].map(k => [k, p => cnt(p, d => d.kind === k)]), ['누락', p => p.days.reduce((s, d) => s + (d.in === '누락') + (d.out === '누락'), 0)]];
    const till = P[0].last ? `${mo}월 ${+P[0].last.slice(8)}일까지 기록` : `${mo}월 전체`;
    const S = wb.addWorksheet(`요약_${mo}월`, {views:[{state:'frozen', ySplit:4, showGridLines:false}]});
    P.forEach(p => {
      const ws = wb.addWorksheet(sn(p.name), {views:[{state:'frozen', ySplit:R1 - 1, showGridLines:false}]});
      [9, 9, 12, 12, 12, 13, 46].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
      put(ws, 'A1', `${p.name} · ${y}년 ${mo}월 타임카드`, {b:1, size:15, al:lft, nb:1}); ws.getRow(1).height = 26;
      put(ws, 'A2', `${p.store} · ${p.rank}${p.out ? p.out === '-' ? ' · 퇴사' : ` · ${+p.out.slice(5, 7)}/${+p.out.slice(8)} 퇴사` : ''} · ${till}`, {size:9, al:lft, nb:1});
      const C = `C${R1}:C${R2}`, D = `D${R1}:D${R2}`, K = `F${R1}:F${R2}`;
      COLS.forEach(([h, f], i) => { const c = 'ABCDEFG'[i]; put(ws, c + 4, h, {b:1, bg:HEAD});
        put(ws, c + 5, {formula: h === '근무일' ? `SUMPRODUCT(--((${C}<>"")+(${D}<>"")>0))` : h === '누락' ? `COUNTIF(C${R1}:D${R2},"누락")` : `COUNTIF(${K},"${h}")`, result:f(p)}, {b:1, size:11}); });
      ['날짜','요일','출근','퇴근','휴게','구분','비고'].forEach((h, i) => put(ws, 'ABCDEFG'[i] + 7, h, {b:1, bg:HEAD}));
      p.days.forEach((d, i) => {
        const r = R1 + i, w = new Date(y, mo - 1, i + 1).getDay(), T = v => ok(v) ? mins(v) / 1440 : v;
        put(ws, 'A' + r, i + 1); put(ws, 'B' + r, WD[w]);
        put(ws, 'C' + r, T(d.in), {nf:'hh:mm', b:d.in === '누락'}); put(ws, 'D' + r, T(d.out), {nf:'hh:mm', b:d.out === '누락'});
        put(ws, 'E' + r, null); put(ws, 'F' + r, d.kind || null, {b:d.kind === '확인 필요'}).dataValidation = {type:'list', allowBlank:true, showErrorMessage:false, formulae:['"출근,런치,디너,휴무,반휴,월차,반차,병가,확인 필요"']};
        put(ws, 'G' + r, d.note || null, {size:9, al:lft}); ws.getRow(r).height = 18;
      });
      page(ws);
    });
    [12, 12, 12, 10, 10, 10, 10, 10, 10, 10].forEach((w, i) => { S.getColumn(i + 1).width = w; });
    put(S, 'A1', `${y}년 ${mo}월 직원별 타임카드 요약`, {b:1, size:15, al:lft, nb:1}); S.getRow(1).height = 26;
    put(S, 'A2', `${till} · 이름을 누르면 그 직원 시트로 가요 · 직원 시트를 고치면 이 표도 바뀌어요`, {size:9, al:lft, nb:1});
    ['이름','매장','구분', ...COLS.map(c => c[0])].forEach((h, i) => put(S, 'ABCDEFGHIJ'[i] + 4, h, {b:1, bg:HEAD}));
    P.forEach((p, j) => { const r = 5 + j; put(S, 'A' + r, {text:p.name, hyperlink:`#'${sn(p.name)}'!A1`}, {b:1}); put(S, 'B' + r, p.store); put(S, 'C' + r, p.kind + (p.out ? '(퇴사)' : ''));
      COLS.forEach(([, f], i) => put(S, 'DEFGHIJ'[i] + r, {formula:`'${sn(p.name)}'!${'ABCDEFG'[i]}5`, result:f(p)})); S.getRow(r).height = 19; });
    let r = 6 + P.length; put(S, 'A' + r, '적는 방법', {b:1, size:11, al:lft, nb:1});
    [['월차·반차', "직원 시트의 '구분' 칸에서 고르면 위 표에 저절로 세어져요. 시프트에 월차·반차로 된 날은 비고에만 적어 두었어요."], ['휴게', '쓰시던 방식대로 적으시면 돼요. 계산에는 쓰이지 않아요.'], ['누락', '출근이나 퇴근 지문이 없는 날이에요. 그 칸에 시각을 적으면 누락 수가 줄어요.'], ['확인 필요', '시프트와 지문 기록이 서로 다른 날이에요. 확인한 뒤 구분을 바꿔 주세요.'], ['정정(본사)', '지문이 빠졌거나 잘못 찍혀서 본사가 시각을 고친 날이에요.'], ['자료', '출퇴근은 지문 기록(찍힌 시각 그대로), 휴무·반휴·병가는 MENYA WORKS 시프트 기준이에요.']]
      .forEach(([h, t]) => { r++; put(S, 'A' + r, h, {b:1, bg:HEAD}); S.mergeCells(`B${r}:J${r}`); put(S, 'B' + r, t, {size:9, al:{...lft, wrapText:true}, nb:1}); S.getRow(r).height = 28; });
    page(S);
    return wb.xlsx.writeBuffer();
  }

  window.timecardXlsx = async function(btn){
    const m = document.getElementById('a-month').value, old = btn.innerHTML;
    btn.disabled = true; btn.textContent = '만드는 중...';
    try {
      const [, a, staff, F] = await Promise.all([lib(), call('att_data'), call('timecard_data', {p_ym:m}), call('att_form_data')]);
      const P = build(m, a.att || {}, a.punch || [], staff || [], F || {});
      if (!P.length) return toast('이 달에는 매장 직원 기록이 없어요.');
      const miss = P.reduce((s, p) => s + p.days.filter(d => d.miss).length, 0), chk = P.reduce((s, p) => s + p.days.filter(d => d.chk).length, 0);
      if (miss + chk && !confirm(`아직 ${[miss ? `누락 ${miss}건` : '', chk ? `확인 필요 ${chk}건` : ''].filter(Boolean).join(', ')}이 있어요.\n그래도 받을까요?`)) return;
      const url = URL.createObjectURL(new Blob([await book(m, P)], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})), l = document.createElement('a');
      l.href = url; l.download = `타임카드_${m.slice(0, 4)}년${+m.slice(5)}월.xlsx`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
      toast(`${P.length}명 타임카드를 받았어요.`);
    } catch (e) { console.warn(e); toast('엑셀을 만들지 못했어요: ' + (e.message || e)); }
    finally { btn.disabled = false; btn.innerHTML = old; }
  };

  const base = pageAttendance;
  pageAttendance = function(){
    base.apply(this, arguments);
    const bar = document.getElementById('a-month');
    if (bar && ['admin','hq'].includes(attRole())) bar.insertAdjacentHTML('afterend', `<button type="button" class="btn ghost" title="고른 달의 매장 직원 전체를 직원별 시트로 받아요" onclick="timecardXlsx(this)">${ic('download')}타임카드 엑셀</button>`);
  };
})();
