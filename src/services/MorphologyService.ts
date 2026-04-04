/**
 * MorphologyService — queries Ollama (llama3.1) for morpheme breakdowns
 * and morphologically related words. Results are cached in memory.
 */

export interface MorphemeInfo {
  part: string;
  type: string; // "prefix" | "root" | "suffix"
  meaning: string;
}

export interface MorphologyData {
  word: string;
  morphemes: MorphemeInfo[];
  related: string[]; // morphologically related words
}

const OLLAMA_URL = 'http://localhost:11434/api/generate';
const OLLAMA_MODEL = 'llama3.1';

export class MorphologyService {
  private cache: Map<string, MorphologyData> = new Map();

  async getMorphology(word: string): Promise<MorphologyData> {
    const key = word.toLowerCase().trim();
    const cached = this.cache.get(key);
    if (cached) return cached;

    try {
      const prompt = `For the word "${key}", provide: 1) Break it into morphemes (prefix, root, suffix) with meanings. 2) List 5 morphologically related English words suitable for a Year 6 student. Return ONLY valid JSON: {"morphemes":[{"part":"...","type":"prefix|root|suffix","meaning":"..."}],"related":["word1","word2"]}`;

      const res = await fetch(OLLAMA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: OLLAMA_MODEL, prompt, stream: false }),
      });

      if (!res.ok) {
        throw new Error(`Ollama returned ${res.status}`);
      }

      const body = (await res.json()) as { response?: string };
      const raw = body.response ?? '';

      // Extract JSON from the response (Ollama may wrap it in markdown fences)
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in Ollama response');

      const parsed = JSON.parse(jsonMatch[0]) as {
        morphemes?: MorphemeInfo[];
        related?: string[];
      };

      const data: MorphologyData = {
        word: key,
        morphemes: Array.isArray(parsed.morphemes) ? parsed.morphemes : [],
        related: Array.isArray(parsed.related) ? parsed.related : [],
      };

      this.cache.set(key, data);
      return data;
    } catch (err) {
      console.error('[MorphologyService] Ollama query failed:', err);
      const fallback: MorphologyData = { word: key, morphemes: [], related: [] };
      this.cache.set(key, fallback);
      return fallback;
    }
  }
}
