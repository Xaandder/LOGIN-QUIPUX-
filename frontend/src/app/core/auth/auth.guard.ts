import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Deja pasar solo con sesión iniciada. Si no la hay, guarda la ruta pedida y redirige a /login
 * para volver a ella después del login.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed = await auth.ensureSession();
  if (allowed) {
    return true;
  }
  auth.rememberReturnUrl(state.url);
  return router.createUrlTree(['/login']);
};
