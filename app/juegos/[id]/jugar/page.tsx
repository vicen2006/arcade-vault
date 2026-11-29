import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGame, getGames } from "@/lib/games-repo";
import { GamePlayer } from "@/components/game-player";

// Los ids salen de generateStaticParams: la navegación puede bloquear sin coste
export const instant = false;

export async function generateStaticParams() {
  return (await getGames()).map((g) => ({ id: g.id }));
}

export async function generateMetadata(
  props: PageProps<"/juegos/[id]/jugar">,
): Promise<Metadata> {
  const { id } = await props.params;
  const game = await getGame(id);
  if (!game) return {};
  return { title: `Jugando ${game.title} · Arcade Vault`, description: game.short };
}

export default async function PlayPage(props: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await props.params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
