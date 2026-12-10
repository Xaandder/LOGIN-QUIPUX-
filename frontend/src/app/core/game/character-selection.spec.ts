import { PROGRESSION } from '@obp/shared';
import { defaultSelection, isCharacterSelectable } from './character-selection';

describe('character-selection', () => {
  it('solo permite elegir personajes desbloqueados', () => {
    expect(isCharacterSelectable('monkey-d-luffy', [...PROGRESSION.initialCharacterIds])).toBe(true);
    expect(isCharacterSelectable('kaido', [...PROGRESSION.initialCharacterIds])).toBe(false);
    expect(isCharacterSelectable('kaido', [])).toBe(false);
  });

  it('usa la posición indicada cuando existe', () => {
    expect(defaultSelection(['a', 'b', 'c'], 1)).toBe('b');
    expect(defaultSelection(['a', 'b', 'c'])).toBe('a');
  });

  it('cae al primer personaje disponible o a null', () => {
    expect(defaultSelection(['a'], 3)).toBe('a');
    expect(defaultSelection([], 0)).toBeNull();
  });
});
