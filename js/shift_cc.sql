-- 겸직 매장 (2026-12-12)
-- 한 직원이 소속 매장 말고 다른 직영점 시프트에도 나오게 함 (예: 쌍용 소속 · 불당 겸직)
--  · 소속 매장은 지금처럼 기본 출근으로 채워지고, 겸직 매장은 빈칸(—)으로 시작
--  · 한 매장에 출근(런치·디너 포함)을 넣으면 같은 날 다른 매장의 겹치는 칸은 자동으로 비움(—)
--    겸직 매장에서 다시 빼면(—) 소속 매장 칸이 비어 있을 때 기본 출근으로 돌려놓음
--  · 연습 중인 매장과 연습 중이 아닌 매장 사이, 확정된 달은 자동으로 건드리지 않음
--  · 휴무 카운터는 모든 매장을 하루씩 합쳐서 셈
-- Supabase SQL Editor에 통째로 붙여넣고 Run 하면 돼요. 기존 데이터는 바뀌지 않아요.

alter table public.staff add column if not exists cc bigint[] not null default '{}';

-- 1) 겸직 매장도 '그 매장 소속 기간'으로 봄 (입사·퇴사일 안에서)
do $m$
declare d text := pg_get_functiondef('public.dm_in_store_(staff,bigint,date)'::regprocedure);
begin
  if position('겸직 매장' in d) = 0 then
    if position(E'  return false;\nend' in d) = 0 then raise exception 'dm_in_store_ 모양이 예상과 달라요'; end if;
    d := replace(d, E'  return false;\nend', E'  -- 겸직 매장: 입사~퇴사 사이 매일\n  if sid = any(coalesce(t.cc, ''{}'')) then return true; end if;\n  return false;\nend');
    execute d;
  end if;
end $m$;

-- 2) 시프트 명단에 겸직 인원 포함 + cc 표시
do $m$
declare d text := pg_get_functiondef('public.shift_data(bigint,text)'::regprocedure);
begin
  if position('''cc'',' in d) = 0 then
    if position($q$'from', case when t.store_id <> p_store$q$ in d) = 0
       or position($q$where (t.store_id = p_store or (t.mv->>'to')::bigint = p_store) and t.kind in ('staff','pt','sup')
          and exists$q$ in d) = 0 then raise exception 'shift_data 모양이 예상과 달라요'; end if;
    d := replace(d, $q$'from', case when t.store_id <> p_store$q$,
                    $q$'cc', coalesce(t.store_id <> p_store and p_store = any(t.cc), false), 'from', case when t.store_id <> p_store$q$);
    d := replace(d, $q$where (t.store_id = p_store or (t.mv->>'to')::bigint = p_store) and t.kind in ('staff','pt','sup')
          and exists$q$,
                    $q$where (t.store_id = p_store or (t.mv->>'to')::bigint = p_store or (t.kind in ('staff','pt') and p_store = any(t.cc))) and t.kind in ('staff','pt','sup')
          and exists$q$);
    execute d;
  end if;
end $m$;

-- 3) 직원 정보에 겸직 매장 내려줌
do $m$
declare d text := pg_get_functiondef('public.staff_row_(staff,boolean,boolean)'::regprocedure);
begin
  if position('''cc'',t.cc' in d) = 0 then
    if position($q$'mv',t.mv,$q$ in d) = 0 then raise exception 'staff_row_ 모양이 예상과 달라요'; end if;
    execute replace(d, $q$'mv',t.mv,$q$, $q$'mv',t.mv,'cc',t.cc,$q$);
  end if;
end $m$;

-- 4) 겸직 매장 저장 (직원 등록·수정 창에서 호출)
create or replace function public.staff_cc_save(p_staff bigint, p_stores bigint[])
returns void language plpgsql security definer set search_path to 'public' as $$
declare t staff; ids bigint[];
begin
  select * into t from staff where id = p_staff;
  if not found or t.kind not in ('staff','pt') then raise exception '직원을 찾을 수 없어요'; end if;
  if not dm_can_store_(t.store_id) then raise exception '이 매장 직원은 고칠 수 없어요'; end if;
  select coalesce(array_agg(distinct s.id order by s.id), '{}') into ids
    from stores s where s.id = any(coalesce(p_stores, '{}')) and s.id <> t.store_id and s.store_type = '직영';
  update staff set cc = ids where id = p_staff;
