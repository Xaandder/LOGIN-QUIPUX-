import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  WritableSignal,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  getCharacter,
  type BattleAction,
  type BattleEvent,
  type LegalAction,
  type PublicBattleState,
  type Seat,
} from '@obp/shared';
import { battleSprite, vfxToneFor } from '../../../core/game/character-art';
import { characterNameOf, describeEvent } from '../../../core/game/battle-text';
import { STAGE_LABELS, pickStage, stageImage, type StageId } from '../../../core/game/battle-stage';
import { endReasonLabel } from '../../../core/game/game-labels';
import { ActionMenu } from './action-menu';
import { BattleLog, type LogLine } from './battle-log';
import { FighterPanel, type FighterView, type FloatingText } from './fighter-panel';

/** local: dos jugadores en el mismo dispositivo · remote: Wi-Fi u online, con perspectiva del jugador. */
export type ArenaPerspective = 'local' | 'remote' | 'cpu';

export interface ArenaOutcome {
  tone: 'win' | 'loss' | 'draw';
  title: string;
  detail: string;
}

interface TurnBanner {
  key: string;
  text: string;
}

interface Vfx {
  id: number;
  seat: Seat;
  tone: string;
  label: string;
}

const LOG_LIMIT = 40;

/**
 * Arena de combate compartida. Solo presenta el estado público del motor o del servidor:
 * nunca calcula daño. Las acciones se emiten con actionChosen y el padre las envía.
 */
