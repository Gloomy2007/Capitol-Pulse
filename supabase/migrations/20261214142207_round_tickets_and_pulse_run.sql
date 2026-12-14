-- Existing wagers were all placed in round one. Keep their stakes and prizes.
alter table private.tickets add column placed_round integer not null default 1 check (placed_round between 1 and 5);
alter table private.tickets drop constraint tickets_pkey;
alter table private.tickets add primary key (uid,game,placed_round,market);
alter table private.fans add column rewarded int;
update private.fans set rewarded=played where played is not null and puzzle is null;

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
  if tick is distinct from n or c.deadline<=clock_timestamp() then raise exception 'Round changed. Refresh and try again.'; end if;
  select * into t from private.tributes where id=target_id;
  select * into hero from private.tributes where id=f.pick;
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
      raise exception 'You need 10 credits. Play Pulse Run to earn more.';
    end if;
    prize := greatest(11,(case when choice='win' and val=0 then 12+(bet_round-1)
                              when choice='kills' and val=current_kills then 18
                              else 45-7*(bet_round-1) end)-least(f.wins,10));
    insert into private.tickets(uid,game,placed_round,target,market,guess,prize)
    values(u,bet_game,bet_round,t.id,choice,val,prize);
    perform public.post_credits(u,gen_random_uuid(),-10,'Bet · '||choice||' · '||t.name);
   when 'start' then
    if f.rewarded=n then raise exception 'Reward already collected. Practice is still open.'; end if;
    update private.fans set puzzle=array(select floor(random()*4)::int from generate_series(1,5)),played=n where uid=u;
   when 'solve' then
    if f.rewarded=n or f.played is distinct from n or f.puzzle is null or choice is null then raise exception 'Start a new game next round.'; end if;
    if choice=array_to_string(f.puzzle,'') then
     prize:=greatest(5,25-2*f.wins);
     perform public.post_credits(u,gen_random_uuid(),prize,'Pulse Run');
     update private.fans set rewarded=n where uid=u;
     note:='Correct! +'||prize||' credits';
    else note:='Try again to complete the sequence.'; end if;
    update private.fans set puzzle=null where uid=u;
   else raise exception 'Unknown action.';
  end case;
  select * into f from private.fans where uid=u;
 end if;
 return jsonb_build_object('game',c.game,'round',c.round,'deadline',c.deadline,'server',clock_timestamp(),'note',note,
 'roster',(select jsonb_agg(to_jsonb(a) order by id) from private.tributes a),
 'me',case when u is not null then to_jsonb(f)-'uid'-'puzzle' end,
 'sequence',case when op='start' then f.puzzle end,
 'balance',(select balance from public.wallets where user_id=u),
 'bets',(select jsonb_agg(to_jsonb(b)-'uid') from (select * from private.tickets where uid=u order by game desc,placed_round desc,market limit 30)b),
 'feed',(select jsonb_agg(d order by id desc) from (select * from private.dispatches order by id desc limit 60)d),
 'history',(select jsonb_agg(h order by game desc) from (select * from private.champions order by game desc limit 30)h));
end $$;
revoke all on function public.arena(text,int,text,int,int) from public;
grant execute on function public.arena(text,int,text,int,int) to anon,authenticated;

