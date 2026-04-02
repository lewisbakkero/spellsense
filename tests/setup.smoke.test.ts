import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

describe('Project setup smoke test', () => {
  it('should run a basic vitest assertion', () => {
    expect(1 + 1).toBe(2);
  });

  it('should run a basic fast-check property test', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        expect(a + b).toBe(b + a);
      }),
      { numRuns: 100 }
    );
  });

  it('should have TypeScript type checking working', () => {
    const greeting: string = 'Hello, SpellSense!';
    expect(typeof greeting).toBe('string');
  });
});
