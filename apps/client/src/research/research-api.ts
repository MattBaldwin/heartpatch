import {
  ResearchResponseSchema,
  ResearchViewSchema,
  type ResearchResponse,
  type ResearchView,
} from '@heartpatch/shared';
import { apiCallFor } from '../net/api.js';

/**
 * Research Bench calls (#874; server: modules/research/routes.ts). The
 * client sends which node to start on which bench; the server checks the
 * cost, the order and the clock. `GET` also claims a job that is ready, so
 * the bag may have changed after it. `key` makes a retry safe (tech spec §5).
 */
export const researchApi = {
  /** What I know and what's going (`NOT_FOUND` on any patch but a Clockwork Isle). */
  view: (mapId: string): Promise<ResearchView> =>
    apiCallFor(`/maps/${mapId}/research`, { method: 'GET', schema: ResearchViewSchema }),

  start: (
    mapId: string,
    request: { buildingId: string; nodeId: string },
    key: string,
  ): Promise<ResearchResponse> =>
    apiCallFor(`/maps/${mapId}/research`, {
      method: 'POST',
      body: request,
      schema: ResearchResponseSchema,
      headers: { 'idempotency-key': key },
    }),

  claim: (mapId: string, key: string): Promise<ResearchResponse> =>
    apiCallFor(`/maps/${mapId}/research/claim`, {
      method: 'POST',
      schema: ResearchResponseSchema,
      headers: { 'idempotency-key': key },
    }),
};

export type ResearchApi = typeof researchApi;
