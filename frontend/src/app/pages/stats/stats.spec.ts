import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import type { MeResponse } from '@obp/shared';
import { EMPTY } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { MeService } from '../../core/api/me.service';
import { LocalProgressService, type LocalMatchRecord } from '../../core/progress/local-progress.service';
import { Stats } from './stats';

const MATCHES: LocalMatchRecord[] = [
  {
    battleId: 'batalla-1',
    outcome: 'win',
    characterId: 'monkey-d-luffy',
    opponentCharacterId: 'kaido',
    recordedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    battleId: 'batalla-2',
    outcome: 'loss',
    characterId: 'roronoa-zoro',
    opponentCharacterId: 'sanji',
    recordedAt: '2026-01-02T00:00:00.000Z',
  },
];

/** Vista sin sesión: solo se consulta el progreso del navegador. */
function createStats() {
  const progress = {
    wins: signal(1),
    losses: signal(1),
    draws: signal(1),
    matchesPlayed: signal(3),
    matches: signal<LocalMatchRecord[]>(MATCHES),
    unlockedCharacterIds: signal(['monkey-d-luffy', 'roronoa-zoro']),
  };
  TestBed.configureTestingModule({
    imports: [Stats],
    providers: [
      provideRouter([]),
      {
        provide: AuthService,
        useValue: {
          me: signal<MeResponse | null>(null),
          isAuthenticated: signal(false),
          refresh: () => Promise.resolve(),
        },
      },
      { provide: MeService, useValue: { matches: () => EMPTY } },
      { provide: LocalProgressService, useValue: progress },
    ],
  });
  const fixture = TestBed.createComponent(Stats);
  fixture.detectChanges();
  return fixture;
}

describe('Stats sin sesión', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('muestra los contadores del progreso local desde la perspectiva del Jugador 1', () => {
    const fixture = createStats();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Progreso local (Jugador 1)');
    const labels = Array.from(root.querySelectorAll('dt')).map((term) => term.textContent?.trim());
    const values = Array.from(root.querySelectorAll('dd')).map((value) => value.textContent?.trim());
    expect(labels).toEqual(['Victorias', 'Derrotas', 'Empates', 'Partidas', 'Personajes desbloqueados']);
    expect(values).toEqual(['1', '1', '1', '3', '2']);
  });

  it('lista el historial local en orden inverso con el resultado y ambos personajes', () => {
    const fixture = createStats();
    const root = fixture.nativeElement as HTMLElement;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.history__item'));

    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Derrota');
    expect(items[0]?.textContent).toContain('Roronoa Zoro');
    expect(items[0]?.textContent).toContain('vs Sanji');
    expect(items[1]?.textContent).toContain('Victoria');
    expect(items[1]?.textContent).toContain('Monkey D. Luffy');
    expect(items[1]?.textContent).toContain('vs Kaido');
  });
});
