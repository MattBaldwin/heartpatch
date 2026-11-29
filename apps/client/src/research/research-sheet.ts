import { RESEARCH_TREE, type ItemCounts, type ResearchView } from '@heartpatch/shared';
import { itemName } from '../inventory/bag-view.js';
import { itemIcon } from '../inventory/item-icons.js';
import { COMMAND_RETRY_MS, sendCommand } from '../inventory/send-command.js';
import { inventoryApi } from '../inventory/inventory-api.js';
import { newIdempotencyKey } from '../net/idempotency-key.js';
import { hpButton, hpClose } from '../ui/button/button.js';
import { el, messageOf } from '../ui/dom.js';
import { researchApi, type ResearchApi } from './research-api.js';
import { benchSheet, RESEARCH_SHEET_TEXT, type NodeCard } from './research-model.js';
import './research-sheet.css';

// The Research Bench sheet (#874 C5b): one node going at a time, the tree's
// cards under it, a countdown drawn from the job's `readyAt`. The server
// judges cost, order and clock (CLAUDE.md rule 1); this sends the intents
// and shows the answers. Reading the research also claims a ready job, so
// the sheet tells its owner to refresh the bag and the home afterwards.

export interface ResearchOptions {
  /** Where the sheet goes (the page body). */
  root: HTMLElement;
  /** The map on screen, or null. */
  mapId: () => string | null;
  /** The game clock in ms. */
  now: () => number;
  api?: ResearchApi;
  /** My bag, for what each node can afford. */
  items?: (mapId: string) => Promise<ItemCounts>;
}

export interface ResearchDebug {
  readonly open: boolean;
  readonly known: readonly string[];
  readonly going: string | null;
}

export interface Research {
  /**
   * Opens the sheet for my bench. `onChanged` runs after anything that moved
   * my bag or my bench (a claim, a start), so the home reads again.
   */
  open: (bench: { id: string; level: number; ready: boolean }, onChanged: () => void) => void;
  close: () => void;
  readonly isOpen: boolean;
  readonly debug: ResearchDebug;
}

/** The countdown is redrawn this often while the sheet is open. */
const TICK_MS = 1_000; // TUNE: a minute-sized countdown needs no faster
/** A ready node's claim is asked again no sooner than this, so a bad connection isn't hammered. */
const RETRY_MS = 8_000; // TUNE

