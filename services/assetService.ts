
import { ASSET_PLACEHOLDERS } from '../constants';

class AssetService {
  private cache: Map<string, HTMLImageElement> = new Map();

  public preloadImage(url: string): Promise<void> {
    if (this.cache.has(url)) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = url;
      img.onload = () => {
        this.cache.set(url, img);
        resolve();
      };
      img.onerror = () => {
        console.warn(`Failed to load asset: ${url}`);
        resolve(); // Resolve anyway to avoid blocking
      };
    });
  }

  /**
   * Get URL for a character avatar.
   * Looks for: /assets/images/avatars/{filename}
   */
  public getAvatarUrl(filename: string = 'default.png'): string {
    if (filename.startsWith('http')) return filename; // Support external URLs if needed
    // Assuming filename includes extension, or defaulting to .png if you prefer:
    const name = filename.includes('.') ? filename : `${filename}.png`;
    return `assets/images/avatars/${name}`; 
  }

  /**
   * Get URL for a location background image.
   * Looks for: /assets/images/bg/{filename}
   */
  public getBackgroundUrl(filename: string): string {
    if (!filename) return ASSET_PLACEHOLDERS.worldMap;
    if (filename.startsWith('http')) return filename;
    if (filename.startsWith('/assets')) return filename.substring(1); // Handle legacy absolute paths in data
    
    const name = filename.includes('.') ? filename : `${filename}.jpeg`;
    return `assets/images/bg/${name}`;
  }
  
  /**
   * Get the main world map texture
   */
  public getWorldMapUrl(): string {
     return 'assets/images/ui/map1.jpeg';
  }

  /**
   * Get URL for an item or UI icon.
   * Looks for: /assets/images/items/{filename}.png
   */
  public getItemUrl(filename: string): string {
    if (!filename) return '';
    const name = filename.includes('.') ? filename : `${filename}.png`;
    return `assets/images/items/${name}`;
  }
}

export const assetService = new AssetService();
