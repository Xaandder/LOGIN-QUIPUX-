import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ARCHETYPE_LABELS } from '../../../core/game/game-labels';
import type { CharacterDefinition } from '@obp/shared';

/** Tarjeta de personaje: muestra imagen, tipo y estado de desbloqueo. Es presentacional. */
@Component({
  selector: 'app-character-card',
  templateUrl: './character-card.html',
  styleUrl: './character-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CharacterCard {
  readonly character = input.required<CharacterDefinition>();
  readonly locked = input(false);
  readonly requiredWins = input(0);
  readonly selected = input(false);
  readonly disabled = input(false);
  readonly chosen = output<CharacterDefinition>();

  protected readonly archetypeLabel = computed(() => ARCHETYPE_LABELS[this.character().archetype]);
}
