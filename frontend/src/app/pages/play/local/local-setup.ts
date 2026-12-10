import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  getCharacter,
  getFruit,
  getRequiredWins,
  listCharacters,
  type CharacterDefinition,
  type CpuDifficulty,
} from '@obp/shared';
import { LocalBattleService } from '../../../core/game/local-battle.service';
import { battleSprite, hakiLabels } from '../../../core/game/character-art';
import {
  STAGE_IDS,
  STAGE_LABELS,
  stageImage,
  type StageId,
} from '../../../core/game/battle-stage';
import { LocalProgressService } from '../../../core/progress/local-progress.service';
import { CharacterCard } from '../../../shared/components/character-card/character-card';

const PLAYER_NAME_KEY = 'obp.cpu.playerName';
const DIFFICULTY_KEY = 'obp.cpu.difficulty';
const STAGE_KEY = 'obp.cpu.stage';

const DIFFICULTIES: readonly {
  id: CpuDifficulty;
  name: string;
  description: string;
}[] = [
  { id: 'easy', name: 'Fácil', description: 'Ataca básico casi siempre y gasta energía sin planificar.' },
  { id: 'normal', name: 'Normal', description: 'Usa especiales con criterio y busca oportunidades claras.' },
  { id: 'hard', name: 'Difícil', description: 'Administra la energía, remata y castiga tus puntos débiles.' },
];

const STAGES = STAGE_IDS.map((id) => ({
  id,
  label: STAGE_LABELS[id],
  image: stageImage(id),
}));

function storedValue(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function storeValue(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento la preferencia solo dura la sesión.
  }
}

function isDifficulty(value: string): value is CpuDifficulty {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

function isStage(value: string): value is StageId {
  return (STAGE_IDS as readonly string[]).includes(value);
}

/** Preparación del combate contra la CPU. El jugador elige personaje y dificultad; la CPU elige rival. */
@Component({
  selector: 'app-local-setup',
  imports: [RouterLink, FormsModule, CharacterCard],
  templateUrl: './local-setup.html',
  styleUrl: './local-setup.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocalSetup {
  private readonly battle = inject(LocalBattleService);
  private readonly router = inject(Router);
  protected readonly progress = inject(LocalProgressService);

  protected readonly characters = listCharacters();
  protected readonly difficulties = DIFFICULTIES;
  protected readonly stages = STAGES;
  protected readonly selectedCharacterId = signal<string | null>(null);
  protected readonly cpuCharacterId = signal<string | null>(null);
  protected readonly difficulty = signal<CpuDifficulty>(
    isDifficulty(storedValue(DIFFICULTY_KEY, 'normal')) ? (storedValue(DIFFICULTY_KEY, 'normal') as CpuDifficulty) : 'normal',
  );
  protected readonly selectedStage = signal<StageId>(
    isStage(storedValue(STAGE_KEY, 'wano')) ? (storedValue(STAGE_KEY, 'wano') as StageId) : 'wano',
  );
  protected readonly error = signal<string | null>(null);
  protected playerName = storedValue(PLAYER_NAME_KEY, 'Pirata');

  protected readonly unlockedIds = computed(() => this.progress.unlockedCharacterIds());
  protected readonly wins = computed(() => this.progress.wins());
  protected readonly playerCharacter = computed(() => this.characterOf(this.selectedCharacterId()));
  protected readonly cpuCharacter = computed(() => this.characterOf(this.cpuCharacterId()));
  protected readonly canStart = computed(() => this.playerCharacter() !== null && this.cpuCharacter() !== null);
  protected readonly difficultyInfo = computed(
    () => this.difficulties.find((item) => item.id === this.difficulty()) ?? this.difficulties[1]!,
  );

  constructor() {
    const unlocked = this.unlockedIds();
    this.selectedCharacterId.set(unlocked[0] ?? null);
    this.rerollCpu();
  }

  protected isUnlocked(characterId: string): boolean {
    return this.unlockedIds().includes(characterId);
  }

  protected requiredWins(characterId: string): number {
    return getRequiredWins(characterId) ?? 0;
  }

  protected choose(character: CharacterDefinition): void {
    if (!this.isUnlocked(character.id)) {
      return;
    }
    this.selectedCharacterId.set(character.id);
    this.error.set(null);
    if (this.cpuCharacterId() === character.id) {
      this.rerollCpu();
    }
  }

  protected setDifficulty(value: CpuDifficulty): void {
    this.difficulty.set(value);
    storeValue(DIFFICULTY_KEY, value);
  }

  protected selectStage(stage: StageId): void {
    this.selectedStage.set(stage);
    storeValue(STAGE_KEY, stage);
  }

  /** La CPU elige su rival entre los personajes desbloqueados, evitando el espejo si es posible. */
  protected rerollCpu(): void {
    const pool = (this.unlockedIds().length > 0 ? this.unlockedIds() : this.characters.map((character) => character.id)).filter(
      (id) => id !== this.selectedCharacterId(),
    );
    const source = pool.length > 0 ? pool : this.characters.map((character) => character.id);
    const index = Math.floor(Math.random() * source.length);
    this.cpuCharacterId.set(source[index] ?? null);
  }

  protected fruitName(character: CharacterDefinition | null): string {
    return character?.fruitId ? (getFruit(character.fruitId)?.name ?? 'Fruta desconocida') : 'Sin fruta';
  }

  protected hakiText(character: CharacterDefinition | null): string {
    return character ? hakiLabels(character.haki) : '—';
  }

  protected spriteOf(character: CharacterDefinition | null): string {
    return character ? battleSprite(character.id) : '';
  }

  protected start(): void {
    const player = this.playerCharacter();
    const cpu = this.cpuCharacter();
    if (!player || !cpu) {
      this.error.set('Elige un personaje y deja que la CPU elija rival.');
      return;
    }
    const playerName = this.playerName.trim().slice(0, 24) || 'Pirata';
    storeValue(PLAYER_NAME_KEY, playerName);
    const result = this.battle.start(
      [
        { playerId: 'cpu-player', characterId: player.id },
        { playerId: 'cpu-rival', characterId: cpu.id },
      ],
      { names: [playerName, 'CPU'], difficulty: this.difficulty(), stage: this.selectedStage() },
    );
    if (!result.ok) {
      this.error.set(result.message);
      return;
    }
    void this.router.navigateByUrl('/play/local/battle');
  }

  protected characterOf(id: string | null): CharacterDefinition | null {
    return id ? (getCharacter(id) ?? null) : null;
  }
}
