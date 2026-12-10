import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { FighterState, Seat, StatusId } from '@obp/shared';
import { statusName } from '../../../core/game/game-labels';

/** Datos de presentación de un combatiente, calculados por la arena a partir del estado público. */
export interface FighterView {
  seat: Seat;
  fighter: FighterState;
  label: string;
  name: string;
  image: string;
  primary: string;
  secondary: string;
  active: boolean;
  isViewer: boolean;
}

export interface FloatingText {
  id: number;
  seat: Seat;
  text: string;
  tone: 'normal' | 'strong' | 'weak' | 'miss' | 'dot';
}

function percent(value: number, max: number): number {
  if (max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

/** Panel de un combatiente: nombre, barras de vida y energía, estados y sprite. */
@Component({
  selector: 'app-fighter-panel',
  templateUrl: './fighter-panel.html',
  styleUrl: './fighter-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FighterPanel {
  readonly view = input.required<FighterView>();
  readonly attacking = input(false);
  readonly hit = input(false);
  readonly floats = input<readonly FloatingText[]>([]);

  protected readonly hpPercent = computed(() => percent(this.view().fighter.hp, this.view().fighter.maxHp));
  protected readonly hpTone = computed(() => {
    const value = this.hpPercent();
    if (value <= 25) {
      return 'low';
    }
    if (value <= 55) {
      return 'mid';
    }
    return 'high';
  });
  protected readonly energyPercent = computed(() =>
    percent(this.view().fighter.energy, this.view().fighter.maxEnergy),
  );
  protected readonly myFloats = computed(() => this.floats().filter((item) => item.seat === this.view().seat));

  protected statusLabel(id: StatusId): string {
    return statusName(id);
  }
}
