import type { Metadata } from "next";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/games-repo";

export const metadata: Metadata = {
  title: "Salón de la Fama · Arcade Vault",
  description: "Los mejores jugadores de cada juego del Vault.",
};

export default async function HallOfFamePage() {
  const games = await getGames();
  return <HallOfFame games={games} />;
}
