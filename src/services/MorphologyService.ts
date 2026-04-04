/**
 * MorphologyService — loads pre-generated morphology data from bundled cache.
 * Falls back to Ollama (gemma3:4b) for words not in the cache.
 */

export interface MorphemeInfo {
  part: string;
  type: string; // "prefix" | "root" | "suffix"
  meaning: string;
}

export interface MorphologyData {
  word: string;
  morphemes: MorphemeInfo[];
  definition: string;
  related: string[];
}

const OLLAMA_URL = 'http://localhost:11434/api/generate';
const OLLAMA_MODEL = 'gemma3:4b';

export class MorphologyService {
  private cache: Map<string, MorphologyData> = new Map();
  private bundledCache: Record<string, MorphologyData> = {};

  constructor(bundledCachePath?: string) {
    // Load bundled cache if path provided
    if (bundledCachePath) {
      try {
        const fs = require('fs');
        const raw = fs.readFileSync(bundledCachePath, 'utf-8');
        this.bundledCache = JSON.parse(raw);
        // Pre-populate the in-memory cache
        for (const [key, data] of Object.entries(this.bundledCache)) {
          this.cache.set(key, data as MorphologyData);
        }
        console.log(`[MorphologyService] Loaded ${Object.keys(this.bundledCache).length} words from bundled cache`);
      } catch (err) {
        console.warn('[MorphologyService] Could not load bundled cache:', err);
      }
    }
  }

  async getMorphology(word: string): Promise<MorphologyData> {
    const key = word.toLowerCase().trim();

    // Check cache first (instant)
    const cached = this.cache.get(key);
    if (cached) return cached;

    // Fall back to Ollama
    try {
      const prompt = `For the word "${key}", provide: 1) Break it into morphemes (prefix, root, suffix) with meanings. 2) A simple definition suitable for an 11-year-old child. 3) List 5 morphologically related English words. Return ONLY valid JSON: {"morphemes":[{"part":"...","type":"prefix|root|suffix","meaning":"..."}],"definition":"...","related":["word1","word2"]}`;

      const res = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: OLLAMA_MODEL, prompt, stream: false }),
      });

      if (!res.ok) throw new Error(`Ollama returned ${res.status}`);

      const body = (await res.json()) as { response?: string };
      const raw = body.response ?? '';
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found');

      const parsed = JSON.parse(jsonMatch[0]) as {
        morphemes?: MorphemeInfo[];
        definition?: string;
        related?: string[];
      };

      const data: MorphologyData = {
        word: key,
        morphemes: Array.isArray(parsed.morphemes) ? parsed.morphemes : [],
        definition: typeof parsed.definition === 'string' ? parsed.definition : '',
        related: Array.isArray(parsed.related) ? parsed.related : [],
      };

      this.cache.set(key, data);
      return data;
    } catch (err) {
      console.error('[MorphologyService] Ollama query failed:', err);
      const fallback: MorphologyData = { word: key, morphemes: [], definition: '', related: [] };
      this.cache.set(key, fallback);
      return fallback;
    }
  }
}
