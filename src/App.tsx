import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioSettings,
  BiomeType,
  CharacterId,
  GameSettings,
  GameState,
  RunTelemetry,
  SaveData,
  UpgradeId,
} from './types/game';
import { GameEngine } from './engine/GameEngine';
import {
  canClaimDailyReward,
  claimDailyReward,
  loadSaveData,
  persistSaveData,
  purchaseCharacter,
  purchaseSkin,
  purchaseUpgrade,
  recordRunResult,
  resetAllProgress,
  spendCoins,
  updateSettings,
} from './systems/storage';
import { soundEngine } from './systems/audio';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { CharacterSelect } from './components/CharacterSelect';
import { PauseMenu } from './components/PauseMenu';
import { GameOverScreen } from './components/GameOverScreen';
import { ShopModal } from './components/ShopModal';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { HighScoresModal } from './components/HighScoresModal';
import { SettingsModal } from './components/SettingsModal';

type ActiveModal = 'none' | 'shop' | 'daily' | 'scores' | 'settings';

const INITIAL_TELEMETRY: RunTelemetry = {
  score: 0,
  distance: 0,
  coins: 0,
  speed: 20,
  multiplier: 1,
  biome: BiomeType.TEMPLE_JUNGLE,
  activePowerUps: [],
  turnPrompt: { active: false, direction: 'left', urgency: 0 },
  stumbleWarning: false,
  revivesUsed: 0,
  bannerMessage: null,
  lastDeathReason: '',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [telemetry, setTelemetry] = useState<RunTelemetry>(INITIAL_TELEMETRY);
  const [isNewBest, setIsNewBest] = useState(false);
  const [justClaimedCoins, setJustClaimedCoins] = useState<number | null>(null);
  const [runSavedForGameOver, setRunSavedForGameOver] = useState(false);
  const runSavedRef = useRef(false);
  runSavedRef.current = runSavedForGameOver;
  const creditedRunCoinsRef = useRef(0);
  const runCountedRef = useRef(false);

  // Mount Three.js engine once in isolated container ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const initialSave = saveRef.current;
    soundEngine.applySettings(initialSave.settings.audio);

    const engine = new GameEngine(
      mount,
      initialSave.selectedCharacter,
      initialSave.selectedSkins[initialSave.selectedCharacter] ?? 'expedition',
      initialSave.upgrades,
      initialSave.settings,
      {
        onTelemetry: (t) => setTelemetry(t),
        onStateChange: (next) => setGameState(next),
        onGameOver: (finalTelemetry) => {
          setTelemetry(finalTelemetry);
          if (!runSavedRef.current) {
            const coinsDelta = Math.max(0, finalTelemetry.coins - creditedRunCoinsRef.current);
            creditedRunCoinsRef.current = finalTelemetry.coins;
            const shouldIncrementRun = !runCountedRef.current;
            runCountedRef.current = true;
            const { save: updated, isNewBest: newRecord } = recordRunResult(saveRef.current, {
              score: finalTelemetry.score,
              distance: finalTelemetry.distance,
              coins: finalTelemetry.coins,
              coinsDelta,
              incrementRuns: shouldIncrementRun,
              characterId: saveRef.current.selectedCharacter,
            });
            setSave(updated);
            setIsNewBest(newRecord);
            setRunSavedForGameOver(true);
          }
        },
      },
    );

    engineRef.current = engine;

    return () => {
      soundEngine.stopMusic();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync upgrades & settings changes into engine
  useEffect(() => {
    engineRef.current?.updateUpgrades(save.upgrades);
    engineRef.current?.updateSettings(save.settings);
  }, [save.upgrades, save.settings]);

  const handlePlay = useCallback(() => {
    soundEngine.playButtonClick();
    setActiveModal('none');
    setIsNewBest(false);
    setRunSavedForGameOver(false);
    creditedRunCoinsRef.current = 0;
    runCountedRef.current = false;
    const charId = saveRef.current.selectedCharacter;
    const skinId = saveRef.current.selectedSkins[charId] ?? 'expedition';
    engineRef.current?.setCharacterAppearance(charId, skinId);
    engineRef.current?.startNewRun();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    soundEngine.playButtonClick();
    setActiveModal('none');
    const charId = saveRef.current.selectedCharacter;
    const skinId = saveRef.current.selectedSkins[charId] ?? 'expedition';
    engineRef.current?.setCharacterAppearance(charId, skinId);
    engineRef.current?.setGameState(GameState.MENU);
  }, []);

  const handleOpenCharacters = useCallback(() => {
    soundEngine.playButtonClick();
    setActiveModal('none');
    engineRef.current?.setGameState(GameState.CHARACTER_SELECT);
  }, []);

  const handlePreviewCharacter = useCallback((charId: CharacterId, skinId: string) => {
    soundEngine.playButtonClick();
    engineRef.current?.setCharacterAppearance(charId, skinId);
  }, []);

  const handleEquipCharacter = useCallback((charId: CharacterId, skinId: string) => {
    soundEngine.playUnlock();
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        selectedCharacter: charId,
        selectedSkins: { ...prev.selectedSkins, [charId]: skinId },
      };
      persistSaveData(next);
      return next;
    });
    engineRef.current?.setCharacterAppearance(charId, skinId);
  }, []);

  const handleUnlockCharacter = useCallback((charId: CharacterId) => {
    const next = purchaseCharacter(saveRef.current, charId);
    if (!next) return;
    soundEngine.playUnlock();
    setSave(next);
    const skinId = next.selectedSkins[charId];
    engineRef.current?.setCharacterAppearance(charId, skinId);
  }, []);

  const handleUnlockSkin = useCallback((charId: CharacterId, skinId: string) => {
    const next = purchaseSkin(saveRef.current, charId, skinId);
    if (!next) return;
    soundEngine.playUnlock();
    setSave(next);
    engineRef.current?.setCharacterAppearance(charId, skinId);
  }, []);

  const handleBuyUpgrade = useCallback((upgradeId: UpgradeId) => {
    const next = purchaseUpgrade(saveRef.current, upgradeId);
    if (!next) return;
    soundEngine.playUnlock();
    setSave(next);
  }, []);

  const handleClaimDaily = useCallback(() => {
    const { save: next, rewardCoins } = claimDailyReward(saveRef.current);
    if (rewardCoins > 0) {
      soundEngine.playUnlock();
      setSave(next);
      setJustClaimedCoins(rewardCoins);
    }
  }, []);

  const handleSettingsChange = useCallback((nextSettings: GameSettings) => {
    const next = updateSettings(saveRef.current, nextSettings);
    setSave(next);
    soundEngine.applySettings(nextSettings.audio);
  }, []);

  const handleAudioChange = useCallback(
    (audio: AudioSettings) => {
      handleSettingsChange({ ...saveRef.current.settings, audio });
    },
    [handleSettingsChange],
  );

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const cur = saveRef.current.settings.audio;
    handleAudioChange({ ...cur, muted: !cur.muted });
  }, [handleAudioChange]);

  const handleRevive = useCallback((cost: number) => {
    const next = spendCoins(saveRef.current, cost);
    if (!next) return;
    setSave(next);
    setRunSavedForGameOver(false);
    engineRef.current?.reviveRun();
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = resetAllProgress();
    setSave(fresh);
    soundEngine.applySettings(fresh.settings.audio);
    engineRef.current?.setCharacterAppearance(
      fresh.selectedCharacter,
      fresh.selectedSkins[fresh.selectedCharacter],
    );
  }, []);

  const dailyAvailable = canClaimDailyReward(save);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b0e0d]">
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 w-full h-full" />

      {/* Main Menu Overlay */}
      {gameState === GameState.MENU && activeModal === 'none' && (
        <MainMenu
          save={save}
          hasDailyReward={dailyAvailable}
          onPlay={handlePlay}
          onOpenCharacters={handleOpenCharacters}
          onOpenShop={() => {
            soundEngine.playButtonClick();
            setActiveModal('shop');
          }}
          onOpenScores={() => {
            soundEngine.playButtonClick();
            setActiveModal('scores');
          }}
          onOpenDaily={() => {
            soundEngine.playButtonClick();
            setJustClaimedCoins(null);
            setActiveModal('daily');
          }}
          onOpenSettings={() => {
            soundEngine.playButtonClick();
            setActiveModal('settings');
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Interactive 3D Character Select Screen */}
      {gameState === GameState.CHARACTER_SELECT && (
        <CharacterSelect
          save={save}
          onPreview={handlePreviewCharacter}
          onSelectCharacter={handleEquipCharacter}
          onUnlockCharacter={handleUnlockCharacter}
          onUnlockSkin={handleUnlockSkin}
          onBack={handleReturnToMenu}
          onPlay={handlePlay}
        />
      )}

      {/* Live Gameplay HUD */}
      {gameState === GameState.PLAYING && (
        <GameHUD
          telemetry={telemetry}
          highScore={save.highScore}
          muted={save.settings.audio.muted}
          onPause={() => {
            soundEngine.playButtonClick();
            engineRef.current?.pauseRun();
          }}
          onToggleMute={handleToggleMute}
          onMobileAction={(action) => engineRef.current?.triggerAction(action)}
        />
      )}

      {/* Pause Overlay */}
      {gameState === GameState.PAUSED && (
        <PauseMenu
          audio={save.settings.audio}
          onResume={() => {
            soundEngine.playButtonClick();
            engineRef.current?.resumeRun();
          }}
          onRestart={handlePlay}
          onMainMenu={handleReturnToMenu}
          onChangeAudio={handleAudioChange}
        />
      )}

      {/* Game Over Screen */}
      {gameState === GameState.GAME_OVER && (
        <GameOverScreen
          telemetry={telemetry}
          bestScore={save.highScore}
          totalBankCoins={save.coins}
          isNewBest={isNewBest}
          onRevive={handleRevive}
          onPlayAgain={handlePlay}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Menu Modals */}
      {activeModal === 'shop' && (
        <ShopModal
          save={save}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={() => {
            soundEngine.playButtonClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'daily' && (
        <DailyRewardsModal
          save={save}
          canClaim={dailyAvailable}
          justClaimedCoins={justClaimedCoins}
          onClaim={handleClaimDaily}
          onClose={() => {
            soundEngine.playButtonClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'scores' && (
        <HighScoresModal
          save={save}
          onClose={() => {
            soundEngine.playButtonClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onChange={handleSettingsChange}
          onResetProgress={handleResetProgress}
          onClose={() => {
            soundEngine.playButtonClick();
            setActiveModal('none');
          }}
        />
      )}
    </main>
  );
}
