import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  OnInit,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getCharacter, type BattleAction, type Seat } from '@obp/shared';
import { LocalBattleService } from '../../../core/game/local-battle.service';
import { LocalProgressService, type LocalMatchOutcome } from '../../../core/progress/local-progress.service';
import { BattleArena } from '../../../shared/components/battle-arena/battle-arena';

const CPU_DELAY_MS = 850;

/** Combate del jugador contra la CPU, resuelto por el motor compartido. */
@Component({
  selector: 'app-local-battle',
  imports: [RouterLink, BattleArena],
  templateUrl: './local-battle.html',
  styleUrl: './local-battle.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocalBattle implements OnInit {
  private readonly battle = inject(LocalBattleService);
  private readonly progress = inject(LocalProgressService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = this.battle.state;
  protected readonly names = this.battle.names;
  protected readonly battleId = this.battle.battleId;
  protected readonly difficulty = this.battle.difficulty;
  protected readonly stage = this.battle.stage;
  protected readonly acting = signal(false);
  protected readonly cpuThinking = signal(false);
  protected readonly paused = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly recordedOutcome = signal<LocalMatchOutcome | null>(null);
  protected readonly wins = computed(() => this.progress.wins());
  protected readonly playerSeat: Seat = 0;
  protected readonly legalActions = computed(() => {
    const state = this.state();
    return state && state.status === 'active' ? this.battle.legalActions(this.playerSeat) : [];
  });
  protected readonly canAct = computed(() => {
    const state = this.state();
    return (
      state !== null &&
      state.status === 'active' &&
      state.activeSeat === this.playerSeat &&
      !this.cpuThinking() &&
      !this.acting() &&
      !this.paused()
    );
  });
  protected readonly playerCharacter = computed(() => {
    const state = this.state();
    return state ? (getCharacter(state.fighters[this.playerSeat].characterId) ?? null) : null;
  });
  protected readonly cpuCharacter = computed(() => {
    const state = this.state();
    return state ? (getCharacter(state.fighters[1].characterId) ?? null) : null;
  });

  private cpuTimer: ReturnType<typeof setTimeout> | null = null;
  private cpuRunning = false;

  constructor() {
    effect(() => {
      const state = this.state();
      const paused = this.paused();
      untracked(() => {
        if (paused) {
          this.clearCpuTimer();
          return;
        }
        if (state === null) {
          return;
        }
        if (state.status === 'finished') {
          this.recordOutcome(state.winnerSeat);
        } else if (state.activeSeat === 1) {
          this.scheduleCpuTurn();
        }
      });
    });
    this.destroyRef.onDestroy(() => this.clearCpuTimer());
  }

  ngOnInit(): void {
    if (!this.state()) {
      void this.router.navigateByUrl('/play/local', { replaceUrl: true });
    }
  }

  protected choose(action: BattleAction): void {
    const state = this.state();
    if (!state || state.status !== 'active' || state.activeSeat !== this.playerSeat || this.cpuThinking() || this.paused()) {
      return;
    }
    this.acting.set(true);
    this.actionError.set(null);
    const result = this.battle.act(this.playerSeat, action);
    this.acting.set(false);
    if (!result.ok) {
      this.actionError.set(result.message);
    }
  }

  protected surrender(): void {
    const state = this.state();
    if (!state || state.status !== 'active') {
      return;
    }
    if (!window.confirm('¿Quieres rendirte? La CPU ganará el combate.')) {
      return;
    }
    this.clearCpuTimer();
    const result = this.battle.forfeit(this.playerSeat);
    if (!result.ok) {
      this.actionError.set(result.message);
    }
  }

  protected togglePause(): void {
    if (this.state()?.status !== 'active') {
      return;
    }
    this.paused.update((value) => !value);
  }

  protected resume(): void {
    this.paused.set(false);
  }

  protected finish(): void {
    this.clearCpuTimer();
    this.battle.reset();
    void this.router.navigateByUrl('/play/local');
  }

  private scheduleCpuTurn(): void {
    if (this.cpuRunning || this.cpuTimer !== null) {
      return;
    }
    this.cpuRunning = true;
    this.cpuThinking.set(true);
    this.cpuTimer = setTimeout(() => {
      this.cpuTimer = null;
      untracked(() => {
        const action = this.battle.cpuAction(1);
        this.cpuThinking.set(false);
        this.cpuRunning = false;
        if (!action) {
          return;
        }
        const result = this.battle.act(1, action);
        if (!result.ok) {
          this.actionError.set(result.message);
        }
      });
    }, CPU_DELAY_MS);
  }

  private clearCpuTimer(): void {
    if (this.cpuTimer !== null) {
      clearTimeout(this.cpuTimer);
      this.cpuTimer = null;
    }
    this.cpuRunning = false;
    this.cpuThinking.set(false);
  }

  private recordOutcome(winnerSeat: 0 | 1 | null): void {
    const state = this.state();
    if (!state) {
      return;
    }
    this.recordedOutcome.set(
      this.progress.recordBattle(this.battle.battleId() ?? '', winnerSeat, [
        state.fighters[0].characterId,
        state.fighters[1].characterId,
      ]),
    );
  }
}
