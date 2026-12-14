-- The round budget persists across retries. A run's confirmed prefix can only grow.
alter table private.fans
 add column sprint_tick int,
 add column sprint_paid int not null default 0,
 add column checked_moves text not null default '';
update private.fans set sprint_tick=rewarded,sprint_paid=greatest(5,25-2*wins),rewarded=null
 where rewarded is not null;

create or replace function public.arena(op text default 'read', target_id int default 0, choice text default '', val int default 0, tick int default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 c private.pulse_clock;
 f private.fans;
 t private.tributes;
 hero private.tributes;
 n int;
 prize int;
 label text;
 note text;
 bet_game int;
 bet_round int;
 current_kills int;
 route int[];
 run_key uuid;
 credits int := 0;
 already_paid int;
 budget int;
 code int;
 action int;
 obstacle int;
begin
 if exists(select from private.pulse_clock where deadline<=clock_timestamp()) then perform private.advance_arena(); end if;
 if op='read' then select * into c from private.pulse_clock for share;
 else select * into c from private.pulse_clock for update; end if;
 n:=c.game*10+c.round;
 if u is not null then
  insert into private.fans(uid) values(u) on conflict do nothing;
  select * into f from private.fans where uid=u;
 end if;
 if op<>'read' then
  if u is null then raise exception 'Sign in to play.'; end if;
  if (op<>'finish' and tick is distinct from n) or c.deadline<=clock_timestamp() then raise exception 'Round changed. Refresh and try again.'; end if;
  select * into t from private.tributes where id=target_id;
  select * into hero from private.tributes where id=f.pick;
  already_paid:=case when f.sprint_tick=n then f.sprint_paid else 0 end;
  budget:=greatest(15,75-6*f.wins);
  if op in ('pick','ally','bet','follow','post') and t.id is null then raise exception 'Select a tribute.'; end if;
  if op in ('pick','ally','gear') and (c.round=6 or t.died is not null) then raise exception 'This entry is closed.'; end if;
  case op
   when 'follow' then
    update private.fans set follows=case when t.id=any(follows) then array_remove(follows,t.id) else array_append(follows,t.id) end where uid=u;
   when 'post' then
    if f.last_post>now()-interval '30 seconds' or choice is null or length(trim(choice)) not between 1 and 160 then raise exception 'Use 1–160 characters and wait 30 seconds between posts.'; end if;
    insert into private.dispatches(game,round,target,author,body)
     select c.game,c.round,t.id,coalesce(substring(email from '^cp-([a-z0-9._-]+)@members[.]capitolpulse[.]invalid$'),'Member'),trim(choice) from auth.users where id=u;
    update private.fans set last_post=clock_timestamp() where uid=u;
   when 'pick' then
    if f.pick is not null or c.round>1 then raise exception 'Choose once during round 1.'; end if;
    update private.fans set pick=t.id where uid=u;
   when 'ally','gear' then
    if hero.id is null or hero.died is not null then raise exception 'You need an active tribute.'; end if;
    if op='ally' then
     if hero.ally is not null or t.ally is not null or t.id=hero.id or c.round=5 then raise exception 'Alliance unavailable.'; end if;
     update private.tributes set ally=case when id=t.id then hero.id else t.id end where id in(t.id,hero.id);
     label:=hero.name||' formed an alliance with '||t.name||'.';
    else
     if val is null or val not in(1,2) or hero.gear+val>4 then raise exception 'Gear limit reached.'; end if;
     perform public.post_credits(u,gen_random_uuid(),-25*val,'Gear · '||hero.name);
     update private.tributes set gear=gear+val where id=hero.id;
     label:=hero.name||' received '||case val when 1 then 'trail boots.' else 'a field kit.' end;
    end if;
    insert into private.dispatches(game,round,target,other,body) values(c.game,c.round,hero.id,t.id,label);
   when 'bet' then
    -- Ceremony tickets reserve the next game's opening slot.
    bet_game := c.game + (c.round=6)::int;
    bet_round := case when c.round=6 then 1 else c.round end;
    current_kills := case when c.round=6 then 0 else t.kills end;
    if c.round<6 and t.died is not null then raise exception 'Choose an active tribute.'; end if;
    if choice is null or choice not in ('win','kills','exit') or val is null
       or (choice='win' and val not in (0,1))
       or (choice='exit' and val<>0 and val not between bet_round and 5)
       or (choice='kills' and val not between current_kills and current_kills+6-bet_round)
    then raise exception 'Choose a possible result for this round.'; end if;
    if not exists(select from public.wallets where user_id=u and balance>=10) then
      raise exception 'You need 10 credits. Play Capitol Sprint to earn more.';
    end if;
    prize := greatest(11,(case when choice='win' and val=0 then 12+(bet_round-1)
                              when choice='kills' and val=current_kills then 18
                              else 45-7*(bet_round-1) end)-least(f.wins,10));
    insert into private.tickets(uid,game,placed_round,target,market,guess,prize)
    values(u,bet_game,bet_round,t.id,choice,val,prize);
    perform public.post_credits(u,gen_random_uuid(),-10,'Bet · '||choice||' · '||t.name);
   when 'run' then
    if already_paid>=budget then raise exception 'Already rewarded. Play for distance until the next round.'; end if;
    -- Tens digit = token lane. Units encode the gate type.
    route:=array[10,11,12]||array(select floor(random()*30)::int from generate_series(1,93));
    run_key:=gen_random_uuid();
    update private.fans set checked_moves='',puzzle=route,played=n,run_id=run_key,run_started=clock_timestamp() where uid=u;
   when 'finish' then
    if f.run_id is null or choice is null or left(choice,37)<>(f.run_id::text||':')
      then raise exception 'This run has already ended.'; end if;
    choice:=substr(choice,38);
    if length(choice) not between 1 and 2048 or choice !~ '^[0-8]+$'
      then raise exception 'Invalid route.'; end if;
    if length(choice)<=length(f.checked_moves) and left(f.checked_moves,length(choice))=choice then
      note:='Already saved';
    else
      if left(choice,length(f.checked_moves))<>f.checked_moves then raise exception 'Route changed.'; end if;
      if clock_timestamp()<f.run_started+make_interval(secs=>(9+17*length(choice))/10.0-0.1)
        then raise exception 'Run submitted too early.'; end if;
      for i in (length(f.checked_moves)+1)..length(choice) loop
        code:=f.puzzle[(i-1)%96+1];
        action:=substr(choice,i,1)::int;
        -- 0..2 run, 3..5 jump, 6..8 slide. The lane after the token lane is blocked.
        if action%3=(code/10+1)%3 and i>3 then raise exception 'Blocked lane.'; end if;
        if action%3=code/10 then
          obstacle:=case when code%10<4 then 0 when code%10<7 then 1 else 2 end;
          if obstacle<>0 and obstacle<>action/3 then raise exception 'Missed gate.'; end if;
          -- Gate i is at 26 + (i-1)*17 metres.
          credits:=credits+case when i>=13 then 3 when i>=6 then 2 else 1 end;
        end if;
      end loop;
      prize:=least(credits,greatest(0,budget-already_paid));
      if prize>0 then
        perform public.post_credits(u,gen_random_uuid(),prize,'Capitol Sprint · suns');
      end if;
      update private.fans set sprint_tick=n,sprint_paid=already_paid+prize,checked_moves=choice,
        rewarded=case when already_paid+prize>=budget then n else rewarded end
        where uid=u;
      note:=case when prize>0 then '+'||prize||' to wallet' else 'Round limit reached' end;
    end if;
   else raise exception 'Unknown action.';
  end case;
  select * into f from private.fans where uid=u;
 end if;
 return jsonb_build_object('game',c.game,'round',c.round,'deadline',c.deadline,'server',clock_timestamp(),'note',note,
 'roster',(select jsonb_agg(to_jsonb(a) order by id) from private.tributes a),
 'me',case when u is not null then to_jsonb(f)-'uid'-'puzzle'-'run_started'-'run_id'-'checked_moves' end,
 'course',route,'run_id',run_key,
 'balance',(select balance from public.wallets where user_id=u),
 'bets',(select jsonb_agg(to_jsonb(b)-'uid') from (select * from private.tickets where uid=u order by game desc,placed_round desc,market limit 30)b),
 'feed',(select jsonb_agg(d order by id desc) from (select * from private.dispatches order by id desc limit 60)d),
 'history',(select jsonb_agg(h order by game desc) from (select * from private.champions order by game desc limit 30)h));
end $$;
revoke all on function public.arena(text,int,text,int,int) from public;
grant execute on function public.arena(text,int,text,int,int) to anon,authenticated;