@Component({
  selector: 'app-battle-arena',
  imports: [FighterPanel, ActionMenu, BattleLog],
  templateUrl: './battle-arena.html',
  styleUrl: './battle-arena.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BattleArena {
  readonly battle = input.required<PublicBattleState>();
  readonly viewerSeat = input.required<Seat>();
  readonly legalActions = input<readonly LegalAction[]>([]);
  readonly canAct = input(false);
  readonly busy = input(false);
  readonly thinking = input(false);
  readonly perspective = input<ArenaPerspective>('remote');
  readonly seatNames = input<readonly string[]>(['Jugador 1', 'Jugador 2']);
  readonly stageKey = input('');
  /** Escenario explícito. Si no se indica, se elige de forma determinista con stageKey. */
  readonly stage = input<StageId | null>(null);

  readonly actionChosen = output<BattleAction>();
  readonly finishRequested = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly attackingState = signal<Seat | null>(null);
  private readonly hitState = signal<Seat | null>(null);
  private readonly floatsState = signal<readonly FloatingText[]>([]);
  private readonly vfxState = signal<Vfx | null>(null);
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private floatCounter = 0;
  private vfxCounter = 0;
  private seenEvents = -1;

  protected readonly attackingSeat = this.attackingState.asReadonly();
  protected readonly hitSeat = this.hitState.asReadonly();
  protected readonly floats = this.floatsState.asReadonly();
  protected readonly vfx = this.vfxState.asReadonly();

  protected readonly rivalSeat = computed<Seat>(() => (this.viewerSeat() === 0 ? 1 : 0));
  protected readonly ownView = computed(() => this.toView(this.viewerSeat()));
  protected readonly rivalView = computed(() => this.toView(this.rivalSeat()));
  protected readonly ownFloats = computed(() => this.floats().filter((item) => item.seat === this.viewerSeat()));
  protected readonly rivalFloats = computed(() => this.floats().filter((item) => item.seat === this.rivalSeat()));
  protected readonly myTurn = computed(() => {
    const battle = this.battle();
    return (
      this.canAct() && !this.busy() && battle.status === 'active' && battle.activeSeat === this.viewerSeat()
    );
  });
  protected readonly resolvedStage = computed(() => this.stage() ?? pickStage(this.stageKey()));
  protected readonly stageSrc = computed(() => stageImage(this.resolvedStage()));
  protected readonly stageLabel = computed(() => STAGE_LABELS[this.resolvedStage()]);

  protected readonly lines = computed<LogLine[]>(() => {
    const battle = this.battle();
    const lines: LogLine[] = [];
    battle.log.forEach((event, index) => {
      const text = describeEvent(event, (seat) => characterNameOf(battle, seat));
      if (text !== null) {
        lines.push({ id: index, text });
      }
    });
    return lines.slice(-LOG_LIMIT);
  });

  protected readonly turnBanners = computed<TurnBanner[]>(() => {
    const battle = this.battle();
    if (battle.status !== 'active') {
      return [];
    }
    const mine = this.perspective() === 'remote' && battle.activeSeat === this.viewerSeat();
    const text = mine
      ? `Turno ${battle.turn}: tu turno`
      : `Turno ${battle.turn}: juega ${this.seatNames()[battle.activeSeat] ?? ''}`;
    return [{ key: `${battle.turn}-${battle.activeSeat}`, text }];
  });

  protected readonly outcome = computed<ArenaOutcome | null>(() => {
    const battle = this.battle();
    if (battle.status !== 'finished') {
      return null;
    }
    const reason = lastEndReason(battle);
    const detail = reason ? endReasonLabel(reason) : '';
    const winner = battle.winnerSeat;
    if (winner === null) {
      return { tone: 'draw', title: 'Empate', detail };
    }
    if (this.perspective() === 'local') {
      return { tone: 'win', title: `Gana ${this.seatNames()[winner] ?? ''}`, detail };
    }
    return winner === this.viewerSeat()
      ? { tone: 'win', title: '¡Victoria!', detail }
      : { tone: 'loss', title: 'Derrota', detail };
  });

  constructor() {
    effect(() => {
      const log = this.battle().log;
      untracked(() => this.animateNewEvents(log));
    });
    this.destroyRef.onDestroy(() => {
      this.timers.forEach((timer) => clearTimeout(timer));
      this.timers.clear();
    });
  }

  /** La primera pasada solo memoriza el registro existente; después anima lo nuevo. */
  private animateNewEvents(log: readonly BattleEvent[]): void {
    if (this.seenEvents < 0 || this.seenEvents > log.length) {
      this.seenEvents = log.length;
      return;
    }
    const fresh = log.slice(this.seenEvents);
    this.seenEvents = log.length;
    for (const event of fresh) {
      this.animate(event);
    }
  }

  private animate(event: BattleEvent): void {
    switch (event.type) {
      case 'action_used': {
        this.flash(this.attackingState, event.seat, 350);
        const characterId = this.battle().fighters[event.seat].characterId;
        const character = getCharacter(characterId);
        const skill =
          character?.basicAttack.id === event.actionId
            ? character.basicAttack
            : (character?.skills.find((candidate) => candidate.id === event.actionId) ??
              (character?.ultimate.id === event.actionId ? character.ultimate : null));
        const tone = vfxToneFor(skill?.element ?? 'fisico', characterId);
        this.showVfx(event.seat, tone, event.actionName);
        break;
      }
      case 'hit':
        this.flash(this.hitState, event.targetSeat, 420);
        this.showVfx(event.targetSeat, vfxToneFor(event.element), `${event.damage}`);
        this.addFloat(
          event.targetSeat,
          `-${event.damage}`,
          event.multiplier > 1 ? 'strong' : event.multiplier < 1 ? 'weak' : 'normal',
        );
        break;
      case 'missed':
        this.addFloat(event.seat, 'Fallo', 'miss');
        break;
      case 'dodged':
        this.addFloat(event.seat, 'Esquiva', 'miss');
        break;
      case 'status_tick':
        this.addFloat(event.seat, `-${event.damage}`, 'dot');
        this.showVfx(event.seat, event.status === 'burn' ? 'fire' : 'poison', `-${event.damage}`);
        break;
      case 'status_applied':
        this.showVfx(event.targetSeat, event.status === 'stun' || event.status === 'paralysis' ? 'thunder' : 'shadow', 'Estado');
        break;
      default:
        break;
    }
  }

  private showVfx(seat: Seat, tone: string, label: string): void {
    const id = ++this.vfxCounter;
    this.vfxState.set({ id, seat, tone, label });
    this.schedule(950, () => {
      this.vfxState.update((current) => (current?.id === id ? null : current));
    });
  }

  private flash(target: WritableSignal<Seat | null>, seat: Seat, duration: number): void {
    target.set(seat);
    this.schedule(duration, () => target.set(null));
  }

  private addFloat(seat: Seat, text: string, tone: FloatingText['tone']): void {
    const id = ++this.floatCounter;
    this.floatsState.update((list) => [...list, { id, seat, text, tone }]);
    this.schedule(1000, () => this.floatsState.update((list) => list.filter((item) => item.id !== id)));
  }

  private schedule(delay: number, task: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      task();
    }, delay);
    this.timers.add(timer);
  }

  private toView(seat: Seat): FighterView {
    const battle = this.battle();
    const fighter = battle.fighters[seat];
    const character = getCharacter(fighter.characterId);
    return {
      seat,
      fighter,
      label: this.seatNames()[seat] ?? `Jugador ${seat + 1}`,
      name: character?.name ?? fighter.characterId,
      image: character ? battleSprite(character.id) : '',
      primary: character?.theme.primary ?? '#f5b82e',
      secondary: character?.theme.secondary ?? '#e8edf7',
      active: battle.status === 'active' && battle.activeSeat === seat,
      isViewer: seat === this.viewerSeat(),
    };
  }
}

function lastEndReason(battle: PublicBattleState): 'ko' | 'timeout' | 'surrender' | 'disconnect' | null {
  for (let index = battle.log.length - 1; index >= 0; index -= 1) {
    const event = battle.log[index];
    if (event.type === 'battle_ended') {
      return event.reason;
    }
  }
  return null;
}
