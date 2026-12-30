/* ==========================================================
   시프트 관리 · 공휴일 빨간 날 표시 (2026-12-27)
   - 주간 보기·월간 요약에서 공휴일 날짜를 일요일처럼 빨간색으로 칠하고 이름을 붙임 (표시만, 휴무 계산에는 영향 없음)
   - 날짜는 우주항공청 '2027년 월력요항' 기준. 2028년 달력이 나오면(보통 6월 말) 아래 HOL에 추가
   - 임시공휴일이 생기면 HOL에 한 줄만 추가하면 됨
   ========================================================== */
(function(){
  const HOL = {
    '2026-12-25':'성탄절',
    '2027-01-01':'신정',
    '2027-02-06':'설 연휴', '2027-02-07':'설날', '2027-02-08':'설 연휴', '2027-02-09':'대체공휴일',
    '2027-03-01':'삼일절',
    '2027-05-01':'노동절', '2027-05-03':'대체공휴일', '2027-05-05':'어린이날', '2027-05-13':'부처님오신날',
    '2027-06-06':'현충일',
    '2027-07-17':'제헌절', '2027-07-19':'대체공휴일',
    '2027-08-15':'광복절', '2027-08-16':'대체공휴일',
    '2027-09-14':'추석 연휴', '2027-09-15':'추석', '2027-09-16':'추석 연휴',
    '2027-10-03':'개천절', '2027-10-04':'대체공휴일', '2027-10-09':'한글날', '2027-10-11':'대체공휴일',
    '2027-12-25':'성탄절', '2027-12-27':'대체공휴일',
    '2028-01-01':'신정'
  };
  window.DM_HOL = HOL; // 예상 시프트(67)에서도 같이 씀
  const pad = n => String(n).padStart(2, '0');
  const css = document.createElement('style');
  css.textContent = `#main .dd .dm-hol,.dd .dm-hol{color:#c62429!important;font-size:10.5px!important;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}`;
  document.head.append(css);

  function mark(cell, name){
    const dd = cell.querySelector('.dd'); if (!dd || dd.querySelector('.dm-hol')) return;
    // 주간: 머리칸(.ch)에 sun / 월간: 날짜·요일 글자에 sun
    [cell.querySelector('.ch'), ...(cell.classList.contains('md2') ? dd.querySelectorAll('b,span') : [])]
      .forEach(el => { if (el) { el.classList.remove('sat'); el.classList.add('sun'); } });
    const s = document.createElement('span'); s.className = 'dm-hol'; s.textContent = name; s.title = name;
    const at = dd.querySelector('span'); at ? at.after(s) : dd.append(s);
  }

  function paint(){
    const t = document.querySelector('#sh-body .dm-mnav b'), m = t && t.textContent.match(/(\d{4})년\s*(\d{1,2})월/);
    if (!m) return;
    const y = +m[1], mo = +m[2];
    document.querySelectorAll('#sh-view [id^="shc"],#sh-view [id^="shm"]').forEach(c => {
      const n = HOL[`${y}-${pad(mo)}-${pad(c.id.slice(3))}`]; if (n) mark(c, n);
    });
    // 1주차에 흐리게 나오는 지난달 날짜 (예: 12/31)
    document.querySelectorAll('#sh-view .dm-col.prevm').forEach(c => {
      const b = c.querySelector('.dd b'), p = b && b.textContent.split('/'); if (!p || p.length !== 2) return;
      const n = HOL[`${+p[0] > mo ? y - 1 : y}-${pad(p[0])}-${pad(p[1])}`]; if (n) mark(c, n);
    });
  }

  new MutationObserver(paint).observe(document.body, { childList:true, subtree:true });
})();
