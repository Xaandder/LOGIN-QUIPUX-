import { STAGE_IDS, STAGE_LABELS, pickStage, stageImage } from './battle-stage';

describe('battle-stage', () => {
  it('elige siempre el mismo escenario para la misma clave', () => {
    const first = pickStage('sala-ABC123');
    expect(pickStage('sala-ABC123')).toBe(first);
    expect(pickStage('')).toBe(pickStage(''));
  });

  it('devuelve únicamente escenarios conocidos', () => {
    for (const key of ['a', 'b', 'local-1', 'sala-XYZ789', '']) {
      expect(STAGE_IDS).toContain(pickStage(key));
    }
  });

  it('etiqueta todos los escenarios y genera rutas locales', () => {
    for (const stage of STAGE_IDS) {
      expect(STAGE_LABELS[stage].length).toBeGreaterThan(0);
      expect(stageImage(stage)).toBe(`assets/backgrounds/${stage}.svg`);
    }
  });
});
