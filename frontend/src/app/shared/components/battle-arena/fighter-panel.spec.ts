import { TestBed } from '@angular/core/testing';
import {
  createBattle,
  getCharacter,
  toPublicState,
  type FighterState,
  type Seat,
} from '@obp/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { FighterPanel, type FighterView } from './fighter-panel';

function baseFighter(seat: Seat): FighterState {
  const battle = toPublicState(
    createBattle(
      [
        { playerId: 'p1', characterId: 'monkey-d-luffy' },
        { playerId: 'p2', characterId: 'roronoa-zoro' },
      ],
      12345,
    ),
  );
  return battle.fighters[seat];
}

function viewOf(fighter: FighterState, overrides: Partial<FighterView> = {}): FighterView {
  return {
    seat: fighter.seat,
    fighter,
    label: 'Ana',
    name: getCharacter(fighter.characterId)?.name ?? fighter.characterId,
    image: '',
    primary: '#f5b82e',
    secondary: '#e8edf7',
    active: false,
    isViewer: true,
    ...overrides,
  };
}

function meters(element: HTMLElement): HTMLElement[] {
  return Array.from(element.querySelectorAll<HTMLElement>('[role="meter"]'));
}

describe('FighterPanel', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function create(view: FighterView) {
    const fixture = TestBed.createComponent(FighterPanel);
    fixture.componentRef.setInput('view', view);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra el nombre, los PS y la energía del combatiente', () => {
    const fighter = { ...baseFighter(0), hp: 90, energy: 40 };
    const fixture = create(viewOf(fighter));
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain(getCharacter('monkey-d-luffy')?.name ?? '');
    expect(text).toContain(`PS 90 / ${fighter.maxHp}`);
    expect(text).toContain(`Energía 40 / ${fighter.maxEnergy}`);
  });

  it('expone las barras de vida y energía como role="meter" con sus valores', () => {
    const fighter = { ...baseFighter(0), hp: 90, energy: 40 };
    const fixture = create(viewOf(fighter));
    const [hp, energy] = meters(fixture.nativeElement as HTMLElement);

    expect(meters(fixture.nativeElement as HTMLElement)).toHaveLength(2);
    expect(hp.getAttribute('aria-valuenow')).toBe('90');
    expect(hp.getAttribute('aria-valuemin')).toBe('0');
    expect(hp.getAttribute('aria-valuemax')).toBe(String(fighter.maxHp));
    expect(energy.getAttribute('aria-valuenow')).toBe('40');
    expect(energy.getAttribute('aria-valuemin')).toBe('0');
    expect(energy.getAttribute('aria-valuemax')).toBe(String(fighter.maxEnergy));
  });

  it('calcula el ancho de la barra de vida a partir del porcentaje', () => {
    const fighter = { ...baseFighter(0), hp: 65, maxHp: 130 };
    const fixture = create(viewOf(fighter));
    const fill = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.meter__fill--hp');

    expect(fill?.style.width).toBe('50%');
  });

  it('marca el turno solo cuando el combatiente está activo', () => {
    const fighter = baseFighter(0);
    const idle = create(viewOf(fighter, { active: false }));
    expect((idle.nativeElement as HTMLElement).textContent).not.toContain('Turno');
    idle.destroy();

    const active = create(viewOf(fighter, { active: true }));
    expect((active.nativeElement as HTMLElement).textContent).toContain('Turno');
  });

  it('muestra "Sin estados" cuando no hay estados alterados', () => {
    const fixture = create(viewOf({ ...baseFighter(0), statuses: [] }));

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sin estados');
  });
});
