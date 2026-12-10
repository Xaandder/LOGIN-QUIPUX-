import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  FRUITS,
  HAKI,
  type CharacterDefinition,
  type Element,
  type FruitCategory,
  type SkillDefinition,
  type SkillEffect,
} from '@obp/shared';
import {
  ARCHETYPE_LABELS,
  FRUIT_CATEGORY_LABELS,
  SKILL_KIND_LABELS,
  elementLabel,
  statusName,
} from '../../core/game/game-labels';

/** Ficha completa de un personaje: stats, fruta, Haki, habilidades y definitiva. */
@Component({
  selector: 'app-character-detail',
  templateUrl: './character-detail.html',
  styleUrl: './character-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CharacterDetail {
  readonly character = input.required<CharacterDefinition>();
  readonly unlocked = input(false);
  readonly requiredWins = input(0);

  protected readonly archetype = computed(() => ARCHETYPE_LABELS[this.character().archetype]);
  protected readonly affinity = computed(() => elementLabel(this.character().affinity));
  protected readonly weaknesses = computed(
    () => this.character().weaknesses.map((element) => elementLabel(element)).join(', ') || 'Ninguna',
  );
  protected readonly resistances = computed(
    () => this.character().resistances.map((element) => elementLabel(element)).join(', ') || 'Ninguna',
  );
  protected readonly fruit = computed(() => {
    const fruitId = this.character().fruitId;
    return fruitId ? FRUITS.find((candidate) => candidate.id === fruitId) : undefined;
  });
  protected readonly hakiList = computed(() => this.character().haki.map((id) => HAKI[id]));
  protected readonly moves = computed<SkillDefinition[]>(() => {
    const character = this.character();
    return [character.basicAttack, ...character.skills, character.ultimate];
  });

  protected kindLabel(kind: SkillDefinition['kind']): string {
    return SKILL_KIND_LABELS[kind];
  }

  protected elementText(element: Element): string {
    return elementLabel(element);
  }

  protected categoryLabel(category: FruitCategory): string {
    return FRUIT_CATEGORY_LABELS[category];
  }

  protected effectText(effect: SkillEffect): string {
    return `${statusName(effect.status)} (${effect.chance}%)`;
  }
}
