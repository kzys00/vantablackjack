import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AchievementsModal } from './components/AchievementsModal';
import { AchievementToast } from './components/AchievementToast';
import { GameHUD } from './components/GameHUD';
import { RulesModal } from './components/RulesModal';
import { ShopModal } from './components/ShopModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import {
  ACHIEVEMENTS,
  AchievementContext,
  evaluateAchievements,
  loadUnlockedAchievements,
  saveUnlockedAchievements,
} from './game/achievements';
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
import { AchievementDef, Difficulty, GameState, ItemId } from './game/types';
import { TableScene } from './three/TableScene';

type ShellMode = 'title' | 'playing' | 'paused';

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

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(),
  );
  const [muted, setMuted] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showRules, setShowRules] = useState(false);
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

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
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
      gameState.phase === 'gameOver' ||
      gameState.phase === 'victory'
    ) {
      bodyState = 'gameover';
    } else {
      bodyState = 'playing';
    }
    document.body.dataset.state = bodyState;
    soundEngine.setPaused(shellMode === 'paused');

    if (sceneRef.current) {
      sceneRef.current.syncState(gameState, shellMode === 'title');
    }
  }, [gameState, shellMode]);

  // Handlers invoked from UI & 3D raycasting
  const handleStart = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playShuffle();
    sceneRef.current?.triggerDeckShuffle();
    setShellMode('playing');
    setShowAchievements(false);
    setShowRules(false);
  }, []);

  const handleShuffle = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    setGameState((prev) => {
      const next = shuffleDeck(prev);
      if (next !== prev) {
        soundEngine.playShuffle();
      }
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleChangeBet = useCallback((bet: number) => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playChipClick();
    setGameState((prev) => ({
      ...prev,
      currentBet: clampBet(bet, prev.chips),
    }));
  }, []);

  const handleChangeDifficulty = useCallback((difficulty: Difficulty) => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playChipClick();
    setGameState((prev) => setDifficulty(prev, difficulty));
  }, []);

  const handleDeal = useCallback(() => {
    soundEngine.unlockAndStartBgm();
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
  }, []);

  const handleHit = useCallback(() => {
    soundEngine.unlockAndStartBgm();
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
  }, [checkAndGrantAchievements]);

  const handleStand = useCallback(() => {
    soundEngine.unlockAndStartBgm();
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
  }, [checkAndGrantAchievements]);

  const handleClick3DItem = useCallback(
    (itemId: ItemId) => {
      soundEngine.unlockAndStartBgm();
      const prev = gameStateRef.current;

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
    [checkAndGrantAchievements],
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
    [checkAndGrantAchievements],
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
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          !showAchievements &&
          !showRules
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
          setGameState((prev) => cancelTargeting(prev));
          return;
        }
        if (st.phase !== 'gameOver' && st.phase !== 'victory') {
          setShellMode((prev) => (prev === 'paused' ? 'playing' : 'paused'));
        }
        return;
      }

      if (mode !== 'playing' || showAchievements || showRules) return;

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
    handleHit,
    handleStand,
    handleStart,
    handleToggleMute,
    showAchievements,
    showRules,
  ]);

  const handleRestart = useCallback(() => {
    soundEngine.unlockAndStartBgm();
    soundEngine.playCardSlide();
    setGameState(createInitialGameState(Math.random, gameStateRef.current.difficulty));
    setShellMode('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    setGameState(createInitialGameState(Math.random, gameStateRef.current.difficulty));
    setShellMode('title');
  }, []);

  const handleBuyShopItem = useCallback(
    (itemId: ItemId) => {
      setGameState((prev) => {
        const next = buyShopItem(prev, itemId);
        if (next !== prev) {
          soundEngine.playChipClick();
          checkAndGrantAchievements(next);
        }
        return next;
      });
    },
    [checkAndGrantAchievements],
  );

  const handleNextRound = useCallback(() => {
    setGameState((prev) => {
      const next = proceedNextRound(prev);
      if (next.shuffleCount > prev.shuffleCount) {
        soundEngine.playShuffle();
      } else {
        soundEngine.playCardSlide();
      }
      return next;
    });
  }, []);

  const handleAdvanceStage = useCallback(() => {
    soundEngine.playShuffle();
    setGameState((prev) => advanceToNextStage(prev));
  }, []);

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
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenRules={() => setShowRules(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {shellMode === 'playing' && (
        <GameHUD
          state={gameState}
          muted={muted}
          hoverTooltip={hoverTooltip}
          onChangeBet={handleChangeBet}
          onShuffle={handleShuffle}
          onDeal={handleDeal}
          onHit={handleHit}
          onStand={handleStand}
          onCancelTargeting={() => setGameState((prev) => cancelTargeting(prev))}
          onOpenShop={() => setGameState((prev) => openShop(prev))}
          onNextRound={handleNextRound}
          onToggleMute={handleToggleMute}
          onPause={() => setShellMode('paused')}
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {/* Inter-round Shop Modal */}
      {shellMode === 'playing' && gameState.phase === 'shop' && (
        <ShopModal
          chips={gameState.chips}
          inventory={gameState.inventory}
          message={gameState.roundMessage}
          onBuy={handleBuyShopItem}
          onContinue={handleNextRound}
        />
      )}

      {/* Pause / Stage Clear / Victory / Game Over Modals */}
      {shellMode === 'paused' && (
        <StatusModal
          mode="paused"
          state={gameState}
          onChangeDifficulty={handleChangeDifficulty}
          onResume={() => setShellMode('playing')}
          onRestart={handleRestart}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {shellMode === 'playing' &&
        (gameState.phase === 'stageClear' ||
          gameState.phase === 'victory' ||
          gameState.phase === 'gameOver') && (
          <StatusModal
            mode={gameState.phase}
            state={gameState}
            onAdvanceStage={handleAdvanceStage}
            onRestart={handleRestart}
            onReturnTitle={handleReturnTitle}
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
