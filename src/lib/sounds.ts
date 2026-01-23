/**
 * Theme-Matched Sound Effects System
 *
 * Generates era-appropriate sounds for each theme using Web Audio API.
 * No external audio files needed - all sounds are synthesized.
 */

export type Theme = 'winamp' | 'mainframe_70s' | 'homebrew_80s' | 'desktop_90s' | 'modern_10s' | 'futuristic_20s';

export type SoundEvent = 'send' | 'receive' | 'wakeWord' | 'connect' | 'disconnect' | 'error';

interface SoundConfig {
  frequencies: number[];      // Frequency sequence
  durations: number[];        // Duration for each frequency (ms)
  waveform: OscillatorType;   // 'sine', 'square', 'sawtooth', 'triangle'
  volume: number;             // 0-1
  delay?: number;             // Delay between notes (ms)
  sweep?: boolean;            // Smooth frequency sweep vs stepped
  noise?: {                   // Add noise component
    duration: number;
    volume: number;
  };
}

// ============================================
// THEME SOUND PACKS
// ============================================

const SOUND_PACKS: Record<Theme, Record<SoundEvent, SoundConfig>> = {
  // Winamp (2000s) - Digital, punchy, MP3 player vibes
  winamp: {
    send: {
      frequencies: [1000, 800],
      durations: [40, 40],
      waveform: 'square',
      volume: 0.12,
      sweep: true,
    },
    receive: {
      frequencies: [600, 800],
      durations: [60, 80],
      waveform: 'sine',
      volume: 0.1,
      sweep: true,
    },
    wakeWord: {
      frequencies: [400, 600, 800],
      durations: [60, 60, 80],
      waveform: 'sine',
      volume: 0.12,
      delay: 50,
    },
    connect: {
      frequencies: [500, 700],
      durations: [50, 50],
      waveform: 'square',
      volume: 0.08,
      noise: { duration: 30, volume: 0.05 },
    },
    disconnect: {
      frequencies: [400, 200],
      durations: [80, 120],
      waveform: 'square',
      volume: 0.1,
      sweep: true,
    },
    error: {
      frequencies: [200, 200],
      durations: [100, 100],
      waveform: 'sawtooth',
      volume: 0.15,
      delay: 80,
    },
  },

  // Mainframe (1970s) - Teletype, relay clicks, tape drive
  mainframe_70s: {
    send: {
      frequencies: [2000],
      durations: [25],
      waveform: 'square',
      volume: 0.08,
      noise: { duration: 15, volume: 0.1 },
    },
    receive: {
      frequencies: [1200],
      durations: [250],
      waveform: 'sine',
      volume: 0.1,
    },
    wakeWord: {
      frequencies: [800, 800, 800],
      durations: [30, 30, 30],
      waveform: 'square',
      volume: 0.1,
      delay: 60,
      noise: { duration: 20, volume: 0.08 },
    },
    connect: {
      frequencies: [200, 300, 400, 500],
      durations: [80, 80, 80, 80],
      waveform: 'sawtooth',
      volume: 0.06,
      sweep: true,
    },
    disconnect: {
      frequencies: [400, 200, 100, 50],
      durations: [100, 100, 150, 150],
      waveform: 'sawtooth',
      volume: 0.08,
      sweep: true,
    },
    error: {
      frequencies: [150, 150, 150],
      durations: [80, 80, 80],
      waveform: 'square',
      volume: 0.12,
      delay: 100,
    },
  },

  // Homebrew (1980s) - C64 SID chip, 8-bit chiptune
  homebrew_80s: {
    send: {
      frequencies: [1200],
      durations: [35],
      waveform: 'triangle',
      volume: 0.1,
    },
    receive: {
      frequencies: [440, 880, 1320],
      durations: [50, 50, 50],
      waveform: 'square',
      volume: 0.08,
      delay: 30,
    },
    wakeWord: {
      frequencies: [523, 659, 784], // C-E-G
      durations: [80, 80, 100],
      waveform: 'square',
      volume: 0.1,
      delay: 40,
    },
    connect: {
      frequencies: [200, 400, 600, 800],
      durations: [40, 40, 40, 60],
      waveform: 'square',
      volume: 0.08,
      delay: 20,
      noise: { duration: 50, volume: 0.06 },
    },
    disconnect: {
      frequencies: [800, 400, 200],
      durations: [80, 80, 120],
      waveform: 'sawtooth',
      volume: 0.1,
      sweep: true,
    },
    error: {
      frequencies: [220, 220, 220],
      durations: [60, 60, 60],
      waveform: 'square',
      volume: 0.12,
      delay: 80,
    },
  },

  // Desktop (1990s) - Windows 3.1/95, WAV system sounds
  desktop_90s: {
    send: {
      frequencies: [880],
      durations: [150],
      waveform: 'sine',
      volume: 0.1,
    },
    receive: {
      frequencies: [660, 880],
      durations: [120, 180],
      waveform: 'sine',
      volume: 0.1,
      delay: 50,
    },
    wakeWord: {
      frequencies: [523, 698, 880, 1047], // C-F-A-C chord
      durations: [100, 100, 100, 150],
      waveform: 'sine',
      volume: 0.1,
      delay: 30,
    },
    connect: {
      frequencies: [400, 600, 500, 700],
      durations: [40, 40, 40, 40],
      waveform: 'sine',
      volume: 0.08,
      delay: 20,
    },
    disconnect: {
      frequencies: [440, 220],
      durations: [100, 150],
      waveform: 'sine',
      volume: 0.1,
      sweep: true,
    },
    error: {
      frequencies: [330, 330],
      durations: [120, 120],
      waveform: 'sine',
      volume: 0.12,
      delay: 100,
    },
  },

  // Modern (2010s) - Material design, subtle, minimal
  modern_10s: {
    send: {
      frequencies: [600],
      durations: [40],
      waveform: 'sine',
      volume: 0.06,
    },
    receive: {
      frequencies: [800],
      durations: [60],
      waveform: 'sine',
      volume: 0.06,
    },
    wakeWord: {
      frequencies: [500, 700],
      durations: [60, 80],
      waveform: 'sine',
      volume: 0.08,
      sweep: true,
    },
    connect: {
      frequencies: [700],
      durations: [50],
      waveform: 'sine',
      volume: 0.05,
    },
    disconnect: {
      frequencies: [300],
      durations: [60],
      waveform: 'sine',
      volume: 0.06,
    },
    error: {
      frequencies: [400, 400],
      durations: [40, 40],
      waveform: 'sine',
      volume: 0.08,
      delay: 60,
    },
  },

  // Futuristic (2020s) - Sci-fi, Star Trek LCARS, holographic
  futuristic_20s: {
    send: {
      frequencies: [400, 800, 1200, 1600],
      durations: [30, 30, 30, 30],
      waveform: 'sine',
      volume: 0.08,
      sweep: true,
    },
    receive: {
      frequencies: [800, 1200],
      durations: [60, 80],
      waveform: 'sine',
      volume: 0.08,
      delay: 40,
    },
    wakeWord: {
      frequencies: [600, 900, 1200],
      durations: [60, 60, 80],
      waveform: 'sine',
      volume: 0.1,
      delay: 50,
    },
    connect: {
      frequencies: [300, 450, 600],
      durations: [100, 100, 150],
      waveform: 'sine',
      volume: 0.07,
      sweep: true,
    },
    disconnect: {
      frequencies: [800, 400, 200, 100],
      durations: [80, 80, 100, 140],
      waveform: 'sine',
      volume: 0.08,
      sweep: true,
    },
    error: {
      frequencies: [300, 300],
      durations: [100, 100],
      waveform: 'triangle',
      volume: 0.1,
      delay: 120,
    },
  },
};

