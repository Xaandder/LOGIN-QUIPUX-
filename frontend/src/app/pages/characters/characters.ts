import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getRequiredWins, listCharacters, type CharacterDefinition } from '@obp/shared';
import { AuthService } from '../../core/auth/auth.service';
import { LocalProgressService } from '../../core/progress/local-progress.service';
import { CharacterCard } from '../../shared/components/character-card/character-card';
import { CharacterDetail } from './character-detail';

/**
 * Catálogo de personajes. El progreso viene de la cuenta (/api/me) si hay sesión
 * y de LocalProgressService si no la hay.
 */
@Component({
  selector: 'app-characters',
  imports: [RouterLink, CharacterCard, CharacterDetail],
  templateUrl: './characters.html',
  styleUrl: './characters.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Characters implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly progress = inject(LocalProgressService);

  protected readonly characters = listCharacters();
  protected readonly selectedId = signal<string>(this.characters[0]?.id ?? '');
  protected readonly selected = computed<CharacterDefinition | undefined>(() =>
    this.characters.find((character) => character.id === this.selectedId()),
  );

  protected readonly unlockedIds = computed<readonly string[]>(
    () => this.auth.me()?.unlockedCharacterIds ?? this.progress.unlockedCharacterIds(),
  );
  protected readonly wins = computed(() => this.auth.me()?.stats.wins ?? this.progress.wins());
  protected readonly sourceText = computed(() =>
    this.auth.me() ? 'Progreso de tu cuenta' : 'Progreso local de este navegador',
  );

  ngOnInit(): void {
    void this.auth.refresh();
  }

  protected isUnlocked(characterId: string): boolean {
    return this.unlockedIds().includes(characterId);
  }

  protected requiredWins(characterId: string): number {
    return getRequiredWins(characterId) ?? 0;
  }

  protected select(character: CharacterDefinition): void {
    this.selectedId.set(character.id);
  }
}
