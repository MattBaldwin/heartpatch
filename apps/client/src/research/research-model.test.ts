import { RESEARCH_TREE, type ResearchRules, type ResearchView } from '@heartpatch/shared';
import { describe, expect, it } from 'vitest';
import { benchPace, benchSheet, nodeSeconds, RESEARCH_SHEET_TEXT } from './research-model.js';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const view = (over: Partial<ResearchView> = {}): ResearchView => ({
  known: [],
  going: null,
  serverTime: new Date(NOW).toISOString(),
  ...over,
});
const rich = { parts: 99, spark: 99 };

describe('the Research Bench sheet (#874 C5b)', () => {
  it('lists every tier 1 node as available when I can pay, with cost, wait and blueprints', () => {
    const sheet = benchSheet({ view: view(), items: rich, nowMs: NOW, level: 1 });
    expect(sheet.going).toBeNull();
    expect(sheet.nodes.map((n) => n.id)).toEqual(RESEARCH_TREE.nodes.map((n) => n.id));
    const sorting = sheet.nodes.find((n) => n.id === 'sorting');
    expect(sorting).toMatchObject({
      state: 'available',
      canStart: true,
      takes: 'Takes 2h',
      gives: '📜 3 blueprints',
      cost: [
        { item: 'parts', need: 6, have: 99 },
        { item: 'spark', need: 4, have: 99 },
      ],
    });
    expect(sheet.nodes.find((n) => n.id === 'wrapping')?.gives).toBe('📜 1 blueprint');
  });

  it('says what is short, and cannot be started', () => {
    const sheet = benchSheet({
      view: view(),
      items: { parts: 6, spark: 1 },
      nowMs: NOW,
      level: 1,
    });
    const sorting = sheet.nodes.find((n) => n.id === 'sorting');
    expect(sorting).toMatchObject({ state: 'short', canStart: false });
    expect(sorting?.note).toBe('Need 3 more Spark Jar ⚡');
  });

  it('shows a going node with its countdown and keeps the rest busy', () => {
    const readyAt = new Date(NOW + 2 * 3600_000).toISOString();
    const sheet = benchSheet({
      view: view({
        going: { nodeId: 'sorting', startedAt: new Date(NOW).toISOString(), readyAt },
      }),
      items: rich,
      nowMs: NOW,
      level: 1,
    });
    expect(sheet.going).toMatchObject({
      name: 'Sorting',
      line: 'Tinkering… ready in 2h',
      ready: false,
      percent: 0,
    });
    expect(sheet.nodes[0]).toMatchObject({ id: 'sorting', state: 'going' });
    const others = sheet.nodes.filter((n) => n.id !== 'sorting');
    expect(others.every((n) => n.state === 'busy' && !n.canStart)).toBe(true);
    expect(others[0]?.note).toBe(RESEARCH_SHEET_TEXT.busy);
  });

  it('moves the bar along and says ta-da once the time has passed', () => {
    const startedAt = new Date(NOW - 3600_000).toISOString();
    const readyAt = new Date(NOW + 3600_000).toISOString();
    const half = benchSheet({
      view: view({ going: { nodeId: 'sorting', startedAt, readyAt } }),
      items: rich,
      nowMs: NOW,
      level: 1,
    });
    expect(half.going?.percent).toBe(50);
    const done = benchSheet({
      view: view({ going: { nodeId: 'sorting', startedAt, readyAt } }),
      items: rich,
      nowMs: NOW + 2 * 3600_000,
      level: 1,
    });
    expect(done.going).toMatchObject({ ready: true, line: 'Ta-da! New blueprints in your bag 📜' });
    expect(done.nodes[0]?.state).toBe('ready');
  });

  it('puts what I know last, as learned', () => {
    const sheet = benchSheet({
      view: view({ known: ['sorting'] }),
      items: rich,
      nowMs: NOW,
      level: 1,
    });
    const last = sheet.nodes[sheet.nodes.length - 1];
    expect(last).toMatchObject({ id: 'sorting', state: 'known', canStart: false });
    expect(last?.note).toBe(RESEARCH_SHEET_TEXT.known);
  });

  it('locks a node until the one it needs is known (a stand-in tree)', () => {
    const tree: ResearchRules = {
      oneAtATime: true,
      nodes: [
        ...RESEARCH_TREE.nodes,
        {
          id: 'pressing',
          tier: 2,
          name: 'Pressing',
          description: 'Squish!',
          cost: { parts: 14 },
          seconds: 6 * 3600,
          requires: ['sorting'],
          grants: { blueprints: 3 },
        },
      ],
    };
    const locked = benchSheet({ view: view(), items: rich, nowMs: NOW, level: 1, tree });
    const pressing = locked.nodes.find((n) => n.id === 'pressing');
    expect(pressing).toMatchObject({ state: 'locked', canStart: false });
    expect(pressing?.note).toBe('Learn Sorting first.');
    const open = benchSheet({
      view: view({ known: ['sorting'] }),
      items: rich,
      nowMs: NOW,
      level: 1,
      tree,
    });
    expect(open.nodes.find((n) => n.id === 'pressing')?.state).toBe('available');
  });

  it('a level 2 Bench is faster, by its data pace', () => {
    expect(benchPace(1)).toBe(100);
    expect(benchPace(2)).toBe(150);
    expect(nodeSeconds({ seconds: 7200 }, 150)).toBe(4800);
    const sheet = benchSheet({ view: view(), items: rich, nowMs: NOW, level: 2 });
    expect(sheet.nodes.find((n) => n.id === 'sorting')?.takes).toBe('Takes 1h 20m');
  });
});
