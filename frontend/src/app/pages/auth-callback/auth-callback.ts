import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/** Destino del callback de Supabase: canjea el token y vuelve a la pantalla pedida. */
@Component({
  selector: 'app-auth-callback',
  imports: [RouterLink],
  templateUrl: './auth-callback.html',
  styleUrl: './auth-callback.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthCallback implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly state = signal<'loading' | 'error'>('loading');

  ngOnInit(): void {
    void this.finish();
  }

  private async finish(): Promise<void> {
    const signedIn = await this.auth.completeSupabaseLogin();
    if (!signedIn) {
      this.state.set('error');
      await this.router.navigate(['/login'], { queryParams: { error: 'auth_failed' } });
      return;
    }

    const target = this.auth.consumeReturnUrl() ?? '/menu';
    await this.router.navigateByUrl(target, { replaceUrl: true });
  }
}
