/* ---------- 상권분석: 유동인구 (나이스비즈맵 캡처 → 우리 양식) — 본사 내부 참고용 ----------
   나이스비즈맵 유동인구 화면을 캡처해 붙여 넣으면(Ctrl+V) 자동 읽기(flowpop-read, Gemini) 또는 직접 입력으로 숫자를 채우고,
   저장하면 위치별로 DB(area_flowpop)에 남음. 화면에만 보이고 인쇄·PDF(점주용 리포트)에는 나오지 않음.
   숫자 읽기용 캡처는 저장하지 않음. 지도 그림(원본 캡처)만 area_flowpop_map에 저장 — 화면에서 확대·축소·끌어 옮기기 — [내부 보고서 인쇄]로 따로 뽑음 */
const FP = { rec: null, imgs: [], edit: false, busy: false, key: '', map: { orig: null, styled: null, use: 'orig', dirty: {}, busy: false } };
const FP_DOW = ['월', '화', '수', '목', '금', '토', '일'];
const FP_TOD = [['아침', '06-09', 3], ['오전', '09-12', 3], ['점심', '12-15', 3], ['오후', '15-18', 3], ['저녁', '18-21', 3], ['밤', '21-24', 3], ['새벽', '24-06', 6]];
const FP_AGE = ['20대', '30대', '40대', '50대', '60대+'];
document.head.insertAdjacentHTML('beforeend', `<style id="fp-css">
#fp{margin-top:14px}#fp .fp-hd{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}#fp .fp-hd h3{margin:0;font-size:16px}
#fp .fp-hd small{font-weight:400;color:var(--sub,#8a8e86);font-size:12px;margin-left:6px}#fp .fp-hd .sp{flex:1}
.fp-drop{border:2px dashed #c9c3f5;border-radius:12px;padding:18px;text-align:center;color:#6b6f80;font-size:13.5px;cursor:text;outline:none;background:#faf9ff}
.fp-drop:focus,.fp-drop.on{border-color:#6b4df5;background:#f3f0ff}.fp-drop label{color:#6b4df5;text-decoration:underline;cursor:pointer}
.fp-thumbs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.fp-thumbs figure{position:relative;margin:0}.fp-thumbs img{height:110px;border-radius:8px;border:1px solid #ddd;display:block}
.fp-thumbs button{position:absolute;top:4px;right:4px;border:0;border-radius:50%;width:22px;height:22px;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;line-height:22px;padding:0}
.fp-grid{display:grid;grid-template-columns:110px repeat(7,minmax(54px,1fr));gap:6px 6px;align-items:center;margin:10px 0;font-size:13px;overflow-x:auto}
.fp-grid input{width:100%;min-width:0;padding:6px 6px;border:1px solid #d6d8e0;border-radius:6px;font:inherit;text-align:right}
.fp-grid .h{color:#6b6f80;font-size:12px;text-align:center}.fp-grid .l{font-weight:600}
.fp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0}.fp-row label{font-size:13px;color:#555}.fp-row input{padding:6px 8px;border:1px solid #d6d8e0;border-radius:6px;font:inherit}
.fp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}.fp-kpi{background:#f6f5fb;border-radius:10px;padding:10px 12px}
.fp-kpi b{display:block;font-size:18px}.fp-kpi span{font-size:12px;color:#6b6f80}
.fp-sum{font-size:14px;background:#fff7ed;border:1px solid #fde1c2;border-radius:10px;padding:10px 12px;margin:10px 0}
.fp-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px}.fp-ch h4{margin:6px 0 8px;font-size:14px}
.fp-bars{display:flex;align-items:flex-end;gap:6px;height:130px;padding-top:16px}.fp-bars .c{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:11px;color:#555}
.fp-bars .b{width:100%;max-width:36px;border-radius:5px 5px 0 0;background:#b7aef7;position:relative}.fp-bars .b.hot{background:#e03131}.fp-bars .b.we{background:#8f84e8}
.fp-bars .v{font-size:11px;margin-bottom:3px;white-space:nowrap}.fp-bars .x{margin-top:4px;text-align:center;line-height:1.25}
.fp-age{display:grid;grid-template-columns:44px 1fr;gap:5px 8px;align-items:center;font-size:12px}.fp-age .t{display:flex;height:16px;border-radius:4px;overflow:hidden;background:#f1f1f4}
.fp-age .m{background:#4c6ef5}.fp-age .f{background:#f06595}.fp-leg{font-size:11.5px;color:#6b6f80;margin-top:6px}.fp-leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 8px}
.fp-bm{background:#f3f0ff;border-radius:10px;padding:10px 12px;margin:0 0 10px;font-size:13px;line-height:1.6}.fp-bmbtn{margin-top:6px;display:inline-flex;cursor:grab;border:2px dashed #6b4df5!important}
.fp-src{font-size:11.5px;color:var(--sub,#8a8e86);margin:10px 0 0}
.fp-mapdrop{border:2px dashed #f3b27a;border-radius:12px;padding:14px;text-align:center;color:#8a5a2b;font-size:13px;cursor:text;outline:none;background:#fffaf4;margin-top:10px}
.fp-mapdrop:focus,.fp-mapdrop.on{border-color:#e8590c;background:#fff1e6}
.fp-mapprev{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}.fp-mapprev figure{margin:0;flex:1;min-width:220px;max-width:520px}.fp-mapprev img{width:100%;border-radius:8px;border:1px solid #ddd;display:block}
.fp-mapprev figcaption{font-size:12px;color:#6b6f80;margin-top:4px}.fp-mapprev label{cursor:pointer}
.fp-map{margin:12px 0}.fp-map img{width:100%;max-width:900px;border-radius:10px;border:1px solid #e3e3ea;display:block}.fp-map p{font-size:11.5px;color:#8a8e86;margin:4px 0 0}
.fp-zoom{position:relative;overflow:hidden;max-width:900px;border-radius:10px;border:1px solid #e3e3ea;cursor:grab;touch-action:none;background:#f6f6f8}
.fp-zoom.drag{cursor:grabbing}.fp-zoom img{display:block;width:100%;transform-origin:0 0;user-select:none;-webkit-user-drag:none;pointer-events:none;border:0;border-radius:0}
.fp-ztools{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:4px;z-index:2}
.fp-ztools button{width:32px;height:32px;border-radius:8px;border:1px solid #d6d8e0;background:#fff;font-size:18px;line-height:1;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.fp-ztools button[data-z=reset]{font-size:16px}
.fp-phd{display:none}
@media print{#fp{display:none!important}}
</style>`);
(() => {
  const host = $('ar-report'); if (!host || $('fp')) return;
  host.insertAdjacentHTML('beforeend', `<section class="box" id="fp" hidden>
    <div class="fp-hd"><h3>유동인구<small>나이스비즈맵 · 본사 내부 참고용 · 인쇄 제외</small></h3><span class="sp"></span>
      <span class="muted" id="fp-st" style="font-size:12px"></span><button type="button" class="btn" id="fp-print" hidden>내부 보고서 인쇄</button><button type="button" class="btn" id="fp-toggle">캡처 넣기</button></div>
    <div class="fp-phd" id="fp-phd"></div>
    <div id="fp-view"></div>
    <div id="fp-edit" hidden>
      <div class="fp-bm"><b>정확한 숫자로 넣기 (추천)</b> — 아래 버튼을 브라우저 <b>북마크바로 끌어다 놓으세요</b>(처음 한 번만).
        나이스비즈맵에서 상세보기를 연 뒤 그 북마크를 누르면 표의 숫자가 복사돼요. 여기로 돌아와 아래 점선 칸을 누르고 <b>Ctrl+V</b> 하면 끝이에요.
        <a class="btn fp-bmbtn" id="fp-bmbtn" href="#" title="북마크바로 끌어다 놓으세요">📋 나이스 표 복사</a></div>
      <div class="fp-drop" id="fp-drop" tabindex="0">여기를 한 번 누르고 <b>Ctrl+V</b> — 나이스 표 복사 결과 또는 상세보기 캡처를 붙여 넣으세요<br>
        <small>또는 <label>파일 선택<input type="file" id="fp-file" accept="image/*" multiple hidden></label> · 캡처는 읽기에만 쓰고 저장하지 않아요</small></div>
      <div class="fp-thumbs" id="fp-thumbs"></div>
      <div class="fp-mapdrop" id="fp-mapdrop" tabindex="0">🗺 <b>지도 그림 넣기</b> — 나이스 지도를 <b>Win+Shift+S</b>로 잘라 캡처한 뒤, 여기를 한 번 누르고 <b>Ctrl+V</b> (저장돼요)</div>
      <div class="fp-mapprev" id="fp-mapprev"></div>
      <div class="fp-row" id="fp-mapacts" hidden><button type="button" class="btn" id="fp-mapdel">지도 빼기</button>
        <span class="muted" style="font-size:12px">새 지도를 넣으려면 주황 칸을 누르고 다시 Ctrl+V 하세요(바뀜 그림으로 교체돼요).</span></div>
      <div class="fp-row"><button type="button" class="btn pri" id="fp-read" disabled>캡처에서 자동 읽기</button><span class="muted" style="font-size:12px">읽은 숫자가 아래 칸에 채워져요. 맞는지 확인하고 저장하세요.</span></div>
      <div class="fp-row"><label>기준 연월 <input id="fp-ym" placeholder="2026-10" size="8"></label><label>일평균 유동인구(명) <input id="fp-daily" type="number" min="0" style="width:110px"></label></div>
      <div class="fp-grid" id="fp-grid"></div>
      <div class="fp-row"><label style="flex:1">메모 <input id="fp-memo" style="width:100%" placeholder="예: 원 반경 기본값, 정문 앞 기준"></label></div>
      <div class="fp-row"><button type="button" class="btn pri" id="fp-save">저장</button><button type="button" class="btn" id="fp-cancel">취소</button></div>
    </div>
    <p class="fp-src">출처: 나이스비즈맵 유동인구 분석(표 복사·화면 캡처 값, 일평균은 분석 반경 합계). 본사 내부 참고용으로, 점주용 리포트·인쇄에는 넣지 않아요.</p>
  </section>`);
  const cells = (cls, n) => Array.from({ length: n }, (_, i) => `<input data-k="${cls}" data-i="${i}" type="number" step="0.1" min="0">`).join('');
  $('fp-grid').innerHTML =
    `<span></span>${FP_DOW.map(d => `<span class="h">${d}</span>`).join('')}<span class="l">요일별 %</span>${cells('dow', 7)}` +
    `<span></span>${FP_TOD.map(t => `<span class="h">${t[0]}<br>${t[1]}</span>`).join('')}<span class="l">시간대별 %</span>${cells('tod', 7)}` +
    `<span></span>${FP_AGE.map(a => `<span class="h">${a}</span>`).join('')}<span></span><span></span><span class="l">남성 %</span>${cells('am', 5)}<span></span><span></span>` +
    `<span class="l">여성 %</span>${cells('af', 5)}<span></span><span></span>`;
})();

