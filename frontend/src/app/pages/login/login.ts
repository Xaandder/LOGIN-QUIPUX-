import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Inicio de sesión con Google. Con Supabase configurado el botón inicia el flujo real;
 * sin configuración se avisa y nunca se simula el acceso.
 */
@Component({
  selector: 'app-login',
  imports: [RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);

  /** Código de error que el backend o el callback añaden al volver (?error=...). */
  protected readonly callbackFailed = this.route.snapshot.queryParamMap.has('error');
  protected readonly loginUrl = this.auth.googleLoginUrl();
  protected readonly signingIn = signal(false);
  protected readonly loginFailed = signal(false);
  /** Ruta interna a la que volver tras el login; la guardó el authGuard. */
  protected readonly returnUrl = this.auth.pendingReturnUrl() ?? '/';
  protected readonly userName = computed(() => this.auth.me()?.user.displayName ?? '');

  ngOnInit(): void {
    void this.auth.refresh();
  }

  protected async login(): Promise<void> {
    this.signingIn.set(true);
    this.loginFailed.set(false);
    const started = await this.auth.loginWithGoogle(this.returnUrl);
    if (!started) {
      this.signingIn.set(false);
      this.loginFailed.set(true);
    }
  }
}
