import { createClient } from "@/lib/supabase/client";

export const MAX_INITIALS = 12;

export async function saveScore(
  gameId: string,
  initials: string,
  score: number,
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("scores").insert({
    game_id: gameId,
    initials: initials.trim().toUpperCase().slice(0, MAX_INITIALS),
    score: Math.floor(score),
  });
  if (error) throw error;
}
