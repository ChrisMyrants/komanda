import { useId } from "react";
import type { Totals } from "../game/calculateTotals";
import { canSomeoneGoOut } from "../game/gameStatus";
import type { Player } from "../game/game";
import { canUndo, type GameState, type OutEvent } from "./gameState";
import { SkullIcon } from "./Icons";
import { LastChange } from "./LastChange";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface PlayerPanelProps {
  player: Player;
  state: GameState;
  /** The totals to show, with the waiting taps. */
  totals: Totals;
  onDamage: (commanderId: string) => void;
  onChangePoison: (amount: number) => void;
  onUndo: () => void;
  onOut: (type: OutEvent["type"]) => void;
  onClose: () => void;
}

/** Commander damage and poison of one player, and the ways out of the game. */
export function PlayerPanel({
  player,
  state,
  totals,
  onDamage,
  onChangePoison,
  onUndo,
  onOut,
  onClose,
}: PlayerPanelProps) {
  const titleId = useId();
  const { game } = state;
  const damage = totals.commanderDamage.get(player.id);
  const poison = totals.poison.get(player.id) ?? 0;
  const canGoOut = canSomeoneGoOut(game);

  return (
    <ModalDialog titleId={titleId} className="panel" onClose={onClose}>
      <h2 className="panel-top">
        <span id={titleId}>{player.name}</span>:{" "}
        <output aria-label={`Life of ${player.name}`}>
          {totals.life.get(player.id)}
        </output>{" "}
        life
      </h2>

      <p>Commander damage taken. It also lowers life.</p>
      <ul>
        {game.players.flatMap((owner, index) =>
          owner.commanders.map((commander) => (
            <li key={commander.id} className={`line color-${index + 1}`}>
              <div className="counter-name">
                <strong>{commander.name}</strong>
                <br />
                {owner.name}
              </div>
              <output
                className="counter"
                aria-label={`Damage from ${commander.name} of ${owner.name}`}
              >
                {damage?.get(commander.id)}
              </output>
              <TapButton
                aria-label={`1 damage to ${player.name} from ${commander.name} of ${owner.name}`}
                onTap={() => onDamage(commander.id)}
              >
                +1
              </TapButton>
            </li>
          )),
        )}
      </ul>

      <div className="line poison">
        <div className="counter-name">
          <SkullIcon /> <strong>Poison</strong>
        </div>
        <TapButton
          className="sign"
          aria-label={`${player.name} loses 1 poison`}
          disabled={poison === 0}
          onTap={() => onChangePoison(-1)}
        >
          −
        </TapButton>
        <output className="counter" aria-label="Poison counters">
          {poison}
        </output>
        <TapButton
          className="sign"
          aria-label={`${player.name} gets 1 poison`}
          onTap={() => onChangePoison(1)}
        >
          +
        </TapButton>
      </div>

      {/* Away from "Undo" and "Back to the game", because they act at once. */}
      <div className="line equal ways-out">
        <TapButton
          aria-label={`${player.name} is out`}
          disabled={!canGoOut}
          onTap={() => onOut("elimination")}
        >
          Out
        </TapButton>
        <TapButton
          aria-label={`${player.name} concedes`}
          disabled={!canGoOut}
          onTap={() => onOut("concession")}
        >
          Concede
        </TapButton>
      </div>

      <div className="panel-bottom">
        <LastChange state={state} />
        <div className="line">
          <TapButton disabled={!canUndo(state)} onTap={onUndo}>
            Undo
          </TapButton>
          <TapButton className="main-action" onTap={onClose}>
            Back to the game
          </TapButton>
        </div>
      </div>
    </ModalDialog>
  );
}
