import type {
  AnimationSpeed,
  AutoRollOption,
  GameSettings,
  GraphicsQuality,
  LightingMode,
  PlayerPanelPosition,
} from '../types/game';

export const SETTINGS_STORAGE_KEY = 'monopoli-indonesia-settings-v1';

export const DEFAULT_SETTINGS: GameSettings = {
  playerPanelPosition: 'left',
  showCityLabels: false,
  showTableCash: true,
  showHoverTooltip: true,
  lightingMode: 'day',
  graphicsQuality: 'high',
  followPawn: false,
  animationSpeed: 1,
  isMuted: false,
  volume: 80,
  bgmEnabled: false,
  bgmVolume: 35,
  autoRollSeconds: 10,
};

const VALID_PANEL_POSITIONS: PlayerPanelPosition[] = ['left', 'right', 'compact'];
const VALID_LIGHTING_MODES: LightingMode[] = ['day', 'night'];
const VALID_GRAPHICS: GraphicsQuality[] = ['low', 'medium', 'high'];
const VALID_SPEEDS: AnimationSpeed[] = [1, 1.5];
const VALID_AUTO_ROLL: AutoRollOption[] = [5, 10, 15, 0];

export function loadGameSettings(fallbackMuted = false): GameSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_SETTINGS, isMuted: fallbackMuted };
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS, isMuted: fallbackMuted };
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>;

    const playerPanelPosition = VALID_PANEL_POSITIONS.includes(
      parsed.playerPanelPosition as PlayerPanelPosition
    )
      ? (parsed.playerPanelPosition as PlayerPanelPosition)
      : DEFAULT_SETTINGS.playerPanelPosition;

    const lightingMode = VALID_LIGHTING_MODES.includes(
      parsed.lightingMode as LightingMode
    )
      ? (parsed.lightingMode as LightingMode)
      : DEFAULT_SETTINGS.lightingMode;

    const graphicsQuality = VALID_GRAPHICS.includes(
      parsed.graphicsQuality as GraphicsQuality
    )
      ? (parsed.graphicsQuality as GraphicsQuality)
      : DEFAULT_SETTINGS.graphicsQuality;

    const animationSpeed = VALID_SPEEDS.includes(
      parsed.animationSpeed as AnimationSpeed
    )
      ? (parsed.animationSpeed as AnimationSpeed)
      : DEFAULT_SETTINGS.animationSpeed;

    const autoRollSeconds = VALID_AUTO_ROLL.includes(
      parsed.autoRollSeconds as AutoRollOption
    )
      ? (parsed.autoRollSeconds as AutoRollOption)
      : DEFAULT_SETTINGS.autoRollSeconds;

    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
        : DEFAULT_SETTINGS.volume;

    const bgmVolume =
      typeof parsed.bgmVolume === 'number' && Number.isFinite(parsed.bgmVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.bgmVolume)))
        : DEFAULT_SETTINGS.bgmVolume;

    return {
      playerPanelPosition,
      showCityLabels:
        typeof parsed.showCityLabels === 'boolean'
          ? parsed.showCityLabels
          : DEFAULT_SETTINGS.showCityLabels,
      showTableCash:
        typeof parsed.showTableCash === 'boolean'
          ? parsed.showTableCash
          : DEFAULT_SETTINGS.showTableCash,
      showHoverTooltip:
        typeof parsed.showHoverTooltip === 'boolean'
          ? parsed.showHoverTooltip
          : DEFAULT_SETTINGS.showHoverTooltip,
      lightingMode,
      graphicsQuality,
      followPawn:
        typeof parsed.followPawn === 'boolean'
          ? parsed.followPawn
          : DEFAULT_SETTINGS.followPawn,
      animationSpeed,
      isMuted:
        typeof parsed.isMuted === 'boolean' ? parsed.isMuted : fallbackMuted,
      volume,
      bgmEnabled:
        typeof parsed.bgmEnabled === 'boolean'
          ? parsed.bgmEnabled
          : DEFAULT_SETTINGS.bgmEnabled,
      bgmVolume,
      autoRollSeconds,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, isMuted: fallbackMuted };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
