import { el } from '../ui/dom.js';
import type { BuildingPortraitLook, BuildingPortraits } from '../procedural/portraits.js';
import type { WorksCard } from './works-card-model.js';
import '../resource-buildings/resource-buildings.css';
import './works-card.css';

// The works tile card's lines (#621 W1-10c): the building's own rendered
// picture beside what it does, its storage meter, the weather chip and the
// need line. The home screen's standing card around it adds Collect,
// Upkeep, Upgrade and Take down, as for a resource building.

/**
 * The building's picture, asked for once (the portraits cache it by look).
 * Until it's drawn, or with no engine, the box stays an empty soft square.
 */
export function worksPortrait(
  portraits: BuildingPortraits | undefined,
  look: BuildingPortraitLook,
): HTMLElement {
  const box = el('span', {
    class: 'works-portrait',
    'data-testid': 'tile-works-portrait',
    'aria-hidden': 'true',
  });
  box.style.width = `${String(look.size)}px`;
  box.style.height = `${String(look.size)}px`;
  void askPortrait(portraits, look, (url) => {
    box.replaceChildren(el('img', { class: 'works-portrait-img', alt: '', src: url }));
  });
  return box;
}

/** A draw that comes back empty (a busy or paused engine) is asked for again after this. */
export const PORTRAIT_RETRY_MS = 1_500; // TUNE

/**
 * Asks the shared portraits for the building's picture, and shows it once
 * there is one. An empty draw isn't cached, so a later ask redraws it: up to
 * `tries` asks in all. True once it's shown.
 */
export async function askPortrait(
  portraits: BuildingPortraits | undefined,
  look: BuildingPortraitLook,
  show: (url: string) => void,
  retryMs = PORTRAIT_RETRY_MS,
  tries = 2,
): Promise<boolean> {
  if (!portraits) return false;
  for (let i = 0; i < tries; i++) {
    if (i > 0) await new Promise((done) => setTimeout(done, retryMs));
    const url = await portraits.building(look);
    if (url !== null) {
      show(url);
      return true;
    }
  }
  return false;
}

/** A works card's lines (`worksCard`) beside its picture. */
export function worksCardLines(card: WorksCard, portrait: HTMLElement): Node[] {
  const fill = el('span', { class: 'resource-meter-fill' });
  fill.style.width = `${String(card.percent)}%`;
  const asleep = card.state === 'paused' || card.state === 'napping' || card.state === 'unpowered';
  const meter = el(
    'div',
    {
      class: `resource-meter${asleep || card.state === 'short' ? ' resource-meter-paused' : ''}${card.state === 'full' ? ' resource-meter-full' : ''}`,
      'data-testid': 'tile-works-meter',
      role: 'meter',
      'aria-valuemin': '0',
      'aria-valuemax': String(card.max ?? card.stored),
      'aria-valuenow': String(card.stored),
      'aria-label': card.meter,
    },
    el('span', { class: 'resource-meter-bar', 'aria-hidden': 'true' }, fill),
    el('span', { class: 'resource-meter-text' }, card.meter),
  );
  const line =
    card.state === 'short'
      ? el('p', { class: 'works-need', 'data-testid': 'tile-works-need' }, card.line)
      : card.state === 'unpowered'
        ? el(
            'div',
            { class: 'works-need works-unpowered', 'data-testid': 'tile-works-unpowered' },
            card.line,
            ...(card.hint ? [el('span', { class: 'works-unpowered-hint' }, card.hint)] : []),
          )
        : el(
            'p',
            {
              class: `home-card-note works-line${asleep ? ' resource-line-asleep' : ''}${card.state === 'full' ? ' resource-line-full' : ''}`,
              'data-testid': 'tile-works-note',
              'data-state': card.state,
            },
            card.line,
          );
  return [
    el('div', { class: 'works-top' }, portrait, line),
    meter,
    ...(card.wind
      ? [
          el(
            'p',
            { class: 'works-weather works-weather-wind', 'data-testid': 'tile-works-wind' },
            card.wind.text,
          ),
        ]
      : []),
    ...(card.chip
      ? [
          el(
            'p',
            {
              class: `works-weather works-weather-${card.chip.tone}`,
              'data-testid': 'tile-works-weather',
            },
            card.chip.text,
          ),
        ]
      : []),
    el(
      'p',
      { class: `resource-facts${card.owesUpkeep ? '' : ' works-facts-stacked'}` },
      ...(card.next ? [el('span', { 'data-testid': 'tile-works-next' }, card.next)] : []),
      el('span', { 'data-testid': 'tile-works-upkeep' }, card.upkeep),
    ),
  ];
}

/** A canal, shelter or vane's lines: its picture beside its description. */
export function worksPlainLines(description: string, portrait: HTMLElement): Node[] {
  return [
    el(
      'div',
      { class: 'works-top' },
      portrait,
      el(
        'p',
        { class: 'home-card-note works-line', 'data-testid': 'tile-works-note' },
        description,
      ),
    ),
  ];
}

/** The Research Bench's, Rail Depot's or Beacon's lines: its picture, what it does, and a badge if it waits for a wire. */
export function clockworkPlainLines(
  lines: readonly string[],
  portrait: HTMLElement,
  unpowered: readonly string[],
): Node[] {
  const [first, ...rest] = lines;
  return [
    el(
      'div',
      { class: 'works-top' },
      portrait,
      el(
        'p',
        { class: 'home-card-note works-line', 'data-testid': 'tile-works-note' },
        first ?? '',
      ),
    ),
    ...rest.map((t) => el('p', { class: 'home-card-note', 'data-testid': 'tile-works-extra' }, t)),
    ...(unpowered[0]
      ? [
          el(
            'div',
            { class: 'works-need works-unpowered', 'data-testid': 'tile-works-unpowered' },
            unpowered[0],
            ...(unpowered[1] ? [el('span', { class: 'works-unpowered-hint' }, unpowered[1])] : []),
          ),
        ]
      : []),
  ];
}
