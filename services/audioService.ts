
// MAP YOUR FILES HERE
// Key: The ID used in code
// Value: The filename inside /assets/sounds/
const SOUND_MANIFEST: Record<string, string> = {
    // UI Sounds
    'click': 'ui_click.mp3',
    'success': 'ui_success.mp3',
    'error': 'ui_error.mp3',
    'reset': 'ui_reset.mp3',
    'equip': 'ui_equip.mp3',
    
    // Combat Sounds
    'clash': 'combat_hit.wav',
    'hurt': 'combat_hurt.wav',
    'miss': 'combat_miss.wav',
    
    // Spells / VFX
    'fire': 'spell_fire.mp3',
    'ice': 'spell_ice.mp3',
    'lightning': 'spell_lightning.mp3',
    'heal': 'spell_heal.mp3',
    'buff': 'spell_buff.mp3',
    'shield': 'spell_shield.mp3',
    'curse': 'spell_curse.mp3',
    'teleport': 'spell_teleport.mp3'
};

class AudioService {
  private audioContext: AudioContext | null = null;
  private isMuted: boolean = false;
  private bufferCache: Map<string, AudioBuffer> = new Map();

  private getContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return this.audioContext;
  }

  public toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.audioContext) {
      if (this.isMuted) {
         this.audioContext.suspend();
      } else {
         this.audioContext.resume();
      }
    }
    return this.isMuted;
  }

  public async loadSound(key: string): Promise<AudioBuffer | null> {
      if (this.bufferCache.has(key)) return this.bufferCache.get(key)!;

      const filename = SOUND_MANIFEST[key];
      if (!filename) return null; 

      try {
          const response = await fetch(`assets/sounds/${filename}`);
          if (!response.ok) throw new Error(`HTTP error ${response.status}`);
          
          const arrayBuffer = await response.arrayBuffer();
          const ctx = this.getContext();
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
          
          this.bufferCache.set(key, audioBuffer);
          return audioBuffer;
      } catch (e) {
          // Silent fail on missing assets, we will use synth fallback
          return null;
      }
  }

  /**
   * Procedurally generates a sound effect if the file is missing.
   */
  private synthesizeSound(type: string, volume: number) {
      const ctx = this.getContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.connect(gain);
      gain.connect(ctx.destination);

      const duration = 0.3;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

      // Sound Profiles
      if (type === 'clash' || type === 'blunt' || type === 'force') {
          // Low Thud / Noise
          osc.type = 'square';
          osc.frequency.setValueAtTime(150, now);
          osc.frequency.exponentialRampToValueAtTime(40, now + duration);
      } 
      else if (type === 'miss') {
          // Swish
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(600, now);
          osc.frequency.linearRampToValueAtTime(100, now + 0.2);
          gain.gain.setValueAtTime(volume * 0.5, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.2);
      }
      else if (type === 'fire' || type === 'divine_fire') {
          // Hissing
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(500, now);
          osc.frequency.linearRampToValueAtTime(100, now + 0.5);
          gain.gain.setValueAtTime(volume * 0.5, now);
          gain.gain.linearRampToValueAtTime(0, now + 0.5);
      }
      else if (type === 'ice' || type === 'glass') {
          // High ping
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2000, now);
          osc.frequency.exponentialRampToValueAtTime(1000, now + 0.1);
      }
      else if (type === 'lightning') {
          // Zap
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(1000, now);
          osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
          // Vibrato
          const lfo = ctx.createOscillator();
          lfo.frequency.value = 50;
          const lfoGain = ctx.createGain();
          lfoGain.gain.value = 500;
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(now);
          lfo.stop(now + 0.2);
      }
      else if (type === 'heal' || type === 'buff') {
          // Rising Chime
          osc.type = 'sine';
          osc.frequency.setValueAtTime(400, now);
          osc.frequency.linearRampToValueAtTime(800, now + 0.5);
      }
      else if (type === 'error') {
          // Buzz
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(100, now);
          osc.frequency.linearRampToValueAtTime(50, now + 0.2);
      }
      else if (type === 'success' || type === 'click') {
          // Click
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(800, now);
          osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
      }
      else {
          // Default blip
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(220, now + 0.1);
      }

      osc.start(now);
      osc.stop(now + 0.5);
  }

  private async playBuffer(key: string, volume: number = 1.0, pitch: number = 1.0) {
      if (this.isMuted) return;
      
      const ctx = this.getContext();
      if (ctx.state === 'suspended') await ctx.resume();

      // Try to get from cache, or load on the fly
      let buffer = this.bufferCache.get(key);
      
      // If not in cache, try loading. 
      if (!buffer) {
          buffer = await this.loadSound(key);
      }

      // If still no buffer (file missing), use Synth
      if (!buffer) {
          this.synthesizeSound(key, volume);
          return;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = pitch * (0.95 + Math.random() * 0.1); 

      const gainNode = ctx.createGain();
      gainNode.gain.value = volume;

      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      source.start(0);
  }

  // --- PUBLIC API ---

  public playUiSound(type: 'click' | 'success' | 'error' | 'reset' | 'clash' | 'hurt' | 'equip' | 'miss') {
      let vol = 0.5;
      if (type === 'error') vol = 0.3;
      if (type === 'clash') vol = 0.6;
      if (type === 'miss') vol = 0.3;
      
      this.playBuffer(type, vol);
  }

  public playSpellSound(type: string) {
      // Map complex spell types to simpler sound keys if needed
      let soundKey = type;
      
      if (type === 'fire_bolt') soundKey = 'fire';
      if (type === 'mage_armor') soundKey = 'shield';
      if (type === 'chain_lightning') soundKey = 'lightning';
      if (type === 'hex' || type === 'drain') soundKey = 'curse';
      if (type === 'speed' || type === 'strength') soundKey = 'buff';
      if (type === 'stone') soundKey = 'buff';

      // If generic match
      if (type.includes('fire')) soundKey = 'fire';
      else if (type.includes('ice') || type.includes('cold')) soundKey = 'ice';
      else if (type.includes('heal')) soundKey = 'heal';

      this.playBuffer(soundKey, 0.6);
  }
}

export const audioService = new AudioService();
