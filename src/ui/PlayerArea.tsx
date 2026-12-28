import { useId, type CSSProperties } from "react";
import type { Player } from "../game/game";
import { signed } from "./eventWords";
import { LifeButton } from "./LifeButton";
import type { Seat } from "./seats";

interface PlayerAreaProps {
  player: Player;
  /** The place in the list, from 1. It decides the colour, as in the setup. */
  number: number;
  seat: Seat;
  goesFirst: boolean;
  /** The life to show, with the waiting taps. */
  life: number;
  /** The sum of the taps that are not in the history yet, or 0. */
  waiting: number;
  onChangeLife: (amount: number) => void;
}

/** The part of the screen that belongs to one player, and faces them. */
export function PlayerArea({
  player,
  number,
  seat,
  goesFirst,
  life,
  waiting,
  onChangeLife,
}: PlayerAreaProps) {
  const nameId = useId();
  const isSideways = seat.turn === 90 || seat.turn === -90;

  // CSS variables: styles.css uses them to turn the area, and to make a long
  // number smaller.
  const style = {
    "--turn": `${seat.turn}deg`,
    "--life-length": String(life).length,
  } as CSSProperties;

  return (
    <section
      className={`area color-${number} ${seat.wide ? "wide" : ""}`}
      aria-labelledby={nameId}
      style={style}
    >
      <div className={`turned ${isSideways ? "sideways" : ""}`}>
        <LifeButton
          label={`${player.name} loses 1`}
          sign="−"
          onTap={() => onChangeLife(-1)}
        />
        <LifeButton
          label={`${player.name} gains 1`}
          sign="+"
          onTap={() => onChangeLife(1)}
        />
        {/* Lies over the two halves, and lets the taps through. */}
        <div className="middle">
          <h2 id={nameId}>{player.name}</h2>
          {goesFirst && <p className="goes-first">Goes first</p>}
          <p className="life" role="status">
            {life}
          </p>
          <p className="waiting">{waiting !== 0 && signed(waiting)}</p>
        </div>
      </div>
    </section>
  );
}
