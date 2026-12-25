// v3.7 타각(찍은 기록) 상세 + 중복/구분 오류 파악
let PUNCH = []; // [date, time, name, type, auth]
const PMAP = {}; PUNCH.forEach(([d, t, n, ty, au]) => { (PMAP[n + '|' + d] ||= []).push({t, ty, au}); });
Object.values(PMAP).forEach(v => v.sort((a, b) => a.t.localeCompare(b.t)));
let PUNCH_FROM = PUNCH.reduce((m, p) => p[0] < m ? p[0] : m, '9999');
function punchIssues(list){
  if (!list) return [];
  const out = [], by = ty => list.filter(p => p.ty === ty);
  const ins = by('출근'), outs = by('퇴근');
  const firstIn = ins[0] ? toMin(ins[0].t) : null;
  const check = (arr, ty) => {
    if (arr.length < 2) return;
    const mins = arr.map(p => toMin(p.t)), gaps = mins.slice(1).map((m, i) => m - mins[i]);
    if (ty === '출근' && firstIn != null && mins.slice(1).some(m => m - firstIn >= 180 || outs.some(o => Math.abs(toMin(o.t) - m) <= 5))) out.push({lv:'warn', t:'퇴근 때 "출근"을 잘못 찍음'});
    else if (ty === '퇴근' && firstIn != null && mins[0] - firstIn <= 10 && mins[mins.length - 1] - firstIn > 60) out.push({lv:'warn', t:'출근 때 "퇴근"을 잘못 찍음'});
    else if (gaps.every(g => g <= 3)) out.push({lv:'info', t:`${ty} 중복 터치 ${arr.length}회`});
    else out.push({lv:'warn', t:`${ty} ${arr.length}회 (간격 있음)`});
  };
  check(ins, '출근'); check(outs, '퇴근');
  if (list.some(p => p.ty === '외출' || p.ty === '복귀')) out.push({lv:'info', t:'외출/복귀 기록 있음'});
  return out;
}
function realSpan(list){ if (!list || !list.length) return null; const a = toMin(list[0].t), b = toMin(list[list.length - 1].t); return b > a ? {from:list[0].t, to:list[list.length - 1].t, mins:b - a} : null; }
function punchChips(list){ return list.map(p => `<span class="pc ${p.ty==='출근'?'in':p.ty==='퇴근'?'out':'etc'}">${p.t} ${p.ty}</span>`).join(''); }