/* ---------- 나이스 표 복사 버튼(북마클릿): 나이스 화면에서 누르면 상세보기 표의 숫자를 그대로 복사 ----------
   표가 가로로 잘려 보여도 화면 안에는 모든 칸이 들어 있어서, 캡처·자동 읽기 없이 정확한 값을 가져옴.
   사람이 직접 조회한 화면에서 직접 누르는 복사 도구(자동 수집 아님) — 본사 내부 참고용 */
function fpNiceBM(){
  const q = (s, r) => [...(r || document).querySelectorAll(s)], tx = e => e.innerText.replace(/\s+/g, ' ').trim();
  let T = q('table').map(t => [...t.rows].map(r => [...r.cells].map(tx)));
  if (!T.length) T = q('[role=table]').map(t => q('[role=row]', t).map(r => q('[role=cell],[role=columnheader],[role=rowheader]', r).map(tx)));
  T = T.filter(t => t.length > 1);
  if (!T.length) { alert('표를 찾지 못했어요. 나이스비즈맵에서 [분석지점 선택하기]로 상세보기를 연 뒤 눌러 주세요.'); return; }
  const leaf = q('body *').filter(e => !e.children.length).map(e => e.textContent.trim());
  const area = (leaf.find(s => /주변$/.test(s)) || '').replace(/\s*주변$/, ''), ym = leaf.find(s => /\d{2}년\s*\d{1,2}월\s*기준/.test(s)) || '';
  const out = 'NICEFP1' + JSON.stringify({ area, ym, t: T });
  const a = document.createElement('textarea'); a.value = out; document.body.appendChild(a); a.select();
  const ok = document.execCommand('copy'); a.remove();
  if (navigator.clipboard) navigator.clipboard.writeText(out).catch(() => {});
  alert(ok ? '표 ' + T.length + '개의 숫자를 복사했어요. CRM 유동인구 칸에서 Ctrl+V 하세요.' : '복사하지 못했어요. 다시 눌러 주세요.');
}
const FP_BM = 'javascript:(' + encodeURIComponent(fpNiceBM.toString()) + ')()';
/* 복사해 온 표 → 우리 칸 { ym, area, dow, tod, age, monthly } (표에 없는 칸은 null) */
function fpParseNice(o){
  const n = s => { const v = parseFloat(String(s || '').replace(/[^\d.\-]/g, '')); return isNaN(v) ? null : v; };
  const d = { area: o.area || '', ym: '', dow: Array(7).fill(null), tod: Array(7).fill(null), age: { m: Array(5).fill(null), f: Array(5).fill(null) }, monthly: [] };
  const m = /(\d{2})년\s*(\d{1,2})월/.exec(o.ym || ''); if (m) d.ym = `20${m[1]}-${String(m[2]).padStart(2, '0')}`;
  const AGEK = ['20', '30', '40', '50', '60'];
  for (const t of o.t || []) {
    const hd = t[0] || [], body = t.slice(1), row = body.find(r => /유동인구/.test(r[0] || '')) || body[0] || [];
    const at = test => hd.findIndex(test);
    if (hd.some(h => /^월$/.test(h)) || hd.some(h => /^토$/.test(h))) {
      FP_DOW.forEach((w, i) => { const k = at(h => h === w); if (k >= 0) d.dow[i] = n(row[k]); });
    } else if (hd.some(h => /\d{2}-\d{2}/.test(h))) {
      FP_TOD.forEach(([, r], i) => { const k = at(h => h.includes(r)); if (k >= 0) d.tod[i] = n(row[k]); });
    } else if (hd.some(h => /\d0대/.test(h))) {
      const rm = body.find(r => /남/.test(r[0] || '')), rf = body.find(r => /여/.test(r[0] || ''));
      AGEK.forEach((a, i) => { const k = at(h => h.startsWith(a)); if (k >= 0) { if (rm) d.age.m[i] = n(rm[k]); if (rf) d.age.f[i] = n(rf[k]); } });
    } else if (hd.some(h => /\d{2}년\s*\d{1,2}월/.test(h))) {
      hd.forEach((h, k) => { const mm = /(\d{2})년\s*(\d{1,2})월/.exec(h); if (mm && n(row[k]) != null) d.monthly.push({ m: `20${mm[1]}-${String(mm[2]).padStart(2, '0')}`, v: n(row[k]) }); });
    }
  }
  return d;
}

