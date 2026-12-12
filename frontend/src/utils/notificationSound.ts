export type NotificationSoundPreset = 'chime' | 'bell' | 'ping' | 'double' | 'pop' | 'custom';

export interface NotificationSoundSettings {
  enabled: boolean;
  preset: NotificationSoundPreset;
  volume: number; // 0.0 to 1.0
  customAudioDataUrl?: string | null;
  customAudioName?: string | null;
}

export interface SoundPresetOption {
  id: Exclude<NotificationSoundPreset, 'custom'>;
  label: string;
  description: string;
}

export const NOTIFICATION_SOUND_PRESETS: SoundPresetOption[] = [
  { id: 'chime', label: 'Soft Chime', description: 'Warm two-note ascending chime' },
  { id: 'bell', label: 'Classic Bell', description: 'Clear harmonic desk bell ring' },
  { id: 'ping', label: 'Digital Ping', description: 'Crisp single high-clarity tone' },
  { id: 'double', label: 'Gentle Double', description: 'Two quick attention pulses' },
  { id: 'pop', label: 'Subtle Pop', description: 'Minimal soft bubble tap' },
];

export const DEFAULT_NOTIFICATION_SOUND_SETTINGS: NotificationSoundSettings = {
  enabled: true,
  preset: 'chime',
  volume: 0.7,
  customAudioDataUrl: null,
  customAudioName: null,
};

export const NOTIFICATION_SOUND_STORAGE_KEY = 'khatabook_notification_sound_settings';
export const NOTIFICATION_SOUND_EVENT = 'notificationSoundSettingsUpdated';

let sharedAudioCtx: AudioContext | null = null;
let pendingQueuedOverride: Partial<NotificationSoundSettings> | null = null;
let unlockListenersInstalled = false;

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
};

export const installAudioUnlockListeners = (): void => {
  if (typeof window === 'undefined' || unlockListenersInstalled) return;
  unlockListenersInstalled = true;

  const handleUserGesture = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (pendingQueuedOverride) {
          const next = pendingQueuedOverride;
          pendingQueuedOverride = null;
          void playNotificationSound(next);
        }
      }).catch(() => {});
      return;
    }

    if (pendingQueuedOverride) {
      const next = pendingQueuedOverride;
      pendingQueuedOverride = null;
      void playNotificationSound(next);
    }
  };

  window.addEventListener('pointerdown', handleUserGesture, { capture: true, passive: true });
  window.addEventListener('keydown', handleUserGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', handleUserGesture, { capture: true, passive: true });
};

if (typeof window !== 'undefined') {
  installAudioUnlockListeners();
}

export const getNotificationSoundSettings = (): NotificationSoundSettings => {
  try {
    const raw = localStorage.getItem(NOTIFICATION_SOUND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SOUND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<NotificationSoundSettings>;
    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.min(1, Math.max(0, parsed.volume))
        : DEFAULT_NOTIFICATION_SOUND_SETTINGS.volume;
    return {
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_NOTIFICATION_SOUND_SETTINGS.enabled,
      preset: parsed.preset || DEFAULT_NOTIFICATION_SOUND_SETTINGS.preset,
      volume,
      customAudioDataUrl: parsed.customAudioDataUrl ?? null,
      customAudioName: parsed.customAudioName ?? null,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_SOUND_SETTINGS };
  }
};

export const saveNotificationSoundSettings = (
  partial: Partial<NotificationSoundSettings>
): NotificationSoundSettings => {
  const current = getNotificationSoundSettings();
  const next: NotificationSoundSettings = {
    ...current,
    ...partial,
    volume:
      typeof partial.volume === 'number' && Number.isFinite(partial.volume)
        ? Math.min(1, Math.max(0, partial.volume))
        : current.volume,
  };
  try {
    localStorage.setItem(NOTIFICATION_SOUND_STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    console.error('Failed to persist notification sound settings:', err);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_SOUND_EVENT, { detail: next }));
  }
  return next;
};

interface ToneSegment {
  freq: number;
  startSec: number;
  durationSec: number;
  harmonicAmp?: number;
  sweepToFreq?: number;
  gain?: number;
}

const getPresetSegments = (preset: Exclude<NotificationSoundPreset, 'custom'>): ToneSegment[] => {
  switch (preset) {
    case 'chime':
      return [
        { freq: 587.33, startSec: 0, durationSec: 0.24, harmonicAmp: 0.22, gain: 0.55 }, // D5
        { freq: 880.0, startSec: 0.11, durationSec: 0.36, harmonicAmp: 0.18, gain: 0.6 }, // A5
      ];
    case 'bell':
      return [
        { freq: 1046.5, startSec: 0, durationSec: 0.52, harmonicAmp: 0.35, gain: 0.5 }, // C6
        { freq: 1567.98, startSec: 0.015, durationSec: 0.42, harmonicAmp: 0.15, gain: 0.28 },
      ];
    case 'ping':
      return [{ freq: 987.77, startSec: 0, durationSec: 0.28, harmonicAmp: 0.12, gain: 0.62 }];
    case 'double':
      return [
        { freq: 740.0, startSec: 0, durationSec: 0.14, harmonicAmp: 0.16, gain: 0.55 },
        { freq: 987.77, startSec: 0.17, durationSec: 0.22, harmonicAmp: 0.16, gain: 0.6 },
      ];
    case 'pop':
      return [
        {
          freq: 420,
          sweepToFreq: 760,
          startSec: 0,
          durationSec: 0.11,
          harmonicAmp: 0.05,
          gain: 0.65,
        },
      ];
  }
};

/**
 * Render tone segments into normalized mono PCM float samples (-1..1).
 */
