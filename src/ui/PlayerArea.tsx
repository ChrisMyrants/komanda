import { useId, type CSSProperties } from "react";
import type { Totals } from "../game/calculateTotals";
import type { Player } from "../game/game";
import { signed } from "./eventWords";
import { SkullIcon, SwordsIcon } from "./Icons";
import { LifeButton } from "./LifeButton";
import type { Seat } from "./seats";
import { TapButton } from "./TapButton";

interface PlayerAreaProps {
  player: Player;
  /** The place in the list, from 1. It decides the colour, as in the setup. */
  number: number;
  seat: Seat;
  goesFirst: boolean;
  /** The totals to show, with the waiting taps. */
  totals: Totals;
  /** The sum of the taps on life that are not in the history yet, or 0. */
  waiting: number;
  /** "Out" or "Conceded", or undefined while the player is in the game. */
  outWord: string | undefined;
  onChangeLife: (amount: number) => void;
  onOpenPanel: () => void;
}

/** The part of the screen that belongs to one player, and faces them. */
export function PlayerArea({
  player,
  number,
  seat,
  goesFirst,
  totals,
  waiting,
  outWord,
  onChangeLife,
  onOpenPanel,
}: PlayerAreaProps) {
  const nameId = useId();
  const isSideways = seat.turn === 90 || seat.turn === -90;
  const isOut = outWord !== undefined;

  const life = totals.life.get(player.id) ?? 0;
  const poison = totals.poison.get(player.id) ?? 0;
  const damages = totals.commanderDamage.get(player.id)?.values() ?? [];
  const highestDamage = Math.max(0, ...damages);

  // CSS variables: styles.css uses them to turn the area, and to make a long
  // number smaller.
  const style = {
    "--turn": `${seat.turn}deg`,
    "--life-length": String(life).length,
  } as CSSProperties;

  return (
    <section
      className={`area color-${number} ${seat.wide ? "wide" : ""} ${isOut ? "out" : ""}`}
      aria-labelledby={nameId}
      style={style}
    >
      <div className={`turned ${isSideways ? "sideways" : ""}`}>
        <LifeButton
          label={`${player.name} loses 1`}
          sign="−"
          disabled={isOut}
          onTap={() => onChangeLife(-1)}
        />
        <LifeButton
          label={`${player.name} gains 1`}
          sign="+"
          disabled={isOut}
          onTap={() => onChangeLife(1)}
        />
        {/* Lies over the two halves, and lets the taps through, except on the
            button for damage and poison. */}
        <div className="middle">
          <div className="area-top">
            <h2 id={nameId}>{player.name}</h2>
            <div className="first-and-marks">
              {goesFirst && <p className="goes-first">Goes first</p>}
              <TapButton
                className="marks"
                aria-label={`Damage and poison of ${player.name}: at most ${highestDamage} damage from one commander, ${poison} poison`}
                disabled={isOut}
                onTap={onOpenPanel}
              >
                <span>
                  <SwordsIcon /> {highestDamage}
                </span>
                <span>
                  <SkullIcon /> {poison}
                </span>
              </TapButton>
            </div>
          </div>
          <p className="life" role="status">
            {life}
          </p>
          <p className="waiting">
            {outWord ?? (waiting !== 0 && signed(waiting))}
          </p>
        </div>
      </div>
    </section>
  );
}
