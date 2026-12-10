---
name: Angular Development
description: "Buenas prácticas de Angular para One Piece: Battle Arena (componentes standalone, rutas, servicios, signals, estado y organización). Cárgala antes de crear o modificar código del frontend."
---

# Angular development

Usa esta skill para cualquier cambio en `frontend/`. Sigue estas reglas salvo que el orquestador indique lo contrario.

## Stack del proyecto

- Angular 22 con componentes **standalone**. No declares `standalone: true`: es el valor por defecto. No crees NgModules.
- Plantillas HTML y estilos CSS en archivos separados (`templateUrl`, `styleUrl`). **Nunca SCSS**.
- `package.json` no incluye `zone.js`. Reacciona a cambios de estado con **signals**, no confíes en la detección de cambios de zone.
- Pruebas con Vitest mediante `ng test` (ver `testing-quality`).
- Compila con `npm run build` dentro de `frontend/`.

## Estructura de carpetas

```text
frontend/src/app/
├── app.ts, app.html, app.css     Shell raíz (cabecera + router-outlet)
├── app.config.ts                 Providers globales (router, HttpClient)
├── app.routes.ts                 Tabla de rutas
├── core/
│   ├── api/                      Servicios HTTP, un archivo por recurso
│   └── realtime/                 Cliente Socket.IO (propiedad de multiplayer-engineer)
├── shared/components/            Componentes presentacionales reutilizables
└── pages/<pantalla>/             Una carpeta por pantalla enrutada
```

Crea `features/<dominio>/` (por ejemplo `features/battle/`) solo cuando el dominio exista y tenga más de una pantalla o servicio. No crees carpetas vacías.

## Nombres de archivos y clases

Guía de estilo 2025 de Angular: el tipo no va en el nombre del archivo.

| Elemento | Archivo | Clase | Selector |
| -------- | ------- | ----- | -------- |
| Componente | `home.ts`, `home.html`, `home.css` | `Home` | `app-home` |
| Servicio | `health.service.ts` | `HealthService` | — |
| Interfaz de API | `health.service.ts` (junto al servicio) o `core/api/models.ts` | `HealthResponse` | — |

Un concepto por archivo. Los nombres de archivos van en minúsculas y en kebab-case.

## Componentes

```ts
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-hp-bar',
  templateUrl: './hp-bar.html',
  styleUrl: './hp-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HpBar {
  readonly current = input.required<number>();
  readonly max = input.required<number>();
  readonly percent = computed(() => Math.max(0, Math.round((this.current() / this.max()) * 100)));
}
```

- Usa `input()`, `input.required()`, `output()` y `model()` en lugar de `@Input()` y `@Output()`.
- Usa `inject()` en lugar de inyección por constructor.
- Declara en `imports` solo lo que la plantilla usa.
- Usa `ChangeDetectionStrategy.OnPush` en componentes que muestran estado.
- Las plantillas solo muestran datos. Mueve cálculos a `computed()` o al servicio.
- Control de flujo nuevo: `@if`, `@for (item of items; track item.id)`, `@switch`. No uses `*ngIf` ni `*ngFor`.

## Estado

- **Estado local** de un componente: `signal()`, con `computed()` para valores derivados.
- **Estado compartido** entre componentes: servicio `providedIn: 'root'` con el estado privado y expuesto como solo lectura:

```ts
@Injectable({ providedIn: 'root' })
export class SessionState {
  private readonly currentUser = signal<User | null>(null);
  readonly user = this.currentUser.asReadonly();

  setUser(user: User | null): void {
    this.currentUser.set(user);
  }
}
```

- Actualiza objetos y listas creando una copia nueva (`update(list => [...list, item])`). No mutes el valor de un signal.
- `effect()` solo para efectos secundarios (logs, sincronizar con `localStorage`). No lo uses para copiar estado entre signals; usa `computed()`.
- Para convertir un Observable en signal usa `toSignal()` de `@angular/core/rxjs-interop`.
- Si te suscribes manualmente, cancela la suscripción con `takeUntilDestroyed()`.

## Servicios y HTTP

- Servicios con `@Injectable({ providedIn: 'root' })` y `inject(HttpClient)`. `provideHttpClient()` ya está en `app.config.ts`.
- Define interfaces para cada respuesta. Nunca uses `any`; si el tipo es desconocido, usa `unknown` y valídalo.
- Construye las URLs con `environment.apiUrl`. Nunca escribas hosts ni puertos en componentes.
- Los servicios no manipulan el DOM ni conocen plantillas.

## Rutas

- Todas las rutas están en `app.routes.ts`. Una pantalla = una ruta.
- Carga perezosa para pantallas nuevas:

```ts
{ path: 'battle', loadComponent: () => import('./pages/battle/battle').then((m) => m.Battle) }
```

- Las rutas con parámetros usan `input()` con `withComponentInputBinding()` si se activa en `provideRouter`. No lo actives sin motivo.
- Los guards de autenticación pertenecen a `authentication-security`. No los añadas antes de que exista autenticación.
- Ruta comodín: `{ path: '**', redirectTo: '' }` ya existe. No la elimines.

## Estilos

- CSS puro por componente. Variables globales (colores, espaciados) en `styles.css` dentro de `:root`.
- No uses `::ng-deep` ni selectores globales desde componentes. Si necesitas estilos globales, ponlos en `styles.css`.
- Layout con Flexbox y Grid. Tipografías con `clamp()` para escalado responsive.
- Animaciones con transiciones y `@keyframes`. Respeta `@media (prefers-reduced-motion: reduce)`.

## Comprobaciones antes de informar

1. `npm run build` en `frontend/`, sin errores ni advertencias nuevas.
2. `npm test -- --watch=false` en `frontend/`, todas las pruebas en verde.
3. Búsqueda de restos: `console.log`, `any`, `*ngIf`, `*ngFor`, archivos `.scss`.

## Errores frecuentes

- **NG8001 "is not a known element"**: falta añadir el componente o directiva a `imports`.
- **Estado que no se actualiza**: mutaste un objeto en lugar de crear uno nuevo, o leíste un signal fuera de un contexto reactivo.
- **Suscripciones que quedan vivas**: usa `toSignal()` o `takeUntilDestroyed()`.
- **URL rota en producción**: revisa `environment.ts` y `apiUrl`.
