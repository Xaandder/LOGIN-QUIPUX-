import { timingSafeEqual } from 'node:crypto';
import type { RoomMode, RoomView, Seat } from '@obp/shared';
import { createRoomCode } from './ids.js';
import type { MemberRecord, RoomRecord } from './types.js';

export const HOST_SEAT: Seat = 0;
export const GUEST_SEAT: Seat = 1;

export function membersOf(room: RoomRecord): MemberRecord[] {
  return room.members.filter((member): member is MemberRecord => member !== null);
}

export function findMemberBySocket(room: RoomRecord, socketId: string): MemberRecord | undefined {
  return membersOf(room).find((member) => member.socketId === socketId);
}

export function findMemberByToken(room: RoomRecord, token: string): MemberRecord | undefined {
  return membersOf(room).find((member) => safeEqual(member.token, token));
}

export function findMemberByUser(room: RoomRecord, userId: string): MemberRecord | undefined {
  return membersOf(room).find((member) => member.userId === userId);
}

export function clearGrace(member: MemberRecord): void {
  if (member.graceTimer !== null) {
    clearTimeout(member.graceTimer);
    member.graceTimer = null;
  }
}

/** Comparación en tiempo constante para tokens. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Vista de una sala para un asiento concreto. No incluye tokens ni datos del rival ocultos. */
export function toRoomView(room: RoomRecord, mySeat: Seat): RoomView {
  return {
    code: room.code,
    mode: room.mode,
    status: room.status,
    hostSeat: HOST_SEAT,
    mySeat,
    players: membersOf(room).map((member) => ({
      seat: member.seat,
      name: member.name,
      characterId: member.characterId,
      ready: member.ready,
      connected: member.connected,
    })),
  };
}

/** Almacén en memoria de salas. Un usuario online solo puede estar en una sala. */
export class RoomStore {
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly userRooms = new Map<string, string>();

  create(mode: RoomMode): RoomRecord {
    let code = createRoomCode();
    while (this.rooms.has(code)) {
      code = createRoomCode();
    }
    const room: RoomRecord = { code, mode, status: 'waiting', members: [null, null], battle: null };
    this.rooms.set(code, room);
    return room;
  }

  get(code: string): RoomRecord | undefined {
    return this.rooms.get(code);
  }

  all(): RoomRecord[] {
    return [...this.rooms.values()];
  }

  roomOfUser(userId: string): RoomRecord | undefined {
    const code = this.userRooms.get(userId);
    return code === undefined ? undefined : this.rooms.get(code);
  }

  bindUser(userId: string, code: string): void {
    this.userRooms.set(userId, code);
  }

  unbindUser(userId: string, code: string): void {
    if (this.userRooms.get(userId) === code) {
      this.userRooms.delete(userId);
    }
  }

  delete(room: RoomRecord): void {
    for (const member of membersOf(room)) {
      clearGrace(member);
      if (member.userId) {
        this.unbindUser(member.userId, room.code);
      }
    }
    this.rooms.delete(room.code);
  }
}
