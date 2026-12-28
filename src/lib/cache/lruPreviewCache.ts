/**
 * Bounded LRU Memory Cache for rendered page previews & thumbnails.
 * Automatically revokes ObjectURLs upon eviction to prevent RAM leaks.
 */

export interface CachedPreviewEntry {
  objectUrl: string;
  width: number;
  height: number;
  scale: number;
}

class LruUrlCache {
  private map = new Map<string, CachedPreviewEntry>();
  private maxEntries: number;

  constructor(maxEntries: number) {
    this.maxEntries = maxEntries;
  }

  get(key: string): CachedPreviewEntry | undefined {
    const val = this.map.get(key);
    if (!val) return undefined;
    // Refresh recency
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  set(key: string, entry: CachedPreviewEntry): void {
    const existing = this.map.get(key);
    if (existing) {
      if (existing.objectUrl !== entry.objectUrl && existing.objectUrl.startsWith("blob:")) {
        URL.revokeObjectURL(existing.objectUrl);
      }
      this.map.delete(key);
    } else if (this.map.size >= this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        const oldest = this.map.get(oldestKey);
        if (oldest?.objectUrl.startsWith("blob:")) {
          URL.revokeObjectURL(oldest.objectUrl);
        }
        this.map.delete(oldestKey);
      }
    }
    this.map.set(key, entry);
  }

  deleteByPrefix(prefix: string): void {
    for (const [k, v] of this.map.entries()) {
      if (k.startsWith(prefix)) {
        if (v.objectUrl.startsWith("blob:")) {
          URL.revokeObjectURL(v.objectUrl);
        }
        this.map.delete(k);
      }
    }
  }

  clear(): void {
    for (const v of this.map.values()) {
      if (v.objectUrl.startsWith("blob:")) {
        URL.revokeObjectURL(v.objectUrl);
      }
    }
    this.map.clear();
  }
}

export const previewMemoryCache = new LruUrlCache(18);
export const thumbnailMemoryCache = new LruUrlCache(60);

export function clearAllMemoryPreviewCaches(): void {
  previewMemoryCache.clear();
  thumbnailMemoryCache.clear();
}
