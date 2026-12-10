import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { BattleAction, LegalAction } from '@obp/shared';

interface ActionItem {
  key: string;
  action: BattleAction;
  name: string;
  letter: string;
  meta: string;
  ultimate: boolean;
  disabled: boolean;
}

const REASON_TEXT: Readonly<Record<NonNullable<LegalAction['reason']>, string>> = {
  battle_finished: 'Combate terminado',
  not_your_turn: 'Turno del rival',
  not_enough_energy: 'Energía insuficiente',
};

function toItem(entry: LegalAction, playable: boolean): ActionItem {
  const action = entry.action;
  const kind =
    action.type === 'basic'
      ? { label: 'Básico', letter: 'B' }
      : action.type === 'ultimate'
        ? { label: 'Definitiva', letter: 'D' }
        : { label: 'Especial', letter: 'E' };
  const key = action.type === 'skill' ? action.skillId : action.type;
  const disabled = !playable || !entry.enabled;
  let meta = entry.energyCost > 0 ? `${kind.label} · ${entry.energyCost} de energía` : kind.label;
  if (!entry.enabled && entry.reason) {
    meta = REASON_TEXT[entry.reason];
  }
  return { key, action, name: entry.name, letter: kind.letter, meta, ultimate: action.type === 'ultimate', disabled };
}

/** Menú de acciones en cuadrícula. Emite la acción elegida; el padre decide cómo enviarla. */
@Component({
  selector: 'app-action-menu',
  templateUrl: './action-menu.html',
  styleUrl: './action-menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActionMenu {
  readonly actions = input<readonly LegalAction[]>([]);
  readonly enabled = input(false);
  readonly busy = input(false);
  readonly chosen = output<BattleAction>();

  protected readonly items = computed(() =>
    this.actions().map((entry) => toItem(entry, this.enabled() && !this.busy())),
  );

  protected readonly hint = computed(() => {
    if (this.busy()) {
      return 'Resolviendo la acción…';
    }
    if (this.enabled()) {
      return '';
    }
    const all = this.actions();
    return all.length > 0 && all.every((entry) => entry.reason === 'battle_finished')
      ? 'La batalla ha terminado.'
      : 'Espera tu turno.';
  });
}
