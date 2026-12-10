import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { AuthCallback } from './auth-callback';

function configure(options: { signedIn: boolean; returnUrl?: string | null }) {
  const auth = {
    completeSupabaseLogin: vi.fn().mockResolvedValue(options.signedIn),
    consumeReturnUrl: vi.fn().mockReturnValue(options.returnUrl ?? null),
  };

  TestBed.configureTestingModule({
    imports: [AuthCallback],
    providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
  });

  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  return { auth, navigate, navigateByUrl };
}

function createCallback(): HTMLElement {
  const fixture = TestBed.createComponent(AuthCallback);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('AuthCallback', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('muestra el panel de carga mientras valida la sesión', () => {
    const { auth } = configure({ signedIn: true, returnUrl: '/profile' });
    auth.completeSupabaseLogin.mockReturnValue(new Promise(() => undefined));

    const root = createCallback();

    expect(root.textContent).toContain('Validando tu sesión de Google');
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('navega al returnUrl guardado cuando el login se completa', async () => {
    const { navigateByUrl } = configure({ signedIn: true, returnUrl: '/stats' });

    createCallback();

    await vi.waitFor(() =>
      expect(navigateByUrl).toHaveBeenCalledWith('/stats', { replaceUrl: true }),
    );
  });

  it('navega a /menu cuando no había returnUrl', async () => {
    const { navigateByUrl } = configure({ signedIn: true, returnUrl: null });

    createCallback();

    await vi.waitFor(() =>
      expect(navigateByUrl).toHaveBeenCalledWith('/menu', { replaceUrl: true }),
    );
  });

  it('vuelve a /login con error cuando no se pudo completar el login', async () => {
    const { navigate, navigateByUrl } = configure({ signedIn: false });

    createCallback();

    await vi.waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { error: 'auth_failed' } }),
    );
    expect(navigateByUrl).not.toHaveBeenCalled();
  });
});
