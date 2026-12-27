/* ==========================================================
   직원 현황 · 잘못 등록한 직원 삭제 (2026-12-27)
   - 직원 정보 창 아래 '삭제' 버튼 (본사·관리자만). 이름을 그대로 입력해야 지워짐
   - 실제로 일한 사람은 퇴사 처리: 출결 기록이 있으면 서버(staff_delete)가 삭제를 막음
   - 45-org-stores.js는 고치지 않고, 창이 열릴 때 버튼만 붙임
   ========================================================== */
(function(){
  const role = () => (typeof SESSION !== 'undefined' && SESSION && SESSION.user && SESSION.user.role) || '';
  const say = m => { if (typeof toast === 'function') toast(m); };

  function addButton(){
    const foot = document.querySelector('#dm-modal .dm-mfoot');
    if (!foot || foot.querySelector('.dm-del') || !['admin','hq'].includes(role())) return;
    const F = window.dmF;
    // 직원 정보 창(저장 버튼이 dmStSave)이고, 이미 등록된 매장 직원일 때만
    if (!foot.querySelector('button[onclick="dmStSave(this)"]') || !F || !F.id || !['staff','pt'].includes(F.kind)) return;
    const title = document.querySelector('#dm-modal .dm-mh strong').textContent;
    const id = F.id, name = title.replace(/ · 직원 정보$/, '').trim(); // 저장돼 있는 이름
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dmb dm-del'; b.style.color = '#a3262c'; b.textContent = '🗑 삭제';
    b.title = '잘못 등록한 직원을 완전히 지워요';
    b.onclick = () => del(b, id, name);
    foot.insertBefore(b, foot.firstChild);
  }

  async function del(btn, id, name){
    const v = prompt(`잘못 등록한 직원을 지우는 기능이에요. 그만둔 직원은 '퇴사 처리'를 해 주세요.\n\n${name}님의 직원 정보와 시프트가 모두 지워지고 되돌릴 수 없어요.\n지우려면 이름(${name})을 그대로 입력해 주세요.`);
    if (v === null) return;
    if (v.replace(/\s/g, '') !== name.replace(/\s/g, '')) return say('이름이 달라서 삭제하지 않았어요.');
    btn.disabled = true;
    try {
      const { error } = await window.SB.rpc('staff_delete', { p_id: id });
      if (error) throw error;
      window.dmClose(); say(`${name}님을 삭제했어요.`);
      go(window.__curPage || 'dm-staff');
    } catch (e) { btn.disabled = false; say('삭제하지 못했어요: ' + ((e && e.message) || '다시 시도해 주세요')); }
  }

  new MutationObserver(addButton).observe(document.body, { childList:true, subtree:true });
})();