// 상세 팝업
function showPunch(name, d){
  const list = PMAP[name + '|' + d], iss = punchIssues(list), sp = realSpan(list);
  const raw = PUNCH.filter(p => p[0] === d && p[2] === name).sort((a, b) => a[1].localeCompare(b[1])), w = attW(attEmpAll(d.slice(0, 7), name), d);
  const day = (attEmpAll(d.slice(0, 7), name) || {days:{}}).days[d];
  const one = !list ? '' : !list.some(p => p.ty === '출근') ? '출근' : !list.some(p => p.ty === '퇴근') && !attOpen(name, d, day) ? '퇴근' : '';
  const box = document.getElementById('p-modal') || document.body.appendChild(Object.assign(document.createElement('div'), {id:'p-modal'}));
  box.innerHTML = `<div class="modal-bg" onclick="if(event.target===this)this.parentNode.innerHTML=''"><div class="modal p-modal" role="dialog" aria-label="타각 상세">
   <div class="section-title"><strong>${ic('clock')}${esc(name)} · ${+d.slice(5,7)}월 ${+d.slice(8)}일 (${DOW[new Date(d).getDay()]})</strong><button class="x" onclick="document.getElementById('p-modal').innerHTML=''" aria-label="닫기">${ic('close')}</button></div>
   ${list ? `<table class="p-t"><thead><tr><th>시간</th><th>구분</th><th>인증</th><th>매장</th></tr></thead><tbody>${raw.map(([, t, , ty, au, sid]) => ({t, ty, au, sid})).map(p => `<tr><td><b>${p.t}</b></td><td><span class="pc ${p.ty==='출근'?'in':p.ty==='퇴근'?'out':'etc'}">${p.ty}</span></td><td>${esc(p.au)}</td><td>${p.sid ? attSN(p.sid) : ''}</td></tr>`).join('')}</tbody></table>
   ${iss.length ? `<div class="p-iss">${iss.map(i => `<span class="iss ${i.lv}">${i.t}</span>`).join('')}</div>` : `<div class="${one ? 'p-iss' : 'p-ok'}">${one ? `<span class="iss warn">${one} 기록 없음</span>` : '정상 (출근 1회 · 퇴근 1회)'}</div>`}
   ${sp ? `<div class="p-span">처음 찍은 시간 ~ 마지막 찍은 시간: <b>${sp.from} ~ ${sp.to}</b> (${hShort(sp.mins)})</div>` : ''}` : `<div class="empty">상세 타각 기록이 없어요. (상세 기록은 ${PUNCH_FROM}부터)</div>`}
   ${w.s.length && w.c && ['admin','hq'].includes(attRole()) ? `<div class="aw-fix">근무 매장 <b>${attStoreTxt(w)}</b>${w.f ? ' (본사가 변경함)' : ' (소속 매장 기준)'}<br>지문 기록이 없는 날이라, 실제와 다르면 바꿀 수 있어요.
     <div class="bt">${ATT_STORES.map(([k,t]) => `<button class="${w.s[0] === k ? 'on' : ''}" aria-pressed="${w.s[0] === k}" onclick="attSetStore('${esc(name)}','${d}',${k})">${t}</button>`).join('')}${w.f ? `<button onclick="attSetStore('${esc(name)}','${d}',null)">원래대로</button>` : ''}</div></div>` : ''}
   ${typeof atfBox === 'function' ? atfBox(name, d) : ''}
  </div></div>`;
}

// 본사: 지문 기록이 없는 날의 근무 매장 바꾸기 (오션을 다시 수집해도 유지)
async function attSetStore(name, d, store){
  const bs = document.querySelectorAll('.aw-fix button'); bs.forEach(b => b.disabled = true);
  const { error } = await SB.rpc('att_set_store', { p_name: name, p_date: d, p_store: store });
  if (error) { bs.forEach(b => b.disabled = false); return toast('저장 실패: ' + error.message); }
  const r = await SB.rpc('att_data');
  if (r.error) return toast('저장했어요. 화면을 새로고침해 주세요.');
  ATT = r.data.att || {}; PUNCH = r.data.punch || [];
  document.getElementById('p-modal').innerHTML = ''; drawAtt(); toast('근무 매장을 바꿨어요.');
}

// 달력·날짜별: 누르면 그날 찍은 기록 (화면에는 출퇴근만, 자세한 건 여기서)
const drawAttV37 = drawAtt;
drawAtt = function(){
  drawAttV37();
  const m = document.getElementById('a-month').value;
  if (ATT_STATE.view === 'cal'){
    const name = ATT_STATE.emp;
    const [y, mo] = m.split('-').map(Number), first = new Date(y, mo - 1, 1).getDay();
    const cells = [...document.querySelectorAll('.cal .cal-c')].slice(first), emp = attEmpAll(m, name);
    cells.forEach((c, i) => {
      const d = `${m}-${String(i + 1).padStart(2, '0')}`;
      if (!emp || !emp.days[d] || !attIn(emp, d)) return;
      c.classList.add('clk'); c.title = '눌러서 찍은 기록 보기'; c.onclick = () => showPunch(name, d);
    });
  }
  if (ATT_STATE.view === 'day'){
    const d = ATT_STATE.day;
    document.querySelectorAll('.day-list .day-row').forEach(r => { r.classList.add('clk'); r.onclick = () => showPunch(r.querySelector('b').dataset.n, d); });
  }
};
