import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames, getTopScores } from "@/lib/games-repo";

export const metadata: Metadata = {
  title: "Salón de la Fama · Arcade Vault",
  description: "Los mejores jugadores de cada juego del Vault.",
};

export default async function HallOfFamePage() {
  const games = await getGames();
  const tops = await Promise.all(games.map((g) => getTopScores(g.id, 12)));
  const scores = Object.fromEntries(games.map((g, i) => [g.id, tops[i]]));
  return <HallOfFame games={games} scores={scores} />;
}
