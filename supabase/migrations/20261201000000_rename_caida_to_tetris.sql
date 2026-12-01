-- Renombra el juego 'caida' (CAÍDA) a 'tetris' (TETRIS).
-- scores.game_id referencia games.id sin ON UPDATE CASCADE: se inserta la fila nueva,
-- se mueven las puntuaciones y se borra la antigua.

insert into public.games (id, title, short, long, cat, cover, color, sort_order)
select 'tetris', 'TETRIS', short, long, cat, cover, color, sort_order
from public.games
where id = 'caida';

update public.scores set game_id = 'tetris' where game_id = 'caida';

delete from public.games where id = 'caida';
