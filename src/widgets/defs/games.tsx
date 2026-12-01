import { Beaker, PartyPopper, Rabbit, Swords } from 'lucide-react';
import { GameBoard } from '../games/GameBoard';
import { GameSettings, gameSchema, type GameConfig, type Theme } from '../games/gameConfig';
import type { SettingsProps, WidgetDefinition, WidgetProps } from '../types';

/**
 * Súťažné hry pre 1 až 4 hráčov na jednej tabuli (kategória „Hry“). Všetky používajú rovnaké otázky a pravidlá
 * (`src/lib/race.ts`), líšia sa témou postupu: dráha, balóny, nádoba, preťahovanie lanom.
 */
function defineGame(theme: Theme, base: Pick<WidgetDefinition<GameConfig>, 'type' | 'label' | 'description' | 'icon'>, goal: number, size: { w: number; h: number }): WidgetDefinition<GameConfig> {
  const Component = (props: WidgetProps<GameConfig>) => <GameBoard {...props} theme={theme} />;
  const Settings = (props: SettingsProps<GameConfig>) => <GameSettings {...props} theme={theme} />;
  return {
    ...base,
    category: 'games',
    defaultSize: size,
    minSize: { w: 520, h: 340 },
    schema: gameSchema(goal),
    Component,
    Settings,
  };
}

export const gameTrackWidget = defineGame('track', { type: 'game-track', label: 'w.game.track.label', description: 'w.game.track.desc', icon: Rabbit }, 10, { w: 1100, h: 640 });
export const gameBalloonsWidget = defineGame('balloons', { type: 'game-balloons', label: 'w.game.balloons.label', description: 'w.game.balloons.desc', icon: PartyPopper }, 10, { w: 1100, h: 640 });
export const gameFillWidget = defineGame('fill', { type: 'game-fill', label: 'w.game.fill.label', description: 'w.game.fill.desc', icon: Beaker }, 10, { w: 1100, h: 640 });
export const gameTugWidget = defineGame('tug', { type: 'game-tug', label: 'w.game.tug.label', description: 'w.game.tug.desc', icon: Swords }, 5, { w: 1000, h: 620 });
