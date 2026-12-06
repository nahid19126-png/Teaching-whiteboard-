export type RamTier = '2gb' | '3gb' | '4gb' | '6gb' | '8gb' | '12gb+';
export type ProcessorTier = 'budget' | 'mid-range' | 'high-end';
export type MemoryMode = 'saver' | 'balanced' | 'performance';

export interface DeviceConfig {
  ram: RamTier;
  processor: ProcessorTier;
  memoryMode: MemoryMode;
  unlockMoreSlides: boolean;
}

export interface SlideLimits {
  maxSlides: number;
  activeBatchSize: number;
  isUnlockedOverride: boolean;
  profileSummary: string;
  warningNote: string | null;
}

export interface BatchRange {
  batchIndex: number;
  totalBatches: number;
  startIndex: number;
  endIndex: number; // exclusive
}

export const DEVICE_CONFIG_STORAGE_KEY = 'smart_teaching_board_device_config_v1';

export const RAM_OPTIONS: ReadonlyArray<{ id: RamTier; label: string }> = [
  { id: '2gb', label: '2 GB' },
  { id: '3gb', label: '3 GB' },
  { id: '4gb', label: '4 GB' },
  { id: '6gb', label: '6 GB' },
  { id: '8gb', label: '8 GB' },
  { id: '12gb+', label: '12 GB+' },
];

export const PROCESSOR_OPTIONS: ReadonlyArray<{
  id: ProcessorTier;
  label: string;
  shortLabel: string;
}> = [
  { id: 'budget', label: 'Budget / Entry', shortLabel: 'Budget / Entry' },
  { id: 'mid-range', label: 'Mid-Range', shortLabel: 'Mid-Range' },
  { id: 'high-end', label: 'High-End / Desktop', shortLabel: 'High-End / Desktop' },
];

export const MEMORY_MODE_OPTIONS: ReadonlyArray<{
  id: MemoryMode;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'saver',
    label: 'Battery & RAM Saver',
    subtitle: 'Smallest active batch, lowest memory',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    subtitle: 'Smooth teaching & steady memory',
  },
  {
    id: 'performance',
    label: 'High Performance (Unlock More Slides)',
    subtitle: 'Larger slide capacity & faster switching',
  },
];

export function getDefaultDeviceConfig(): DeviceConfig {
  return {
    ram: '4gb',
    processor: 'mid-range',
    memoryMode: 'balanced',
    unlockMoreSlides: false,
  };
}

const RAM_BASE_LIMITS: Record<
  RamTier,
  { maxSlides: number; batchSize: number; isLowRam: boolean }
> = {
  '2gb': { maxSlides: 15, batchSize: 10, isLowRam: true },
  '3gb': { maxSlides: 18, batchSize: 10, isLowRam: true },
  '4gb': { maxSlides: 20, batchSize: 12, isLowRam: true },
  '6gb': { maxSlides: 45, batchSize: 15, isLowRam: false },
  '8gb': { maxSlides: 100, batchSize: 25, isLowRam: false },
  '12gb+': { maxSlides: 150, batchSize: 35, isLowRam: false },
};

export function computeSlideLimits(config: DeviceConfig): SlideLimits {
  const ramSpec = RAM_BASE_LIMITS[config.ram] ?? RAM_BASE_LIMITS['4gb'];
  let maxSlides = ramSpec.maxSlides;
  let activeBatchSize = ramSpec.batchSize;

  // Processor tier adjustment
  if (config.processor === 'budget') {
    maxSlides = Math.round(maxSlides * 0.85);
    activeBatchSize = Math.min(activeBatchSize, 10);
  } else if (config.processor === 'high-end') {
    maxSlides = Math.round(maxSlides * 1.15);
    activeBatchSize = Math.min(40, activeBatchSize + 5);
  }

  // Storage / Memory mode adjustment
  if (config.memoryMode === 'saver') {
    maxSlides = Math.max(12, Math.round(maxSlides * 0.8));
    activeBatchSize = Math.max(8, Math.min(activeBatchSize, 10));
  } else if (config.memoryMode === 'performance') {
    maxSlides = Math.round(maxSlides * 1.35);
    activeBatchSize = Math.min(45, activeBatchSize + 5);
  }

  // Clamp sensible baseline ranges
  maxSlides = Math.max(12, Math.min(250, maxSlides));
  activeBatchSize = Math.max(8, Math.min(45, activeBatchSize));

  let warningNote: string | null = null;
  if (config.unlockMoreSlides) {
    maxSlides = Math.max(120, Math.min(300, maxSlides * 2));
    // Keep active batch safe on lower-RAM hardware even when total max slides is unlocked
    if (ramSpec.isLowRam || config.processor === 'budget') {
      activeBatchSize = Math.min(activeBatchSize, 12);
      warningNote =
        'Loading too many heavy slides on low RAM may reduce smoothness. Safe Batch Loading keeps only 10–12 slides active at once.';
    } else {
      warningNote =
        'Extended slide capacity unlocked. Heavy multi-slide decks still use batch loading to stay responsive.';
    }
  } else if (ramSpec.isLowRam && config.memoryMode === 'performance') {
    warningNote =
      'High Performance selected on lower RAM: active batch stays capped to prevent browser tab crashes.';
  }

  const ramLabel = RAM_OPTIONS.find((r) => r.id === config.ram)?.label ?? '4 GB';
  const cpuLabel =
    PROCESSOR_OPTIONS.find((p) => p.id === config.processor)?.shortLabel ??
    'Mid-Range';

  return {
    maxSlides,
    activeBatchSize,
    isUnlockedOverride: config.unlockMoreSlides,
    profileSummary: `${ramLabel} · ${cpuLabel}`,
    warningNote,
  };
}

