import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/** Menú principal: estado del servidor, sesión y navegación. */
@Component({
  selector: 'app-menu',
  imports: [RouterLink],
  templateUrl: './menu.html',
  styleUrl: './menu.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal<string | null>(null);

  protected readonly serverChip = computed(() => {
    switch (this.auth.server()) {
      case 'offline':
        return 'Servidor offline';
      case 'online':
        return 'Servidor online';
      default:
        return 'Conectando…';
    }
  });

  ngOnInit(): void {
    void this.auth.refresh();
  }

  protected async logout(): Promise<void> {
    this.loggingOut.set(true);
    this.logoutError.set(null);
    const done = await this.auth.logout();
    this.loggingOut.set(false);
    if (!done) {
      this.logoutError.set('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }
}