const renderSegmentsToSamples = (segments: ToneSegment[], sampleRate: number): Float32Array => {
  const totalSec = segments.reduce(
    (max, seg) => Math.max(max, seg.startSec + seg.durationSec),
    0.2
  );
  const length = Math.ceil((totalSec + 0.04) * sampleRate);
  const buffer = new Float32Array(length);

  for (const seg of segments) {
    const startIdx = Math.floor(seg.startSec * sampleRate);
    const segSamples = Math.floor(seg.durationSec * sampleRate);
    const attackSamples = Math.max(1, Math.floor(0.012 * sampleRate));
    const gain = seg.gain ?? 0.55;
    const harmonicAmp = seg.harmonicAmp ?? 0.2;

    let phase = 0;
    let harmonicPhase = 0;

    for (let i = 0; i < segSamples && startIdx + i < length; i++) {
      const progress = i / segSamples;
      const freq = seg.sweepToFreq
        ? seg.freq + (seg.sweepToFreq - seg.freq) * Math.min(1, progress * 1.3)
        : seg.freq;

      phase += (2 * Math.PI * freq) / sampleRate;
      harmonicPhase += (2 * Math.PI * freq * 2) / sampleRate;

      const attack = i < attackSamples ? i / attackSamples : 1;
      const decay = Math.exp(-progress * 4.2);
      const env = attack * decay;

      const sample =
        (Math.sin(phase) + harmonicAmp * Math.sin(harmonicPhase)) * env * gain;
      buffer[startIdx + i] += sample;
    }
  }

  // Soft limiter to avoid clipping
  for (let i = 0; i < length; i++) {
    if (buffer[i] > 0.95) buffer[i] = 0.95;
    else if (buffer[i] < -0.95) buffer[i] = -0.95;
  }
  return buffer;
};

const encodeMonoWavBlob = (samples: Float32Array, sampleRate: number): Blob => {
  const dataSize = samples.length * 2;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
};

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to encode generated audio'));
    reader.readAsDataURL(blob);
  });

/**
 * Generate a downloadable WAV Blob for any built-in preset.
 */
export const generatePresetWavBlob = (
  preset: Exclude<NotificationSoundPreset, 'custom'> = 'chime',
  sampleRate = 44100
): Blob => {
  const samples = renderSegmentsToSamples(getPresetSegments(preset), sampleRate);
  return encodeMonoWavBlob(samples, sampleRate);
};

// Pentatonic pleasant frequencies (C5..E6) for generated melodies
const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

/**
 * Generate a fresh custom WAV notification chime and return its Data URL & name.
 */
export const generateCustomNotificationSound = async (): Promise<{
  dataUrl: string;
  name: string;
  wavBlob: Blob;
}> => {
  const baseIdx = Math.floor(Math.random() * 4);
  const f1 = PENTATONIC_FREQS[baseIdx];
  const f2 = PENTATONIC_FREQS[Math.min(PENTATONIC_FREQS.length - 1, baseIdx + 2)];
  const f3 = PENTATONIC_FREQS[Math.min(PENTATONIC_FREQS.length - 1, baseIdx + 3)];

  const segments: ToneSegment[] = [
    { freq: f1, startSec: 0, durationSec: 0.18, harmonicAmp: 0.24, gain: 0.5 },
    { freq: f2, startSec: 0.09, durationSec: 0.2, harmonicAmp: 0.2, gain: 0.55 },
    { freq: f3, startSec: 0.19, durationSec: 0.34, harmonicAmp: 0.18, gain: 0.52 },
  ];

  const samples = renderSegmentsToSamples(segments, 44100);
  const wavBlob = encodeMonoWavBlob(samples, 44100);
  const dataUrl = await blobToDataUrl(wavBlob);
  const code = Math.floor(100 + Math.random() * 900);
  return {
    dataUrl,
    name: `Generated-Chime-${code}.wav`,
    wavBlob,
  };
};

export interface PlayNotificationSoundOptions extends Partial<NotificationSoundSettings> {
  queueIfBlocked?: boolean;
}

/**
 * Play the currently configured (or overridden) notification sound safely.
 */
export const playNotificationSound = async (
  override?: PlayNotificationSoundOptions
): Promise<boolean> => {
  installAudioUnlockListeners();

  const current = getNotificationSoundSettings();
  const effective: NotificationSoundSettings = {
    ...current,
    ...override,
  };

  if (!effective.enabled && override?.enabled !== true) {
    return false;
  }

  const volume = Math.min(1, Math.max(0, effective.volume ?? 0.7));
  if (volume <= 0) return false;

  if (effective.preset === 'custom' && effective.customAudioDataUrl) {
    try {
      const audio = new Audio(effective.customAudioDataUrl);
      audio.volume = volume;
      await audio.play();
      pendingQueuedOverride = null;
      return true;
    } catch (err) {
      if (
        override?.queueIfBlocked &&
        err instanceof DOMException &&
        err.name === 'NotAllowedError'
      ) {
        pendingQueuedOverride = { ...effective, enabled: true };
        return false;
      }
      // Otherwise fall back cleanly to built-in chime
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await Promise.race([
        ctx.resume().catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 100)),
      ]);
    }

    if ((ctx.state as string) !== 'running') {
      if (override?.queueIfBlocked) {
        pendingQueuedOverride = { ...effective, enabled: true };
      }
      return false;
    }

    const presetKey: Exclude<NotificationSoundPreset, 'custom'> =
      effective.preset === 'custom' ? 'chime' : effective.preset;
    const samples = renderSegmentsToSamples(getPresetSegments(presetKey), ctx.sampleRate);
    const audioBuffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    audioBuffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(volume, ctx.currentTime);

    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    source.start();
    pendingQueuedOverride = null;
    return true;
  } catch {
    if (override?.queueIfBlocked) {
      pendingQueuedOverride = { ...effective, enabled: true };
    }
    return false;
  }
};
