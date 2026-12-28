import { describe, expect, it } from 'vitest';
import {
  MetrasonGame,
  explainSlot,
  getGameOutcome,
  getLegalBrickSlots,
  slotIndex,
  totalPyramidSlots,
} from './metrasonGame';
import { minimaxSearch } from '../ai/core/minimax';
import { alphaBetaSearch } from '../ai/core/alphaBeta';
import { chooseSmartGreedyAction } from '../ai/agents/agents';
import type { CapState } from './types';

function makeCap(
  id: 0 | 1 | 2,
  zone: 'inside' | 'margin',
  row: number,
  col: number,
  owner: -1 | 0 | 1 = -1,
  location: 'free' | 'wall' | 'reserve' = 'free'
): CapState {
  return { id, owner, location, zone, row, col };
}

describe('MetrasonGame rules engine', () => {
  it('computes pyramid slot counts and indexing accurately', () => {
    expect(totalPyramidSlots(1)).toBe(1);
    expect(totalPyramidSlots(5)).toBe(15);
    expect(totalPyramidSlots(13)).toBe(91);
    expect(totalPyramidSlots(15)).toBe(120);
    expect(slotIndex(4, 0, 0)).toBe(0);
    expect(slotIndex(4, 0, 3)).toBe(3);
    expect(slotIndex(4, 1, 0)).toBe(4);
    expect(slotIndex(4, 2, 1)).toBe(8);
    expect(slotIndex(4, 3, 0)).toBe(9);
  });

  it('enforces half-bond masonry support rule', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 4, 0),
        makeCap(1, 'inside', 3, 1),
        makeCap(2, 'margin', 3, 5),
      ],
    });
    let s = game.getInitialState();
    expect(explainSlot(s, 0, 0).legal).toBe(true);
    expect(explainSlot(s, 1, 0).legal).toBe(false);
    expect(explainSlot(s, 1, 0).reason).toBe('NO_SUPPORT');

    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 0 });
    expect(explainSlot(s, 1, 0).legal).toBe(false); // only left support

    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 1 });
    expect(explainSlot(s, 1, 0).legal).toBe(true); // both supports present
  });

  it('captures inside cap on exact match and blocks adjacent slots', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 0, 2),
        makeCap(1, 'inside', 3, 0),
        makeCap(2, 'margin', 4, 5),
      ],
    });
    let s = game.getInitialState();
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 2 });

    expect(s.caps[0].owner).toBe(0);
    expect(s.caps[0].location).toBe('wall');
    expect(explainSlot(s, 0, 1).reason).toBe('BLOCKED_BY_CAP');
    expect(explainSlot(s, 0, 3).reason).toBe('BLOCKED_BY_CAP');
    expect(explainSlot(s, 0, 0).legal).toBe(true);
    expect(explainSlot(s, 0, 4).legal).toBe(true);

    // Lifting the cap to reserve unblocks adjacent slots!
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 4 });
    s = game.applyAction(s, { type: 'PICKUP_CAP', capId: 0, row: 0, col: 2 });
    expect(s.caps[0].location).toBe('reserve');
    expect(explainSlot(s, 0, 1).legal).toBe(true);
    expect(explainSlot(s, 0, 3).legal).toBe(true);
  });

  it('prioritizes exact inside cap over margin cap on the same row (PDF §5.3)', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 0, 2),
        makeCap(1, 'margin', 0, -1),
        makeCap(2, 'inside', 4, 0),
      ],
    });
    let s = game.getInitialState();
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 2 });

    expect(s.caps[0].owner).toBe(0);
    expect(s.caps[0].location).toBe('wall');
    // Margin cap MUST remain free!
    expect(s.caps[1].owner).toBe(-1);
    expect(s.caps[1].location).toBe('free');
  });

  it('captures margin cap by row match when no inside cap matches', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'margin', 0, -2),
        makeCap(1, 'inside', 3, 0),
        makeCap(2, 'inside', 4, 0),
      ],
    });
    let s = game.getInitialState();
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 4 });

    expect(s.caps[0].owner).toBe(0);
    expect(s.caps[0].location).toBe('wall');
    expect(s.caps[0].row).toBe(0);
    expect(s.caps[0].col).toBe(4);
  });

  it('declares instant victory when one player owns all 3 caps', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'margin', 0, -1),
        makeCap(1, 'margin', 0, 5),
        makeCap(2, 'margin', 0, 6),
      ],
    });
    let s = game.getInitialState();
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 0 }); // P0 cap
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 4 }); // P1 cap
    expect(game.isTerminal(s)).toBe(false);

    // Give P0 3rd cap directly via state transition test
    const sAlmost = {
      ...s,
      caps: [
        makeCap(0, 'inside', 0, 0, 0, 'wall'),
        makeCap(1, 'inside', 0, 4, 0, 'reserve'),
        makeCap(2, 'inside', 2, 0, -1, 'free'),
      ],
      bricks: (() => {
        const b = new Array(totalPyramidSlots(5)).fill(-1);
        b[slotIndex(5, 0, 0)] = 0;
        b[slotIndex(5, 0, 1)] = 1;
        b[slotIndex(5, 0, 2)] = 0;
        b[slotIndex(5, 1, 0)] = 0;
        b[slotIndex(5, 1, 1)] = 1;
        return b;
      })(),
      currentPlayer: 0 as const,
    };
    const sWin = game.applyAction(sAlmost, { type: 'PLACE_BRICK', row: 2, col: 0 });
    expect(game.isTerminal(sWin)).toBe(true);
    expect(getGameOutcome(sWin).winner).toBe(0);
    expect(getGameOutcome(sWin).reason).toBe('THREE_CAPS');
  });

  it('allows end-game cap pickup rescue or PASS when stuck and losing', () => {
    const game = new MetrasonGame({ baseSize: 2 });
    // Base 2: row 0 has (0,0),(0,1); row 1 has (1,0)
    // Put P0 cap on (0,0), P1 brick on (0,1). No legal bricks left!
    const state = {
      baseSize: 2,
      bricks: [0, 1, -1],
      caps: [
        makeCap(0, 'inside', 0, 0, 0, 'wall'),
        makeCap(1, 'inside', 1, 0, 1, 'reserve'),
        makeCap(2, 'inside', 0, 1, 1, 'wall'),
      ],
      currentPlayer: 0 as const,
      turnCount: 2,
      consecutiveCapMoves: 0,
      passed: false,
      dualCapWinner: null,
      lastAction: null,
      lastCapturedCapId: null,
      dualCapWin: false,
      maxConsecutiveCapMoves: 10,
    };
    expect(getLegalBrickSlots(state)).toHaveLength(0);
    // Highest row has both colors -> draw -> P0 is NOT winning and has cap 0 on wall
    expect(game.isTerminal(state)).toBe(false);
    const actions = game.getLegalActions(state);
    expect(actions.some((a) => a.type === 'PICKUP_CAP')).toBe(true);
    expect(actions.some((a) => a.type === 'PASS')).toBe(true);

    const passedState = game.applyAction(state, { type: 'PASS' });
    expect(game.isTerminal(passedState)).toBe(true);
  });

  it('guarantees Minimax and Alpha-Beta return identical exact game values', () => {
    const game = new MetrasonGame({
      baseSize: 3,
      initialCaps: [
        makeCap(0, 'inside', 1, 0),
        makeCap(1, 'inside', 2, 0),
        makeCap(2, 'margin', 1, 3),
      ],
      maxConsecutiveCapMoves: 4,
    });
    const initial = game.getInitialState();
    const mm = minimaxSearch(game, initial, { maxDepth: 4, evaluate: () => 0 });
    const ab = alphaBetaSearch(game, initial, { maxDepth: 4, evaluate: () => 0 });

    expect(ab.value).toBe(mm.value);
    expect(ab.nodesExpanded).toBeLessThanOrEqual(mm.nodesExpanded);
  });

  it('prevents a capped brick from supporting an upper row brick (PDF §7)', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 0, 1),
        makeCap(1, 'inside', 4, 0),
        makeCap(2, 'margin', 3, 5),
      ],
    });
    let s = game.getInitialState();
    // Place supports first on (0,0) and (0,2), then capture cap on (0,1)
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 0 });
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 2 });
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 1 }); // captures cap 0

    expect(s.caps[0].location).toBe('wall');
    expect(explainSlot(s, 1, 0).legal).toBe(false);
    expect(explainSlot(s, 1, 0).reason).toBe('BLOCKED_BY_CAP');
    expect(explainSlot(s, 1, 1).legal).toBe(false);
    expect(explainSlot(s, 1, 1).reason).toBe('BLOCKED_BY_CAP');

    // Once lifted to reserve, BOTH upper slots unlock immediately!
    s = game.applyAction(s, { type: 'PLACE_BRICK', row: 0, col: 4 });
    s = game.applyAction(s, { type: 'PICKUP_CAP', capId: 0, row: 0, col: 1 });
    expect(explainSlot(s, 1, 0).legal).toBe(true);
    expect(explainSlot(s, 1, 1).legal).toBe(true);
  });

  it('enforces max 1 cap per brick when deploying a reserved cap', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 0, 0, 0, 'reserve'),
        makeCap(1, 'inside', 0, 2, -1, 'free'),
        makeCap(2, 'margin', 1, 5, -1, 'free'),
      ],
    });
    const s = game.getInitialState();
    const legal = game.getLegalActions(s);
    // Deploying reserved cap 0 onto (0,2) must NOT be allowed (free cap 1 sits there!)
    expect(
      legal.some((a) => a.type === 'PLACE_BRICK_WITH_CAP' && a.row === 0 && a.col === 2)
    ).toBe(false);
    // Deploying reserved cap 0 onto (0,4) IS allowed and locks (0,3)
    const next = game.applyAction(s, { type: 'PLACE_BRICK_WITH_CAP', row: 0, col: 4, capId: 0 });
    expect(next.caps[0].location).toBe('wall');
    expect(next.caps[0].row).toBe(0);
    expect(next.caps[0].col).toBe(4);
    expect(explainSlot(next, 0, 3).reason).toBe('BLOCKED_BY_CAP');
  });

  it('Smart Greedy takes immediate 3-cap win and avoids feeding opponent free caps', () => {
    const game = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 0, 0, 0, 'reserve'),
        makeCap(1, 'inside', 0, 4, 0, 'reserve'),
        makeCap(2, 'inside', 0, 2, -1, 'free'),
      ],
    });
    const sWin = game.getInitialState();
    const dWin = chooseSmartGreedyAction(game, sWin);
    expect(dWin.action).toEqual({ type: 'PLACE_BRICK', row: 0, col: 2 });

    // Avoid completing support directly underneath a free cap when safe slots exist
    const gFeed = new MetrasonGame({
      baseSize: 5,
      initialCaps: [
        makeCap(0, 'inside', 1, 1, -1, 'free'),
        makeCap(1, 'inside', 4, 0, -1, 'free'),
        makeCap(2, 'margin', 4, 5, -1, 'free'),
      ],
    });
    let sFeed = gFeed.getInitialState();
    sFeed = gFeed.applyAction(sFeed, { type: 'PLACE_BRICK', row: 0, col: 1 });
    // Placing at (0,2) unlocks (1,1) directly for opponent! Smart Greedy must NOT choose (0,2).
    const dSafe = chooseSmartGreedyAction(gFeed, sFeed);
    expect(dSafe.action).not.toEqual({ type: 'PLACE_BRICK', row: 0, col: 2 });
  });
});
