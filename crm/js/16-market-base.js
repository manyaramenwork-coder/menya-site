/* ---------- 시장 분석: 트렌드 · 주변 경쟁점 · 식자재 · 경쟁사 (2027-01-02 워크스페이스 '분석 시스템'에서 옮겨 옴) ----------
   14-add-boot.js(boot)보다 먼저 불러와야 함. 원본 코드는 그대로 이 파일 안에 가둬 두고, 아래 '연결' 부분만 영업관리에 맞춤.
   - 화면 주소: #trend #near #cost #comp / 그리는 자리: #an 안의 #main (지금 화면의 칸으로 옮겨 다님)
   - 자료: naver-trend · sbiz-radius · price-lookup · competitor_* (서버는 워크스페이스와 같은 것) */
window.SB = SB;
window.PG_OPEN = window.PG_OPEN || {};
(function(){
  const PATHS = {"chart": "M4 20V4 M4 20h16 M8 16v-5 M12 16V8 M16 16v-7", "chevron": "m6 9 6 6 6-6", "clock": "M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "close": "m5 5 14 14 M19 5 5 19", "coin": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M15 8H10a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H9 M12 6v12", "grid": "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z", "home": "m3 10 9-7 9 7v11h-6v-7H9v7H3z", "info": "M12 8h.01 M12 11v6 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0", "reset": "M3 10a9 9 0 1 1 2 8 M3 4v6h6", "search": "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0", "store": "M3 10v11h18V10 M1 10l3-7h16l3 7 M2 10c0 4 5 4 5 0 0 4 5 4 5 0 0 4 5 4 5 0 0 4 5 4 5 0 M9 21v-7h6v7"};
  const ic = k => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[k] || PATHS.grid}"/></svg>`;
  const mainToast = window.toast, toast = m => mainToast(m, /못|없|오류|실패|안 돼|확인해/.test(m));
  const SESSION = { get user(){ return { role: state.admin ? 'admin' : 'hq', uid: 'me' }; } };   // 권한은 서버가 최종 확인
  const mmTel = tel, closeSide = () => {}, pageFoot = () => '';
  const segHtml = (id, opts) => `<div class="seg" id="${id}" role="group">${opts.map((o, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-v="${o[0]}" onclick="[...this.parentNode.children].forEach(b=>b.classList.remove('on'));this.classList.add('on')">${o[1]}</button>`).join('')}</div>`;
  const segVal = id => document.querySelector(`#${id} .on`).dataset.v;
  const simpleHero = (path, eyebrow, title, desc) => `<header class="page-hero"><h1>${title}</h1><p>${desc}</p></header>`;
  const pageGuide = (key, sub, items, label) => `<div class="pg-guide">${sub ? `<div class="pg-guide-sub">${sub}</div>` : ''}<details ${window.PG_OPEN[key] ? 'open' : ''} ontoggle="PG_OPEN['${key}']=this.open"><summary>${label || '이렇게 돌아가요'}</summary><dl>${items.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl></details></div>`;
  function iModal(title, body, onSave, saveLabel){
    document.getElementById('inv-modal')?.remove();
    const m = document.createElement('div'); m.id = 'inv-modal'; const x = "document.getElementById('inv-modal').remove()";
    m.innerHTML = `<div class="im-bg" onclick="${x}"></div><div class="im-box" role="dialog" aria-label="${esc(title)}"><div class="im-head"><strong>${esc(title)}</strong><button class="im-x" onclick="${x}" aria-label="닫기">${ic('close')}</button></div><div class="im-body">${body}</div><div class="im-foot"><button class="btn ghost" onclick="${x}">취소</button><button class="btn primary" id="im-save">${saveLabel || '저장'}</button></div></div>`;
    document.getElementById('an').appendChild(m);
    document.getElementById('im-save').onclick = onSave;
    setTimeout(() => m.querySelector('input:not([type=hidden]),select')?.focus(), 50);
  }
  const GUIDES = { trend: ['trend', '열 때마다 네이버 데이터랩에서 바로 조회 · 키워드 5개까지', [
      ['조회 방식', '따로 저장하지 않고, 화면을 열 때마다 네이버에서 바로 가져와요.'],
      ['숫자의 뜻', '실제 검색 횟수가 아니라, 기간 중 가장 많이 검색된 날을 100으로 둔 상대값이에요.'],
      ['개별 추이', '키워드마다 기준이 달라 값끼리 비교하면 안 되고, 변화율만 비교할 수 있어요.']]],
    near: ['area', '매일 새벽 3시 기록(반경 500m) · 기록 시작일부터 누적', [
      ['기록', '매장 반경 500m 안 업소를 매일 새벽 3시에 기록해요.'],
      ['반경 선택', '300m·1km를 골라도 추이와 개업·폐업은 500m 기록 기준이에요.'],
      ['개업·폐업', '기록을 시작한 날부터 쌓여서, 그 이전 변화는 볼 수 없어요.'],
      ['후보지 조회', '신규 후보지 주소는 기록 없이 오늘 기준으로만 보여줘요.']]],
    cost: ['cost', 'aT 도·소매 가격 · 조회할 때마다 바로 가져옴', [
      ['자료', '한국농수산식품유통공사(aT)가 조사한 지역별 도·소매 가격이에요.'],
      ['빈 기간', '지역·기간에 따라 조사된 가격이 없을 수 있어요. 이때는 서울처럼 큰 지역으로 바꿔 보세요.']]] };

  const base = document.createElement('style'); base.textContent = `#an .icon{width:19px;height:19px;display:inline-block;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
#an .btn{border:0;border-radius:8px;background:var(--brand);color:white;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:11px 20px;min-height:42px;font-weight:600;white-space:nowrap}
#an .btn:hover{background:var(--brand-d);box-shadow:0 4px 12px #ac19221a}
#an .btn.ghost{color:#4c4d66;border:1px solid #d7d7e5;background:white;box-shadow:none}
#an .btn.ghost:hover{background:#f3f3f9}
#an .card{background:white;border:1px solid var(--line);border-radius:var(--radius);padding:21px 23px;margin-bottom:18px;box-shadow:0 2px 3px #222d1602}
#an .section-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
#an .section-title strong{font-size:13px;font-weight:600;display:flex;align-items:center;gap:9px}
#an .section-title .icon{width:16px;height:16px;color:#52547b}
#an .section-title small{font-size:12px;color:#757796;font-weight:400}
#an .filters{display:grid;grid-template-columns:minmax(310px,1.55fr) minmax(180px,1fr) minmax(180px,1fr);gap:17px 20px;align-items:start}
#an .f{min-width:0}
#an .f label{display:block;font-size:12px;font-weight:600;color:#56577a;margin-bottom:8px}
#an .f label span{font-size:12px;font-weight:400;color:#7a7c9d;margin-left:4px}
#an .f input[type=date],#an .f select,#an .f input[type=text]{min-height:40px;width:100%;padding:8px 11px;border:1px solid #d5d6e7;border-radius:7px;background:#fff;color:#3d3e5d;outline:none;font-size:12.5px}
#an .f input:focus,#an .f select:focus{border-color:#6e70a2;box-shadow:0 0 0 3px #89947510}
#an .f input[type=text]::placeholder{color:#8687a9}
#an .f select{appearance:none;background:#fff url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="%237e8971" stroke-width="1.5"%3E%3Cpath d="m7 10 5 5 5-5"/%3E%3C/svg%3E') right 10px center/14px no-repeat;padding-right:28px}
#an .daterow{display:flex;align-items:center;gap:9px}
#an .daterow input{flex:1;min-width:0}
#an .daterow>span{color:#7f80a4;font-size:12.5px}
#an .quick{display:flex;gap:6px;margin-top:8px}
#an .quick button{font-size:12px;border:1px solid #e0e1ee;background:#f3f3f9;color:#64658c;border-radius:4px;padding:3px 8px;min-height:23px}
#an .quick button:hover{color:#b7232b;border-color:#e9c8c9;background:#fef6f6}
#an .seg{display:flex;gap:3px;background:#eeeef6;padding:3px;border-radius:7px;min-height:40px;align-items:stretch;border:1px solid #ddddee}
#an .seg button{flex:1;border:0;border-radius:5px;padding:6px 7px;background:transparent;color:#65668c;font-size:12px;white-space:nowrap}
#an .seg button.on{background:white;color:#262740;box-shadow:0 1px 4px #1f2e1212;font-weight:600}
#an .seg button:hover:not(.on){background:#dedeee}
#an .actions{display:flex;gap:8px;justify-content:flex-end;margin-top:18px;padding-top:16px;border-top:1px solid #e6e7f2;align-items:center}
#an .filter-hint{margin-right:auto;color:#7c7da0;font-size:12px;display:flex;align-items:center;gap:6px}
#an .filter-hint .icon{width:13px;height:13px}
#an .actions .btn{font-size:12.5px;min-height:38px;padding:8px 17px}
#an .actions .btn.primary{min-width:106px}
#an .actions .icon{width:14px;height:14px}
#an .sum{display:grid;grid-template-columns:.85fr .85fr 1.2fr 1fr 1.15fr;gap:12px;margin-bottom:20px}
#an .sum .k{position:relative;background:white;border:1px solid var(--line);border-radius:11px;padding:17px 18px;min-width:0}
#an .sum .k .l{font-size:12px;color:#626388;display:flex;align-items:center;gap:6px}
#an .sum .k .l .icon{width:13px;height:13px;color:#7577a2}
#an .sum .k .v{font-size:21px;font-weight:700;letter-spacing:-.8px;margin-top:10px;font-variant-numeric:tabular-nums;white-space:nowrap}
#an .sum .k .v small{font-size:12.5px;font-weight:400;letter-spacing:-.2px;margin-left:3px;color:#66678c}
#an .sum .k.hl{background:#faf0ee;border-color:#eed8d5}
#an .sum .k.hl .v{color:var(--brand)}
#an .sum .k.hl .l,#an .sum .k.hl .l .icon{color:#bb7372}
#an .count{background:#eaeaf3;padding:3px 7px;border-radius:4px;color:#585984;font-size:12px}
#an .tbl-wrap{overflow:auto;max-height:510px;border:1px solid #e1e2ee;border-radius:7px;scrollbar-width:thin;scrollbar-color:#c2c3dd transparent}
#an .empty{text-align:center;padding:60px 20px;color:#686a94;font-size:13.5px;line-height:2}
#an .empty .icon{display:block;width:30px;height:30px;margin:0 auto 14px;color:#898ab4}
#an .pg-guide{margin:-12px 0 20px;padding:0 2px;font-size:13.5px;color:#3f4057}
#an .pg-guide-sub{font-size:12.5px;color:#5a5b7b;line-height:1.6;margin-bottom:4px}
#an .pg-guide summary{cursor:pointer;color:#51526f;display:inline-flex;align-items:center;gap:4px;list-style:none;padding:2px 0}
#an .pg-guide summary::-webkit-details-marker{display:none}
#an .pg-guide summary::after{content:'';width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-2px);margin-left:4px;transition:transform .15s}
#an .pg-guide details[open] summary::after{transform:rotate(225deg) translateY(-1px)}
#an .pg-guide summary:focus-visible{outline:2px solid #1c1d34;outline-offset:2px;border-radius:4px}
#an .pg-guide dl{margin:8px 0 0;background:#fff;border:1px solid var(--line);border-radius:9px;padding:12px 14px;display:grid;grid-template-columns:104px minmax(0,1fr);gap:7px 12px;line-height:1.6}
#an .pg-guide dt{font-weight:600;color:#22233b}
#an .pg-guide dd{margin:0}
#an #inv-modal{position:fixed;inset:0;z-index:9000;display:grid;place-items:center}
#an #inv-modal .im-bg{position:absolute;inset:0;background:rgba(20,22,18,.45)}
#an #inv-modal .im-box{position:relative;background:#fff;border-radius:14px;width:min(620px,94vw);max-height:90vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.25)}
#an .im-head{display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid #e6e7f0}
#an .im-head strong{font-size:15px}
#an .im-x{border:0;background:none;cursor:pointer;padding:4px;color:#5f6079}
#an .im-body{padding:18px 22px}
#an .im-foot{display:flex;justify-content:flex-end;gap:8px;padding:14px 22px;border-top:1px solid #e6e7f0}
#an .im-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#an .im-grid .f.wide{grid-column:1/-1}
#an .im-grid .f label{display:block;font-size:13.5px;color:#5e5f7a;margin-bottom:5px}
#an .im-grid input,#an .im-grid select{width:100%;box-sizing:border-box;border:1px solid #d3d4e2;border-radius:8px;padding:9px 10px;font-size:13px}
#an .bi-b{border:1px solid #d3d4e2;background:#fff;color:#34354d;border-radius:8px;padding:6px 10px;font-size:13.5px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;text-decoration:none}
#an .bi-b .icon{width:13px;height:13px}
#an .bi-b:hover{border-color:#8c8db6}
#an .bi-empty{text-align:center;color:#686a94;font-size:13.5px;padding:40px 10px;line-height:2}
#an .im-grid textarea{width:100%;box-sizing:border-box;border:1px solid #d3d4e2;border-radius:8px;padding:9px 10px;font-size:13px;min-height:70px;font-family:inherit;resize:vertical}
@media(min-width:1600px){#an .filters{grid-template-columns:minmax(340px,1.5fr) 1fr 1fr}}
@media(max-width:1200px){#an .filters{grid-template-columns:1.3fr 1fr}
#an .filters>.f:first-child{grid-column:1/-1;max-width:480px}
#an .sum{grid-template-columns:repeat(6,1fr)}
#an .sum .k{grid-column:span 2}
#an .sum .k:nth-child(4),#an .sum .k:nth-child(5){grid-column:span 3}}
@media(max-width:580px){#an .card{padding:17px 15px;border-radius:11px}
#an .filters{grid-template-columns:1fr;gap:16px}
#an .filters>.f:first-child{grid-column:auto;max-width:none}
#an .f label{font-size:12.5px}
#an .f input[type=date],#an .f select,#an .f input[type=text]{font-size:13.5px;min-height:43px}
#an .seg{min-height:43px}
#an .seg button{font-size:12.5px}
#an .filters .f:nth-child(3),#an .filters .f:nth-child(4){grid-column:auto}
#an .actions{margin-top:17px}
#an .filter-hint{font-size:12px;max-width:130px;line-height:1.7}
#an .actions .btn{padding:9px 13px}
#an .actions .btn.primary{min-width:84px}
#an .sum{grid-template-columns:1fr 1fr;gap:9px;margin-bottom:16px}
#an .sum .k,#an .sum .k:nth-child(4),#an .sum .k:nth-child(5){grid-column:auto}
#an .sum .k.hl{grid-column:1/-1;grid-row:1}
#an .sum .k{padding:14px;min-height:87px}
#an .sum .k .v{font-size:21px}
#an .sum .k.hl .v{font-size:27px}
#an .sum .k .l{font-size:12px}
#an .count{font-size:12px}
#an .tbl-wrap{max-height:400px}
#an .section-title small{font-size:12px}
#an .quick button{font-size:12px;min-height:25px}
#an .im-grid{grid-template-columns:1fr}}
@media(min-width:861px){#an .f label{font-size:12.5px}
#an .f input[type=date],#an .f select,#an .f input[type=text]{font-size:13.5px}
#an .seg button{font-size:12.5px}
#an .quick button{font-size:12px}
#an .card{padding:19px 22px}
#an .section-title{margin-bottom:15px}
#an .filters{gap:14px 18px}
#an .sum .k .l{font-size:12.5px}}
@media(max-width:640px){#an .pg-guide{margin-top:-8px}
#an .pg-guide dl{grid-template-columns:1fr;gap:2px}
#an .pg-guide dd{margin-bottom:8px}
#an .pg-guide dd:last-child{margin-bottom:0}}
@media(prefers-reduced-motion:reduce){#an .pg-guide summary::after{transition:none}}
/* 영업관리 모양에 맞추기 */
#an .crumb,#an .eyebrow,#an .hero-image,#an .page-footer{display:none}
#an .page-hero{margin:0 0 14px}#an .page-hero h1{margin:0;font-size:24px;letter-spacing:-.4px;color:var(--ink)}#an .page-hero p{margin:6px 0 0;font-size:13.5px;color:var(--sub)}
#an .card{display:block;cursor:default;border-radius:var(--radius);border-color:var(--line);box-shadow:var(--shadow);text-align:left}
#an .sum .k{border-radius:16px;box-shadow:var(--shadow)}#an .sum .k.hl{background:var(--brand-soft);border-color:#dcd3ff}#an .sum .k.hl :is(.v,.l,.l .icon){color:var(--brand-d)}
#an .btn{background:var(--grad);border-radius:12px;height:auto}#an .btn.ghost{background:#fff;border:1px solid var(--line);color:var(--ink);box-shadow:none}#an .im-foot .btn,#an .actions .btn{min-height:42px}
#an .pg-guide{margin:0 0 18px}#an .section-title strong{font-size:15px;color:var(--ink)}
#an .quick button:hover{color:var(--brand-d);border-color:#cfc4ff;background:var(--brand-soft)}
#an :is(button,a,input,select,summary):focus-visible{outline:2px solid var(--brand);outline-offset:2px}
#an .quick{display:flex;flex-direction:row;flex-wrap:wrap}#an .quick button{display:inline-flex;width:auto;min-height:30px;padding:4px 14px;border-radius:99px;font-size:12.5px;align-items:center}
#an .tr-kwbox{gap:7px}#an .f input[type=search]{width:100%;min-height:43px;padding:8px 12px;border:1px solid #dcdaee;border-radius:9px;background:#fff;font-size:13.5px;box-sizing:border-box}#an .sum:has(>.k:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}#an .sum:has(>.k:nth-child(3):last-child) .k{grid-column:auto}
#an .tr-prow,#an .tr-arow{align-items:start}#an .tr-prow input,#an .tr-kwbox+input{width:100%;min-height:43px;padding:8px 12px;border:1px solid #dcdaee;border-radius:9px;background:#fff;font:inherit;font-size:13.5px;box-sizing:border-box;appearance:none}#an .section-title{margin-bottom:14px}#an .empty{line-height:1.8}#an #inv-modal{z-index:90}
@media(max-width:580px){#an .filter-hint{max-width:none}#an .actions{flex-wrap:wrap}}
`; document.head.appendChild(base);
  window.AN = { PATHS, ic, toast, SESSION, mmTel, closeSide, pageFoot, segHtml, segVal, simpleHero, pageGuide, iModal, GUIDES, go(){}, renderSide(){} };      // 아래 화면 파일들이 같이 씀
})();
