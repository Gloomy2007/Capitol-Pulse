-- One clock for all viewers. Only the RPC below exposes private game state.
create table private.pulse_clock (id boolean primary key default true check(id), game int default 1, round int default 1, deadline timestamptz);
insert into private.pulse_clock(deadline) values(date_trunc('minute',now())+interval '10 minutes');
create table private.tributes(id int primary key, name text, strength int, intelligence int, skill int, weakness int, gear int default 0, ally int, kills int default 0, died int);
insert into private.tributes(id,name,strength,intelligence,skill,weakness) values
(1,'Vera Sol',8,6,3,2),(2,'Ren Alder',5,9,4,2),(3,'Iris Vale',6,7,5,3),
(4,'Cass Reed',9,4,4,3),(5,'Noa Finch',4,10,3,2),(6,'Elio Gale',7,8,2,3);
create table private.fans(uid uuid primary key references auth.users on delete cascade, follows int[] default '{}', pick int, wins int default 0, good int default 0, bad int default 0, puzzle int[], played int, last_post timestamptz);
create table private.tickets(uid uuid references private.fans on delete cascade,game int, target int, market text, guess int, prize int, won boolean, primary key(uid,game,market));
create table private.dispatches(id bigint generated always as identity primary key,game int, round int, target int, other int, author text, body text, posted timestamptz default clock_timestamp());
create table private.champions(game int primary key, target int, story text);
create index tickets_game on private.tickets(game);
create index dispatch_target on private.dispatches(target,id desc);
do $$
declare t text;
begin
 foreach t in array array['pulse_clock','tributes','fans','tickets','dispatches','champions'] loop
  execute format('alter table private.%I enable row level security',t);
  execute format('revoke all on private.%I from public, anon, authenticated',t);
 end loop;
end $$;

create function private.advance_arena() returns void language plpgsql security definer set search_path='' as $$
declare
 c private.pulse_clock;
 loser private.tributes;
 victor private.tributes;
 pair record;
 entry record;
 traitor int;
begin
 select * into c from private.pulse_clock for update;
 while c.deadline <= clock_timestamp() loop
  if c.round=6 then
   update private.tributes set ally=null,gear=0,kills=0,died=null;
   update private.fans set pick=null where pick is not null;
   c.game:=c.game+1;
   c.round:=1;
   delete from private.dispatches where game<c.game-20;
  else
   traitor:=null;
   for pair in select * from private.tributes where id<ally loop
    if random()<0.25 or c.round=5 then
     traitor:=case when random()<0.5 then pair.id else pair.ally end;
     update private.tributes set ally=null where id in(pair.id,pair.ally);
     insert into private.dispatches(game,round,target,other,body)
      select c.game,c.round,pair.id,pair.ally,a.name||' betrayed '||b.name||'. The alliance is over.'
      from private.tributes a,private.tributes b where a.id=traitor and b.id in(pair.id,pair.ally) and b.id<>traitor;
    end if;
   end loop;
   select * into loser from private.tributes where died is null
    order by strength+intelligence+skill-weakness+gear+case when ally is null then 0 else 3 end+random()*16 limit 1;
   select * into victor from private.tributes where died is null and id<>loser.id and id is distinct from loser.ally
    order by strength+intelligence+random()*18 desc limit 1;
   update private.tributes set died=c.round,ally=null where id=loser.id;
   update private.tributes set ally=null where ally=loser.id;
   update private.tributes set kills=kills+1 where id=victor.id;
   insert into private.dispatches(game,round,target,other,body) values
    (c.game,c.round,victor.id,loser.id,victor.name||' eliminated '||loser.name||'. '||(5-c.round+1)||' remain.');
   if c.round=5 then
    insert into private.champions values(c.game,victor.id,victor.name||' outlasted five rivals, finishing with '||(victor.kills+1)||' eliminations. The final duel was against '||loser.name||'.');
    update private.tickets b set won=b.guess=case market when 'win' then (t.died is null)::int when 'kills' then t.kills else coalesce(t.died,0) end
     from private.tributes t where b.game=c.game and b.target=t.id;
    for entry in select * from private.tickets where game=c.game loop
     update private.fans set good=good+entry.won::int,bad=bad+(not entry.won)::int where uid=entry.uid;
     if entry.won then
      perform public.post_credits(entry.uid,gen_random_uuid(),entry.prize,'Game '||c.game||' · '||entry.market);
     end if;
    end loop;
    for entry in select * from private.fans where pick=victor.id loop
     perform public.post_credits(entry.uid,gen_random_uuid(),greatest(20,100-10*entry.wins),'Champion · Game '||c.game);
    end loop;
    update private.fans set wins=wins+1 where pick=victor.id;
   end if;
   c.round:=c.round+1;
  end if;
  c.deadline:=c.deadline+interval '10 minutes';
  update private.pulse_clock set game=c.game,round=c.round,deadline=c.deadline;
 end loop;
end $$;
revoke all on function private.advance_arena() from public,anon,authenticated;

create function public.arena(op text default 'read', target_id int default 0, choice text default '', val int default 0, tick int default 0)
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
  if op in ('pick','ally','gear','bet') and (c.round=6 or t.died is not null) then raise exception 'This entry is closed.'; end if;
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
    if c.round>1 or choice is null or choice not in('win','kills','exit') or val is null or val not between 0 and 5 or (choice='win' and val>1) then raise exception 'Invalid or closed bet.'; end if;
    prize:=greatest(11,(case when choice='win' and val=0 then 12 when choice='kills' and val=0 then 18 else 45 end)-least(f.wins,10));
    insert into private.tickets values(u,c.game,t.id,choice,val,prize,null);
    perform public.post_credits(u,gen_random_uuid(),-10,'Bet · '||choice||' · '||t.name);
   when 'start' then
    if f.played=n then raise exception 'Already played this round.'; end if;
    update private.fans set puzzle=array(select floor(random()*4)::int from generate_series(1,5)),played=n where uid=u;
   when 'solve' then
    if f.played is distinct from n or f.puzzle is null or choice is null then raise exception 'Start a new game next round.'; end if;
    if choice=array_to_string(f.puzzle,'') then
     prize:=greatest(5,25-2*f.wins);
     perform public.post_credits(u,gen_random_uuid(),prize,'Signal recall');
     note:='Correct! +'||prize||' credits';
    else note:='Missed the sequence. Try again next round.'; end if;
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
 'bets',(select jsonb_agg(to_jsonb(b)-'uid') from (select * from private.tickets where uid=u order by game desc limit 12)b),
 'feed',(select jsonb_agg(d order by id desc) from (select * from private.dispatches order by id desc limit 60)d),
 'history',(select jsonb_agg(h order by game desc) from (select * from private.champions order by game desc limit 30)h));
end $$;
revoke all on function public.arena(text,int,text,int,int) from public;
grant execute on function public.arena(text,int,text,int,int) to anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('capitol_rounds','* * * * *','select private.advance_arena()');
