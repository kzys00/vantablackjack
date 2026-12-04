import Peer, { DataConnection } from 'peerjs';
import {
  generateRoomCode,
  normalizeRoomCode,
  PvpAction,
  PvpMatchMode,
  PvpRole,
  PvpWireSnapshot,
} from '../game/pvp';

const PEER_OPTIONS = {
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

const QUICKPLAY_SLOTS = [
  'vbj-qp-slot-01',
  'vbj-qp-slot-02',
  'vbj-qp-slot-03',
  'vbj-qp-slot-04',
  'vbj-qp-slot-05',
  'vbj-qp-slot-06',
];

const ROOM_PEER_PREFIX = 'vbj-room-';

export type ConnectionPhase =
  | 'idle'
  | 'connecting'
  | 'waiting'
  | 'connected'
  | 'error'
  | 'disconnected';

export interface PeerStatusSnapshot {
  phase: ConnectionPhase;
  mode: PvpMatchMode | null;
  role: PvpRole | null;
  roomCode: string | null;
  statusText: string;
  errorText: string | null;
  remoteName: string | null;
}

export type PvpWireMessage =
  | { type: 'hello'; name: string; mode: PvpMatchMode }
  | {
      type: 'welcome';
      hostName: string;
      mode: PvpMatchMode;
      roomCode: string | null;
    }
  | { type: 'slot_busy' }
  | { type: 'room_full' }
  | { type: 'action'; action: PvpAction }
  | { type: 'state'; snapshot: PvpWireSnapshot }
  | { type: 'ping' }
  | { type: 'pong' };

export interface PeerClientCallbacks {
  onStatusChange: (status: PeerStatusSnapshot) => void;
  onConnected: (info: {
    role: PvpRole;
    mode: PvpMatchMode;
    roomCode: string | null;
    localName: string;
    remoteName: string;
  }) => void;
  onActionReceived: (action: PvpAction) => void;
  onSnapshotReceived: (snapshot: PvpWireSnapshot) => void;
  onPeerDisconnected: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isWireMessage(value: unknown): value is PvpWireMessage {
  return isRecord(value) && typeof value.type === 'string';
}

export class PeerPvpClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private sessionToken = 0;
  private callbacks: PeerClientCallbacks;
  private timers: number[] = [];
  private heartbeatTimer: number | null = null;
  private activeRole: PvpRole | null = null;

  constructor(callbacks: PeerClientCallbacks) {
    this.callbacks = callbacks;
  }

  public updateCallbacks(callbacks: PeerClientCallbacks): void {
    this.callbacks = callbacks;
  }

  private emitStatus(status: PeerStatusSnapshot): void {
    this.callbacks.onStatusChange(status);
  }

  private clearTimers(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private addTimer(fn: () => void, ms: number): number {
    const id = window.setTimeout(fn, ms);
    this.timers.push(id);
    return id;
  }

  public destroy(): void {
    this.sessionToken += 1;
    this.clearTimers();
    this.activeRole = null;
    try {
      this.conn?.close();
    } catch {
      // Ignore close failures
    }
    this.conn = null;
    try {
      this.peer?.destroy();
    } catch {
      // Ignore destroy failures
    }
    this.peer = null;
  }

  public sendAction(action: PvpAction): void {
    if (!this.conn || !this.conn.open) return;
    const msg: PvpWireMessage = { type: 'action', action };
    this.conn.send(msg);
  }

  public sendSnapshot(snapshot: PvpWireSnapshot): void {
    if (!this.conn || !this.conn.open) return;
    const msg: PvpWireMessage = { type: 'state', snapshot };
    this.conn.send(msg);
  }

  private attachActiveConnection(
    peer: Peer,
    conn: DataConnection,
    role: PvpRole,
    mode: PvpMatchMode,
    roomCode: string | null,
    localName: string,
    remoteName: string,
    token: number,
  ): void {
    this.peer = peer;
    this.conn = conn;
    this.activeRole = role;

    conn.on('data', (raw) => {
      if (token !== this.sessionToken || !isWireMessage(raw)) return;
      if (raw.type === 'ping') {
        if (conn.open) conn.send({ type: 'pong' } satisfies PvpWireMessage);
        return;
      }
      if (raw.type === 'pong') return;
      if (raw.type === 'action' && this.activeRole === 'host') {
        this.callbacks.onActionReceived(raw.action);
      } else if (raw.type === 'state' && this.activeRole === 'guest') {
        this.callbacks.onSnapshotReceived(raw.snapshot);
      }
    });

    conn.on('close', () => {
      if (token !== this.sessionToken) return;
      this.clearTimers();
      this.emitStatus({
        phase: 'disconnected',
        mode,
        role,
        roomCode,
        statusText: '対戦相手との接続が切断されました。',
        errorText: null,
        remoteName,
      });
      this.callbacks.onPeerDisconnected();
    });

    conn.on('error', () => {
      if (token !== this.sessionToken) return;
      this.clearTimers();
      this.emitStatus({
        phase: 'disconnected',
        mode,
        role,
        roomCode,
        statusText: '通信エラーにより接続が終了しました。',
        errorText: null,
        remoteName,
      });
      this.callbacks.onPeerDisconnected();
    });

    // Keep WebRTC data channel alive during idle turns
    this.heartbeatTimer = window.setInterval(() => {
      if (token !== this.sessionToken) return;
      if (conn.open) {
        try {
          conn.send({ type: 'ping' } satisfies PvpWireMessage);
        } catch {
          // Ignore transient send error
        }
      }
    }, 8000);

    // For Quick Play host: free up the public lobby slot after WebRTC ICE stabilizes
    if (role === 'host' && mode === 'quickplay') {
      this.addTimer(() => {
        if (token !== this.sessionToken) return;
        try {
          if (!peer.destroyed && !peer.disconnected) {
            peer.disconnect();
          }
        } catch {
          // Ignore disconnect errors
        }
      }, 1200);
    }

    this.emitStatus({
      phase: 'connected',
      mode,
      role,
      roomCode,
      statusText: `${remoteName} と接続しました。対局を開始します。`,
      errorText: null,
      remoteName,
    });

    this.callbacks.onConnected({
      role,
      mode,
      roomCode,
      localName,
      remoteName,
    });
  }

  private openPeer(id?: string): Promise<Peer> {
    return new Promise((resolve, reject) => {
      const peer = id ? new Peer(id, PEER_OPTIONS) : new Peer(PEER_OPTIONS);
      let settled = false;

      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          peer.destroy();
        } catch {
          // Ignore
        }
        reject(new Error('timeout'));
      }, 10000);

      peer.once('open', () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        // Prevent uncaught EventEmitter exceptions if signaling drops after open
        peer.on('error', () => {
          // Handled per-operation or via connection close
        });
        resolve(peer);
      });

      peer.once('error', (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        try {
          peer.destroy();
        } catch {
          // Ignore
        }
        reject(err);
      });
    });
  }

  private probeQuickPlaySlot(
    probePeer: Peer,
    slotId: string,
    localName: string,
    token: number,
  ): Promise<
    | { status: 'matched'; conn: DataConnection; hostName: string }
    | { status: 'unavailable' }
    | { status: 'busy' }
  > {
    return new Promise((resolve) => {
      if (token !== this.sessionToken || probePeer.destroyed) {
        resolve({ status: 'busy' });
        return;
      }

      let settled = false;
      const conn = probePeer.connect(slotId, {
        serialization: 'json',
        reliable: true,
      });

      const finish = (
        res:
          | { status: 'matched'; conn: DataConnection; hostName: string }
          | { status: 'unavailable' }
          | { status: 'busy' },
      ) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        probePeer.off('error', onPeerErr);
        if (res.status !== 'matched') {
          try {
            conn.close();
          } catch {
            // Ignore
          }
        }
        resolve(res);
      };

      const timer = window.setTimeout(() => {
        finish({ status: 'busy' });
      }, 3500);

      const onPeerErr = (err: { type?: string; message?: string }) => {
        if (
          err?.type === 'peer-unavailable' &&
          (!err.message || err.message.includes(slotId))
        ) {
          finish({ status: 'unavailable' });
        }
      };
      probePeer.on('error', onPeerErr);

      conn.once('open', () => {
        conn.send({
          type: 'hello',
          name: localName,
          mode: 'quickplay',
        } satisfies PvpWireMessage);
      });

      conn.on('data', (raw) => {
        if (!isWireMessage(raw)) return;
        if (raw.type === 'welcome') {
          finish({ status: 'matched', conn, hostName: raw.hostName });
        } else if (raw.type === 'slot_busy' || raw.type === 'room_full') {
          finish({ status: 'busy' });
        }
      });

      conn.once('close', () => finish({ status: 'busy' }));
      conn.once('error', () => finish({ status: 'busy' }));
    });
  }

  public async startQuickPlay(rawName = 'PLAYER'): Promise<void> {
    this.destroy();
    const token = this.sessionToken;
    const localName = rawName.trim().slice(0, 14) || 'PLAYER';

    this.emitStatus({
      phase: 'connecting',
      mode: 'quickplay',
      role: null,
      roomCode: null,
      statusText: '公開サーバー（0.peerjs.com）へ接続しています…',
      errorText: null,
      remoteName: null,
    });

    let probePeer: Peer;
    try {
      probePeer = await this.openPeer();
    } catch {
      if (token !== this.sessionToken) return;
      this.emitStatus({
        phase: 'error',
        mode: 'quickplay',
        role: null,
        roomCode: null,
        statusText: '公開サーバーへ接続できませんでした。',
        errorText:
          'PeerJS公開サーバーへの接続に失敗しました。通信環境をご確認ください。',
        remoteName: null,
      });
      return;
    }

    if (token !== this.sessionToken) {
      probePeer.destroy();
      return;
    }

    this.peer = probePeer;
    this.emitStatus({
      phase: 'connecting',
      mode: 'quickplay',
      role: null,
      roomCode: null,
      statusText: '待機中の対戦相手を探しています…',
      errorText: null,
      remoteName: null,
    });

    let firstFreeSlot: string | null = null;
    let consecutiveUnavailable = 0;

    for (const slotId of QUICKPLAY_SLOTS) {
      if (token !== this.sessionToken) {
        probePeer.destroy();
        return;
      }

      const res = await this.probeQuickPlaySlot(
        probePeer,
        slotId,
        localName,
        token,
      );
      if (token !== this.sessionToken) {
        probePeer.destroy();
        return;
      }

      if (res.status === 'matched') {
        this.attachActiveConnection(
          probePeer,
          res.conn,
          'guest',
          'quickplay',
          null,
          localName,
          res.hostName,
          token,
        );
        return;
      }

      if (res.status === 'unavailable') {
        if (!firstFreeSlot) firstFreeSlot = slotId;
        consecutiveUnavailable += 1;
        if (consecutiveUnavailable >= 2) break;
      } else {
        consecutiveUnavailable = 0;
      }
    }

    // No waiting host found; claim a free slot and wait as Host
    try {
      probePeer.destroy();
    } catch {
      // Ignore
    }
    this.peer = null;

    const targetSlot = firstFreeSlot ?? QUICKPLAY_SLOTS[0];
    await this.hostOnQuickPlaySlot(targetSlot, localName, token);
  }

  private async hostOnQuickPlaySlot(
    slotId: string,
    localName: string,
    token: number,
  ): Promise<void> {
    if (token !== this.sessionToken) return;

    try {
      const hostPeer = await this.openPeer(slotId);
      if (token !== this.sessionToken) {
        hostPeer.destroy();
        return;
      }
      this.peer = hostPeer;
      let accepted = false;

      hostPeer.on('connection', (incoming) => {
        if (token !== this.sessionToken) {
          incoming.close();
          return;
        }
        if (accepted) {
          incoming.once('open', () => {
            incoming.send({ type: 'slot_busy' } satisfies PvpWireMessage);
            this.addTimer(() => incoming.close(), 200);
          });
          return;
        }

        incoming.on('data', (raw) => {
          if (token !== this.sessionToken || !isWireMessage(raw)) return;
          if (raw.type === 'hello' && !accepted) {
            accepted = true;
            const guestName = raw.name.trim().slice(0, 14) || 'PLAYER 2';
            const sendWelcome = () => {
              incoming.send({
                type: 'welcome',
                hostName: localName,
                mode: 'quickplay',
                roomCode: null,
              } satisfies PvpWireMessage);
              this.attachActiveConnection(
                hostPeer,
                incoming,
                'host',
                'quickplay',
                null,
                localName,
                guestName,
                token,
              );
            };
            if (incoming.open) {
              sendWelcome();
            } else {
              incoming.once('open', sendWelcome);
            }
          }
        });
      });

      this.emitStatus({
        phase: 'waiting',
        mode: 'quickplay',
        role: 'host',
        roomCode: null,
        statusText:
          '対戦相手を待機しています…（誰かがクイックプレイを押すと自動で始まります）',
        errorText: null,
        remoteName: null,
      });
    } catch (err: unknown) {
      if (token !== this.sessionToken) return;
      const errType =
        isRecord(err) && typeof err.type === 'string' ? err.type : '';
      if (errType === 'unavailable-id') {
        // Race condition: another player just claimed this slot -> join them as Guest!
        await this.joinSlotAsGuest(slotId, localName, token);
        return;
      }
      this.emitStatus({
        phase: 'error',
        mode: 'quickplay',
        role: null,
        roomCode: null,
        statusText: 'マッチングの初期化に失敗しました。',
        errorText:
          'クイックプレイの待機枠を取得できませんでした。再度お試しください。',
        remoteName: null,
      });
    }
  }

  private async joinSlotAsGuest(
    slotId: string,
    localName: string,
    token: number,
  ): Promise<void> {
    if (token !== this.sessionToken) return;
    try {
      const guestPeer = await this.openPeer();
      if (token !== this.sessionToken) {
        guestPeer.destroy();
        return;
      }
      const res = await this.probeQuickPlaySlot(
        guestPeer,
        slotId,
        localName,
        token,
      );
      if (token !== this.sessionToken) {
        guestPeer.destroy();
        return;
      }
      if (res.status === 'matched') {
        this.attachActiveConnection(
          guestPeer,
          res.conn,
          'guest',
          'quickplay',
          null,
          localName,
          res.hostName,
          token,
        );
        return;
      }
      guestPeer.destroy();
      this.emitStatus({
        phase: 'error',
        mode: 'quickplay',
        role: null,
        roomCode: null,
        statusText: '対戦相手との接続がすれ違いました。',
        errorText: 'もう一度「FIND OPPONENT」を押してください。',
        remoteName: null,
      });
    } catch {
      if (token !== this.sessionToken) return;
      this.emitStatus({
        phase: 'error',
        mode: 'quickplay',
        role: null,
        roomCode: null,
        statusText: '公開サーバーへ接続できませんでした。',
        errorText: '通信環境をご確認のうえ再度お試しください。',
        remoteName: null,
      });
    }
  }

  public async createRoom(
    rawName = 'PLAYER 1',
    customCode?: string,
  ): Promise<void> {
    this.destroy();
    const token = this.sessionToken;
    const localName = rawName.trim().slice(0, 14) || 'PLAYER 1';
    const normalizedCustom = customCode ? normalizeRoomCode(customCode) : '';

    if (customCode && normalizedCustom.length > 0 && normalizedCustom.length < 3) {
      this.emitStatus({
        phase: 'error',
        mode: 'room',
        role: null,
        roomCode: null,
        statusText: 'ルームコードが短すぎます。',
        errorText: 'カスタムルームコードは英数字3文字以上で指定してください。',
        remoteName: null,
      });
      return;
    }

    this.emitStatus({
      phase: 'connecting',
      mode: 'room',
      role: 'host',
      roomCode: normalizedCustom || null,
      statusText: '公開サーバー上にルームを作成しています…',
      errorText: null,
      remoteName: null,
    });

    const attempts = normalizedCustom ? 1 : 3;
    let code = normalizedCustom || generateRoomCode();
    let hostPeer: Peer | null = null;

    for (let i = 0; i < attempts; i++) {
      if (token !== this.sessionToken) return;
      try {
        hostPeer = await this.openPeer(`${ROOM_PEER_PREFIX}${code}`);
        break;
      } catch (err: unknown) {
        const errType =
          isRecord(err) && typeof err.type === 'string' ? err.type : '';
        if (errType === 'unavailable-id') {
          if (normalizedCustom) {
            this.emitStatus({
              phase: 'error',
              mode: 'room',
              role: null,
              roomCode: null,
              statusText: 'そのルームコードはすでに使われています。',
              errorText:
                '別のルームコードを入力するか、空欄のまま自動発行してください。',
              remoteName: null,
            });
            return;
          }
          code = generateRoomCode();
          continue;
        }
        this.emitStatus({
          phase: 'error',
          mode: 'room',
          role: null,
          roomCode: null,
          statusText: 'ルームを作成できませんでした。',
          errorText:
            'PeerJS公開サーバーへの接続に失敗しました。通信環境をご確認ください。',
          remoteName: null,
        });
        return;
      }
    }

    if (!hostPeer || token !== this.sessionToken) {
      hostPeer?.destroy();
      return;
    }

    this.peer = hostPeer;
    let accepted = false;

    hostPeer.on('connection', (incoming) => {
      if (token !== this.sessionToken) {
        incoming.close();
        return;
      }
      if (accepted) {
        incoming.once('open', () => {
          incoming.send({ type: 'room_full' } satisfies PvpWireMessage);
          this.addTimer(() => incoming.close(), 200);
        });
        return;
      }

      incoming.on('data', (raw) => {
        if (token !== this.sessionToken || !isWireMessage(raw)) return;
        if (raw.type === 'hello' && !accepted) {
          accepted = true;
          const guestName = raw.name.trim().slice(0, 14) || 'PLAYER 2';
          const sendWelcome = () => {
            incoming.send({
              type: 'welcome',
              hostName: localName,
              mode: 'room',
              roomCode: code,
            } satisfies PvpWireMessage);
            this.attachActiveConnection(
              hostPeer!,
              incoming,
              'host',
              'room',
              code,
              localName,
              guestName,
              token,
            );
          };
          if (incoming.open) {
            sendWelcome();
          } else {
            incoming.once('open', sendWelcome);
          }
        }
      });
    });

    this.emitStatus({
      phase: 'waiting',
      mode: 'room',
      role: 'host',
      roomCode: code,
      statusText: `ルーム「${code}」を開設しました。相手の参加を待っています…`,
      errorText: null,
      remoteName: null,
    });
  }

  public async joinRoom(rawCode: string, rawName = 'PLAYER 2'): Promise<void> {
    this.destroy();
    const token = this.sessionToken;
    const code = normalizeRoomCode(rawCode);
    const localName = rawName.trim().slice(0, 14) || 'PLAYER 2';

    if (code.length < 3) {
      this.emitStatus({
        phase: 'error',
        mode: 'room',
        role: null,
        roomCode: null,
        statusText: 'ルームコードを入力してください。',
        errorText: '英数字3文字以上のルームコードが必要です。',
        remoteName: null,
      });
      return;
    }

    this.emitStatus({
      phase: 'connecting',
      mode: 'room',
      role: 'guest',
      roomCode: code,
      statusText: `ルーム「${code}」へ接続しています…`,
      errorText: null,
      remoteName: null,
    });

    let guestPeer: Peer;
    try {
      guestPeer = await this.openPeer();
    } catch {
      if (token !== this.sessionToken) return;
      this.emitStatus({
        phase: 'error',
        mode: 'room',
        role: null,
        roomCode: code,
        statusText: '公開サーバーへ接続できませんでした。',
        errorText:
          'PeerJS公開サーバーへの接続に失敗しました。通信環境をご確認ください。',
        remoteName: null,
      });
      return;
    }

    if (token !== this.sessionToken) {
      guestPeer.destroy();
      return;
    }

    this.peer = guestPeer;
    const targetPeerId = `${ROOM_PEER_PREFIX}${code}`;
    const conn = guestPeer.connect(targetPeerId, {
      serialization: 'json',
      reliable: true,
    });

    let settled = false;
    const failJoin = (statusText: string, errorText: string) => {
      if (settled || token !== this.sessionToken) return;
      settled = true;
      this.clearTimers();
      try {
        conn.close();
        guestPeer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
      this.emitStatus({
        phase: 'error',
        mode: 'room',
        role: null,
        roomCode: code,
        statusText,
        errorText,
        remoteName: null,
      });
    };

    this.addTimer(() => {
      failJoin(
        '接続がタイムアウトしました。',
        `ルーム「${code}」から応答がありませんでした。コードをご確認のうえ再試行してください。`,
      );
    }, 12000);

    guestPeer.on('error', (err) => {
      if (err?.type === 'peer-unavailable') {
        failJoin(
          'ルームが見つかりません。',
          `ルーム「${code}」は存在しないか、すでに解散しています。`,
        );
      }
    });

    conn.once('open', () => {
      if (settled || token !== this.sessionToken) return;
      conn.send({
        type: 'hello',
        name: localName,
        mode: 'room',
      } satisfies PvpWireMessage);
    });

    conn.on('data', (raw) => {
      if (settled || token !== this.sessionToken || !isWireMessage(raw)) return;
      if (raw.type === 'welcome') {
        settled = true;
        this.clearTimers();
        this.attachActiveConnection(
          guestPeer,
          conn,
          'guest',
          'room',
          code,
          localName,
          raw.hostName,
          token,
        );
      } else if (raw.type === 'room_full' || raw.type === 'slot_busy') {
        failJoin(
          'このルームは満員です。',
          `ルーム「${code}」はすでに対戦中のため入室できません。`,
        );
      }
    });

    conn.once('error', () => {
      failJoin(
        'ルームへの接続に失敗しました。',
        '通信経路を確立できませんでした。再度お試しください。',
      );
    });
  }
}
