// ============================================================================
// logic/__tests__/roundState.test.js
// ----------------------------------------------------------------------------
// Covers logic/roundState.js's resume-the-result-screen record: the masks
// round-trip as bigints, Reset clears the entry, and entries written by older
// builds (a bare array, or an object carrying the old Pro-mode flag) still
// resume the board.
// ============================================================================

import { describe, it, expect, beforeEach } from 'vitest';
import { getFinishedMasks, recordRoundFinished, clearRoundFinished } from '../roundState.js';

const ROUND_STATE_KEY = 'dot-hop:round-state';

beforeEach(() => {
  window.localStorage.clear();
});

describe('roundState', () => {
  it('has nothing stored by default', () => {
    expect(getFinishedMasks(842)).toBeUndefined();
  });

  it('round-trips masks as bigints', () => {
    recordRoundFinished(842, [7n, 0n, 260n]);
    expect(getFinishedMasks(842)).toEqual([7n, 0n, 260n]);
  });

  it('keeps each puzzle independent', () => {
    recordRoundFinished(842, [7n]);
    recordRoundFinished(843, [3n]);
    expect(getFinishedMasks(842)).toEqual([7n]);
    expect(getFinishedMasks(843)).toEqual([3n]);
  });

  it('overwrites a previous finish of the same puzzle', () => {
    recordRoundFinished(842, [7n]);
    recordRoundFinished(842, [3n]);
    expect(getFinishedMasks(842)).toEqual([3n]);
  });

  it('clears an entry on Reset', () => {
    recordRoundFinished(842, [7n]);
    clearRoundFinished(842);
    expect(getFinishedMasks(842)).toBeUndefined();
  });

  it('still resumes a legacy bare-array entry', () => {
    window.localStorage.setItem(ROUND_STATE_KEY, JSON.stringify({ 842: ['7', '0', '260'] }));
    expect(getFinishedMasks(842)).toEqual([7n, 0n, 260n]);
  });

  it('still resumes a legacy entry carrying the old Pro-mode flag', () => {
    window.localStorage.setItem(ROUND_STATE_KEY, JSON.stringify({ 842: { masks: ['7'], pro: true } }));
    expect(getFinishedMasks(842)).toEqual([7n]);
  });

  it('ignores an entry too malformed to resume', () => {
    window.localStorage.setItem(ROUND_STATE_KEY, JSON.stringify({ 842: { pro: true } }));
    expect(getFinishedMasks(842)).toBeUndefined();
  });
});