export function autoDetectDeviceConfig(hints?: {
  deviceMemory?: number;
  hardwareConcurrency?: number;
}): DeviceConfig {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;

  const mem = hints?.deviceMemory ?? nav?.deviceMemory;
  const cores = hints?.hardwareConcurrency ?? nav?.hardwareConcurrency ?? 4;

  let ram: RamTier = '4gb';
  if (typeof mem === 'number' && Number.isFinite(mem)) {
    if (mem <= 2) ram = '2gb';
    else if (mem <= 3) ram = '3gb';
    else if (mem <= 4) ram = '4gb';
    else if (mem <= 6) ram = '6gb';
    else if (mem <= 8) ram = '8gb';
    else ram = '12gb+';
  } else {
    // Safari / browsers without deviceMemory: infer conservatively from CPU cores
    if (cores <= 2) ram = '2gb';
    else if (cores <= 4) ram = '4gb';
    else if (cores <= 8) ram = '8gb';
    else ram = '12gb+';
  }

  let processor: ProcessorTier = 'mid-range';
  if (cores <= 4 && (ram === '2gb' || ram === '3gb')) {
    processor = 'budget';
  } else if (cores >= 8 && (ram === '8gb' || ram === '12gb+')) {
    processor = 'high-end';
  }

  const memoryMode: MemoryMode =
    ram === '2gb' || ram === '3gb'
      ? 'saver'
      : processor === 'high-end'
      ? 'performance'
      : 'balanced';

  return {
    ram,
    processor,
    memoryMode,
    unlockMoreSlides: false,
  };
}

export function computeBatchRange(
  totalSlides: number,
  batchIndex: number,
  batchSize: number
): BatchRange {
  const safeTotal = Math.max(1, totalSlides);
  const safeSize = Math.max(1, batchSize);
  const totalBatches = Math.max(1, Math.ceil(safeTotal / safeSize));
  const clampedBatch = Math.max(0, Math.min(totalBatches - 1, batchIndex));
  const startIndex = clampedBatch * safeSize;
  const endIndex = Math.min(safeTotal, startIndex + safeSize);

  return {
    batchIndex: clampedBatch,
    totalBatches,
    startIndex,
    endIndex,
  };
}

export function getBatchForSlideIndex(
  slideIndex: number,
  batchSize: number
): number {
  const safeIdx = Math.max(0, slideIndex);
  const safeSize = Math.max(1, batchSize);
  return Math.floor(safeIdx / safeSize);
}

export function sanitizeDeviceConfig(raw: unknown): DeviceConfig {
  const fallback = getDefaultDeviceConfig();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<DeviceConfig>;

  const validRam = RAM_OPTIONS.some((r) => r.id === obj.ram)
    ? (obj.ram as RamTier)
    : fallback.ram;
  const validCpu = PROCESSOR_OPTIONS.some((p) => p.id === obj.processor)
    ? (obj.processor as ProcessorTier)
    : fallback.processor;
  const validMode = MEMORY_MODE_OPTIONS.some((m) => m.id === obj.memoryMode)
    ? (obj.memoryMode as MemoryMode)
    : fallback.memoryMode;

  return {
    ram: validRam,
    processor: validCpu,
    memoryMode: validMode,
    unlockMoreSlides: Boolean(obj.unlockMoreSlides),
  };
}

export function loadDeviceConfig(): DeviceConfig {
  try {
    const raw = window.localStorage.getItem(DEVICE_CONFIG_STORAGE_KEY);
    if (!raw) return getDefaultDeviceConfig();
    return sanitizeDeviceConfig(JSON.parse(raw));
  } catch {
    return getDefaultDeviceConfig();
  }
}

export function saveDeviceConfig(config: DeviceConfig): boolean {
  try {
    window.localStorage.setItem(
      DEVICE_CONFIG_STORAGE_KEY,
      JSON.stringify(sanitizeDeviceConfig(config))
    );
    return true;
  } catch {
    return false;
  }
}
