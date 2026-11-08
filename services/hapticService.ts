
import { VFXType } from '../types';

class HapticService {
  private isEnabled: boolean = true;

  public setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
  }

  /**
   * Core vibrate function wrapper
   * @param pattern milliseconds or array of milliseconds (e.g. [200, 100, 200])
   */
  public vibrate(pattern: number | number[]) {
    if (!this.isEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  // --- PRESETS ---

  public impactLight() {
    this.vibrate(10); // UI Click
  }

  public impactMedium() {
    this.vibrate(40); // Standard hit
  }

  public impactHeavy() {
    this.vibrate([80, 50, 80]); // Crit or heavy hit
  }

  public error() {
    this.vibrate([30, 50, 30, 50, 30]); // "Buzz buzz"
  }

  public success() {
    this.vibrate([50, 50, 100]); 
  }

  /**
   * Triggers specific vibrations based on the visual effect type
   */
  public playEffectHaptics(vfx: VFXType) {
    if (!this.isEnabled || !vfx) return;

    switch (vfx) {
      // PHYSICAL
      case 'slash':
         this.vibrate([10, 20, 10]); // Quick sharp friction
         break;
      case 'pierce':
         this.vibrate(20); // Very short, sharp
         break;
      case 'blunt':
         this.vibrate([60, 20]); // Heavy dull impact
         break;
      case 'force':
         this.vibrate(40);
         break;

      // HEAVY / BUFF SPELLS
      case 'strength': // Bull's Strength
      case 'stone':    // Stoneflesh
        // A rising rumble feeling
        this.vibrate([50, 30, 100, 30, 200]); 
        break;

      case 'frenzy':
        // Chaotic rapid pulses
        this.vibrate([30, 30, 30, 30, 50, 50, 100]); 
        break;

      // ELEMENTAL
      case 'fire':
      case 'divine_fire':
        this.vibrate([100, 50, 80]); 
        break;
      
      case 'lightning':
      case 'chain_lightning':
        this.vibrate([20, 30, 20, 30, 100]); // Sharp zaps
        break;
        
      case 'ice':
      case 'slow':
        this.vibrate(200); // Single long freeze
        break;

      // RESTORATION
      case 'heal':
      case 'buff':
      case 'speed':
        this.vibrate([40, 60, 80]); // Rising positive feel
        break;

      // NEGATIVE
      case 'poison':
      case 'acid':
      case 'drain':
      case 'hex':
        this.vibrate([200, 100, 50]); // Waning feeling
        break;

      // DEFENSIVE
      case 'shield':
      case 'mage_armor':
        this.vibrate(50); // Short solid thud
        break;

      default:
        this.vibrate(20);
    }
  }
}

export const hapticService = new HapticService();
