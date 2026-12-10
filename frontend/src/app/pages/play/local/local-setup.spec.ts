import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalBattleService } from '../../../core/game/local-battle.service';
import { LocalProgressService } from '../../../core/progress/local-progress.service';
import { LocalSetup } from './local-setup';

const INITIAL_CHARACTERS = ['monkey-d-luffy', 'roronoa-zoro', 'sanji', 'nami'];

/** Progreso falso: solo expone las señales que usa la pantalla, sin tocar localStorage. */
function progressWith(unlocked: string[]) {
  return {
    unlockedCharacterIds: signal(unlocked),
    wins: signal(0),
  };
}

function buttonWithText(root: HTMLElement, text: string): HTMLButtonElement {
  const found = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((button) =>
    (button.textContent ?? '').includes(text),
  );
  if (!found) {
    throw new Error(`No se encuentra el botón "${text}"`);
  }
  return found;
}

describe('LocalSetup', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });
  afterEach(() => vi.restoreAllMocks());

  async function create(unlocked: string[] = INITIAL_CHARACTERS) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: LocalProgressService, useValue: progressWith(unlocked) }],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LocalSetup);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return { fixture, root, navigate, battle: TestBed.inject(LocalBattleService) };
  }

  it('no deja empezar sin ningún personaje disponible', async () => {
    const { fixture, root, navigate, battle } = await create([]);

    const start = buttonWithText(root, 'Comenzar combate contra CPU');
    expect(start.disabled).toBe(true);
    start.click();
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalled();
    expect(battle.state()).toBeNull();
  });

  it('la CPU elige un rival distinto cuando hay más de un personaje', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { fixture, root, battle } = await create();

    expect(root.textContent).toContain('CPU');
    buttonWithText(root, 'Comenzar combate contra CPU').click();
    fixture.detectChanges();

    const state = battle.state();
    expect(state?.fighters[0].characterId).toBe('monkey-d-luffy');
    expect(state?.fighters[1].characterId).toBe('roronoa-zoro');
    expect(battle.names()).toEqual(['Pirata', 'CPU']);
  });

  it('permite elegir dificultad y la aplica al combate', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { fixture, root, battle } = await create();

    buttonWithText(root, 'Difícil').click();
    fixture.detectChanges();
    buttonWithText(root, 'Comenzar combate contra CPU').click();
    fixture.detectChanges();

    expect(battle.difficulty()).toBe('hard');
    expect(battle.state()).not.toBeNull();
  });

  it('permite elegir un escenario y lo aplica al combate', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { fixture, root, battle } = await create();

    buttonWithText(root, 'Marineford').click();
    fixture.detectChanges();
    buttonWithText(root, 'Comenzar combate contra CPU').click();
    fixture.detectChanges();

    expect(battle.stage()).toBe('marineford');
  });

  it('empieza el combate y navega a /play/local/battle', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { fixture, root, navigate, battle } = await create();

    buttonWithText(root, 'Comenzar combate contra CPU').click();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/play/local/battle');
    expect(battle.state()).not.toBeNull();
    expect(battle.state()?.fighters.map((fighter) => fighter.characterId)).toEqual([
      'monkey-d-luffy',
      'roronoa-zoro',
    ]);
  });
});
