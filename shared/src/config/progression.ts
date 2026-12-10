/**
 * Configuración de progresión. Modifica estas cifras para cambiar los
 * desbloqueos sin tocar la lógica.
 *
 * Nota: la propuesta original define 5 umbrales (3, 6, 10, 15, 20) y 4 iniciales,
 * lo que deja 9 personajes. Los 8 desbloqueables requeridos necesitan 3 umbrales más.
 * Decisión de producto (6 dic 2026): se mantienen 25, 30 y 40 para cubrir los 12
 * personajes del alcance.
 */
export const PROGRESSION = {
  initialCharacterIds: ['monkey-d-luffy', 'roronoa-zoro', 'sanji', 'nami'],
  unlocks: [
    { characterId: 'trafalgar-law', requiredWins: 3 },
    { characterId: 'portgas-d-ace', requiredWins: 6 },
    { characterId: 'crocodile', requiredWins: 10 },
    { characterId: 'enel', requiredWins: 15 },
    { characterId: 'donquixote-doflamingo', requiredWins: 20 },
    { characterId: 'charlotte-katakuri', requiredWins: 25 },
    { characterId: 'shanks', requiredWins: 30 },
    { characterId: 'kaido', requiredWins: 40 },
  ],
} as const;
