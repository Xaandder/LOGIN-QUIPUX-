import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  isRoomCode,
  listCharacters,
  getCharacter,
  type BattleAction,
  type CharacterDefinition,
  type RoomMode,
  type RoomPlayerView,
} from '@obp/shared';
import { AuthService } from '../../../core/auth/auth.service';
import { battleSprite } from '../../../core/game/character-art';
import { gameErrorMessage } from '../../../core/game/game-labels';
import { GameSocketService } from '../../../core/realtime/game-socket.service';
import { BattleArena } from '../../../shared/components/battle-arena/battle-arena';
import { CharacterCard } from '../../../shared/components/character-card/character-card';

type EntryTab = 'matchmaking' | 'create' | 'join';

const PLAYER_NAME_KEY = 'obp.playerName';

const CLOSED_REASON_LABELS: Readonly<Record<string, string>> = {
  host_left: 'El anfitrión cerró la sala.',
  host_disconnected: 'El anfitrión se desconectó y la sala se cerró.',
  room_expired: 'La sala caducó por inactividad.',
};

function storedPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function savePlayerName(name: string): void {
  try {
    localStorage.setItem(PLAYER_NAME_KEY, name);
  } catch {
    // Sin almacenamiento el nombre solo dura la sesión actual.
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Se intenta el método clásico.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

/** Vestíbulo y combate de Wi-Fi u online. La misma pantalla sirve para ambos modos. */
@Component({
  selector: 'app-remote-room',
  imports: [RouterLink, BattleArena, CharacterCard],
  templateUrl: './remote-room.html',
  styleUrl: './remote-room.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RemoteRoom implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly socket = inject(GameSocketService);

  protected readonly mode: RoomMode = this.route.snapshot.data['mode'] === 'online' ? 'online' : 'wifi';
  protected readonly isOnline = this.mode === 'online';

  protected readonly room = this.socket.room;
  protected readonly battle = this.socket.battle;
  protected readonly connected = this.socket.connected;
  protected readonly matchmaking = this.socket.matchmaking;
  protected readonly socketError = this.socket.error;
  protected readonly closed = this.socket.closed;

  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly actionBusy = signal(false);
  protected readonly entryTab = signal<EntryTab>(this.isOnline ? 'matchmaking' : 'create');
  protected readonly selectedCharacterId = signal<string | null>(null);
  protected readonly playerName = signal(storedPlayerName());
  protected readonly roomCode = signal('');
  protected readonly localError = signal<string | null>(null);
  protected readonly connectionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected readonly characters = listCharacters();
  protected readonly availableCharacters = computed(() => {
    if (!this.isOnline) {
      return this.characters;
    }
    const unlocked = this.auth.me()?.unlockedCharacterIds ?? [];
    return this.characters.filter((character) => unlocked.includes(character.id));
  });

  protected readonly myPlayer = computed<RoomPlayerView | null>(() => {
    const room = this.room();
    return room?.players.find((player) => player.seat === room.mySeat) ?? null;
  });
  protected readonly rivalPlayer = computed<RoomPlayerView | null>(() => {
    const room = this.room();
    return room?.players.find((player) => player.seat !== room.mySeat) ?? null;
  });
  protected readonly myCharacter = computed(() => {
    const id = this.myPlayer()?.characterId;
    return id ? (getCharacter(id) ?? null) : null;
  });
  protected readonly rivalCharacter = computed(() => {
    const id = this.rivalPlayer()?.characterId;
    return id ? (getCharacter(id) ?? null) : null;
  });
  protected readonly isHost = computed(() => this.room()?.mySeat === 0);
  protected readonly isReady = computed(() => this.myPlayer()?.ready === true);
  protected readonly roomFull = computed(() => (this.room()?.players.length ?? 0) === 2);
  protected readonly canReady = computed(() => this.room()?.status === 'selecting' && this.roomFull());
  protected readonly allReady = computed(() => {
    const room = this.room();
    if (!room || room.status !== 'selecting' || room.players.length !== 2) {
      return false;
    }
    return room.players.every((player) => player.ready && player.connected);
  });
  protected readonly canStart = computed(() => this.isHost() && this.allReady());
  protected readonly mySeat = computed(() => this.battle()?.mySeat ?? this.room()?.mySeat ?? 0);
  protected readonly seatNames = computed<readonly [string, string]>(() => {
    const room = this.room();
    const names: [string, string] = ['Jugador 1', 'Jugador 2'];
    for (const player of room?.players ?? []) {
      names[player.seat] = player.name;
    }
    return names;
  });
  protected readonly stageKey = computed(() => this.room()?.code ?? 'sala');
  protected readonly legalActions = computed(() => this.battle()?.legalActions ?? []);
  protected readonly canAct = computed(() => {
    const snapshot = this.battle();
    return snapshot?.yourTurn === true && snapshot.battle.status === 'active';
  });
  protected readonly closedMessage = computed(() => {
    const reason = this.closed();
    return reason ? (CLOSED_REASON_LABELS[reason] ?? 'La sala se cerró.') : null;
  });
  protected readonly serverError = computed(() => {
    const error = this.socketError();
    return error ? gameErrorMessage(error) : null;
  });

  constructor() {
    effect(() => {
      // Cada estado nuevo de combate termina la acción anterior, aunque el ack llegue después.
      this.battle();
      untracked(() => this.actionBusy.set(false));
    });
  }

  async ngOnInit(): Promise<void> {
    await this.auth.refresh();
    if (this.isOnline && !this.auth.isAuthenticated()) {
      await this.router.navigateByUrl('/login');
      return;
    }
    this.syncSelection();
    try {
      await this.socket.connect(this.mode);
    } catch (error) {
      this.connectionError.set(
        error instanceof Error && error.message === 'AUTH_REQUIRED'
          ? 'Inicia sesión para jugar online.'
          : 'No se pudo conectar con el servidor. Comprueba que el backend está encendido y vuelve a intentarlo.',
      );
    } finally {
      this.loading.set(false);
    }
  }

  ngOnDestroy(): void {
    void this.cleanup();
  }

  protected setTab(tab: EntryTab): void {
    this.entryTab.set(tab);
    this.localError.set(null);
  }

  protected setPlayerName(event: Event): void {
    this.playerName.set((event.target as HTMLInputElement).value);
  }

  protected setRoomCode(event: Event): void {
    this.roomCode.set((event.target as HTMLInputElement).value.toUpperCase().replace(/\s/g, ''));
  }

  protected selectCharacter(characterId: string): void {
    if (!this.availableCharacters().some((character) => character.id === characterId)) {
      return;
    }
    this.selectedCharacterId.set(characterId);
    this.localError.set(null);
    if (this.room() && (this.room()?.status === 'waiting' || this.room()?.status === 'selecting')) {
      void this.changeRoomCharacter(characterId);
    }
  }

  protected isSelected(characterId: string): boolean {
    const room = this.room();
    if (room) {
      return this.myPlayer()?.characterId === characterId;
    }
    return this.selectedCharacterId() === characterId;
  }

  protected playerAt(seat: 0 | 1): RoomPlayerView | null {
    return this.room()?.players.find((player) => player.seat === seat) ?? null;
  }

  protected characterOf(player: RoomPlayerView | null): CharacterDefinition | null {
    return player?.characterId ? (getCharacter(player.characterId) ?? null) : null;
  }

  protected spriteOf(character: CharacterDefinition): string {
    return battleSprite(character.id);
  }

  protected async retryConnection(): Promise<void> {
    this.connectionError.set(null);
    this.loading.set(true);
    try {
      await this.socket.connect(this.mode);
    } catch {
      this.connectionError.set('No se pudo conectar con el servidor. Comprueba que el backend está encendido.');
    } finally {
      this.loading.set(false);
    }
  }

  protected async createRoom(): Promise<void> {
    const characterId = this.selectedCharacterId();
    if (!characterId) {
      this.localError.set('Elige un personaje antes de crear la sala.');
      return;
    }
    const name = this.submitName();
    this.submitting.set(true);
    this.localError.set(null);
    this.notice.set(null);
    const response = await this.socket.createRoom({
      mode: this.mode,
      characterId,
      ...(name ? { name } : {}),
    });
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected async joinRoom(): Promise<void> {
    const code = this.roomCode().trim();
    if (!isRoomCode(code)) {
      this.localError.set('El código debe tener 6 caracteres: letras mayúsculas o números.');
      return;
    }
    const characterId = this.selectedCharacterId();
    if (!characterId) {
      this.localError.set('Elige un personaje antes de unirte.');
      return;
    }
    const name = this.submitName();
    this.submitting.set(true);
    this.localError.set(null);
    this.notice.set(null);
    const response = await this.socket.joinRoom({
      code,
      characterId,
      ...(name ? { name } : {}),
    });
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected async findMatch(): Promise<void> {
    const characterId = this.selectedCharacterId();
    if (!characterId) {
      this.localError.set('Elige un personaje antes de buscar partida.');
      return;
    }
    this.submitting.set(true);
    this.localError.set(null);
    this.notice.set(null);
    const response = await this.socket.joinMatchmaking(characterId);
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected async cancelSearch(): Promise<void> {
    this.submitting.set(true);
    const response = await this.socket.cancelMatchmaking();
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected async toggleReady(): Promise<void> {
    this.submitting.set(true);
    const response = await this.socket.setReady(!this.isReady());
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected async startBattle(): Promise<void> {
    this.submitting.set(true);
    this.localError.set(null);
    const response = await this.socket.startBattle();
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  protected chooseAction(action: BattleAction): void {
    if (!this.canAct() || this.actionBusy()) {
      return;
    }
    this.actionBusy.set(true);
    this.localError.set(null);
    void this.socket.sendAction(action).then((response) => {
      if (!response.ok) {
        this.actionBusy.set(false);
        this.localError.set(gameErrorMessage(response.error));
      }
    });
  }

  protected async surrender(): Promise<void> {
    if (!window.confirm('¿Seguro que quieres rendirte? El rival ganará la partida.')) {
      return;
    }
    await this.leaveRoom('Te has rendido. La partida ha terminado.');
  }

  protected async leaveRoom(message = 'Has salido de la sala.'): Promise<void> {
    this.submitting.set(true);
    await this.socket.leaveRoom();
    this.submitting.set(false);
    this.actionBusy.set(false);
    this.roomCode.set('');
    this.notice.set(message);
    this.syncSelection();
    if (this.isOnline) {
      void this.auth.refresh();
    }
  }

  protected finishBattle(): void {
    void this.leaveRoom('Combate terminado. Puedes crear otra sala o buscar una nueva partida.');
  }

  protected async copyCode(): Promise<void> {
    const code = this.room()?.code;
    if (!code) {
      return;
    }
    const copied = await copyText(code);
    this.copied.set(copied);
    if (!copied) {
      this.localError.set('No se pudo copiar el código. Escríbelo manualmente.');
    }
    setTimeout(() => this.copied.set(false), 2_000);
  }

  protected dismissErrors(): void {
    this.localError.set(null);
    this.socket.dismissError();
    this.socket.dismissClosed();
  }

  private submitName(): string {
    if (this.isOnline) {
      const displayName = this.auth.me()?.user.displayName ?? '';
      return displayName.slice(0, 24);
    }
    const name = this.playerName().trim().slice(0, 24);
    if (name) {
      savePlayerName(name);
    }
    return name;
  }

  private async changeRoomCharacter(characterId: string): Promise<void> {
    this.submitting.set(true);
    this.localError.set(null);
    const response = await this.socket.selectCharacter(characterId);
    this.submitting.set(false);
    if (!response.ok) {
      this.localError.set(gameErrorMessage(response.error));
    }
  }

  private syncSelection(): void {
    const available = this.availableCharacters();
    const current = this.selectedCharacterId();
    if (!current || !available.some((character) => character.id === current)) {
      this.selectedCharacterId.set(available[0]?.id ?? null);
    }
  }

  private async cleanup(): Promise<void> {
    if (this.matchmaking() === 'searching') {
      await this.socket.cancelMatchmaking();
    }
    if (this.room()) {
      await this.socket.leaveRoom();
    }
    this.socket.disconnect();
  }
}
