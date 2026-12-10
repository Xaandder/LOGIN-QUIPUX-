import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { getRequiredWins, listCharacters } from '@obp/shared';
import { AuthService } from '../../core/auth/auth.service';

/** Perfil del jugador. Protegido por authGuard en la ruta. */
@Component({
  selector: 'app-profile',
  imports: [RouterLink],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal<string | null>(null);
  protected readonly unlocked = computed(() => {
    const me = this.auth.me();
    if (!me) {
      return [];
    }
    return listCharacters().filter((character) => me.unlockedCharacterIds.includes(character.id));
  });
  protected readonly nextUnlocks = computed(() => {
    const me = this.auth.me();
    if (!me) {
      return [];
    }
    return listCharacters()
      .filter((character) => !me.unlockedCharacterIds.includes(character.id))
      .map((character) => ({ character, requiredWins: getRequiredWins(character.id) ?? 0 }))
      .sort((left, right) => left.requiredWins - right.requiredWins)
      .slice(0, 3);
  });

  ngOnInit(): void {
    void this.auth.refresh().then(() => {
      if (!this.auth.isAuthenticated()) {
        void this.router.navigateByUrl('/login');
      }
    });
  }

  protected async logout(): Promise<void> {
    this.loggingOut.set(true);
    this.logoutError.set(null);
    const done = await this.auth.logout();
    this.loggingOut.set(false);
    if (done) {
      await this.router.navigateByUrl('/');
    } else {
      this.logoutError.set('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }
}