$('fp-bmbtn').href = FP_BM;
$('fp-bmbtn').addEventListener('click', e => { e.preventDefault(); toast('이 버튼은 북마크바로 끌어다 놓고, 나이스비즈맵 화면에서 누르는 버튼이에요', true); });
const fpNum = v => v === '' || v == null || isNaN(+v) ? null : +v;
const fpArr = (a, n) => Array.from({ length: n }, (_, i) => fpNum(a && a[i]));
function fpFill(d){
  d = d || {};
  $('fp-ym').value = d.ym || ''; $('fp-daily').value = d.daily ?? ''; $('fp-memo').value = d.memo || '';
  const set = (k, arr) => document.querySelectorAll(`#fp-grid input[data-k="${k}"]`).forEach(el => { const v = arr && arr[+el.dataset.i]; el.value = v == null ? '' : v; });
  set('dow', d.dow); set('tod', d.tod); set('am', d.age && d.age.m); set('af', d.age && d.age.f);
  FP.monthly = Array.isArray(d.monthly) ? d.monthly : (FP.rec && FP.rec.data.monthly) || [];
  FP.area = d.area || '';
  if (d.map_use) FP.map.use = d.map_use;
}
function fpForm(){
  const get = k => [...document.querySelectorAll(`#fp-grid input[data-k="${k}"]`)].map(el => fpNum(el.value));
  return { ym: $('fp-ym').value.trim(), daily: fpNum($('fp-daily').value), dow: get('dow'), tod: get('tod'), age: { m: get('am'), f: get('af') },
    monthly: FP.monthly || [], area: FP.area || '', memo: $('fp-memo').value.trim(), map_use: FP.map.use };
}
function fpBars(vals, labels, cls, fmt){
  const mx = Math.max(...vals.map(v => v || 0)) || 1;
  return `<div class="fp-bars">${vals.map((v, i) => `<div class="c"><span class="v">${v == null ? '-' : fmt(v, i)}</span><div class="b ${cls(i, v, mx)}" style="height:${v ? Math.max(4, v / mx * 100) : 0}%"></div><span class="x">${labels[i]}</span></div>`).join('')}</div>`;
}
function fpRender(){
  const r = FP.rec, d = r && r.data;
  $('fp-toggle').textContent = FP.edit ? '닫기' : (d ? '수정 · 캡처 다시 넣기' : '캡처 넣기');
  $('fp-st').textContent = r ? `저장 ${String(r.updated_at || '').slice(0, 10)}${r.updated_by ? ' · ' + r.updated_by : ''}` : '';
  $('fp-print').hidden = !d || FP.edit;
  const pl = RP.place || {};
  $('fp-phd').innerHTML = `<h2>유동인구 분석 — ${esc(pl.label || (d && d.area) || '')}</h2><p>본사 내부 보고서 · 외부 배포 금지 · 출처 나이스비즈맵${d && d.ym ? ' · ' + esc(d.ym) + ' 기준' : ''} · 출력 ${new Date().toISOString().slice(0, 10)}</p>`;
  if (!d) { $('fp-view').innerHTML = FP.edit ? '' : '<p class="muted" style="margin:10px 0 0">아직 이 위치의 유동인구가 없어요. 오른쪽 <b>[나이스비즈맵 유동인구 보기]</b>로 조회한 뒤 캡처를 넣어 주세요.</p>'; return; }
  const tod = fpArr(d.tod, 7), dow = fpArr(d.dow, 7), ph = tod.map((v, i) => v == null ? null : v / FP_TOD[i][2]);
  const peakI = ph.some(v => v != null) ? ph.indexOf(Math.max(...ph.filter(v => v != null))) : -1;
  const wd = dow.slice(0, 5), we = dow.slice(5);
  const avg = a => { const x = a.filter(v => v != null); return x.length ? x.reduce((s, v) => s + v, 0) / x.length : null; };
  const wdA = avg(wd), weA = avg(we), ratio = wdA && weA ? weA / wdA : null;
  const dowTxt = ratio == null ? '' : ratio >= 1.15 ? '주말형(주말 하루가 주중보다 ' + Math.round((ratio - 1) * 100) + '% 많음)' : ratio <= 0.87 ? '주중형(주중 하루가 주말보다 ' + Math.round((1 / ratio - 1) * 100) + '% 많음)' : '주중·주말 고른 편';
  const am = fpArr(d.age && d.age.m, 5), af = fpArr(d.age && d.age.f, 5);
  let topAge = null; am.forEach((v, i) => { const t = (v || 0) + (af[i] || 0); if (t && (!topAge || t > topAge.t)) topAge = { i, t }; });
  const sum = [peakI >= 0 ? `시간당 가장 붐비는 때는 <b>${FP_TOD[peakI][0]}(${FP_TOD[peakI][1]}시)</b>` : '', dowTxt, topAge ? `<b>${FP_AGE[topAge.i]}</b> 비중이 가장 높아요(${topAge.t.toFixed(1)}%)` : ''].filter(Boolean).join(' · ');
  const ageMx = Math.max(...am.map((v, i) => (v || 0) + (af[i] || 0))) || 1;
  const mon = (d.monthly || []).filter(x => x && x.m && x.v != null);
  $('fp-view').innerHTML = `
    <div class="fp-kpis">
      <div class="fp-kpi"><span>일평균 유동인구</span><b>${d.daily != null ? nf(d.daily) + '명' : '-'}</b></div>
      <div class="fp-kpi"><span>기준</span><b>${esc(d.ym || '-')}</b></div>
      <div class="fp-kpi"><span>가장 붐비는 시간(시간당)</span><b style="color:#e03131">${peakI >= 0 ? FP_TOD[peakI][0] + ' ' + FP_TOD[peakI][1] : '-'}</b></div>
      <div class="fp-kpi"><span>요일 패턴</span><b style="font-size:15px">${ratio == null ? '-' : ratio >= 1.15 ? '주말형' : ratio <= 0.87 ? '주중형' : '고른 편'}</b></div>
    </div>
    ${sum ? `<div class="fp-sum">${sum}</div>` : ''}
    ${fpMapView()}
    <div class="fp-charts">
      <div class="fp-ch"><h4>시간대별 <small class="muted">막대 = 시간당 비중 · 빨강 = 가장 붐빔 (새벽은 6시간이라 나눠서 비교)</small></h4>
        ${fpBars(ph, FP_TOD.map(t => t[0] + '<br>' + t[1]), (i) => i === peakI ? 'hot' : '', (v, i) => tod[i].toFixed(1) + '%')}</div>
      <div class="fp-ch"><h4>요일별 <small class="muted">진한 색 = 주말</small></h4>
        ${fpBars(dow, FP_DOW, (i) => i >= 5 ? 'we' : '', v => v.toFixed(1) + '%')}</div>
      <div class="fp-ch"><h4>연령·성별</h4>
        <div class="fp-age">${FP_AGE.map((a, i) => `<span>${a}</span><div class="t" title="남 ${am[i] ?? '-'}% · 여 ${af[i] ?? '-'}%"><div class="m" style="width:${(am[i] || 0) / ageMx * 100}%"></div><div class="f" style="width:${(af[i] || 0) / ageMx * 100}%"></div></div>`).join('')}</div>
        <div class="fp-leg"><i style="background:#4c6ef5"></i>남성<i style="background:#f06595"></i>여성</div></div>
      ${mon.length ? `<div class="fp-ch"><h4>월별 추이</h4>${fpBars(mon.map(x => +x.v), mon.map(x => String(x.m).slice(2).replace('-', '.')), () => '', v => nf(v))}</div>` : ''}
    </div>
    ${d.memo ? `<p class="muted" style="font-size:12px;margin:10px 0 0">메모: ${esc(d.memo)}</p>` : ''}
    ${d.area ? `<p class="muted" style="font-size:12px;margin:4px 0 0">나이스 분석지역: ${esc(d.area)}</p>` : ''}`;
}
/* ---------- 지도 그림 (원본 캡처) — 화면에서 확대·축소·끌어 옮기기 ---------- */
const fpImgUrl = x => x ? `data:${x.mime};base64,${x.b64}` : '';
function fpMapPick(){ return FP.map.orig || FP.map.styled; }
const FPZ = { s: 1, x: 0, y: 0 };
function fpMapView(){
  const x = fpMapPick(); if (!x) return '';
  FPZ.s = 1; FPZ.x = 0; FPZ.y = 0;
  return `<div class="fp-map"><div class="fp-zoom" id="fp-zoom"><img src="${fpImgUrl(x)}" alt="유동인구 지도">
    <div class="fp-ztools"><button type="button" data-z="in" title="확대">＋</button><button type="button" data-z="out" title="축소">－</button><button type="button" data-z="reset" title="처음 크기로">↺</button></div></div>
    <p>나이스비즈맵 유동인구 지도 (원본 캡처) · 마우스 휠·＋－로 확대·축소, 끌어서 옮기기</p></div>`;
}
/* 확대·축소: 그림 크기 안에서만 움직이게 막음 (1배~6배) */
function fpZoomApply(){
  const box = $('fp-zoom'); if (!box) return;
  const w = box.clientWidth, h = box.clientHeight;
  FPZ.s = Math.min(6, Math.max(1, FPZ.s));
  FPZ.x = Math.min(0, Math.max(w - w * FPZ.s, FPZ.x)); FPZ.y = Math.min(0, Math.max(h - h * FPZ.s, FPZ.y));
  box.querySelector('img').style.transform = `translate(${FPZ.x}px,${FPZ.y}px) scale(${FPZ.s})`;
}
function fpZoomAt(f, cx, cy){
  const ns = Math.min(6, Math.max(1, FPZ.s * f)), k = ns / FPZ.s;
  FPZ.x = cx - (cx - FPZ.x) * k; FPZ.y = cy - (cy - FPZ.y) * k; FPZ.s = ns; fpZoomApply();
}
function fpMapEd(){
  const m = FP.map, x = fpMapPick();
  $('fp-mapprev').innerHTML = x ? `<figure><img src="${fpImgUrl(x)}" alt="지도 미리보기"><figcaption>저장될 지도 그림</figcaption></figure>` : '';
  $('fp-mapacts').hidden = !x;
}
async function fpMapLoad(){
  FP.map = { orig: null, styled: null, use: (FP.rec && FP.rec.data && FP.rec.data.map_use) || 'orig', dirty: {}, busy: false };
  const key = FP.key, pk = FP.rec && FP.rec.pkey; if (!pk) return;
  try {
    const r = await rpc('area_flowpop_map_get', { p_pkey: pk });
    if (FP.key !== key) return;
    FP.map.orig = r && r.orig ? { mime: r.orig.mime, b64: r.orig.b64 } : null;
    FP.map.styled = r && r.styled ? { mime: r.styled.mime, b64: r.styled.b64 } : null;
    fpRender(); if (FP.edit) fpMapEd();
  } catch (e) { /* 지도는 없어도 됨 */ }
}
async function fpMapSet(file){
  try {
    const x = await fpShrink(file);
    FP.map.orig = { mime: x.mime, b64: x.data }; FP.map.styled = null; FP.map.use = 'orig';   // 예전에 정리한 그림이 있으면 같이 지움
    FP.map.dirty = { orig: true, styled: true }; fpMapEd();
    toast('지도 그림을 넣었어요. [저장]을 누르면 함께 저장돼요');
  } catch (e) { toast(errMsg(e), true); }
}
async function fpLoad(){
  const p = RP.place; $('fp').hidden = !p;
  if (!p) return;
  const key = (+p.lat).toFixed(4) + ':' + (+p.lng).toFixed(4);
  if (key === FP.key) return;
  FP.key = key; FP.rec = null; FP.edit = false; FP.imgs = []; FP.map = { orig: null, styled: null, use: 'orig', dirty: {}, busy: false };
  $('fp-edit').hidden = true; fpThumbs(); fpRender();
  try { const r = await rpc('area_flowpop_get', { p_lat: +p.lat, p_lng: +p.lng }); if (FP.key === key) { FP.rec = r; fpRender(); fpMapLoad(); } }
  catch (e) { $('fp-st').textContent = '불러오지 못했어요'; }
}
function fpOpen(on){
  FP.edit = on; $('fp-edit').hidden = !on;
  if (on) { fpFill(FP.rec && FP.rec.data); fpMapEd(); setTimeout(() => $('fp-drop').focus(), 0); }
  else { FP.imgs = []; fpThumbs(); if (Object.keys(FP.map.dirty).length) fpMapLoad(); }
  fpRender();
}
function fpThumbs(){
  $('fp-thumbs').innerHTML = FP.imgs.map((x, i) => `<figure><img src="${x.url}" alt="캡처 ${i + 1}"><button type="button" data-i="${i}" aria-label="빼기">×</button></figure>`).join('');
  $('fp-read').disabled = !FP.imgs.length || FP.busy;
}
/* 캡처를 가로 1600px 이하 JPEG로 줄여 보냄 (읽기 정확도는 유지, 전송량 줄이기) */
function fpShrink(file){
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1600 / img.width), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.88); URL.revokeObjectURL(u);
      ok({ url, mime: 'image/jpeg', data: url.split(',')[1] });
    };
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error('이미지를 열지 못했어요')); };
    img.src = u;
  });
}
async function fpAdd(files){
  const imgs = [...files].filter(f => /^image\//.test(f.type));
  if (!imgs.length) return false;
  for (const f of imgs) {
    if (FP.imgs.length >= 3) { toast('캡처는 3장까지 넣을 수 있어요', true); break; }
    try { FP.imgs.push(await fpShrink(f)); } catch (e) { toast(errMsg(e), true); }
  }
  fpThumbs(); return true;
}
$('fp-toggle').addEventListener('click', () => fpOpen(!FP.edit));
$('fp-cancel').addEventListener('click', () => fpOpen(false));
$('fp-file').addEventListener('change', e => { fpAdd(e.target.files); e.target.value = ''; });
$('fp-thumbs').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; FP.imgs.splice(+b.dataset.i, 1); fpThumbs(); });
const fpDrop = $('fp-drop');
fpDrop.addEventListener('dragover', e => { e.preventDefault(); fpDrop.classList.add('on'); });
fpDrop.addEventListener('dragleave', () => fpDrop.classList.remove('on'));
fpDrop.addEventListener('drop', e => { e.preventDefault(); fpDrop.classList.remove('on'); fpAdd(e.dataTransfer.files); });
const fpMapDrop = $('fp-mapdrop');
fpMapDrop.addEventListener('dragover', e => { e.preventDefault(); fpMapDrop.classList.add('on'); });
fpMapDrop.addEventListener('dragleave', () => fpMapDrop.classList.remove('on'));
fpMapDrop.addEventListener('drop', e => { e.preventDefault(); fpMapDrop.classList.remove('on'); const f = [...e.dataTransfer.files].find(f => /^image\//.test(f.type)); if (f) fpMapSet(f); });
$('fp-mapdel').addEventListener('click', () => { FP.map.orig = null; FP.map.styled = null; FP.map.use = 'orig'; FP.map.dirty = { orig: true, styled: true }; fpMapEd(); });
/* 지도 확대·축소·끌기 (보기 화면은 다시 그려지므로 fp-view에 한 번만 연결) */
(() => {
  const view = $('fp-view'); let drag = null;
  view.addEventListener('click', e => {
    const b = e.target.closest('.fp-ztools button'); if (!b) return;
    const box = $('fp-zoom'), w = box.clientWidth / 2, h = box.clientHeight / 2;
    if (b.dataset.z === 'reset') { FPZ.s = 1; FPZ.x = 0; FPZ.y = 0; fpZoomApply(); } else fpZoomAt(b.dataset.z === 'in' ? 1.5 : 1 / 1.5, w, h);
  });
  view.addEventListener('wheel', e => {
    const box = e.target.closest('#fp-zoom'); if (!box) return;
    e.preventDefault(); const r = box.getBoundingClientRect();
    fpZoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  view.addEventListener('dblclick', e => { const box = e.target.closest('#fp-zoom'); if (!box || e.target.closest('.fp-ztools')) return; const r = box.getBoundingClientRect(); fpZoomAt(2, e.clientX - r.left, e.clientY - r.top); });
  view.addEventListener('pointerdown', e => {
    const box = e.target.closest('#fp-zoom'); if (!box || e.target.closest('.fp-ztools') || FPZ.s <= 1) return;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: FPZ.x, y: FPZ.y }; box.setPointerCapture(e.pointerId); box.classList.add('drag');
  });
  view.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; FPZ.x = drag.x + e.clientX - drag.sx; FPZ.y = drag.y + e.clientY - drag.sy; fpZoomApply(); });
  const end = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; const box = $('fp-zoom'); if (box) box.classList.remove('drag'); };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
})();
/* 내부 보고서: 유동인구 칸만 새 창에 옮겨 인쇄(PDF 저장) — 점주용 리포트와 섞이지 않게 따로 뽑음 */
$('fp-print').addEventListener('click', () => {
  const w = window.open('', '_blank'); if (!w) { toast('팝업이 막혔어요. 주소창 오른쪽에서 팝업을 허용해 주세요', true); return; }
  const css = $('fp-css').textContent.replace('@media print{#fp{display:none!important}}', '');
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>유동인구 내부 보고서</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
    <style>${css}body{font-family:'Pretendard Variable',Pretendard,sans-serif;margin:24px;color:#222}.muted{color:#8a8e86}
    .fp-phd{display:block;border-bottom:2px solid #1a1d4a;padding:0 0 8px;margin:0 0 12px}.fp-phd h2{margin:0;font-size:20px}.fp-phd p{margin:4px 0 0;font-size:12px;color:#555}
    .fp-charts{grid-template-columns:1fr 1fr}.fp-ch,.fp-map{break-inside:avoid}.fp-map img{max-width:100%;transform:none!important}.fp-ztools{display:none}.fp-map p{display:none}
    @page{size:A4;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head>
    <body><div id="fp">${$('fp-phd').outerHTML}${$('fp-view').innerHTML}<p class="fp-src">${$('fp').querySelector('.fp-src').innerHTML}</p></div></body></html>`);
  w.document.close();
  const go = () => { w.focus(); w.print(); };
  const imgs = [...w.document.images]; let n = imgs.filter(i => !i.complete).length;
  if (!n) setTimeout(go, 300); else imgs.forEach(i => i.complete || (i.onload = i.onerror = () => { if (--n === 0) setTimeout(go, 200); }));
});
document.addEventListener('paste', async e => {
  if (!FP.edit || $('fp').hidden || $('ar-report').hidden) return;
  const txt = e.clipboardData && e.clipboardData.getData('text/plain') || '';
  if (/^NICEFP1/.test(txt.trim())) {
    e.preventDefault();
    let o; try { o = JSON.parse(txt.trim().slice(7)); } catch (er) { toast('복사한 표를 읽지 못했어요. 나이스에서 다시 복사해 주세요', true); return; }
    const d = fpParseNice(o), cur = fpForm();
    /* 일평균 = 기준 연월의 월별 값(나이스 월별 표는 분석 반경 안 일평균의 합계) — 없으면 가장 최근 달 */
    const mon = d.monthly.filter(x => x.v != null), ymK = d.ym || cur.ym;
    const mHit = mon.find(x => x.m === ymK) || mon.slice().sort((a, b) => a.m < b.m ? -1 : 1).pop();
    fpFill({ ym: d.ym || cur.ym, daily: mHit ? mHit.v : cur.daily, memo: cur.memo, area: d.area || cur.area,
      dow: d.dow.map((v, i) => v ?? cur.dow[i]), tod: d.tod.map((v, i) => v ?? cur.tod[i]),
      age: { m: d.age.m.map((v, i) => v ?? cur.age.m[i]), f: d.age.f.map((v, i) => v ?? cur.age.f[i]) },
      monthly: d.monthly.length ? d.monthly : cur.monthly });
    const miss = [...d.dow.map((v, i) => v == null ? '요일 ' + FP_DOW[i] : ''), ...d.tod.map((v, i) => v == null ? '시간 ' + FP_TOD[i][0] : ''),
      ...d.age.m.map((v, i) => v == null ? '남 ' + FP_AGE[i] : ''), ...d.age.f.map((v, i) => v == null ? '여 ' + FP_AGE[i] : '')].filter(Boolean);
    toast(miss.length ? `표 숫자를 넣었어요. 비어 있는 칸 ${miss.length}개(${miss.slice(0, 4).join(', ')}${miss.length > 4 ? ' 등' : ''})는 직접 넣어 주세요` : '나이스 표의 정확한 숫자를 모두 넣었어요. 확인하고 저장하세요');
    return;
  }
  const files = [...(e.clipboardData && e.clipboardData.items || [])].filter(i => i.kind === 'file' && /^image\//.test(i.type)).map(i => i.getAsFile()).filter(Boolean);
  if (!files.length) return;
  if (document.activeElement === $('fp-mapdrop')) { e.preventDefault(); fpMapSet(files[0]); return; }
  e.preventDefault(); await fpAdd(files); toast(`캡처 ${FP.imgs.length}장을 넣었어요. [캡처에서 자동 읽기]를 누르거나 숫자를 직접 입력하세요`);
});
$('fp-read').addEventListener('click', async () => {
  if (!FP.imgs.length || FP.busy) return;
  FP.busy = true; $('fp-read').textContent = '읽는 중…'; fpThumbs();
  try {
    const { data, error } = await SB.functions.invoke('flowpop-read', { body: { images: FP.imgs.map(x => ({ mime: x.mime, data: x.data })) } });
    if (error) throw error;
    if (!data || !data.ok) throw new Error((data && data.error) || '자동 읽기 실패');
    const cur = fpForm(), d = data.data || {}, pick = (a, b) => a != null && a !== '' ? a : b;
    const mergeArr = (n, nw, old) => fpArr(nw, n).map((v, i) => v != null ? v : old[i]);
    fpFill({ ym: pick(d.ym, cur.ym), daily: pick(fpNum(d.daily), cur.daily), memo: cur.memo, area: pick(d.area, cur.area),
      dow: mergeArr(7, d.dow, cur.dow), tod: mergeArr(7, d.tod, cur.tod),
      age: { m: mergeArr(5, d.age && d.age.m, cur.age.m), f: mergeArr(5, d.age && d.age.f, cur.age.f) },
      monthly: Array.isArray(d.monthly) && d.monthly.length ? d.monthly : cur.monthly });
    const est = Array.isArray(d.est) ? d.est.filter(Boolean) : [];
    const estNm = est.map(x => String(x).replace(/^dow:/, '요일 ').replace(/^tod:/, '시간 ').replace(/^age:m:/, '남 ').replace(/^age:f:/, '여 ').replace(/^monthly:/, '월별 '));
    toast(est.length ? `숫자를 읽었어요. 표에서 안 보인 ${est.length}칸(${estNm.slice(0, 4).join(', ')}${est.length > 4 ? ' 등' : ''})은 그래프에서 읽은 근삿값이에요` : '캡처에서 숫자를 읽었어요. 캡처와 비교해 맞는지 확인하고 저장하세요');
  } catch (e) { toast(errMsg(e), true); }
  finally { FP.busy = false; $('fp-read').textContent = '캡처에서 자동 읽기'; fpThumbs(); }
});
$('fp-save').addEventListener('click', async () => {
  const p = RP.place; if (!p) return;
  const d = fpForm();
  if (d.daily == null && !d.tod.some(v => v != null) && !d.dow.some(v => v != null)) { toast('저장할 숫자가 없어요', true); return; }
  if (d.ym && !/^\d{4}-\d{2}$/.test(d.ym)) { toast('기준 연월은 2026-10 형태로 넣어 주세요', true); return; }
  const chk = (a, nm) => { const s = a.filter(v => v != null); const t = s.reduce((x, v) => x + v, 0); return s.length === a.length && (t < 95 || t > 105) ? `${nm} 합계가 ${t.toFixed(1)}%예요` : ''; };
  const warn = [chk(d.dow, '요일별'), chk(d.tod, '시간대별')].filter(Boolean);
  if (warn.length && !confirm(warn.join(', ') + '. 100%와 차이가 커요. 그래도 저장할까요?')) return;
  try {
    FP.rec = await rpc('area_flowpop_save', { p: { lat: +p.lat, lng: +p.lng, label: p.label || '', data: d } });
    FP.key = (+p.lat).toFixed(4) + ':' + (+p.lng).toFixed(4);
    for (const k of Object.keys(FP.map.dirty)) {
      const x = FP.map[k];
      await rpc('area_flowpop_map_save', { p_pkey: FP.rec.pkey, p_kind: k, p_mime: x ? x.mime : 'image/jpeg', p_b64: x ? x.b64 : '' });
    }
    FP.map.dirty = {};
    toast('유동인구를 저장했어요'); fpOpen(false);
  } catch (e) { toast(errMsg(e), true); }
});
const _fpRpPick = rpPick;
rpPick = function(){ _fpRpPick(); fpLoad(); };
fpLoad();
