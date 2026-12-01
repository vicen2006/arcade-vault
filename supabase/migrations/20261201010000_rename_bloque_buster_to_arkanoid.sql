-- Renombra el juego 'bloque-buster' (BLOQUE BUSTER) a 'arkanoid' (ARKANOID).
-- scores.game_id referencia games.id sin ON UPDATE CASCADE: se inserta la fila nueva,
-- se mueven las puntuaciones y se borra la antigua.

insert into public.games (id, title, short, long, cat, cover, color, sort_order)
select 'arkanoid', 'ARKANOID', short, long, cat, cover, color, sort_order
from public.games
where id = 'bloque-buster';

update public.scores set game_id = 'arkanoid' where game_id = 'bloque-buster';

delete from public.games where id = 'bloque-buster';
