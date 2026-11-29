import {
  GAME_DATA,
  RESEARCH_TEXT,
  RESEARCH_TREE,
  nextNodes,
  type ItemCounts,
  type ResearchNode,
  type ResearchRules,
  type ResearchView,
} from '@heartpatch/shared';
import { itemName } from '../inventory/bag-view.js';
import { itemIcon } from '../inventory/item-icons.js';
import { formatWait } from '../inventory/game-clock.js';

// The Research Bench sheet, as numbers and words (#874 C5b). The server
// decides what is known, what is going, what it costs and when it is ready
// (CLAUDE.md rule 1); this only lays the tree out and picks the words. The
// countdown is drawn from the job's `readyAt`, a timestamp, so nothing ticks
// on the server. Pure, so every case is unit-tested.

// Player-facing text (STYLE_GUIDE and plan §7: cozy, short, kid-readable).
export const RESEARCH_SHEET_TEXT = {
  title: 'Research Bench',
  sub: 'Tinker up new blueprints!',
  close: 'Close the Research Bench',
  /** The top card while a node is going. */
  goingTitle: (name: string) => `Tinkering: ${name}`,
  start: 'Start tinkering',
  starting: 'Starting…',
  /** The node cards' states. */
  known: 'Learned! ✨',
  busy: 'The Bench is busy tinkering.',
  locked: (name: string) => `Learn ${name} first.`,
  short: (n: number, item: string) => `Need ${String(n)} more ${itemName(item)} ${itemIcon(item)}`,
  takes: (wait: string) => `Takes ${wait}`,
  gives: (n: number) => `📜 ${String(n)} ${n === 1 ? 'blueprint' : 'blueprints'}`,
  /** The sheet when the read or a command fails. */
  oops: 'Oops, the Bench wobbled. Try again!',
  empty: 'Everything here is learned. More ideas are coming!',
  started: (name: string) => `Tinkering ${name}! Come back soon.`,
  done: RESEARCH_TEXT.done,
  going: RESEARCH_TEXT.going,
} as const;

export type NodeState = 'known' | 'going' | 'ready' | 'available' | 'short' | 'busy' | 'locked';

export interface CostChip {
  readonly item: string;
  readonly need: number;
  readonly have: number;
}

export interface NodeCard {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly state: NodeState;
  readonly cost: readonly CostChip[];
  /** "Takes 2h" at this bench's pace. */
  readonly takes: string;
  /** "📜 3 blueprints". */
  readonly gives: string;
  /** The gentle line for known, busy, locked and short. */
  readonly note: string | null;
  /** The Start button is live. */
  readonly canStart: boolean;
}

export interface GoingCard {
  readonly nodeId: string;
  readonly name: string;
  /** "Tinkering… ready in 2h", or the ta-da once it's ready. */
  readonly line: string;
  readonly ready: boolean;
  /** 0–100, for the bar. */
  readonly percent: number;
}

export interface BenchSheet {
  readonly going: GoingCard | null;
  readonly nodes: readonly NodeCard[];
}

/** A bench level's pace in percent (data), 100 when the level isn't listed. */
export function benchPace(level: number): number {
  const b = GAME_DATA.buildings.find((x) => x.id === 'research-bench');
  const row = b?.levels[level - 1];
  return row && 'pacePercent' in row && typeof row.pacePercent === 'number' ? row.pacePercent : 100;
}

/** A node's wait at a pace: its seconds × 100 / pace, up to a whole second, like the server's. */
export function nodeSeconds(node: Pick<ResearchNode, 'seconds'>, pacePercent: number): number {
  return Math.ceil((node.seconds * 100) / Math.max(1, pacePercent));
}

const waitText = (seconds: number): string => formatWait(seconds * 1000);

export interface BenchInput {
  readonly view: ResearchView;
  readonly items: Readonly<ItemCounts>;
  readonly nowMs: number;
  /** The bench's level, for its pace. */
  readonly level: number;
  readonly tree?: ResearchRules;
}

/**
 * The sheet: the going card (if any) and every node of the tree in tree
 * order: the ones I can start, then the ones waiting on another node, then
 * the ones I know.
 */
export function benchSheet(input: BenchInput): BenchSheet {
  const tree = input.tree ?? RESEARCH_TREE;
  const { view, items, nowMs } = input;
  const pace = benchPace(input.level);
  const known = new Set(view.known);
  const goingId = view.going?.nodeId ?? null;
  const startable = new Set(nextNodes(tree, known, goingId).map((n) => n.id));
  const nameOf = (id: string): string => tree.nodes.find((n) => n.id === id)?.name ?? id;

  const going: GoingCard | null = view.going
    ? goingCard(view.going, nameOf(view.going.nodeId), nowMs)
    : null;

  const card = (node: ResearchNode): NodeCard => {
    const cost = Object.entries(node.cost).map(([item, need]) => ({
      item,
      need,
      have: items[item] ?? 0,
    }));
    const lacking = cost.find((c) => c.have < c.need);
    const missing = node.requires.find((id) => !known.has(id));
    const state: NodeState = known.has(node.id)
      ? 'known'
      : node.id === goingId
        ? going?.ready === true
          ? 'ready'
          : 'going'
        : missing !== undefined
          ? 'locked'
          : goingId !== null
            ? 'busy'
            : lacking
              ? 'short'
              : 'available';
    const note =
      state === 'known'
        ? RESEARCH_SHEET_TEXT.known
        : state === 'busy'
          ? RESEARCH_SHEET_TEXT.busy
          : state === 'locked' && missing !== undefined
            ? RESEARCH_SHEET_TEXT.locked(nameOf(missing))
            : state === 'short' && lacking
              ? RESEARCH_SHEET_TEXT.short(lacking.need - lacking.have, lacking.item)
              : null;
    return {
      id: node.id,
      name: node.name,
      description: node.description,
      state,
      cost,
      takes: RESEARCH_SHEET_TEXT.takes(waitText(nodeSeconds(node, pace))),
      gives: RESEARCH_SHEET_TEXT.gives(node.grants['blueprints'] ?? 0),
      note,
      canStart: state === 'available' && startable.has(node.id),
    };
  };

  const rank: Record<NodeState, number> = {
    going: 0,
    ready: 0,
    available: 1,
    short: 1,
    busy: 1,
    locked: 2,
    known: 3,
  };
  const cards = tree.nodes.map(card);
  // A stable order: by group, then tree order (the map keeps ties in place).
  const nodes = cards
    .map((c, i) => ({ c, i }))
    .sort((a, b) => rank[a.c.state] - rank[b.c.state] || a.i - b.i)
    .map((x) => x.c);
  return { going, nodes };
}

function goingCard(
  going: NonNullable<ResearchView['going']>,
  name: string,
  nowMs: number,
): GoingCard {
  const readyMs = Date.parse(going.readyAt);
  const startMs = Date.parse(going.startedAt);
  const left = readyMs - nowMs;
  const total = Math.max(1, readyMs - startMs);
  const percent = Math.max(
    0,
    Math.min(100, Math.round(((total - Math.max(0, left)) / total) * 100)),
  );
  return left <= 0
    ? { nodeId: going.nodeId, name, line: RESEARCH_SHEET_TEXT.done, ready: true, percent: 100 }
    : {
        nodeId: going.nodeId,
        name,
        line: RESEARCH_SHEET_TEXT.going(formatWait(left)),
        ready: false,
        percent,
      };
}
