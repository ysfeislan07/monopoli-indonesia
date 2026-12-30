import Peer, { type DataConnection } from 'peerjs';
import type {
  GameRulesConfig,
  OnlineAction,
  OnlineFxEvent,
  OnlineLobbyMember,
  OnlineSyncPayload,
  PawnShape,
} from '../types/game';

const ROOM_PREFIX = 'monopoli-id-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const PEER_CONFIG = {
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function roomCodeToPeerId(code: string): string {
  return `${ROOM_PREFIX}${normalizeRoomCode(code)}`;
}

export function getRoomInviteUrl(code: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.searchParams.set('room', normalizeRoomCode(code));
  return url.toString();
}

export function getInitialRoomCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') ?? '');
  } catch {
    return '';
  }
}

export type HostWireMessage =
  | {
      type: 'lobby_state';
      roomCode: string;
      assignedPlayerId: number;
      members: OnlineLobbyMember[];
      rules: GameRulesConfig;
    }
  | { type: 'game_started'; assignedPlayerId: number; state: OnlineSyncPayload }
  | { type: 'state_sync'; state: OnlineSyncPayload }
  | { type: 'fx_event'; fx: OnlineFxEvent }
  | { type: 'room_closed'; reason: string };

export type GuestWireMessage =
  | {
      type: 'join_request';
      name: string;
      color: string;
      colorName: string;
      shape: PawnShape;
    }
  | { type: 'player_action'; action: OnlineAction };

export class OnlineHostSession {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  public readonly roomCode: string;

  constructor(roomCode: string) {
    this.roomCode = normalizeRoomCode(roomCode);
  }

  start(callbacks: {
    onOpen: (roomCode: string) => void;
    onGuestJoin: (
      peerId: string,
      profile: { name: string; color: string; colorName: string; shape: PawnShape }
    ) => void;
    onGuestLeave: (peerId: string) => void;
    onGuestAction: (peerId: string, action: OnlineAction) => void;
    onError: (message: string) => void;
  }): void {
    this.destroy();
    const peer = new Peer(roomCodeToPeerId(this.roomCode), PEER_CONFIG);
    this.peer = peer;

    peer.on('open', () => {
      callbacks.onOpen(this.roomCode);
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        this.connections.set(conn.peer, conn);
      });

      conn.on('data', (raw) => {
        const msg = raw as GuestWireMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'join_request') {
          callbacks.onGuestJoin(conn.peer, {
            name: msg.name,
            color: msg.color,
            colorName: msg.colorName,
            shape: msg.shape,
          });
        } else if (msg.type === 'player_action') {
          callbacks.onGuestAction(conn.peer, msg.action);
        }
      });

      conn.on('close', () => {
        this.connections.delete(conn.peer);
        callbacks.onGuestLeave(conn.peer);
      });

      conn.on('error', () => {
        this.connections.delete(conn.peer);
        callbacks.onGuestLeave(conn.peer);
      });
    });

    peer.on('error', (err) => {
      const msg =
        err.type === 'unavailable-id'
          ? 'Kode room sudah dipakai. Silakan buat kode baru.'
          : err.type === 'network' || err.type === 'server-error'
            ? 'Gagal terhubung ke server sinyal PeerJS. Periksa koneksi internet.'
            : `Koneksi room bermasalah (${err.type || 'error'}).`;
      callbacks.onError(msg);
    });
  }

  sendTo(peerId: string, message: HostWireMessage): void {
    const conn = this.connections.get(peerId);
    if (conn && conn.open) {
      try {
        conn.send(message);
      } catch {
        // ignore transient send error
      }
    }
  }

  broadcast(message: HostWireMessage): void {
    for (const conn of this.connections.values()) {
      if (conn.open) {
        try {
          conn.send(message);
        } catch {
          // ignore transient send error
        }
      }
    }
  }

  kickPeer(peerId: string, reason = 'Dikeluarkan oleh Host'): void {
    const conn = this.connections.get(peerId);
    if (conn) {
      try {
        if (conn.open) {
          conn.send({ type: 'room_closed', reason } satisfies HostWireMessage);
        }
        conn.close();
      } catch {
        // ignore
      }
      this.connections.delete(peerId);
    }
  }

  destroy(): void {
    for (const conn of this.connections.values()) {
      try {
        if (conn.open) {
          conn.send({
            type: 'room_closed',
            reason: 'Host menutup room.',
          } satisfies HostWireMessage);
        }
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}

export class OnlineGuestSession {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;

  connect(
    roomCode: string,
    profile: { name: string; color: string; colorName: string; shape: PawnShape },
    callbacks: {
      onConnected: () => void;
      onMessage: (message: HostWireMessage) => void;
      onDisconnect: (reason: string) => void;
      onError: (message: string) => void;
    }
  ): void {
    this.destroy();
    const targetCode = normalizeRoomCode(roomCode);
    if (targetCode.length < 4) {
      callbacks.onError('Kode room tidak valid.');
      return;
    }

    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(roomCodeToPeerId(targetCode), {
        reliable: true,
      });
      this.conn = conn;

      conn.on('open', () => {
        callbacks.onConnected();
        conn.send({
          type: 'join_request',
          ...profile,
        } satisfies GuestWireMessage);
      });

      conn.on('data', (raw) => {
        const msg = raw as HostWireMessage;
        if (!msg || typeof msg !== 'object') return;
        callbacks.onMessage(msg);
      });

      conn.on('close', () => {
        callbacks.onDisconnect('Koneksi ke Host terputus.');
      });

      conn.on('error', () => {
        callbacks.onError('Gagal berkomunikasi dengan Host room.');
      });
    });

    peer.on('error', (err) => {
      const msg =
        err.type === 'peer-unavailable'
          ? `Room "${targetCode}" tidak ditemukan atau Host belum membuka room.`
          : err.type === 'network' || err.type === 'server-error'
            ? 'Gagal terhubung ke server sinyal PeerJS. Periksa koneksi internet.'
            : `Gagal masuk room (${err.type || 'error'}).`;
      callbacks.onError(msg);
    });
  }

  sendAction(action: OnlineAction): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send({ type: 'player_action', action } satisfies GuestWireMessage);
      } catch {
        // ignore
      }
    }
  }

  destroy(): void {
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // ignore
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }
}