// ============================================
// SOUND ENGINE
// ============================================

class ThemeSoundEngine {
  private audioContext: AudioContext | null = null;

  private getContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new AudioContext();
    }
    return this.audioContext;
  }

  /**
   * Play a sound event for the given theme
   * @param theme - The current UI theme
   * @param event - The sound event type
   * @param enabled - Whether sounds are enabled
   * @param volume - Master volume (0-100, default 100)
   */
  async play(theme: Theme, event: SoundEvent, enabled: boolean = true, volume: number = 100): Promise<void> {
    if (!enabled || volume <= 0) return;

    const config = SOUND_PACKS[theme]?.[event];
    if (!config) return;

    // Convert volume percentage to multiplier (0-1)
    const volumeMultiplier = Math.max(0, Math.min(100, volume)) / 100;

    try {
      const ctx = this.getContext();

      // Resume context if suspended (browser autoplay policy)
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      // Play noise component if configured
      if (config.noise) {
        this.playNoise(ctx, config.noise.duration, config.noise.volume * volumeMultiplier);
      }

      // Play tones
      if (config.sweep && config.frequencies.length > 1) {
        this.playSweep(ctx, config, volumeMultiplier);
      } else {
        this.playSequence(ctx, config, volumeMultiplier);
      }
    } catch {
      // Audio not available - fail silently
    }
  }

  /**
   * Play a frequency sweep (smooth transition between frequencies)
   */
  private playSweep(ctx: AudioContext, config: SoundConfig, volumeMultiplier: number): void {
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = config.waveform;

    const totalDuration = config.durations.reduce((a, b) => a + b, 0) / 1000;
    let currentTime = ctx.currentTime;

    // Set initial frequency
    oscillator.frequency.setValueAtTime(config.frequencies[0], currentTime);

    // Schedule frequency ramps
    for (let i = 1; i < config.frequencies.length; i++) {
      currentTime += config.durations[i - 1] / 1000;
      oscillator.frequency.linearRampToValueAtTime(config.frequencies[i], currentTime);
    }

    // Envelope with volume multiplier
    const effectiveVolume = config.volume * volumeMultiplier;
    gainNode.gain.setValueAtTime(effectiveVolume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + totalDuration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + totalDuration);
  }

  /**
   * Play a sequence of tones (stepped, with optional delay)
   */
  private playSequence(ctx: AudioContext, config: SoundConfig, volumeMultiplier: number): void {
    let startTime = ctx.currentTime;
    const delay = (config.delay || 0) / 1000;
    const effectiveVolume = config.volume * volumeMultiplier;

    config.frequencies.forEach((freq, i) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = config.waveform;
      oscillator.frequency.setValueAtTime(freq, startTime);

      const duration = config.durations[i] / 1000;

      // Attack and decay envelope with volume multiplier
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(effectiveVolume, startTime + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration);

      startTime += duration + delay;
    });
  }

  /**
   * Play white noise burst
   */
  private playNoise(ctx: AudioContext, durationMs: number, volume: number): void {
    const bufferSize = ctx.sampleRate * (durationMs / 1000);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Fill with white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * volume;
    }

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();

    source.buffer = buffer;
    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    gainNode.gain.setValueAtTime(volume, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    source.start(ctx.currentTime);
  }

  /**
   * Clean up audio context
   */
  dispose(): void {
    this.audioContext?.close();
    this.audioContext = null;
  }
}

// Singleton instance
let engineInstance: ThemeSoundEngine | null = null;

/**
 * Get the sound engine instance
 */
export function getSoundEngine(): ThemeSoundEngine {
  if (!engineInstance) {
    engineInstance = new ThemeSoundEngine();
  }
  return engineInstance;
}

/**
 * Create a theme-aware sound player
 * @param theme - The current UI theme
 * @param enabled - Whether sounds are enabled
 * @param volume - Master volume (0-100, default 100)
 */
export function createThemeSoundPlayer(theme: Theme, enabled: boolean, volume: number = 100) {
  const engine = getSoundEngine();

  return {
    playSend: () => engine.play(theme, 'send', enabled, volume),
    playReceive: () => engine.play(theme, 'receive', enabled, volume),
    playWakeWord: () => engine.play(theme, 'wakeWord', enabled, volume),
    playConnect: () => engine.play(theme, 'connect', enabled, volume),
    playDisconnect: () => engine.play(theme, 'disconnect', enabled, volume),
    playError: () => engine.play(theme, 'error', enabled, volume),
  };
}
