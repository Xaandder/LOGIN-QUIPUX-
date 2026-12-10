/**
 * Constantes de equilibrio del motor de combate. Cambiar aquí afecta a
 * todos los modos de juego (local, Wi-Fi y online).
 */
export const BALANCE = {
  maxEnergy: 100,
  startingEnergy: 30,
  passiveEnergyRegen: 5,
  basicAttackEnergyGain: 10,
  ultimateEnergyCost: 100,
  maxTurns: 60,
  maxActiveStatuses: 3,
  damageRandomMin: 0.9,
  damageRandomMax: 1.1,
  defenseConstant: 120,
  maxEvasionFromSpeed: 0.25,
  speedEvasionDivisor: 400,
  observationEvasion: 0.15,
  paralysisFailChance: 0.25,
  paralysisSpeedFactor: 0.5,
  statusStatFactor: 0.7,
  armamentAttackFactor: 1.15,
  logiaPhysicalFactor: 0.5,
  zoanSpeedFactor: 1.1,
  conquerorStunChance: 0.25,
  stunImmuneTurns: 2,
} as const;
