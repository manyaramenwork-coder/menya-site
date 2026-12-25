// v3.6 출결관리 보기 개선: 직원별 달력(기본) · 날짜별 · 월 요약
// 2026-12-25 직영점 공통: 근무 매장(오션 단말기 번호로 구분) · 지원 · 직접 입력 표시 / 본사 탭
let ATT_STATE = {view:'cal', emp:null, day:null, store:0}; // store 0 = 전체, -1 = 본사
const ATF = {can:false, hq:new Set(), out:new Set(), forms:{}}; // 본사 인원 · 퇴사자 · 정정 신청서 (58-att-forms.js가 채움)
const attKey = n => String(n || '').replace(/\s/g, '');
const attHq = n => ATF.hq.has(attKey(n));
const ATT_STORES = [[1,'쌍용본점','쌍용'],[79,'불당점','불당']];
const attSN = (id, short) => { const s = ATT_STORES.find(x => x[0] === id); return s ? s[short ? 2 : 1] : '매장 ' + id; };
const attRole = () => (typeof SESSION !== 'undefined' && SESSION.user && SESSION.user.role) || '';
const attW = (e, d) => (e && e.w && e.w[d]) || {s:[], h:null};
const attKst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
// 오늘 아직 퇴근 전 = 누락 아님. 단, 출근 3시간 뒤에 '출근'을 또 찍었으면 퇴근을 잘못 누른 것이라 바로 누락
const attOpen = (n, d, r) => !!r && d === attKst() && r[0] !== '!' && r[1] === '!' && !(PMAP[n + '|' + d] || []).some(p => p.ty === '출근' && toMin(p.t) - toMin(r[0]) >= 180);
const attSup = w => w.h != null && w.s.some(x => x !== w.h);
const attIn = (e, d) => { const k = ATT_STATE.store, hq = !!e && attHq(e.name); return !k || (k === -1 ? hq : !hq && attW(e, d).s.includes(k)); };
const attEmpAll = (m, name) => ((ATT[m] || []).find(e => e.name === name));
const attStoreTxt = w => w.s.map(x => attSN(x)).join(' → ');
const attNote = w => [attSup(w) ? '지원' : '', w.m ? '직접 입력' : '', w.f ? '매장 변경됨' : ''].filter(Boolean).join(' · ');
function attTags(w){
  return `<span class="aw">${w.s.map(x => `<span class="aw-s s${x}">${attSN(x, w.s.length > 1)}</span>`).join('<i>→</i>')}${attSup(w) ? '<span class="aw-s sup">지원</span>' : ''}${w.m ? '<span class="aw-s man">직접 입력</span>' : ''}</span>`;
}
(function(){ const st = document.createElement('style'); st.textContent = `
.aw{display:flex;flex-wrap:wrap;gap:3px;align-items:center}.aw>i{font-style:normal;font-size:10px;color:#929b86}
.aw-s{font-size:10px;font-weight:700;border-radius:4px;padding:2px 6px;line-height:1.3;white-space:nowrap;background:#eef0ea;color:#55614a}
.aw-s.s79{background:#e6eefc;color:#2a56a8}.aw-s.sup{background:#f3eafa;color:#6b3f93}.aw-s.man{background:#fff;color:#6f7a63;box-shadow:inset 0 0 0 1px #d9ddd0}
.att-tabs.st button{padding:8px 14px}.day-row b .aw{margin-top:4px}
.aw-fix{border-top:1px solid #eceee7;margin-top:12px;padding-top:12px;font-size:12px;color:#5e6a52}.aw-fix .bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.aw-fix button{border:1px solid #e0e4d8;background:#fff;border-radius:8px;padding:8px 14px;font-size:12px;min-height:36px}.aw-fix button.on{border-color:#c62429;color:#c62429;font-weight:700;background:#fdf3f2}
.emp-chips{align-items:center}.emp-chips .chip{display:inline-flex;flex-direction:row;align-items:center;gap:6px;min-width:0;min-height:40px;padding:8px 14px}.emp-chips .chip i{font-style:normal;font-weight:700;color:#c62429}.emp-chips .mini-chk{font-size:11px;color:#7d8574;margin-left:4px}
.emp-head{align-items:center}.att-n{margin-left:auto;font-size:13px;color:#5e6a52;white-space:nowrap}.att-n b{color:#c62429}
.cal,.cal-w{grid-template-columns:repeat(7,minmax(0,1fr))}.cal .cal-c{align-items:center;text-align:center;min-height:78px;padding:7px 2px;gap:3px}.cal .cal-c.ok{background:#fff;border-color:#e4e7dc}.cal .cal-t{font-size:13px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums}.cal .cal-c.miss .cal-t b{color:#c62429;font-weight:700}
.day-row{grid-template-columns:1.4fr 1fr 1fr!important}.day-row b .aw-s{margin-left:4px}
@media(max-width:860px){.cal .cal-c{min-height:70px;padding:5px 0}.cal .cal-t{font-size:12px}.cal .aw-s{padding:1px 4px;white-space:normal;word-break:keep-all;max-width:100%;box-sizing:border-box}}`; document.head.appendChild(st); })();
const DOW = ['일','월','화','수','목','금','토'];
function attMonths(){ return Object.keys(ATT).sort().reverse(); }
function attEmps(m){ const ret = ATT_STATE.ret; return ATT[m].map(e => ATT_STATE.store ? {...e, days:Object.fromEntries(Object.entries(e.days).filter(([d]) => attIn(e, d)))} : e).filter(e => Object.keys(e.days).length && (ret || e.status !== '퇴사' && !ATF.out.has(attKey(e.name)))); }
function dayInfo(r){
  if (!r) return null;
  const a = toMin(r[0]), b = toMin(r[1]);
  if (a == null) return {cls:'miss', label:'출근 기록 없음', mins:null};
  if (b == null) return {cls:'miss', label:'퇴근 기록 없음', mins:null};
  if (b <= a) return {cls:'miss', label:'시간 확인 필요', mins:null};
  return {cls:'ok', label:'', mins:b - a};
}
const attRet = () => `<label class="mini-chk"><input type="checkbox" ${ATT_STATE.ret ? 'checked' : ''} onchange="ATT_STATE.ret=this.checked;drawAtt()"> 퇴사자 포함</label>`;
// 매장 이름은 두 매장을 오갔거나 소속과 다른 매장에서 근무한 날만
const attWhere = w => w.s.length > 1 || attSup(w) ? `<span class="aw-s s${w.s[w.s.length - 1]}">${w.s.map(x => attSN(x, 1)).join('→<wbr>')}</span>` : '';
const hShort = m => m == null ? '' : `${Math.floor(m/60)}시간${m%60?` ${m%60}분`:''}`;
pageAttendance = function(){
  const months = attMonths();
  document.getElementById('main').innerHTML = simpleHero(['인사관리','직영점 출결관리'], 'HR · ATTENDANCE', '직영점 출결관리', '직원을 누르면 그 달 출퇴근을 보여줘요. 날짜를 누르면 찍은 기록이 나와요.') +
  `<div class="data-note"><span class="status-dot"></span><span>${ATT_SRC}</span></div>
   <section class="card att-bar">
    <div class="att-bar-l"><select id="a-month" aria-label="조회 월">${months.map(m => `<option value="${m}">${m.replace('-','년 ')}월${m===months[0]?' (집계 중)':''}</option>`).join('')}</select>
     ${attRole() === 'staff' ? '' : `<div class="att-tabs st" role="group" aria-label="근무 매장">${[[0,'전체']].concat(ATT_STORES, ['admin','hq'].includes(attRole()) ? [[-1,'본사']] : []).map(([k,t]) => `<button data-s="${k}" onclick="ATT_STATE.store=${k};drawAtt()">${t}</button>`).join('')}</div>`}</div>
    <div class="att-tabs vw" role="tablist">${[['cal','달력'],['day','날짜별']].map(([k,t]) => `<button role="tab" data-v="${k}" class="${ATT_STATE.view===k?'on':''}" onclick="ATT_STATE.view='${k}';drawAtt()">${t}</button>`).join('')}</div>
   </section><div id="res"></div>` + pageFoot();
  document.getElementById('a-month').onchange = () => { ATT_STATE.emp = null; ATT_STATE.day = null; drawAtt(); };
  drawAtt();
};
function drawAtt(){
  if (ATT_STATE.view === 'fix') return; // 누락·정정은 58-att-forms.js가 그림
  document.querySelectorAll('.att-tabs.vw button').forEach(b => b.classList.toggle('on', b.dataset.v === ATT_STATE.view));
  document.querySelectorAll('.att-tabs.st button').forEach(b => { const on = +b.dataset.s === ATT_STATE.store; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const m = document.getElementById('a-month').value, emps = attEmps(m);
  const [y, mo] = m.split('-').map(Number), nd = new Date(y, mo, 0).getDate();
  const dates = Array.from({length: nd}, (_, i) => `${m}-${String(i+1).padStart(2,'0')}`);
  const res = document.getElementById('res');
  if (!emps.length){ res.innerHTML = `<div class="card empty">${ATT_STATE.store === -1 ? '이 달에는 본사 인원' : ATT_STATE.store ? attSN(ATT_STATE.store) + '에서 근무한' : '이 달에는'} 기록이 없어요.</div>`; return; }
  const missN = e => attHq(e.name) ? 0 : Object.entries(e.days).filter(([d, r]) => dayInfo(r).cls === 'miss' && !attOpen(e.name, d, r)).length; // 본사 인원은 세지 않음

  if (ATT_STATE.view === 'cal'){
    if (!ATT_STATE.emp || !emps.find(e => e.name === ATT_STATE.emp)) ATT_STATE.emp = emps[0].name;
    const e = emps.find(x => x.name === ATT_STATE.emp), n = missN(e);
    const first = new Date(y, mo - 1, 1).getDay(), tm = v => v === '!' ? '<b>누락</b>' : v;
    const cells = Array(first).fill('<div class="cal-c blank"></div>').concat(dates.map(d => {
      const r = e.days[d], w = new Date(d).getDay(), open = attOpen(e.name, d, r);
      return `<div class="cal-c ${w===0?'sun':w===6?'sat':''} ${r?open?'ok':dayInfo(r).cls:'off'}"><span class="cal-d">${+d.slice(8)}</span>${r?`<span class="cal-t">${tm(r[0])}<br>${open?'근무 중':tm(r[1])}</span>${attWhere(attW(e, d))}`:''}</div>`;
    }));
    res.innerHTML = `<div class="emp-chips">${emps.map(x => { const c = missN(x); return `<button class="chip ${x.name===e.name?'on':''}" aria-pressed="${x.name===e.name}" onclick="ATT_STATE.emp='${esc(x.name)}';drawAtt()"><b>${esc(x.name)}</b>${c?`<i aria-label="누락 ${c}건">${c}</i>`:''}</button>`; }).join('')}${attRet()}</div>
     <section class="card"><div class="emp-head"><div><h3>${esc(e.name)}</h3></div><div class="att-n">근무 ${Object.keys(e.days).length}일${n?` · <b>누락 ${n}건</b>`:''}</div></div>
      <div class="cal-w">${DOW.map((d,i) => `<span class="${i===0?'sun':i===6?'sat':''}">${d}</span>`).join('')}</div>
      <div class="cal">${cells.join('')}</div></section>`;
  }
  else if (ATT_STATE.view === 'day'){
    const worked = dates.filter(d => emps.some(e => e.days[d]));
    if (!ATT_STATE.day || !worked.includes(ATT_STATE.day)) ATT_STATE.day = worked[worked.length - 1];
    const d = ATT_STATE.day, list = emps.filter(e => e.days[d]);
    res.innerHTML = `<section class="card"><div class="day-strip">${dates.map(x => { const n = emps.filter(e => e.days[x]).length, w = new Date(x).getDay(); return `<button class="${x===d?'on':''} ${w===0?'sun':w===6?'sat':''}" ${n?'':'disabled'} onclick="ATT_STATE.day='${x}';drawAtt()"><small>${DOW[w]}</small><b>${+x.slice(8)}</b><i>${n||''}</i></button>`; }).join('')}</div>
      <div class="emp-head"><div><h3>${+d.slice(5,7)}월 ${+d.slice(8)}일 (${DOW[new Date(d).getDay()]})</h3><small>출근 ${list.length}명</small></div>${attRet()}</div>
      <div class="day-list">${list.map(e => { const r = e.days[d], open = attOpen(e.name, d, r); return `<div class="day-row ${open?'ok':dayInfo(r).cls}"><b data-n="${esc(e.name)}">${esc(e.name)} ${attWhere(attW(e, d))}</b><span>출근 <em>${r[0]==='!'?'누락':r[0]}</em></span><span>퇴근 <em>${open?'근무 중':r[1]==='!'?'누락':r[1]}</em></span></div>`; }).join('')}</div></section>`;
  }
}
