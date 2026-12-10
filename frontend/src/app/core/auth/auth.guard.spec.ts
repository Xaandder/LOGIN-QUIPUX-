import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';

const route = {} as ActivatedRouteSnapshot;
const state = { url: '/profile' } as RouterStateSnapshot;

function configure(hasSession: boolean) {
  const ensureSession = vi.fn().mockResolvedValue(hasSession);
  const rememberReturnUrl = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { ensureSession, rememberReturnUrl } },
    ],
  });
  return { ensureSession, rememberReturnUrl };
}

describe('authGuard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('redirige a /login cuando no hay sesión y guarda la ruta pedida', async () => {
    const { rememberReturnUrl } = configure(false);
    const router = TestBed.inject(Router);

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
    expect(rememberReturnUrl).toHaveBeenCalledWith('/profile');
  });

  it('deja pasar cuando hay sesión y no guarda returnUrl', async () => {
    const { rememberReturnUrl } = configure(true);

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(result).toBe(true);
    expect(rememberReturnUrl).not.toHaveBeenCalled();
  });

  it('comprueba la sesión con AuthService antes de decidir', async () => {
    const { ensureSession } = configure(true);

    await TestBed.runInInjectionContext(() => authGuard(route, state));

    expect(ensureSession).toHaveBeenCalledTimes(1);
  });
});
