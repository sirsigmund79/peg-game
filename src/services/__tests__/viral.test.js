// ============================================================================
// services/__tests__/viral.test.js
// ----------------------------------------------------------------------------
// Covers services/viral.js's share text -- the one string this game sends out
// into the world, where a wrong claim is a wrong claim in public.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { buildShareText } from '../viral.js';

const BASE = {
  pegsRemaining: [1, 2],
  puzzleNumber: 842,
  formattedDate: 'September 3, 2026',
  rank: 'Genius',
};

describe('buildShareText', () => {
  it('puts the link straight after the pegs when there is no Tries line', () => {
    const lines = buildShareText(BASE).split('\n');
    const linkIndex = lines.findIndex((line) => line.startsWith('https://'));
    expect(linkIndex).toBeGreaterThan(0);
    expect(lines[linkIndex - 1]).toMatch(/[🔵🟣🟢🟡🟠🔴⚪🟤]/u);
  });

  it('puts Tries between the pegs and the link', () => {
    const lines = buildShareText({ ...BASE, tries: 3 }).split('\n');
    const triesIndex = lines.findIndex((line) => line.startsWith('Tries:'));
    expect(lines[triesIndex + 1]).toMatch(/^https:\/\//);
  });

  it('links a custom design without a day', () => {
    const text = buildShareText({ pegsRemaining: [1], puzzleNumber: null, formattedDate: null, rank: null });
    expect(text).toContain('?ref=share');
    expect(text).not.toContain('#/play/');
  });

  it('never reveals a move', () => {
    const text = buildShareText({ ...BASE, tries: 3 });
    expect(text).not.toMatch(/\bfrom\b|\bover\b|->/);
  });
});
