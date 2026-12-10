import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { listCharacters, type MatchHistoryItem, type MatchResultDto } from '@obp/shared';
import { AuthService } from '../../core/auth/auth.service';
import { MeService } from '../../core/api/me.service';
import { MATCH_RESULT_LABELS } from '../../core/game/game-labels';
import { LocalProgressService } from '../../core/progress/local-progress.service';

const DATE_FORMAT = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });

function formatDateText(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : DATE_FORMAT.format(date);
}

/** Estadísticas globales e historial: de la cuenta si hay sesión, o del progreso local si no. */
@Component({
  selector: 'app-stats',
  imports: [RouterLink],
  templateUrl: './stats.html',
  styleUrl: './stats.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Stats implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly matchService = inject(MeService);
  protected readonly progress = inject(LocalProgressService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly history = signal<MatchHistoryItem[] | null>(null);
  protected readonly historyError = signal(false);
  protected readonly localMatches = computed(() => [...this.progress.matches()].reverse());
  protected readonly localUnlocked = computed(() => this.progress.unlockedCharacterIds().length);
  private readonly characterNames = new Map(listCharacters().map((character) => [character.id, character.name]));

  ngOnInit(): void {
    void this.auth.refresh().then(() => {
      if (!this.auth.isAuthenticated()) {
        return;
      }
      this.matchService
        .matches()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (response) => this.history.set(response.matches),
          error: () => this.historyError.set(true),
        });
    });
  }

  protected characterName(characterId: string | null): string {
    if (!characterId) {
      return '—';
    }
    return this.characterNames.get(characterId) ?? characterId;
  }

  protected resultLabel(result: MatchResultDto): string {
    return MATCH_RESULT_LABELS[result];
  }

  protected formatDate(iso: string): string {
    return formatDateText(iso);
  }
}
