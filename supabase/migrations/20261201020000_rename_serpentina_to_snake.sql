-- Renombra el juego 'serpentina' (SERPENTINA) a 'snake' (SNAKE).
-- scores.game_id referencia games.id sin ON UPDATE CASCADE: se inserta la fila nueva,
-- se mueven las puntuaciones y se borra la antigua.

insert into public.games (id, title, short, long, cat, cover, color, sort_order)
select 'snake', 'SNAKE', short, long, cat, cover, color, sort_order
from public.games
where id = 'serpentina';

update public.scores set game_id = 'snake' where game_id = 'serpentina';

delete from public.games where id = 'serpentina';