end $$;

-- 5) 근무 칸 겹침 정리: 한 매장에 근무를 넣으면 같은 날 다른 매장의 겹치는 칸을 비움
create or replace function public.dm_slots_(c text)
returns text[] language sql immutable as $$
  select case when c in ('F') then array['L','D']
              when c in ('L','H','LW','LV') then array['L']
              when c in ('D','DW','DV') then array['D']
              when c in ('O','V','SK') then array['L','D']
              else '{}'::text[] end $$;

create or replace function public.dm_cross_(p_store bigint, p_day date, p_staff bigint, p_code text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare t staff; sid bigint; oc text; v_ym text := to_char(p_day,'YYYY-MM'); my_prac boolean; o_prac boolean; o_st int;
        home bigint;
begin
  select * into t from staff where id = p_staff;
  if not found or t.kind not in ('staff','pt') then return; end if;
  if coalesce(array_length(t.cc, 1), 0) = 0 then return; end if;
  home := case when t.mv is not null and dm_in_store_(t, (t.mv->>'to')::bigint, p_day) then (t.mv->>'to')::bigint else t.store_id end;
  select practice is not null into my_prac from shift_months where store_id = p_store and ym = v_ym;
  for sid in select distinct x from unnest(array[t.store_id, (t.mv->>'to')::bigint] || t.cc) x where x is not null and x <> p_store loop
    if not dm_in_store_(t, sid, p_day) then continue; end if;
    select practice is not null, status into o_prac, o_st from shift_months where store_id = sid and ym = v_ym;
    if coalesce(o_st, 0) >= 2 or coalesce(o_prac, false) <> coalesce(my_prac, false) then continue; end if;
    oc := (select c.code from shift_marks c where c.store_id = sid and c.staff_id = p_staff and c.day = p_day);
    if oc is null and sid = home then oc := dm_default_(t, p_day); end if;
    oc := coalesce(oc, 'N');
    if p_code = 'N' then
      -- 겸직 매장에서 뺐는데 소속 매장도 비어 있으면 기본 출근으로 돌려놓음
      if sid = home and p_store <> home and oc = 'N' and dm_default_(t, p_day) is not null then
        insert into shift_marks(store_id, day, staff_id, code) values (sid, p_day, p_staff, dm_default_(t, p_day))
          on conflict (store_id, day, staff_id) do update set code = excluded.code;
      end if;
    elsif dm_slots_(p_code) && dm_slots_(oc) then
      -- 소속 매장의 휴무·월차·병가는 겸직 매장 근무로 덮어쓰지 않음 (그 칸은 그대로)
      if oc in ('O','V','SK') and sid = home then continue; end if;
      insert into shift_marks(store_id, day, staff_id, code) values (sid, p_day, p_staff, 'N')
        on conflict (store_id, day, staff_id) do update set code = 'N';
    end if;
  end loop;
end $$;

create or replace function public.shift_set(p_store bigint, p_day date, p_staff bigint, p_code text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not dm_can_edit_(p_store, to_char(p_day,'YYYY-MM')) then raise exception '이 시프트는 고칠 수 없어요'; end if;
  if coalesce(p_code,'N') not in ('F','L','D','LW','DW','H','O','V','N','LV','DV','SK') then raise exception '알 수 없는 근무 코드예요'; end if;
  insert into shift_marks(store_id,day,staff_id,code) values (p_store,p_day,p_staff,coalesce(p_code,'N'))
    on conflict (store_id,day,staff_id) do update set code=excluded.code;
  perform dm_cross_(p_store, p_day, p_staff, coalesce(p_code,'N'));
end $$;

-- 6) 휴무 카운터: 겸직 매장까지 하루씩 모두 내려줌 (같은 날 여러 매장 칸 → 화면에서 합침)
create or replace function public.shift_counter(p_ym text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare d0 date := (p_ym || '-01')::date; d1 date := ((p_ym || '-01')::date + interval '1 month' - interval '1 day')::date;
        r text := dm_role_(); me text := coalesce(my_name_key(), '');
begin
  if r is null then raise exception '로그인이 필요해요'; end if;
  if p_ym !~ '^\d{4}-\d{2}$' then raise exception '월 형식이 잘못됐어요'; end if;
  return jsonb_build_object(
    'can_adj', dm_hq_(), 'mine_only', r = 'staff',
    'stores', coalesce((select jsonb_object_agg(s.id::text, s.name) from stores s
                where s.id in (select store_id from staff where store_id is not null
                               union select (mv->>'to')::bigint from staff where mv is not null
                               union select unnest(cc) from staff)), '{}'::jsonb),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'kind', t.kind, 'wk', t.wk, 'off', t.off_base,
        'slot', t.slot, 'days', t.days, 'home', t.store_id, 'cc', t.cc, 'cells', x.cells) order by t.store_id, case t.kind when 'staff' then 0 else 1 end, t.sort, t.id)
      from staff t
      join lateral (select jsonb_agg(jsonb_build_array(extract(day from g.d)::int, g.sid,
                      coalesce((select c.code from shift_marks c where c.store_id = g.sid and c.staff_id = t.id and c.day = g.d),
                               case when g.sid = any(t.cc) and g.sid <> t.store_id and g.sid is distinct from (t.mv->>'to')::bigint then 'N' else dm_default_(t, g.d) end, 'N')) order by g.d, g.sid) cells
                    from (select gg::date d, s.sid
                          from generate_series(d0, d1, interval '1 day') gg
                          cross join lateral (select distinct x sid from unnest(array[t.store_id, (t.mv->>'to')::bigint] || t.cc) x where x is not null) s
                          where dm_in_store_(t, s.sid, gg::date)) g) x on x.cells is not null
      where t.kind in ('staff', 'pt')
        and (r <> 'staff' or (me <> '' and regexp_replace(coalesce(t.name, ''), '\s', '', 'g') = me))), '[]'::jsonb),
    'svs', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'rank', h.rank, 'off', h.off_base,
        'sup', (select coalesce(jsonb_object_agg(s.store_id::text, s.id), '{}'::jsonb) from staff s where s.kind = 'sup' and s.link_id = h.id),
        'cells', (select coalesce(jsonb_agg(jsonb_build_array(extract(day from c.day)::int, c.store_id, c.code)), '[]'::jsonb)
                  from shift_marks c join staff s2 on s2.id = c.staff_id
                  where s2.kind = 'sup' and s2.link_id = h.id and c.day between d0 and d1)) order by h.sort, h.id)
      from staff h
      where h.kind = 'hq' and (h.rank ilike '%s.v%' or h.rank ilike '%sv%' or h.rank like '%바이저%')
        and exists (select 1 from staff s where s.kind = 'sup' and s.link_id = h.id)
        and (r <> 'staff' or (me <> '' and regexp_replace(coalesce(h.name, ''), '\s', '', 'g') = me))), '[]'::jsonb),
    'adj', coalesce((select jsonb_object_agg(a.staff_id::text, jsonb_build_object('d', a.days, 'note', a.note)) from shift_adj a where a.ym = p_ym
      and (r <> 'staff' or exists (select 1 from staff t where t.id = a.staff_id and me <> '' and regexp_replace(coalesce(t.name, ''), '\s', '', 'g') = me))), '{}'::jsonb));
end $$;

revoke all on function public.staff_cc_save(bigint, bigint[]) from public, anon;
revoke all on function public.dm_cross_(bigint, date, bigint, text) from public, anon, authenticated;
revoke all on function public.shift_counter(text) from public, anon;
grant execute on function public.staff_cc_save(bigint, bigint[]) to authenticated;
grant execute on function public.shift_counter(text) to authenticated;
