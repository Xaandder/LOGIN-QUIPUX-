import { TestBed } from '@angular/core/testing';
import { getCharacter, type CharacterDefinition } from '@obp/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CharacterCard } from './character-card';

function luffy(): CharacterDefinition {
  const character = getCharacter('monkey-d-luffy');
  if (!character) {
    throw new Error('Falta el personaje de prueba monkey-d-luffy en el catálogo');
  }
  return character;
}

describe('CharacterCard', () => {
  beforeEach(() => TestBed.resetTestingModule());

  function create(inputs: { locked?: boolean; requiredWins?: number; disabled?: boolean } = {}) {
    const fixture = TestBed.createComponent(CharacterCard);
    fixture.componentRef.setInput('character', luffy());
    if (inputs.locked !== undefined) {
      fixture.componentRef.setInput('locked', inputs.locked);
    }
    if (inputs.requiredWins !== undefined) {
      fixture.componentRef.setInput('requiredWins', inputs.requiredWins);
    }
    if (inputs.disabled !== undefined) {
      fixture.componentRef.setInput('disabled', inputs.disabled);
    }
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button');
    if (!button) {
      throw new Error('La tarjeta debe renderizar un botón');
    }
    return { fixture, button };
  }

  it('emite chosen con el personaje al pulsar la tarjeta', () => {
    const { fixture, button } = create();
    const chosen = vi.fn();
    fixture.componentInstance.chosen.subscribe(chosen);

    button.click();

    expect(chosen).toHaveBeenCalledTimes(1);
    expect(chosen).toHaveBeenCalledWith(expect.objectContaining({ id: 'monkey-d-luffy' }));
  });

  it('no emite chosen cuando la tarjeta está deshabilitada', () => {
    const { fixture, button } = create({ disabled: true });
    const chosen = vi.fn();
    fixture.componentInstance.chosen.subscribe(chosen);

    expect(button.disabled).toBe(true);
    button.click();

    expect(chosen).not.toHaveBeenCalled();
  });

  it('muestra las victorias necesarias cuando el personaje está bloqueado', () => {
    const { fixture } = create({ locked: true, requiredWins: 3 });
    const state = (fixture.nativeElement as HTMLElement).querySelector('.char-card__state')?.textContent ?? '';

    expect(state.replace(/\s+/g, ' ').trim()).toBe('3 victorias para desbloquear');
  });

  it('marca el estado como desbloqueado cuando no está bloqueado', () => {
    const { fixture } = create({ locked: false });
    const state = (fixture.nativeElement as HTMLElement).querySelector('.char-card__state')?.textContent ?? '';

    expect(state.trim()).toBe('Disponible');
  });
});
