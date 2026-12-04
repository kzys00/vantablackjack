import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AchievementsModal } from './components/AchievementsModal';
import { AchievementToast } from './components/AchievementToast';
import { GameHUD, PvpHudInfo } from './components/GameHUD';
import { OnlineModal } from './components/OnlineModal';
import { RulesModal } from './components/RulesModal';
import { ShopModal } from './components/ShopModal';
import { PvpStatusModalInfo, StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import {
  ACHIEVEMENTS,
  AchievementContext,
  evaluateAchievements,
  loadUnlockedAchievements,
  saveUnlockedAchievements,
} from './game/achievements';
import {
  applyPvpAction,
  buildGuestWireSnapshot,
  buildHostSnapshot,
  createInitialPvpMatch,
  normalizeRoomCode,
  PvpAction,
  PvpMatchMode,
  PvpMatchState,
  PvpRole,
  PvpWireSnapshot,
  toViewerGameState,
} from './game/pvp';
import {
  advanceToNextStage,
  applyFlashlight,
  applyLabelA,
  buyShopItem,
  cancelTargeting,
  clampBet,
  createInitialGameState,
  dealRound,
  evaluateHand,
  isWinOutcome,
  openShop,
  playerHit,
  playerStand,
  proceedNextRound,
  setDifficulty,
  shuffleDeck,
  startItemTargeting,
  toggleBettingItem,
  usePureWhiteCard,
} from './game/rules';
import {
  AchievementDef,
  Difficulty,
  GameState,
  ItemId,
  TargetingMode,
} from './game/types';
import { PeerPvpClient, PeerStatusSnapshot } from './network/peerClient';
import { TableScene } from './three/TableScene';

type ShellMode = 'title' | 'playing' | 'paused';

interface PvpSessionMeta {
  role: PvpRole;
  mode: PvpMatchMode;
  roomCode: string | null;
  localName: string;
  remoteName: string;
}

const INITIAL_PEER_STATUS: PeerStatusSnapshot = {
  phase: 'idle',
  mode: null,
  role: null,
  roomCode: null,
  statusText: '',
  errorText: null,
  remoteName: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<TableScene | null>(null);

  const [shellMode, setShellMode] = useState<ShellMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });

  const [urlRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') || '');
  });

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(),
  );
  const [muted, setMuted] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showOnline, setShowOnline] = useState<boolean>(() => Boolean(urlRoomCode));
  const [playerName, setPlayerName] = useState<string>(() => {
    if (typeof window === 'undefined') return 'NOCTURNE';
    return window.localStorage.getItem('vantablackjack_player_name') || 'NOCTURNE';
  });
  const [peerStatus, setPeerStatus] =
    useState<PeerStatusSnapshot>(INITIAL_PEER_STATUS);
  const [pvpSession, setPvpSession] = useState<PvpSessionMeta | null>(null);
  const [pvpWireSnapshot, setPvpWireSnapshot] =
    useState<PvpWireSnapshot | null>(null);
  const [pvpLocalTargeting, setPvpLocalTargeting] =
    useState<TargetingMode>(null);
  const [pvpLocalShopOpen, setPvpLocalShopOpen] = useState(false);
  const [pvpDisconnected, setPvpDisconnected] = useState(false);

  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>(() =>
    loadUnlockedAchievements(),
  );
  const [toastQueue, setToastQueue] = useState<AchievementDef[]>([]);
  const [hoverTooltip, setHoverTooltip] = useState<{
    label: string;
    subLabel: string;
    x: number;
    y: number;
  } | null>(null);

  const peerClientRef = useRef<PeerPvpClient | null>(null);
  const pvpHostMatchRef = useRef<PvpMatchState | null>(null);
  const pvpSessionRef = useRef<PvpSessionMeta | null>(null);
  pvpSessionRef.current = pvpSession;
  const pvpSnapshotRef = useRef<PvpWireSnapshot | null>(null);
  pvpSnapshotRef.current = pvpWireSnapshot;
  const pvpTargetingRef = useRef<TargetingMode>(null);
  pvpTargetingRef.current = pvpLocalTargeting;

  const effectiveGameState = useMemo<GameState>(() => {
    if (pvpSession && pvpWireSnapshot) {
      return toViewerGameState(
        pvpWireSnapshot,
        pvpSession.role,
        pvpLocalTargeting,
        pvpLocalShopOpen,
      );
    }
    return gameState;
  }, [
    gameState,
    pvpLocalShopOpen,
    pvpLocalTargeting,
    pvpSession,
    pvpWireSnapshot,
  ]);

  const gameStateRef = useRef(effectiveGameState);
  gameStateRef.current = effectiveGameState;
  const prevPvpViewRef = useRef<GameState | null>(null);
  const shellModeRef = useRef(shellMode);
  shellModeRef.current = shellMode;
  const unlockedRef = useRef(unlockedAchievements);
  unlockedRef.current = unlockedAchievements;

  // Achievement toast auto-dismiss timer
  useEffect(() => {
    if (toastQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
    }, 3400);
    return () => clearTimeout(timer);
  }, [toastQueue]);

  const checkAndGrantAchievements = useCallback(
    (nextState: GameState, ctx: AchievementContext = {}) => {
      const newlyEarned = evaluateAchievements(
        nextState,
        unlockedRef.current,
        ctx,
      );
      if (newlyEarned.length > 0) {
        const merged = Array.from(
          new Set([...unlockedRef.current, ...newlyEarned]),
        );
        unlockedRef.current = merged;
        setUnlockedAchievements(merged);
        saveUnlockedAchievements(merged);
        soundEngine.playAchievement();

        const defs = newlyEarned
          .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
          .filter((a): a is AchievementDef => Boolean(a));
        if (defs.length > 0) {
          setToastQueue((prev) => [...prev, ...defs]);
        }
      }
    },
    [],
  );

  // Sync document.body.dataset.state & Three.js scene
  useEffect(() => {
    let bodyState = 'playing';
    if (shellMode === 'title') {
      bodyState = 'title';
    } else if (shellMode === 'paused') {
      bodyState = 'paused';
    } else if (
      effectiveGameState.phase === 'gameOver' ||
      effectiveGameState.phase === 'victory'
    ) {
      bodyState = 'gameover';
    } else {
      bodyState = 'playing';
    }
    document.body.dataset.state = bodyState;
    soundEngine.setPaused(shellMode === 'paused');

    if (sceneRef.current) {
      sceneRef.current.syncState(effectiveGameState, shellMode === 'title');
    }
  }, [effectiveGameState, shellMode]);

  // Trigger subtle audio & 3D animations when PvP snapshot transitions
  useEffect(() => {
    if (!pvpSession || !pvpWireSnapshot) {
      prevPvpViewRef.current = null;
      return;
    }
    const prev = prevPvpViewRef.current;
    const curr = toViewerGameState(
      pvpWireSnapshot,
      pvpSession.role,
      pvpLocalTargeting,
      pvpLocalShopOpen,
    );
    prevPvpViewRef.current = curr;

    if (pvpWireSnapshot.phase !== 'roundEnd') {
      setPvpLocalShopOpen(false);
    }
    if (
      pvpWireSnapshot.phase !== 'playing' ||
      pvpWireSnapshot.activeTurn !== pvpSession.role
    ) {
      setPvpLocalTargeting(null);
    }

    if (!prev) return;

    if (curr.shuffleCount > prev.shuffleCount) {
      soundEngine.playShuffle();
      sceneRef.current?.triggerDeckShuffle();
    }
    if (curr.playerHand.length > prev.playerHand.length) {
      soundEngine.playCardSlide();
    }
    if (curr.dealerHand.length > prev.dealerHand.length) {
      soundEngine.playCardSlide();
    }
    if (
      curr.abyssResetTriggeredThisRound &&
      !prev.abyssResetTriggeredThisRound
    ) {
      soundEngine.playAbyssReset();
    }
    if (curr.totalRoundsPlayed > prev.totalRoundsPlayed) {
      if (curr.roundOutcome === 'skipped') {
        soundEngine.playWhiteCardFlash();
        sceneRef.current?.triggerWhiteCardFlash(
          curr.opponentUsedWhiteCard ? 'opponent' : 'player',
        );
      } else if (isWinOutcome(curr.roundOutcome)) {
        soundEngine.playCardFlip();
        window.setTimeout(() => soundEngine.playWin(), 180);
      } else if (curr.roundOutcome === 'lose') {
        soundEngine.playCardFlip();
        window.setTimeout(() => soundEngine.playLose(), 180);
      } else {
        soundEngine.playCardFlip();
      }
      if (curr.soulRescuedThisRound) {
        window.setTimeout(() => soundEngine.playSoulExchange(), 280);
      }
      const pEval = evaluateHand(curr.playerHand);
      checkAndGrantAchievements(curr, {
        playerTotal: pEval.total,
        isNaturalBlackjack: pEval.isBlackjack,
        soulRecovered:
          isWinOutcome(curr.roundOutcome) &&
          curr.soulChipActive &&
          prev.soul < prev.maxSoul,
        ticketProtectedLoss:
          curr.roundOutcome === 'lose' && curr.substituteTicketActive,
      });
    }
  }, [
    checkAndGrantAchievements,
    pvpLocalShopOpen,
    pvpLocalTargeting,
    pvpSession,
    pvpWireSnapshot,
  ]);

  const commitHostPvpMatch = useCallback((nextMatch: PvpMatchState) => {
    pvpHostMatchRef.current = nextMatch;
    const hostSnap = buildHostSnapshot(nextMatch);
    const guestSnap = buildGuestWireSnapshot(nextMatch);
    setPvpWireSnapshot(hostSnap);
    peerClientRef.current?.sendSnapshot(guestSnap);
  }, []);

  const dispatchPvpAction = useCallback(
    (action: PvpAction) => {
      const session = pvpSessionRef.current;
      if (!session) return;
      if (session.role === 'host') {
        const current = pvpHostMatchRef.current;
        if (!current) return;
        const next = applyPvpAction(current, 'host', action);
        if (next !== current) {
          commitHostPvpMatch(next);
        }
      } else {
        peerClientRef.current?.sendAction(action);
      }
    },
    [commitHostPvpMatch],
  );

  // Initialize PeerJS client callbacks cleanly
  const peerCallbacksRef = useRef({
    onStatusChange: (s: PeerStatusSnapshot) => setPeerStatus(s),
    onConnected: (info: {
      role: PvpRole;
      mode: PvpMatchMode;
      roomCode: string | null;
      localName: string;
      remoteName: string;
    }) => {
      soundEngine.unlockAndStartBgm();
      soundEngine.playShuffle();
      sceneRef.current?.triggerDeckShuffle();
      setPvpDisconnected(false);
      setPvpLocalTargeting(null);
      setPvpLocalShopOpen(false);
      setPvpSession(info);
      setShowOnline(false);
      setShowAchievements(false);
      setShowRules(false);
      setShellMode('playing');

      if (info.role === 'host') {
        const initial = createInitialPvpMatch(
          info.mode,
          info.roomCode,
          info.localName,
          info.remoteName,
        );
        commitHostPvpMatch(initial);
      } else {
        const placeholder = createInitialPvpMatch(
          info.mode,
          info.roomCode,
          info.remoteName,
          info.localName,
        );
        setPvpWireSnapshot(buildGuestWireSnapshot(placeholder));
      }
    },
    onActionReceived: (action: PvpAction) => {
      const current = pvpHostMatchRef.current;
      if (!current) return;
      const next = applyPvpAction(current, 'guest', action);
      if (next !== current) {
        commitHostPvpMatch(next);
      }
    },
    onSnapshotReceived: (snapshot: PvpWireSnapshot) => {
      setPvpWireSnapshot(snapshot);
    },
    onPeerDisconnected: () => {
      if (pvpSessionRef.current) {
        setPvpDisconnected(true);
      }
    },
  });

  peerCallbacksRef.current = {
    onStatusChange: (s) => setPeerStatus(s),
    onConnected: peerCallbacksRef.current.onConnected,
    onActionReceived: peerCallbacksRef.current.onActionReceived,
    onSnapshotReceived: (snapshot) => setPvpWireSnapshot(snapshot),
    onPeerDisconnected: () => {
      if (pvpSessionRef.current) {
        setPvpDisconnected(true);
      }
    },
  };

  useEffect(() => {
    const client = new PeerPvpClient({
      onStatusChange: (s) => peerCallbacksRef.current.onStatusChange(s),
      onConnected: (info) => peerCallbacksRef.current.onConnected(info),
      onActionReceived: (a) => peerCallbacksRef.current.onActionReceived(a),
      onSnapshotReceived: (snap) =>
        peerCallbacksRef.current.onSnapshotReceived(snap),
      onPeerDisconnected: () => peerCallbacksRef.current.onPeerDisconnected(),
    });
    peerClientRef.current = client;
    return () => {
      client.destroy();
      peerClientRef.current = null;
    };
  }, []);

  const persistPlayerName = useCallback((rawName: string) => {
    const cleaned = rawName.trim().slice(0, 14) || 'NOCTURNE';
    setPlayerName(cleaned);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('vantablackjack_player_name', cleaned);
      } catch {
        // Ignore storage error
      }
    }
    return cleaned;
  }, []);

  const handleStartQuickPlay = useCallback(
    (rawName: string) => {
      soundEngine.unlockAndStartBgm();
      const name = persistPlayerName(rawName);
      void peerClientRef.current?.startQuickPlay(name);
    },
    [persistPlayerName],
  );

  const handleCreateRoom = useCallback(
    (rawName: string, customCode?: string) => {
      soundEngine.unlockAndStartBgm();
      const name = persistPlayerName(rawName);
      void peerClientRef.current?.createRoom(name, customCode);
    },
    [persistPlayerName],
  );

  const handleJoinRoom = useCallback(
    (roomCode: string, rawName: string) => {
      soundEngine.unlockAndStartBgm();
      const name = persistPlayerName(rawName);
      void peerClientRef.current?.joinRoom(roomCode, name);
    },
    [persistPlayerName],
  );

  const handleCancelOnline = useCallback(() => {
    peerClientRef.current?.destroy();
    setPeerStatus(INITIAL_PEER_STATUS);
  }, []);

  // Handlers invoked from UI & 3D raycasting
  const handleStart = useCallback(() => {
    peerClientRef.current?.destroy();
    pvpHostMatchRef.current = null;
    setPvpSession(null);
    setPvpWireSnapshot(null);
    setPvpDisconnected(false);
    setPeerStatus(INITIAL_PEER_STATUS);
    soundEngine.unlockAndStartBgm();
    soundEngine.playShuffle();
    sceneRef.current?.triggerDeckShuffle();
    setShellMode('playing');
    setShowAchievements(false);
    setShowRules(false);
    setShowOnline(false);
  }, []);

  const handleShuffle = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    if (pvpSessionRef.current) {
      dispatchPvpAction({ type: 'shuffle' });
      return;
    }
    setGameState((prev) => {
      const next = shuffleDeck(prev);
      if (next !== prev) {
        soundEngine.playShuffle();
      }
      return next;
    });
  }, [dispatchPvpAction]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleChangeBet = useCallback(
    (bet: number) => {
      soundEngine.unlockAndStartBgm();
      soundEngine.playChipClick();
      if (pvpSessionRef.current) {
        dispatchPvpAction({ type: 'setBet', bet });
        return;
      }
      setGameState((prev) => ({
        ...prev,
        currentBet: clampBet(bet, prev.chips),
      }));
    },
    [dispatchPvpAction],
  );

  const handleChangeDifficulty = useCallback((difficulty: Difficulty) => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playChipClick();
    setGameState((prev) => setDifficulty(prev, difficulty));
  }, []);

  const handleDeal = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    if (pvpSessionRef.current) {
      soundEngine.playChipClick();
      dispatchPvpAction({ type: 'lockBet' });
      return;
    }
    setGameState((prev) => {
      const next = dealRound(prev);
      if (next !== prev) {
        if (next.shuffleCount > prev.shuffleCount) {
          soundEngine.playShuffle();
        }
        soundEngine.playCardSlide();
        window.setTimeout(() => soundEngine.playCardSlide(), 120);
        if (next.opponentSubstituteTicketActive) {
          window.setTimeout(() => soundEngine.playTicketPlace(), 220);
        } else if (next.opponentSoulChipActive) {
          window.setTimeout(() => soundEngine.playChipClick(), 220);
        }
      }
      return next;
    });
  }, [dispatchPvpAction]);

  const handleHit = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    if (pvpSessionRef.current) {
      setPvpLocalTargeting(null);
      dispatchPvpAction({ type: 'hit' });
      return;
    }
    setGameState((prev) => {
      const res = playerHit(prev);
      if (res.state === prev) return prev;
      if (res.abyssTriggered) {
        soundEngine.playAbyssReset();
      } else if (res.busted) {
        soundEngine.playCardFlip();
        window.setTimeout(() => soundEngine.playLose(), 180);
      } else if (res.fiveCardTriggered) {
        soundEngine.playCardFlip();
        window.setTimeout(() => soundEngine.playWin(), 180);
      } else {
        soundEngine.playCardSlide();
      }
      if (res.state.soulRescuedThisRound) {
        window.setTimeout(() => soundEngine.playSoulExchange(), 280);
      }

      const pEval = evaluateHand(res.state.playerHand);
      const isHitWin = isWinOutcome(res.state.roundOutcome);
      checkAndGrantAchievements(res.state, {
        playerTotal: pEval.total,
        soulRecovered:
          isHitWin && res.state.soulChipActive && prev.soul < prev.maxSoul,
        ticketProtectedLoss:
          res.state.roundOutcome === 'lose' && res.state.substituteTicketActive,
      });
      return res.state;
    });
  }, [checkAndGrantAchievements, dispatchPvpAction]);

  const handleStand = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    if (pvpSessionRef.current) {
      setPvpLocalTargeting(null);
      soundEngine.playCardFlip();
      dispatchPvpAction({ type: 'stand' });
      return;
    }
    setGameState((prev) => {
      const next = playerStand(prev);
      if (next === prev) return prev;
      if (next.opponentUsedWhiteCard) {
        soundEngine.playWhiteCardFlash();
        sceneRef.current?.triggerWhiteCardFlash('opponent');
      } else {
        soundEngine.playCardFlip();
        if (next.opponentLastAction?.includes('懐中電灯')) {
          soundEngine.playFlashlightClick();
          sceneRef.current?.triggerFlashlightBeam('deckTop', 'opponent');
        }
      }

      const pEval = evaluateHand(next.playerHand);
      const isWin = isWinOutcome(next.roundOutcome);
      if (isWin) {
        window.setTimeout(() => soundEngine.playWin(), 180);
      } else if (next.roundOutcome === 'lose') {
        window.setTimeout(() => soundEngine.playLose(), 180);
      }
      if (next.soulRescuedThisRound) {
        window.setTimeout(() => soundEngine.playSoulExchange(), 320);
      }

      checkAndGrantAchievements(next, {
        playerTotal: pEval.total,
        isNaturalBlackjack: pEval.isBlackjack,
        soulRecovered: isWin && next.soulChipActive && prev.soul < prev.maxSoul,
        ticketProtectedLoss:
          next.roundOutcome === 'lose' && next.substituteTicketActive,
      });
      return next;
    });
  }, [checkAndGrantAchievements, dispatchPvpAction]);

  const handleClick3DItem = useCallback(
    (itemId: ItemId) => {
      soundEngine.unlockAndStartBgm();
      const prev = gameStateRef.current;

      if (pvpSessionRef.current) {
        if (itemId === 'substituteTicket' || itemId === 'soulChip') {
          if (prev.phase !== 'betting') return;
          if (itemId === 'soulChip') soundEngine.playChipClick();
          else soundEngine.playTicketPlace();
          dispatchPvpAction({ type: 'toggleBettingItem', item: itemId });
          return;
        }
        if (itemId === 'whiteCard') {
          if (
            prev.phase !== 'betting' &&
            prev.phase !== 'playerTurn' &&
            prev.phase !== 'targeting'
          ) {
            return;
          }
          if (prev.inventory.whiteCard <= 0) return;
          setPvpLocalTargeting(null);
          dispatchPvpAction({ type: 'useWhiteCard' });
          return;
        }
        if (itemId === 'flashlight' || itemId === 'labelA') {
          if (prev.phase !== 'playerTurn' && prev.phase !== 'targeting') return;
          if (prev.inventory[itemId] <= 0) return;
          if (itemId === 'flashlight') soundEngine.playFlashlightClick();
          else soundEngine.playCardFlip();
          setPvpLocalTargeting((cur) => (cur === itemId ? null : itemId));
          return;
        }
        return;
      }

      if (itemId === 'substituteTicket' || itemId === 'soulChip') {
        const next = toggleBettingItem(prev, itemId);
        if (next !== prev) {
          if (itemId === 'soulChip') soundEngine.playChipClick();
          else soundEngine.playTicketPlace();
          setGameState(next);
        }
        return;
      }

      if (itemId === 'whiteCard') {
        const next = usePureWhiteCard(prev);
        if (next !== prev) {
          soundEngine.playWhiteCardFlash();
          sceneRef.current?.triggerWhiteCardFlash('player');
          if (next.soulRescuedThisRound) {
            window.setTimeout(() => soundEngine.playSoulExchange(), 280);
          }
          checkAndGrantAchievements(next, { usedItem: 'whiteCard' });
          setGameState(next);
        }
        return;
      }

      if (itemId === 'flashlight' || itemId === 'labelA') {
        const next = startItemTargeting(prev, itemId);
        if (next !== prev) {
          if (itemId === 'flashlight') soundEngine.playFlashlightClick();
          else soundEngine.playCardFlip();
          setGameState(next);
        }
      }
    },
    [checkAndGrantAchievements, dispatchPvpAction],
  );

  const handleClick3DCardTarget = useCallback(
    (
      target:
        | 'playerBlind'
        | 'dealerBlind'
        | 'deckTop'
        | { playerCardId: string },
    ) => {
      const prev = gameStateRef.current;
      if (prev.phase !== 'targeting') return;

      if (pvpSessionRef.current) {
        if (prev.targetingMode === 'flashlight' && typeof target === 'string') {
          soundEngine.playFlashlightClick();
          sceneRef.current?.triggerFlashlightBeam(target, 'player');
          setPvpLocalTargeting(null);
          dispatchPvpAction({ type: 'useFlashlight', target });
        } else if (
          prev.targetingMode === 'labelA' &&
          typeof target === 'object' &&
          'playerCardId' in target
        ) {
          soundEngine.playStickerApply();
          sceneRef.current?.triggerLabelAAnimation(target.playerCardId, 'player');
          setPvpLocalTargeting(null);
          dispatchPvpAction({ type: 'useLabelA', cardId: target.playerCardId });
        }
        return;
      }

      if (prev.targetingMode === 'flashlight' && typeof target === 'string') {
        const next = applyFlashlight(prev, target);
        if (next !== prev) {
          soundEngine.playFlashlightClick();
          sceneRef.current?.triggerFlashlightBeam(target, 'player');
          checkAndGrantAchievements(next, { usedItem: 'flashlight' });
          setGameState(next);
        }
      } else if (
        prev.targetingMode === 'labelA' &&
        typeof target === 'object' &&
        'playerCardId' in target
      ) {
        const next = applyLabelA(prev, target.playerCardId);
        if (next !== prev) {
          soundEngine.playStickerApply();
          sceneRef.current?.triggerLabelAAnimation(target.playerCardId, 'player');
          checkAndGrantAchievements(next, { usedItem: 'labelA' });
          setGameState(next);
        }
      }
    },
    [checkAndGrantAchievements, dispatchPvpAction],
  );

  const sceneCallbacksRef = useRef({
    onClickItem: handleClick3DItem,
    onClickCardTarget: handleClick3DCardTarget,
    onClickDeckShuffle: handleShuffle,
    onHoverChange: setHoverTooltip,
  });
  sceneCallbacksRef.current = {
    onClickItem: handleClick3DItem,
    onClickCardTarget: handleClick3DCardTarget,
    onClickDeckShuffle: handleShuffle,
    onHoverChange: setHoverTooltip,
  };

  // Mount Three.js scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const tableScene = new TableScene(mountEl, {
      onClickItem: (id) => sceneCallbacksRef.current.onClickItem(id),
      onClickCardTarget: (t) => sceneCallbacksRef.current.onClickCardTarget(t),
      onClickDeckShuffle: () => sceneCallbacksRef.current.onClickDeckShuffle(),
      onHoverChange: (h) => sceneCallbacksRef.current.onHoverChange(h),
    });
    sceneRef.current = tableScene;
    tableScene.syncState(gameStateRef.current, shellModeRef.current === 'title');

    return () => {
      tableScene.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const mode = shellModeRef.current;
      const st = gameStateRef.current;

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }

      if (mode === 'title') {
        if (e.key === 'Escape' && showOnline) {
          handleCancelOnline();
          setShowOnline(false);
          return;
        }
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          !showAchievements &&
          !showRules &&
          !showOnline
        ) {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (showAchievements) {
          setShowAchievements(false);
          return;
        }
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (st.phase === 'targeting' && e.key === 'Escape') {
          if (pvpSessionRef.current) {
            setPvpLocalTargeting(null);
          } else {
            setGameState((prev) => cancelTargeting(prev));
          }
          return;
        }
        if (st.phase !== 'gameOver' && st.phase !== 'victory' && !pvpDisconnected) {
          setShellMode((prev) => (prev === 'paused' ? 'playing' : 'paused'));
        }
        return;
      }

      if (mode !== 'playing' || showAchievements || showRules || showOnline) return;

      if (e.key === 'h' || e.key === 'H') {
        if (st.phase === 'playerTurn' || st.phase === 'targeting') {
          handleHit();
        }
      } else if (e.key === 's' || e.key === 'S') {
        if (st.phase === 'playerTurn' || st.phase === 'targeting') {
          handleStand();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCancelOnline,
    handleHit,
    handleStand,
    handleStart,
    handleToggleMute,
    pvpDisconnected,
    showAchievements,
    showOnline,
    showRules,
  ]);

  const handleRestart = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playCardSlide();
    setGameState(createInitialGameState(Math.random, gameStateRef.current.difficulty));
    setShellMode('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    peerClientRef.current?.destroy();
    pvpHostMatchRef.current = null;
    setPvpSession(null);
    setPvpWireSnapshot(null);
    setPvpLocalTargeting(null);
    setPvpLocalShopOpen(false);
    setPvpDisconnected(false);
    setPeerStatus(INITIAL_PEER_STATUS);
    setGameState(createInitialGameState(Math.random, gameStateRef.current.difficulty));
    setShellMode('title');
  }, []);

  const handleBuyShopItem = useCallback(
    (itemId: ItemId) => {
      if (pvpSessionRef.current) {
        soundEngine.playChipClick();
        dispatchPvpAction({ type: 'buyShopItem', item: itemId });
        return;
      }
      setGameState((prev) => {
        const next = buyShopItem(prev, itemId);
        if (next !== prev) {
          soundEngine.playChipClick();
          checkAndGrantAchievements(next);
        }
        return next;
      });
    },
    [checkAndGrantAchievements, dispatchPvpAction],
  );

  const handleNextRound = useCallback(() => {
    if (pvpSessionRef.current) {
      soundEngine.playCardSlide();
      setPvpLocalShopOpen(false);
      dispatchPvpAction({ type: 'readyNextRound' });
      return;
    }
    setGameState((prev) => {
      const next = proceedNextRound(prev);
      if (next.shuffleCount > prev.shuffleCount) {
        soundEngine.playShuffle();
      } else {
        soundEngine.playCardSlide();
      }
      return next;
    });
  }, [dispatchPvpAction]);

  const handleAdvanceStage = useCallback(() => {
    soundEngine.playShuffle();
    setGameState((prev) => advanceToNextStage(prev));
  }, []);

  const pvpHudInfo = useMemo<PvpHudInfo | null>(() => {
    if (!pvpSession || !pvpWireSnapshot) return null;
    const mySeat =
      pvpSession.role === 'host' ? pvpWireSnapshot.host : pvpWireSnapshot.guest;
    const oppSeat =
      pvpSession.role === 'host' ? pvpWireSnapshot.guest : pvpWireSnapshot.host;
    return {
      mode: pvpSession.mode,
      role: pvpSession.role,
      roomCode: pvpSession.roomCode,
      localName: pvpSession.localName,
      remoteName: pvpSession.remoteName,
      isMyTurn:
        pvpWireSnapshot.phase === 'playing' &&
        pvpWireSnapshot.activeTurn === pvpSession.role,
      myBetLocked: mySeat.betLocked,
      oppBetLocked: oppSeat.betLocked,
      oppBet: oppSeat.currentBet,
      myReadyNext: mySeat.readyForNextRound,
      oppReadyNext: oppSeat.readyForNextRound,
    };
  }, [pvpSession, pvpWireSnapshot]);

  const pvpStatusModalInfo = useMemo<PvpStatusModalInfo | null>(() => {
    if (!pvpSession || !pvpWireSnapshot) return null;
    const mySeat =
      pvpSession.role === 'host' ? pvpWireSnapshot.host : pvpWireSnapshot.guest;
    const oppSeat =
      pvpSession.role === 'host' ? pvpWireSnapshot.guest : pvpWireSnapshot.host;
    return {
      mode: pvpSession.mode,
      remoteName: pvpSession.remoteName,
      disconnected: pvpDisconnected,
      myRematchRequested: mySeat.rematchRequested,
      oppRematchRequested: oppSeat.rematchRequested,
      onRequestRematch: () => dispatchPvpAction({ type: 'requestRematch' }),
    };
  }, [dispatchPvpAction, pvpDisconnected, pvpSession, pvpWireSnapshot]);

  const activeStatusModalMode: 'paused' | 'stageClear' | 'victory' | 'gameOver' | null =
    shellMode === 'paused'
      ? 'paused'
      : shellMode === 'playing' && pvpSession && pvpDisconnected
        ? 'gameOver'
        : shellMode === 'playing' &&
            (effectiveGameState.phase === 'stageClear' ||
              effectiveGameState.phase === 'victory' ||
              effectiveGameState.phase === 'gameOver')
          ? effectiveGameState.phase
          : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#030304]">
      {/* Isolated 3D WebGL Viewport */}
      <div
        ref={canvasMountRef}
        data-testid="three-canvas-container"
        className="fixed inset-0 z-0"
      />

      {/* Title Screen */}
      {shellMode === 'title' && (
        <TitleScreen
          difficulty={gameState.difficulty}
          unlockedCount={unlockedAchievements.length}
          totalAchievements={ACHIEVEMENTS.length}
          muted={muted}
          onChangeDifficulty={handleChangeDifficulty}
          onStart={handleStart}
          onOpenOnline={() => {
            soundEngine.unlockAndStartBgm();
            setShowOnline(true);
          }}
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenRules={() => setShowRules(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {shellMode === 'playing' && (
        <GameHUD
          state={effectiveGameState}
          muted={muted}
          pvpInfo={pvpHudInfo}
          hoverTooltip={hoverTooltip}
          onChangeBet={handleChangeBet}
          onShuffle={handleShuffle}
          onDeal={handleDeal}
          onHit={handleHit}
          onStand={handleStand}
          onCancelTargeting={() => {
            if (pvpSessionRef.current) {
              setPvpLocalTargeting(null);
            } else {
              setGameState((prev) => cancelTargeting(prev));
            }
          }}
          onOpenShop={() => {
            if (pvpSessionRef.current) {
              setPvpLocalShopOpen(true);
            } else {
              setGameState((prev) => openShop(prev));
            }
          }}
          onNextRound={handleNextRound}
          onToggleMute={handleToggleMute}
          onPause={() => setShellMode('paused')}
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {/* Inter-round Shop Modal */}
      {shellMode === 'playing' && effectiveGameState.phase === 'shop' && (
        <ShopModal
          chips={effectiveGameState.chips}
          inventory={effectiveGameState.inventory}
          message={effectiveGameState.roundMessage}
          onBuy={handleBuyShopItem}
          onContinue={handleNextRound}
        />
      )}

      {/* Pause / Stage Clear / Victory / Game Over Modals */}
      {activeStatusModalMode && (
        <StatusModal
          mode={activeStatusModalMode}
          state={effectiveGameState}
          pvpStatus={pvpStatusModalInfo}
          onChangeDifficulty={handleChangeDifficulty}
          onResume={() => setShellMode('playing')}
          onAdvanceStage={handleAdvanceStage}
          onRestart={handleRestart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {/* Online PvP Modal (PeerJS Quick Play + Room Match) */}
      {showOnline && shellMode === 'title' && (
        <OnlineModal
          initialRoomCode={urlRoomCode}
          initialPlayerName={playerName}
          status={peerStatus}
          onStartQuickPlay={handleStartQuickPlay}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onCancel={handleCancelOnline}
          onClose={() => {
            handleCancelOnline();
            setShowOnline(false);
          }}
        />
      )}

      {/* Achievements & Rules Modals */}
      {showAchievements && (
        <AchievementsModal
          unlockedIds={unlockedAchievements}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {/* Achievement Unlock Notification */}
      <AchievementToast achievement={toastQueue[0] ?? null} />
    </div>
  );
}
