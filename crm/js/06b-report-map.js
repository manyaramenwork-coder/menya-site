/* 상권 리포트: 위치 지도·보고서 그리기 (06a-report-calc.js 다음에 불러오기. 2027-01-02 용량 때문에 둘로 나눔) */
/* 위치 확인 지도: 네이버 지도(워크스페이스와 같은 키). 핀을 끌거나 지도를 눌러 위치 조정 → 분석하기
   ※ 네이버 클라우드 Maps 앱의 Web 서비스 URL에 https://crm.menyamatsuri.work 가 등록돼 있어야 열림 */
const NAVER_ID = 'timg82m9f5';
const NM = { map: null, el: null, mk: null, circle: null, dots: [], loading: null };
function nmLoad(){
  if (window.naver && naver.maps && naver.maps.Map) return Promise.resolve(true);
  if (NM.loading) return NM.loading;
  NM.loading = new Promise(ok => {
    const s = document.createElement('script');
    s.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + NAVER_ID + '&submodules=geocoder,gl';
    s.onload = () => ok(!!(window.naver && naver.maps && naver.maps.Map));
    s.onerror = () => { NM.loading = null; ok(false); };
    document.head.appendChild(s);
    setTimeout(() => ok(!!(window.naver && naver.maps && naver.maps.Map)), 10000);
  });
  return NM.loading;
}
async function rpMapFrame(fit){
  const box = $('rp-map');
  if (!NM.map || !NM.el || !box.contains(NM.el)) {
    box.innerHTML = '<div class="rp-nmap" style="height:max(520px,calc(100vh - 300px))"></div>';
    NM.el = box.firstChild; NM.map = null; NM.mk = null; NM.circle = null; NM.dots = [];
    const ok = await nmLoad();
    if (!ok) { box.innerHTML = '<div class="ar-empty muted">네이버 지도를 불러오지 못했어요.<br><small>네이버 클라우드 Maps 앱 설정의 Web 서비스 URL에 https://crm.menyamatsuri.work 가 등록돼 있는지 확인해 주세요.<br>지도가 없어도 주소로 고른 위치로 분석하기는 할 수 있어요.</small></div>'; NM.el = null; return; }
    const c = RP.place ? new naver.maps.LatLng(RP.place.lat, RP.place.lng) : new naver.maps.LatLng(36.815, 127.105);
    NM.map = new naver.maps.Map(NM.el, { center: c, zoom: RP.place ? (RP.r >= 1000 ? 15 : 16) : 13, zoomControl: true, zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT }, mapDataControl: false, scaleControl: true });
    naver.maps.Event.addListener(NM.map, 'click', e => rpSetPin(e.coord.lat(), e.coord.lng()));
    fit = true;
  }
  rpDraw(fit);
}
function rpSetPin(lat, lng){
  if (!RP.place) RP.place = { label: '지도에서 고른 위치' };
  RP.place.lat = +(+lat).toFixed(6); RP.place.lng = +(+lng).toFixed(6);
  if (!/위치 조정|지도에서 고른/.test(RP.place.label || '')) RP.place.label = (RP.place.label || '') + ' (위치 조정)';
  RP.data = null; RP.pop = null;
  try { localStorage.setItem('crm-rp', JSON.stringify({ place: RP.place, r: RP.r })); } catch (e) {}
  rpPick(); rpDraw(false);
}
function rpDraw(fit){
  if (!NM.map || !RP.place) return;
  const p = new naver.maps.LatLng(RP.place.lat, RP.place.lng);
  if (!NM.mk) {
    NM.mk = new naver.maps.Marker({ map: NM.map, position: p, draggable: true, title: '상담 위치 (끌어서 옮기기)' });
    naver.maps.Event.addListener(NM.mk, 'dragend', () => { const q = NM.mk.getPosition(); rpSetPin(q.lat(), q.lng()); });
  } else NM.mk.setPosition(p);
  if (!NM.circle) NM.circle = new naver.maps.Circle({ map: NM.map, center: p, radius: RP.r, strokeColor: '#c62429', strokeOpacity: .7, strokeWeight: 2, fillColor: '#c62429', fillOpacity: .06, clickable: false });
  else { NM.circle.setCenter(p); NM.circle.setRadius(RP.r); }
  NM.dots.forEach(x => x.setMap(null)); NM.dots = [];
  const d = RP.data;
  if (d && d.center && Math.abs(d.center.lat - RP.place.lat) < 1e-5 && Math.abs(d.center.lng - RP.place.lng) < 1e-5)
    (d.stores || []).filter(OURS).forEach(s => NM.dots.push(new naver.maps.Circle({ map: NM.map, center: new naver.maps.LatLng(s.la, s.ln), radius: 10, strokeColor: '#fff', strokeWeight: 1, fillColor: '#c62429', fillOpacity: .9, clickable: false })));
  if (fit) { NM.map.setCenter(p); NM.map.setZoom(RP.r >= 1000 ? 15 : 16); }
}
$('rp-go').addEventListener('click', () => rpLoad(false));
$('rp-back').addEventListener('click', () => { rpShow(false); rpMapFrame(); });
function rpSummary(d){
  const p = RP.pop, f = d.food, st = d.stores || [], ours = st.filter(OURS), c = d.center, out = [];
  if (p) { const R = rpType(d); out.push(`상권 유형(추정) <b>${esc(tyName(R))}</b>${R.top ? ` — 근거 ${R.top.n}개 중 ${R.top.m}개 해당` : ''}.`); }
  if (p) {
    const s = p.sgg || {}, dif = p.avg_age && s.avg_age ? +(p.avg_age - s.avg_age).toFixed(1) : null;
    out.push(`반경 안 거주 인구 <b>${nf(p.pop)}명</b>, 평균 <b>${p.avg_age}세</b>${dif != null ? ` (${esc(s.name)}보다 ${Math.abs(dif)}세 ${dif < 0 ? '젊음' : '많음'})` : ''}.`);
    const a = p.male.map((m, i) => m + p.female[i]), tot = a.reduce((x, y) => x + y, 0) || 1, top = a.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).slice(0, 2).map(x => AGE_L[x[1]]);
    out.push(`많은 연령대는 <b>${top.join('·')}</b>, 1인 가구 <b>${pf(pct(p.one, p.households))}</b>(시군구 ${pf(pct(s.one, s.households))}), 종사자(직장인) <b>${nf(p.workers)}명</b>.`);
  }
  out.push(`음식점 <b>${nf(f.n)}곳</b> — 100m ${nf(f.r100)} · 300m ${nf(f.r300)}${c.radius >= 500 ? ' · 500m ' + nf(f.r500) : ''}. 상가 중 음식점 비중 ${pf(pct(f.n, d.total))}(시군구 ${pf(d.sggTotal ? pct(d.sggFood, d.sggTotal) : null)}).`);
  out.push(`우리 메뉴(면·돈가스·덮밥) 경쟁점 300m 안 <b>${nf(ours.filter(s => s.d <= 300).length)}곳</b>, 반경 전체 <b>${nf(ours.length)}곳</b>${ours[0] ? ` — 가장 가까운 곳 ${esc(ours[0].n)} ${nf(ours[0].d)}m` : ''}.`);
  const T = p && p.transit, t0 = T && (T.rail_near || [])[0];
  if (T) out.push(`가장 가까운 지하철역 ${t0 ? `<b>${esc(t0.n)}역</b>(${esc(String(t0.l || '').split(',').map(lnNm).join('·'))}) <b>${nf(t0.d)}m</b>, 도보 ${walk(t0.d)}분` : '<b>2km 안에 없음</b>'} · 500m 안 버스정류장 <b>${nf(T.bus_500)}곳</b>.`);
  if (d.nps && d.nps.ym) out.push(`반경이 걸친 행정동 직장인 <b>${nf(d.nps.workers)}명</b>(국민연금 ${esc(d.nps.ym)}), 추정 평균연봉 <b>${won(annual(d.nps.ntc, d.nps.workers))}</b>.`);
  const K = rpPerK(d);
  if (K && K.r != null) out.push(`인구 천 명당 음식점 <b>${k1(K.r)}곳</b>(${esc((p.sgg || {}).name || '시군구')} ${k1(K.s)}곳)${K.s ? ` — 시군구 평균의 <b>${(K.r / K.s).toFixed(1)}배</b>` : ''}.`);
  const tr = p && p.region && p.region.trend || [], tl = tr[tr.length - 1], t5 = tl && tr.find(x => x.y === tl.y - 5);
  if (tl && t5) { const g = chg(t5.pop, tl.pop); out.push(`${esc((p.sgg || {}).name || '시군구')} 인구는 5년 전보다 <b>${pfs(g)}</b>(${nf(t5.pop)} → ${nf(tl.pop)}명)${RP.mig && (RP.mig.years || []).length ? `, 최근 순이동 ${(() => { const y = RP.mig.years.filter(x => !(x.months && x.months < 12)).slice(-1)[0]; return y ? `${y.y}년 <b>${y.net > 0 ? '+' : ''}${nf(y.net)}명</b>` : '-'; })()}` : ''}.`); }
  const SR = rpSurvRows(d), jp = SR && SR.find(r => r.g === '일식');
  if (jp && jp.loc != null) out.push(`일식 ${jp.h}년 생존율(반경 3km) <b>${jp.loc.toFixed(1)}%</b> — 전국 ${jp.na != null ? jp.na.toFixed(1) + '%' : '-'}${jp.q ? `, 판정 <b>${SV_Q[jp.q][0]}</b>` : jp.few ? ' (표본 적음)' : ''}.`);
  const L = p && p.lic;
  if (L && L.progress >= 100) { const y = new Date().getFullYear() - 1, r = (L.by_year || []).find(x => x.y === y) || {}; out.push(`작년(${y}) 반경 안 음식점 개업 <b>${nf(r.opens || 0)}곳</b>, 폐업 <b>${nf(r.closes || 0)}곳</b>(개인 매장 포함).`); }
  else { const y = new Date().getFullYear() - 1, r = ((d.db || {}).fr_by_year || []).find(x => x.y === y) || {}; out.push(`작년(${y}) 프랜차이즈 개업 <b>${nf(r.opens || 0)}곳</b>, 폐업 <b>${nf(r.closes || 0)}곳</b>(개인 매장은 수집 중).`); }
  return out;
}
function rpRender(d){
  rpShow(true);
  const c = d.center, f = d.food, db = d.db || {}, sggF = d.sggFood, rr = c.radius >= 1000 ? '1km' : c.radius + 'm', p = RP.pop;
  const st = d.stores || [], ours = st.filter(OURS), jpAll = st.filter(JP);
  const when = (d.cached_at || d.at || '').slice(0, 10), today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const topS = f.scls.slice(0, 12), mxS = Math.max(1, ...topS.map(x => x.n));
  const ftc = (db.ftc_ind || []).slice().sort((a, b) => b.med - a.med);
  const popu = (db.popular || []).slice(0, 10);
  const onePct = p ? pct(p.one, p.households) : null;
  const title = RP.place && RP.place.label ? RP.place.label : (c.sgg + ' ' + c.dong);
  const pg = (n, t, body) => `<section class="rp-page"><div class="rp-ph"><span>${n ? String(n).padStart(2, '0') : ''}</span><h3>${t}</h3><img src="report-logo-dark.png" alt="멘야마쯔리" class="rp-ph-logo"></div>${body}<div class="rp-pf"><b>멘야마쯔리 상권 분석 보고서</b><span>${esc(title)} · 반경 ${rr} · ${esc(today)}</span><em>내부용</em></div></section>`;
  const fl = x => esc(x.f ? (/^\d+$/.test(x.f) ? x.f + '층' : x.f) : '-');
  $('rp-body').innerHTML = `<div class="rp-doc">
  <section class="rp-page rp-cover">
    <div class="rp-cv-hero"><img class="bg" src="report-cover.jpg" alt=""><i class="ov"></i>
      <div class="rp-cv-top"><img class="lg-l" src="report-logo-light.png" alt="멘야마쯔리"><img class="lg-d" src="report-logo-dark.png" alt="멘야마쯔리"><span>내부용 · ${esc(today)}</span></div>
      <div class="rp-cv-ttl"><small>MENYAMATSURI · STORE LOCATION REPORT</small><h1>상권 분석 보고서</h1>
        <p class="rp-cv-addr">${esc(title)}</p><p class="rp-cv-sub">${esc([c.sido, c.sgg, c.dong].filter(Boolean).join(' '))} · 반경 ${rr}</p>${p ? `<span class="rp-cv-type"><i>상권 유형 · 추정</i>${esc(tyName(rpType(d)))}</span>` : ''}</div>
    </div>
    <div class="rp-cv-body">
    <div class="rp-kpi">
      <div class="stat"><b>${p ? nf(p.pop) : '…'}</b><span>거주 인구</span><em>${p ? '평균 ' + p.avg_age + '세' : '불러오는 중'}</em></div>
      <div class="stat"><b>${p ? nf(p.workers) : '…'}</b><span>종사자(직장인)</span><em>${p ? '사업체 ' + nf(p.corps) + '곳' : ''}</em></div>
      <div class="stat"><b>${p ? pf(onePct) : '…'}</b><span>1인 가구 비율</span><em>${p ? '시군구 ' + pf(pct(p.sgg.one, p.sgg.households)) : ''}</em></div>
      <div class="stat"><b>${nf(f.n)}</b><span>음식점</span><em>${(() => { const K = rpPerK(d); return K && K.r != null ? '인구 천 명당 ' + k1(K.r) + '곳' : '300m 안 ' + nf(f.r300) + '곳'; })()}</em></div>
      <div class="stat alert"><b>${nf(ours.filter(s => s.d <= 300).length)} · ${nf(ours.length)}</b><span>우리 메뉴 경쟁점</span><em>300m · ${rr}</em></div>
    </div>
    <div class="rp-sum"><h3>핵심 정리</h3><ul>${rpSummary(d).map(x => `<li>${x}</li>`).join('')}</ul>
      <p class="rp-note">종합 점수·등급은 넣지 않았어요. 아래 지표를 보고 판단해 주세요.</p></div>
    <div class="rp-toc"><b>목차</b><ol><li>상권 유형 · 배후 인구 · 교통</li><li>직장인구 · 건물</li><li>지역 흐름</li><li>우리 메뉴 경쟁점</li><li>음식점 개업·폐업</li><li>업종 구성</li><li>매출 참고</li><li>진입 판단 — 업종별 생존율</li><li>주변 음식점 목록 · 자료 출처</li></ol></div>
    <p class="rp-cv-foot"><img src="report-logo-dark.png" alt="">자료 기준 ${esc(when)} · 통계청 · 소상공인시장진흥공단 · 행정안전부 · 국민연금공단 · 국토교통부 · 공정거래위원회 · 내부용</p>
    </div>
  </section>
  ${pg(1, '상권 유형 · 배후 인구 · 교통', rpTypeCard(d) + rpPop(c).replace(/^<div class="rp-card full">/, '<div class="rp-card" style="margin-top:18px">') + rpTransit())}
  ${pg(2, '직장인구 · 건물', rpWork(d) + rpBld(d))}
  ${pg(3, '지역 흐름 — 인구 추이 · 전입·전출 · 산업구조', rpRegion(c))}
  ${pg(4, '우리 메뉴 경쟁점', `<p class="src">일식 면 요리·돈가스·덮밥(소상공인 업종) 또는 상호에 라멘·우동·소바·돈카츠 등이 들어간 곳 · 가까운 순</p>
    <div class="rp-grid rp-fr"><div class="rp-map">${rpMap(d)}</div>
    <div class="tw"><table class="rp-tbl"><thead><tr><th>상호</th><th>세부 업종</th><th>층</th><th class="num">거리</th></tr></thead><tbody>
    ${ours.slice(0, 12).map(x => `<tr class="hl"><td>${esc(x.n)}${x.b ? ' ' + esc(x.b) : ''}</td><td>${esc(x.s || catNm(x.m))}</td><td>${fl(x)}</td><td class="num">${nf(x.d)}m</td></tr>`).join('') || '<tr><td colspan="4" class="muted">반경 안에 우리 메뉴와 직접 겹치는 매장이 없어요.</td></tr>'}
    ${jpAll.filter(s => !OURS(s)).slice(0, 4).map(x => `<tr><td>${esc(x.n)}${x.b ? ' ' + esc(x.b) : ''}</td><td>${esc(x.s || catNm(x.m))}</td><td>${fl(x)}</td><td class="num">${nf(x.d)}m</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="rp-card" style="margin-top:12px"><h3>리뷰 많은 매장</h3><p class="src">네이버 방문자 리뷰 수 · 영업관리 매장 DB(일식·주점 등)에 있는 매장만</p>
    ${popu.length ? `<div class="tw"><table class="rp-tbl"><thead><tr><th>매장</th><th>업종</th><th class="num">리뷰</th><th class="num">거리</th></tr></thead><tbody>${popu.map(x => `<tr><td>${esc(x.name)}${x.branch ? ' ' + esc(x.branch) : ''}${x.is_chain ? ' <span class="rp-tag">체인</span>' : ''}</td><td>${esc(x.cat_s || x.cat_m || '')}</td><td class="num">${nf(x.naver_reviews)}</td><td class="num">${nf(x.dist)}m</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">리뷰 수가 확인된 매장이 아직 없어요.</p>'}</div>`)}
  ${pg(5, '음식점 개업·폐업', rpLic(d).replace(/^<div class="rp-card full"><h3>[^<]*<\/h3>/, '<div class="rp-card">'))}
  ${pg(6, '업종 구성', `${rpPerKCard(d)}<div class="rp-card" style="margin-top:12px"><h3>전체 업종 — ${esc(c.sgg)} 평균과 비교</h3><p class="src">소상공인 상가(상권)정보 · 반경 안 상가 ${nf(d.total)}곳 · 차이 = 반경 비중 − 시군구 비중, ±3%p 이상이면 많음/적음</p>${rpCompare(d.lcls, d.total, d.sggTotal, r => r.cd === 'I2')}</div>
    <div class="rp-grid" style="margin-top:12px"><div class="rp-card"><h3>음식점 구성 — 시군구 음식점과 비교</h3><p class="src">음식점 안에서의 비중</p>${rpCompare(f.mcls, f.n, sggF, r => /일식/.test(r.nm))}</div>
    <div class="rp-card"><h3>많은 음식 업종 TOP ${topS.length}</h3><p class="src">소분류 기준</p>${topS.map(x => `<div class="rp-hbar${/일식|돈가스|우동|라멘|덮밥|초밥/.test(x.nm) ? ' hl' : ''}"><span>${esc(x.nm)}</span><span class="tr"><i style="width:${x.n / mxS * 100}%"></i></span><span>${x.n}</span></div>`).join('')}</div></div>`)}
  ${pg(7, '매출 참고', `<div class="rp-card"><h3>업종별 프랜차이즈 평균매출</h3><p class="src">공정위 정보공개서 ${db.ftc_year || ''}년 · 전국 브랜드 기준(이 상권 실적 아님) · 월 환산, 만원</p>
    <div class="tw"><table class="rp-tbl"><thead><tr><th>업종</th><th class="num">브랜드 수</th><th class="num">중앙값</th><th class="num">평균</th></tr></thead><tbody>
    ${ftc.map(x => `<tr${/일식/.test(x.ind) ? ' class="hl"' : ''}><td>${esc(x.ind)}</td><td class="num">${nf(x.n)}</td><td class="num">${manwon(x.med)}</td><td class="num">${manwon(x.avg)}</td></tr>`).join('')}
    </tbody></table></div><p class="rp-note" style="margin-top:8px">이 상권의 실제 카드 매출·유동인구는 소상공인365 사이트의 <b>상세분석</b>에서 같은 주소로 확인해 주세요.</p></div>`)}
  ${pg(8, '진입 판단 — 업종별 생존율', rpSurv(d))}
  ${pg(9, '주변 음식점 목록 · 자료 출처', `<div class="rp-card"><h3>가까운 음식점 ${Math.min(st.length, 30)}곳</h3><p class="src">상담 위치에서 가까운 순 · 반경 안 음식점 ${nf(f.n)}곳 중</p>
    <div class="tw"><table class="rp-tbl"><thead><tr><th>상호</th><th>업종</th><th>세부</th><th>층</th><th class="num">거리</th></tr></thead><tbody>
    ${st.slice(0, 30).map(x => `<tr${OURS(x) ? ' class="hl"' : ''}><td>${esc(x.n)}${x.b ? ' ' + esc(x.b) : ''}</td><td>${esc(catNm(x.m))}</td><td>${esc(x.s || '')}</td><td>${fl(x)}</td><td class="num">${nf(x.d)}m</td></tr>`).join('')}
    </tbody></table></div></div>
    ${rpTypeEv(d)}
    <div class="rp-card" style="margin-top:12px"><p class="rp-note"><b>자료와 한계</b><br>· 인구·가구·종사자: 통계청 SGIS 인구총조사(집계구 단위, 1년 이상 늦게 반영). 인구가 아주 적은 집계구는 숫자가 가려져요.<br>· 지역 흐름: 시군구 인구 추이(SGIS 인구총조사), 전입·전출(통계청 국내인구이동통계, KOSIS), 산업구조(통계청 전국사업체조사).<br>· 직장인·추정 연봉: 국민연금공단 가입 사업장 내역(월 갱신, 행정동 단위). 건물: 국토교통부 건축물대장(법정동 단위).<br>· 교통: 전국도시철도역사정보 표준데이터(+인천교통공사), 국토교통부 전국 버스정류장 위치정보(월 갱신). 직선거리 기준.<br>· 상가 수·업종: 소상공인시장진흥공단 상가(상권)정보(분기 갱신, 폐업 반영이 늦을 수 있음).<br>· 개업·폐업·생존율: 행정안전부 인허가(일반·휴게음식점). 생존율은 2023년 11월 이후 개업분 기준.<br>· 평균매출: 공정거래위원회 정보공개서(브랜드 전국 평균, 이 상권 실적 아님).<br>· 리뷰: 네이버 플레이스(영업관리 DB 매장만).<br>· 유동인구·카드 매출은 공개 자료가 없어 소상공인365 상세분석을 참고해 주세요.</p></div>`)}
  </div>`;
}
