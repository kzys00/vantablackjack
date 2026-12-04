import React, { useEffect, useState } from 'react';
import { PvpMatchMode } from '../game/pvp';
import { PeerStatusSnapshot } from '../network/peerClient';

interface OnlineModalProps {
  initialMode?: PvpMatchMode;
  initialRoomCode?: string;
  initialPlayerName: string;
  status: PeerStatusSnapshot;
  onStartQuickPlay: (playerName: string) => void;
  onCreateRoom: (playerName: string, customCode?: string) => void;
  onJoinRoom: (roomCode: string, playerName: string) => void;
  onCancel: () => void;
  onClose: () => void;
}

export const OnlineModal: React.FC<OnlineModalProps> = ({
  initialMode = 'quickplay',
  initialRoomCode = '',
  initialPlayerName,
  status,
  onStartQuickPlay,
  onCreateRoom,
  onJoinRoom,
  onCancel,
  onClose,
}) => {
  const [tab, setTab] = useState<PvpMatchMode>(
    initialRoomCode ? 'room' : initialMode,
  );
  const [playerName, setPlayerName] = useState(initialPlayerName);
  const [customCode, setCustomCode] = useState('');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [copiedKind, setCopiedKind] = useState<'code' | 'link' | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setTab('room');
      setJoinCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  const isBusy = status.phase === 'connecting' || status.phase === 'waiting';

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!status.roomCode) return;
    const text =
      kind === 'code'
        ? status.roomCode
        : `${window.location.origin}${window.location.pathname}?room=${status.roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Online Match"
    >
      <div className="w-full max-w-xl border border-[#e6e2d8]/25 bg-[#08080b] p-6 sm:p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#e6e2d8]/15 pb-4">
          <div>
            <div className="text-[10px] tracking-[0.26em] uppercase text-[#969084]">
              PEERJS PUBLIC SIGNALING · 0.PEERJS.COM
            </div>
            <h2 className="mt-1 font-display text-2xl tracking-[0.14em] text-[#ebe6dc]">
              ONLINE MATCH
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isBusy) onCancel();
              onClose();
            }}
            className="border border-[#e6e2d8]/30 px-3.5 py-1.5 text-xs tracking-[0.18em] uppercase text-[#d8d3c8] hover:border-[#e6e2d8] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            CLOSE
          </button>
        </div>

        {/* 2-Way Mode Tabs */}
        <div
          className="mt-5 grid grid-cols-2 gap-2"
          role="tablist"
          aria-label="Online Match Mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quickplay'}
            disabled={isBusy}
            onClick={() => setTab('quickplay')}
            className={`border px-4 py-2.5 text-center transition-colors whitespace-nowrap shrink-0 ${
              tab === 'quickplay'
                ? 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507]'
                : 'border-[#e6e2d8]/25 bg-[#0b0b0f] text-[#c8c2b6] hover:border-[#e6e2d8]/60 hover:text-white'
            } ${isBusy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="font-display text-xs tracking-[0.2em] uppercase">
              QUICK PLAY
            </div>
            <div
              className={`mt-0.5 text-[10px] ${
                tab === 'quickplay' ? 'text-[#282622]' : 'text-[#8b8579]'
              }`}
            >
              自動マッチング
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'room'}
            disabled={isBusy}
            onClick={() => setTab('room')}
            className={`border px-4 py-2.5 text-center transition-colors whitespace-nowrap shrink-0 ${
              tab === 'room'
                ? 'border-[#e8e3d8] bg-[#e8e3d8] text-[#050507]'
                : 'border-[#e6e2d8]/25 bg-[#0b0b0f] text-[#c8c2b6] hover:border-[#e6e2d8]/60 hover:text-white'
            } ${isBusy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="font-display text-xs tracking-[0.2em] uppercase">
              ROOM MATCH
            </div>
            <div
              className={`mt-0.5 text-[10px] ${
                tab === 'room' ? 'text-[#282622]' : 'text-[#8b8579]'
              }`}
            >
              合言葉ルーム対戦
            </div>
          </button>
        </div>

        {/* Player Alias */}
        <div className="mt-4">
          <label
            htmlFor="online-player-name"
            className="block text-[10px] tracking-[0.22em] uppercase text-[#8f897d]"
          >
            PLAYER NAME
          </label>
          <input
            id="online-player-name"
            type="text"
            maxLength={14}
            disabled={isBusy}
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="NOCTURNE"
            className="mt-1.5 w-full border border-[#e6e2d8]/25 bg-[#050508] px-3.5 py-2 text-sm text-[#ede8de] placeholder-[#5e5950] focus:border-[#e6e2d8]/75 focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* Mode Content */}
        {tab === 'quickplay' ? (
          <div className="mt-5 space-y-4 border-t border-[#e6e2d8]/15 pt-5">
            <p className="text-xs sm:text-sm leading-relaxed text-[#b2aca0]">
              PeerJS公開サーバー上の対局枠を探索し、同じタイミングで参加した相手と自動でマッチングします。100チップ・ソウル5の対等条件で戦います。
            </p>

            {!isBusy ? (
              <button
                type="button"
                data-quickplay="true"
                onClick={() => onStartQuickPlay(playerName)}
                className="w-full border border-[#e8e3d8] bg-[#e8e3d8] py-3 text-xs font-display tracking-[0.22em] uppercase text-[#050507] hover:bg-white cursor-pointer"
              >
                FIND OPPONENT
              </button>
            ) : (
              <div className="space-y-3 border border-[#e6e2d8]/25 bg-[#0c0c10] p-4">
                <div className="text-xs text-[#ebe6dc] leading-relaxed">
                  {status.statusText}
                </div>
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full border border-[#e6e2d8]/35 bg-transparent py-2 text-xs tracking-[0.2em] uppercase text-[#dcd7cc] hover:border-[#e6e2d8] hover:text-white cursor-pointer"
                >
                  CANCEL MATCHMAKING
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 space-y-5 border-t border-[#e6e2d8]/15 pt-5">
            {/* Create Room Section */}
            <div className="space-y-2.5">
              <div className="text-[10px] tracking-[0.22em] uppercase text-[#969084]">
                CREATE A ROOM
              </div>
              {status.phase === 'waiting' && status.mode === 'room' && status.roomCode ? (
                <div className="space-y-3 border border-[#e6e2d8]/30 bg-[#0c0c10] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] tracking-[0.2em] uppercase text-[#8e887c]">
                        ROOM CODE
                      </div>
                      <div
                        data-testid="room-code-display"
                        className="mt-0.5 font-mono-num text-2xl tracking-[0.28em] text-[#f3eee4]"
                      >
                        {status.roomCode}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy('code')}
                        className="border border-[#e6e2d8]/35 px-3 py-1.5 text-[11px] tracking-[0.16em] uppercase text-[#e6e2d8] hover:border-[#e6e2d8] cursor-pointer whitespace-nowrap"
                      >
                        {copiedKind === 'code' ? 'COPIED' : 'COPY CODE'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy('link')}
                        className="border border-[#e6e2d8]/35 px-3 py-1.5 text-[11px] tracking-[0.16em] uppercase text-[#e6e2d8] hover:border-[#e6e2d8] cursor-pointer whitespace-nowrap"
                      >
                        {copiedKind === 'link' ? 'COPIED' : 'COPY LINK'}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#b3ada1]">{status.statusText}</p>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="w-full border border-[#e6e2d8]/30 py-2 text-xs tracking-[0.2em] uppercase text-[#dcd7cc] hover:border-[#e6e2d8] hover:text-white cursor-pointer"
                  >
                    CLOSE ROOM
                  </button>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    maxLength={12}
                    disabled={isBusy}
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="任意コード（空欄で自動発行）"
                    className="flex-1 border border-[#e6e2d8]/25 bg-[#050508] px-3.5 py-2 text-sm font-mono-num uppercase tracking-[0.16em] text-[#ede8de] placeholder-[#5e5950] focus:border-[#e6e2d8]/75 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    data-create-room="true"
                    disabled={isBusy}
                    onClick={() => onCreateRoom(playerName, customCode)}
                    className="border border-[#e8e3d8] bg-[#e8e3d8] px-5 py-2 text-xs font-display tracking-[0.2em] uppercase text-[#050507] hover:bg-white cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    CREATE ROOM
                  </button>
                </div>
              )}
            </div>

            {/* Join Room Section */}
            <div className="space-y-2.5 border-t border-[#e6e2d8]/15 pt-4">
              <div className="text-[10px] tracking-[0.22em] uppercase text-[#969084]">
                JOIN EXISTING ROOM
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  data-room-input="true"
                  maxLength={12}
                  disabled={isBusy}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ルームコードを入力 (例: VB7K2M)"
                  className="flex-1 border border-[#e6e2d8]/25 bg-[#050508] px-3.5 py-2 text-sm font-mono-num uppercase tracking-[0.18em] text-[#ede8de] placeholder-[#5e5950] focus:border-[#e6e2d8]/75 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  data-join-room="true"
                  disabled={isBusy}
                  onClick={() => onJoinRoom(joinCode, playerName)}
                  className="border border-[#e6e2d8]/45 bg-[#141419] px-5 py-2 text-xs font-display tracking-[0.2em] uppercase text-[#ebe6dc] hover:bg-[#e6e2d8] hover:text-[#050507] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  JOIN ROOM
                </button>
              </div>
              {isBusy && status.mode === 'room' && status.role !== 'host' && (
                <div className="flex items-center justify-between border border-[#e6e2d8]/20 bg-[#0c0c10] px-3.5 py-2.5 text-xs text-[#cfc9bc]">
                  <span>{status.statusText}</span>
                  <button
                    type="button"
                    onClick={onCancel}
                    className="border border-[#e6e2d8]/30 px-2.5 py-1 text-[10px] tracking-[0.16em] uppercase text-[#dcd7cc] hover:border-[#e6e2d8] cursor-pointer"
                  >
                    CANCEL
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error Display */}
        {status.phase === 'error' && status.errorText && (
          <div className="mt-4 border border-[#e6e2d8]/35 bg-[#150d0e] px-4 py-3 text-xs text-[#efe5e5]">
            <div className="font-medium text-[#f5ecec]">{status.statusText}</div>
            <div className="mt-0.5 text-[#c7b6b6]">{status.errorText}</div>
          </div>
        )}
      </div>
    </div>
  );
};
