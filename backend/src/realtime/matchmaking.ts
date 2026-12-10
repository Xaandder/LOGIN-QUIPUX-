export interface QueueEntry {
  userId: string;
  socketId: string;
  characterId: string;
}

/** Cola FIFO de emparejamiento online. Un mismo userId nunca aparece dos veces. */
export class MatchmakingQueue {
  private readonly entries: QueueEntry[] = [];

  get size(): number {
    return this.entries.length;
  }

  findByUser(userId: string): QueueEntry | undefined {
    return this.entries.find((entry) => entry.userId === userId);
  }

  findBySocket(socketId: string): QueueEntry | undefined {
    return this.entries.find((entry) => entry.socketId === socketId);
  }

  push(entry: QueueEntry): void {
    if (this.findByUser(entry.userId)) {
      throw new Error('El usuario ya está en la cola de emparejamiento.');
    }
    this.entries.push(entry);
  }

  /** Saca al jugador que lleva más tiempo esperando. */
  shift(): QueueEntry | undefined {
    return this.entries.shift();
  }

  removeSocket(socketId: string): void {
    const index = this.entries.findIndex((entry) => entry.socketId === socketId);
    if (index >= 0) {
      this.entries.splice(index, 1);
    }
  }
}
