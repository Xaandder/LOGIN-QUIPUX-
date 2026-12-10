import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { Menu } from './pages/menu/menu';

export const routes: Routes = [
  { path: '', component: Menu, title: 'One Piece: Battle Arena' },
  { path: 'menu', redirectTo: '', pathMatch: 'full' },
  {
    path: 'play',
    title: 'Jugar · One Piece: Battle Arena',
    loadComponent: () => import('./pages/play/play').then((module) => module.Play),
  },
  {
    path: 'play/local',
    title: 'Combate local · One Piece: Battle Arena',
    loadComponent: () =>
      import('./pages/play/local/local-setup').then((module) => module.LocalSetup),
  },
  {
    path: 'play/local/battle',
    title: 'Combate local · One Piece: Battle Arena',
    loadComponent: () =>
      import('./pages/play/local/local-battle').then((module) => module.LocalBattle),
  },
  {
    path: 'play/wifi',
    title: 'Combate por Wi-Fi · One Piece: Battle Arena',
    data: { mode: 'wifi' },
    loadComponent: () =>
      import('./pages/play/remote/remote-room').then((module) => module.RemoteRoom),
  },
  {
    path: 'play/online',
    title: 'Combate online · One Piece: Battle Arena',
    data: { mode: 'online' },
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/play/remote/remote-room').then((module) => module.RemoteRoom),
  },
  {
    path: 'characters',
    title: 'Personajes · One Piece: Battle Arena',
    loadComponent: () =>
      import('./pages/characters/characters').then((module) => module.Characters),
  },
  {
    path: 'stats',
    title: 'Estadísticas · One Piece: Battle Arena',
    loadComponent: () => import('./pages/stats/stats').then((module) => module.Stats),
  },
  {
    path: 'settings',
    title: 'Configuración · One Piece: Battle Arena',
    loadComponent: () => import('./pages/settings/settings').then((module) => module.Settings),
  },
  {
    path: 'login',
    title: 'Iniciar sesión · One Piece: Battle Arena',
    loadComponent: () => import('./pages/login/login').then((module) => module.Login),
  },
  {
    path: 'auth/callback',
    title: 'Iniciando sesión · One Piece: Battle Arena',
    loadComponent: () =>
      import('./pages/auth-callback/auth-callback').then((module) => module.AuthCallback),
  },
  {
    path: 'profile',
    title: 'Perfil · One Piece: Battle Arena',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile').then((module) => module.Profile),
  },
  { path: '**', redirectTo: '' },
];
