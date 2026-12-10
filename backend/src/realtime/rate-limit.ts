export interface RateRule {
  /** Número máximo de intentos dentro de la ventana. */
  max: number;
  windowMs: number;
}

/** Ventana deslizante por clave (socket + acción). Los intentos rechazados no se registran. */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  consume(key: string, rule: RateRule): boolean {
    const current = this.now();
    const recent = (this.hits.get(key) ?? []).filter((time) => current - time < rule.windowMs);
    if (recent.length >= rule.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(current);
    this.hits.set(key, recent);
    return true;
  }

  /** Elimina todos los contadores de un socket (al desconectarse). */
  forget(socketId: string): void {
    const prefix = `${socketId}:`;
    for (const key of this.hits.keys()) {
      if (key.startsWith(prefix)) {
        this.hits.delete(key);
      }
    }
  }
}

/** Límites del servidor. Cualquier intento que los supere responde RATE_LIMITED. */
export const RATE_RULES = {
  roomCreate: { max: 5, windowMs: 10_000 },
  /** Sondeo de códigos de sala: el cupo por socket limita la enumeración. */
  roomJoin: { max: 10, windowMs: 10_000 },
  roomRejoin: { max: 10, windowMs: 10_000 },
  matchmakingJoin: { max: 10, windowMs: 10_000 },
  battleAction: { max: 5, windowMs: 1_000 },
} as const satisfies Record<string, RateRule>;