export function createResearch(options: ResearchOptions): Research {
  const api = options.api ?? researchApi;
  const loadItems =
    options.items ?? ((mapId: string) => inventoryApi.get(mapId).then((r) => r.items));
  const sendDeps = {
    newKey: newIdempotencyKey,
    wait: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
    retryAfterMs: COMMAND_RETRY_MS,
  };

  const body = el('div', { class: 'research-body' });
  const note = el('p', { class: 'research-note', role: 'status', 'data-testid': 'research-note' });
  const sheet = el(
    'section',
    {
      class: 'research-sheet',
      role: 'dialog',
      'aria-label': RESEARCH_SHEET_TEXT.title,
      'data-testid': 'research-sheet',
      hidden: '',
    },
    el(
      'header',
      { class: 'research-head' },
      el(
        'div',
        { class: 'research-titles' },
        el('h2', { class: 'research-title' }, RESEARCH_SHEET_TEXT.title),
        el('p', { class: 'research-sub' }, RESEARCH_SHEET_TEXT.sub),
      ),
    ),
    body,
    note,
  );
  const closeButton = hpClose(RESEARCH_SHEET_TEXT.close, 'research-close');
  closeButton.classList.add('research-close');
  sheet.prepend(closeButton);
  options.root.append(sheet);

  let isOpen = false;
  let mapId: string | null = null;
  let bench: { id: string; level: number; ready: boolean } | null = null;
  let onChanged: () => void = () => undefined;
  let view: ResearchView | null = null;
  let items: ItemCounts = {};
  let working = false;
  /** A read is out: never two at once. */
  let loading = false;
  /** When the last read started, so a failing read waits before the next try. */
  let lastLoadMs = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  /** Bumps when the sheet closes or reopens, so a late answer is dropped. */
  let generation = 0;

  const say = (text: string): void => {
    note.textContent = text;
  };

  function render(): void {
    if (!view || !bench) {
      body.replaceChildren(el('p', { class: 'research-empty' }, '…'));
      return;
    }
    const model = benchSheet({ view, items, nowMs: options.now(), level: bench.level });
    const nodes: Node[] = model.nodes.map((n) => nodeCard(n));
    body.replaceChildren(
      ...(model.going
        ? [
            el(
              'div',
              {
                class: `research-going${model.going.ready ? ' research-going-ready' : ''}`,
                'data-testid': 'research-going',
              },
              el(
                'p',
                { class: 'research-going-name' },
                RESEARCH_SHEET_TEXT.goingTitle(model.going.name),
              ),
              el(
                'p',
                { class: 'research-going-line', 'data-testid': 'research-countdown' },
                model.going.line,
              ),
              el(
                'span',
                { class: 'research-bar', 'aria-hidden': 'true' },
                el('span', {
                  class: 'research-bar-fill',
                  style: `width:${String(model.going.percent)}%`,
                }),
              ),
            ),
          ]
        : []),
      el('div', { class: 'research-nodes' }, ...nodes),
    );
  }

  function nodeCard(n: NodeCard): HTMLElement {
    const chips = n.cost.map((c) =>
      el(
        'span',
        {
          class: `research-chip${c.have < c.need ? ' research-chip-short' : ''}`,
          'aria-label': `${itemName(c.item)}: ${String(c.have)} of ${String(c.need)}`,
        },
        `${itemIcon(c.item)} ${String(c.need)}`,
      ),
    );
    const start = hpButton(working ? RESEARCH_SHEET_TEXT.starting : RESEARCH_SHEET_TEXT.start, {
      variant: 'primary',
      small: true,
      testId: `research-start-${n.id}`,
    });
    start.addEventListener('click', () => void startNode(n.id));
    if (working) start.disabled = true;
    return el(
      'article',
      {
        class: `research-node research-node-${n.state}`,
        'data-testid': `research-node-${n.id}`,
        'data-state': n.state,
      },
      el('h3', { class: 'research-node-name' }, n.name),
      el('p', { class: 'research-node-text' }, n.description),
      el(
        'div',
        { class: 'research-chips' },
        ...chips,
        el('span', { class: 'research-chip research-chip-soft' }, n.takes),
        el('span', { class: 'research-chip research-chip-soft' }, n.gives),
      ),
      ...(n.note ? [el('p', { class: 'research-node-note' }, n.note)] : []),
      ...(n.canStart ? [start] : []),
    );
  }

  async function load(expectReady: boolean): Promise<void> {
    const id = mapId;
    const at = generation;
    if (!id || loading) return;
    loading = true;
    lastLoadMs = options.now();
    try {
      const [v, bag] = await Promise.all([api.view(id), loadItems(id)]);
      if (at !== generation) return;
      const hadGoing = view?.going != null;
      view = v;
      items = bag;
      render();
      // The read claims a ready job: its Blueprints are in the bag now, so the
      // bag and home read again, but only when something was waiting to land.
      if (expectReady || (hadGoing && v.going === null)) onChanged();
      if ((expectReady || hadGoing) && v.going === null) say(RESEARCH_SHEET_TEXT.done);
    } catch (err) {
      if (at === generation) say(messageOf(err));
    } finally {
      loading = false;
    }
  }

  async function startNode(nodeId: string): Promise<void> {
    const id = mapId;
    const current = bench;
    const at = generation;
    if (!id || !current || working) return;
    working = true;
    say('');
    render();
    try {
      const res = await sendCommand(
        sendDeps,
        (key) => api.start(id, { buildingId: current.id, nodeId }, key),
        () => at === generation,
      );
      if (!res || at !== generation) return;
      view = res.research;
      items = res.items;
      say(
        RESEARCH_SHEET_TEXT.started(
          RESEARCH_TREE.nodes.find((n) => n.id === nodeId)?.name ?? nodeId,
        ),
      );
      onChanged();
    } catch (err) {
      if (at === generation) say(messageOf(err));
    } finally {
      // A start that outlived its sheet must not free the next sheet's Start buttons.
      if (at === generation) {
        working = false;
        render();
      }
    }
  }

  function tick(): void {
    if (!isOpen || !view) return;
    const going = view.going;
    if (
      going &&
      Date.parse(going.readyAt) <= options.now() &&
      !working &&
      !loading &&
      options.now() - lastLoadMs >= RETRY_MS
    ) {
      // Ready: read again, which claims it and shows the ta-da.
      void load(true);
      return;
    }
    render();
  }

  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    generation += 1;
    loading = false;
    if (timer) clearInterval(timer);
    timer = null;
    sheet.hidden = true;
    view = null;
    working = false;
  }

  closeButton.addEventListener('click', close);
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  return {
    open: (target, changed) => {
      mapId = options.mapId();
      if (!mapId) return;
      generation += 1;
      if (timer) clearInterval(timer);
      loading = false;
      bench = target;
      onChanged = changed;
      view = null;
      working = false;
      say('');
      isOpen = true;
      sheet.hidden = false;
      render();
      timer = setInterval(tick, TICK_MS);
      void load(target.ready);
    },
    close,
    get isOpen() {
      return isOpen;
    },
    get debug() {
      return { open: isOpen, known: view?.known ?? [], going: view?.going?.nodeId ?? null };
    },
  };
}
