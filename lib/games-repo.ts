import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type {
  Game,
  GameCategory,
  GameColor,
  ScoreRow,
} from "@/lib/data";
import type { Tables } from "@/lib/database.types";

type GameRow = Tables<"games">;

export interface GameStats {
  best: number;
  plays: number;
}

function toGame(row: GameRow, stats?: GameStats): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat as GameCategory,
    cover: row.cover,
    color: row.color as GameColor,
    best: stats?.best ?? 0,
    plays: stats?.plays ?? 0,
  };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getUTCFullYear()}`;
}

export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("games", "scores");
  const supabase = createPublicClient();
  const [games, stats] = await Promise.all([
    supabase.from("games").select("*").order("sort_order"),
    supabase.from("game_stats").select("game_id, best, plays"),
  ]);
  if (games.error) throw games.error;
  if (stats.error) throw stats.error;
  const byGame = new Map(
    stats.data.map((s) => [
      s.game_id,
      { best: s.best ?? 0, plays: s.plays ?? 0 },
    ]),
  );
  return games.data.map((row) => toGame(row, byGame.get(row.id)));
}

export async function getGame(id: string): Promise<Game | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("games", "scores");
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return toGame(data, await getGameStats(id));
}

export async function getTopScores(
  gameId: string,
  limit = 10,
): Promise<ScoreRow[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("scores")
    .select("initials, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return data.map((row, i) => ({
    rank: i + 1,
    name: row.initials,
    score: row.score,
    date: formatDate(row.created_at),
  }));
}

export async function getGameStats(gameId: string): Promise<GameStats> {
  "use cache";
  cacheLife("minutes");
  cacheTag("scores");
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("game_stats")
    .select("best, plays")
    .eq("game_id", gameId)
    .maybeSingle();
  if (error) throw error;
  return { best: data?.best ?? 0, plays: data?.plays ?? 0 };
}
