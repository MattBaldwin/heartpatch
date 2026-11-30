import { LIVE_BATTLE_RULES } from '@heartpatch/shared';
import { BlockList, isIPv6 } from 'node:net';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { setEvolutionSalt } from './modules/care/evolution.js';
import type { Config } from './config.js';
import { registerErrorHandling } from './lib/errors.js';
import { serializerCompiler, validatorCompiler } from './lib/zod.js';
import { adminRoutes } from './modules/admin/routes.js';
import { createAdminService } from './modules/admin/service.js';
import { accountHelpersRoutes } from './modules/account-helpers/routes.js';
import { createAccountHelpersService } from './modules/account-helpers/service.js';
import { createAuthHooks, registerRequestGuards } from './modules/auth/hooks.js';
import type { Database } from './db/client.js';
import { createClock, type Clock } from './lib/time.js';
import { createIdempotencyStore } from './db/idempotency-keys.js';
import { registerIdempotency } from './lib/idempotency.js';
import { battlesRoutes } from './modules/battles/routes.js';
import { buildingsRoutes } from './modules/buildings/routes.js';
import { createBuildingsService } from './modules/buildings/service.js';
import { cellarRoutes } from './modules/communities/cellar-routes.js';
import { createCellarService } from './modules/communities/cellar.js';
import { communityRoutes } from './modules/communities/routes.js';
import { createRestoreService } from './modules/communities/restore.js';
import { exploreRoutes } from './modules/explore/routes.js';
import { createExploreService } from './modules/explore/service.js';
import { fencesRoutes } from './modules/fences/routes.js';
import { createFencesService } from './modules/fences/service.js';
import { researchRoutes } from './modules/research/routes.js';
import { createResearchService } from './modules/research/service.js';
import { linesRoutes } from './modules/lines/routes.js';
import { createLinesService } from './modules/lines/service.js';
import { roadsRoutes } from './modules/roads/routes.js';
import { createRoadsService } from './modules/roads/service.js';
import { careRoutes } from './modules/care/routes.js';
import { chatRoutes } from './modules/chat/routes.js';
import { createChatService } from './modules/chat/service.js';
import { createCareService } from './modules/care/service.js';
import { createBattlesService } from './modules/battles/service.js';
import { clearingRoutes } from './modules/clearing/routes.js';
import { gatheringRoutes } from './modules/gathering/routes.js';
import { squishyJobsRoutes } from './modules/jobs/routes.js';
import { factoryRoutes } from './modules/factory/routes.js';
import { createFactoryService } from './modules/factory/service.js';
import { createSettleService } from './modules/settle/service.js';
import { weatherRoutes } from './modules/weather/routes.js';
import { createWeatherService } from './modules/weather/service.js';
import { settleRoutes } from './modules/settle/routes.js';
import { createSquishyJobsService } from './modules/jobs/service.js';
import { hollowRoutes } from './modules/hollow/routes.js';
import { farHollowRoutes } from './modules/far-hollow/routes.js';
import { createFarHollowService } from './modules/far-hollow/service.js';
import { journeysRoutes } from './modules/journeys/routes.js';
import type { BossEventRules } from '@heartpatch/shared/server';
import { bossRoutes } from './modules/boss/routes.js';
import { minibossSwitchOf } from './modules/boss/switch.js';
import {
  createBossService,
  createMinibossBattlePort,
  type BossService,
} from './modules/boss/service.js';
import { challengesRoutes } from './modules/challenges/routes.js';
import { callOffAsksOf, createChallengesService } from './modules/challenges/service.js';
import { glimmerSwapRoutes } from './modules/glimmer-swap/routes.js';
import { createGlimmerSwapService } from './modules/glimmer-swap/service.js';
import { postSellRoutes } from './modules/post-sell/routes.js';
import { postShopRoutes } from './modules/post-shop/routes.js';
import { createPostShopService } from './modules/post-shop/service.js';
import { createPostSellService } from './modules/post-sell/service.js';
import { trickOrTreatRoutes } from './modules/trick-or-treat/routes.js';
import { createTrickOrTreatService } from './modules/trick-or-treat/service.js';
import { tradesRoutes } from './modules/trades/routes.js';
import { createTradesService } from './modules/trades/service.js';
import { createJourneyBattlePort, createJourneysService } from './modules/journeys/service.js';
import { createHollowService, type HollowService } from './modules/hollow/service.js';
import { createClearingService } from './modules/clearing/service.js';
import { adventRoutes } from './modules/advent/routes.js';
import { createAdventService } from './modules/advent/service.js';
import { houseRoutes } from './modules/house/routes.js';
import { createHouseService } from './modules/house/service.js';
import { houseSwitchOf } from './modules/house/switch.js';
import { createGatheringService } from './modules/gathering/service.js';
import { inventoryRoutes } from './modules/inventory/routes.js';
import { createInventoryService } from './modules/inventory/service.js';
import { loreRoutes } from './modules/lore/routes.js';
import { milestonesRoutes } from './modules/milestones/routes.js';
import { createMilestonesService } from './modules/milestones/service.js';
import { createLoreService } from './modules/lore/service.js';
import { spawnsRoutes } from './modules/spawns/routes.js';
import { createSpawnsService } from './modules/spawns/service.js';
import { startersRoutes } from './modules/starters/routes.js';
import { createStartersService } from './modules/starters/service.js';
import { raidsRoutes } from './modules/raids/routes.js';
import { createRaidsService } from './modules/raids/service.js';
import { territoryRoutes } from './modules/territory/routes.js';
import { createTerritoryService, createTileBattlePort } from './modules/territory/service.js';
import { createAuthRepo } from './modules/auth/repo.js';
import { authRoutes } from './modules/auth/routes.js';
import { hashSessionToken } from './modules/auth/secrets.js';
import { createAuthService } from './modules/auth/service.js';
import { cinematicRoutes } from './modules/cinematic/routes.js';
import { createCinematicService } from './modules/cinematic/service.js';
import { perfRoutes } from './modules/perf/routes.js';
import { createPerfService } from './modules/perf/service.js';
import { healthRoutes } from './modules/health/routes.js';
import { keepersRoutes } from './modules/keepers/routes.js';
import { createKeepersService } from './modules/keepers/service.js';
import { mapsRoutes } from './modules/maps/routes.js';
import { signupCodesRoutes } from './modules/signup-codes/routes.js';
import { createSignupCodesService } from './modules/signup-codes/service.js';
import { createMapsService } from './modules/maps/service.js';
import { wildIsleSwitchOf } from './modules/maps/wild-isle-switch.js';
import { clockworkIsleSwitchOf } from './modules/maps/clockwork-isle-switch.js';
import { computerMatesRoutes } from './modules/computer-mates/routes.js';
import { createComputerMatesService } from './modules/computer-mates/service.js';
import { computerMatesSwitchOf } from './modules/computer-mates/switch.js';
import {
  createComputerMateSteps,
  type ComputerMateSteps,
} from './modules/computer-mates/intents.js';
import { longNightRoutes } from './modules/long-night/routes.js';
import { createLongNightService } from './modules/long-night/service.js';
import { longNightSwitchOf } from './modules/long-night/switch.js';
import { pushRoutes } from './modules/push/routes.js';
import { createWebPushSender, vapidOf } from './modules/push/sender.js';
import { createPushService, type PushService } from './modules/push/service.js';
import { pushSwitchOf } from './modules/push/switch.js';
import { createHealthService, type ReadinessCheck } from './modules/health/service.js';
import { tutorialRoutes } from './modules/tutorial/routes.js';
import { boutiqueRoutes } from './modules/boutique/routes.js';
import { createBoutiqueService } from './modules/boutique/service.js';
import { coinsRoutes } from './modules/coins/routes.js';
import { createCoinsService } from './modules/coins/service.js';
import { fastForwardRoutes } from './modules/fast-forward/routes.js';
import { createFastForwardService } from './modules/fast-forward/service.js';
import { heartCoinsRoutes } from './modules/heart-coins/routes.js';
import { createHeartCoinsService } from './modules/heart-coins/service.js';
import { setDevDropChance } from './modules/wardrobe/drops.js';
import { wardrobeRoutes } from './modules/wardrobe/routes.js';
import { createWardrobeService } from './modules/wardrobe/service.js';
import { createTutorialService } from './modules/tutorial/service.js';
import { createWsHub, type WsHubOptions } from './ws/hub.js';
import { MAX_CLIENT_MESSAGE_BYTES } from './ws/limits.js';
import { PUBLIC_VIEWS } from './ws/public-views.js';
import { createWsRepo } from './ws/repo.js';
import { wsRoutes } from './ws/routes.js';

export interface BuildAppOptions {
  config: Config;
  /** Dependencies `/ready` must confirm (e.g. `dbReadinessCheck` from `db/client.ts`). */
  readinessChecks?: readonly ReadinessCheck[];
  /**
   * The database. Modules build their repos from it (or from a transaction,
   * see `withTransaction`). Tests that don't need a database can omit it; the
   * auth and game routes are then not registered.
   */
  db?: Database;
  /** Tests swap the public views (default `PUBLIC_VIEWS`) and shorten the timings. */
  wsHubOptions?: Partial<
    Pick<WsHubOptions, 'views' | 'heartbeatMs' | 'replayWindow' | 'replayBatch'>
  >;
  /** The game clock; defaults to `createClock(config)` (honours `HP_DEV_NOW`). Tests can move it. */
  clock?: Clock;
  logger?: FastifyServerOptions['logger'];
  /**
   * The admin console's clock (#196): real time by default, never
   * `HP_DEV_NOW`, since authenticator codes follow the real clock. Tests move it.
   */
  adminNow?: Clock;
  /**
   * The Hollow Man (#21) for `src/index.ts`, which runs his nightfall job and
   * rescue consumer next to the app. Called once the service exists.
   */
  onHollow?: (hollow: HollowService) => void;
  /**
   * Push nudges (#726) for `src/index.ts`, which runs their sweep job next to
   * the app. Called once the service exists, with whether push is on at all.
   */
  onPush?: (push: PushService, enabled: boolean) => void;
  /**
   * Mini-boss visits (#190) for `src/index.ts`, which runs their sweep job
   * next to the app. Called once the service exists.
   */
  onBoss?: (boss: BossService) => void;
  /** Tests only: mini-boss rules with a stand-in boss (production's bag is empty, #190). */
  bossRules?: BossEventRules;
  /**
   * Computer patch-mates' steps (#386c) for `src/index.ts`, which runs their
   * paced job next to the app. Called once they exist, unless the switch is off.
   */
  onComputerMates?: (steps: ComputerMateSteps) => void;
}

/** Builds the Fastify app without listening, so tests can use `app.inject()`. */
export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const { config } = options;
  const clock = options.clock ?? createClock(config);
  const house = houseSwitchOf(config);
  // The Long Night (#727), off by default until the client PR (#727e).
  const longNight = longNightSwitchOf(config);
  // Computer patch-mates (#386), off by default until the client lane (#386b).
  const computerMates = computerMatesSwitchOf(config);
  // Evolution rolls are seeded with a server secret (#32); config refuses a
  // production start without it.
  setEvolutionSalt(config.HP_EVOLUTION_SALT);
  const app = Fastify({
    logger: options.logger ?? defaultLogger(config),
    trustProxy: config.TRUST_PROXY ? trustOneProxyHop : false,
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandling(app);
  await app.register(cookie);
  // Limits are opted into per route (auth today; care and chat later).
  await app.register(rateLimit, { global: false });

  const health = createHealthService({
    version: config.APP_VERSION,
    build: config.APP_BUILD ?? null,
    commit: config.APP_COMMIT ?? null,
    checks: options.readinessChecks ?? [],
  });

  // Accounts, live sync and every module that needs a logged-in player need the
  // database; tests that don't touch accounts omit `db`.
  const { db } = options;
  const secureCookies = config.NODE_ENV === 'production';
  const authRepo = db ? createAuthRepo(db) : undefined;
  // Family codes and patch invites both sign a new family up (#195).
  const signupCodes = db
    ? createSignupCodesService({ db, bootstrapCode: config.HP_SIGNUP_CODE, clock })
    : undefined;
  const auth =
    authRepo && signupCodes
      ? createAuthService({ repo: authRepo, passes: signupCodes, now: clock })
      : undefined;
  const authHooks = auth ? createAuthHooks(auth, { secureCookies }) : undefined;

  // Live sync (`/ws`, tech spec §5). Modules call `wsHub.publish(mapId)` after
  // a transaction that appended game events commits (README "Live sync").
  // Looks a session up without renewing it (see `WsRoutesOptions.sessionUser`).
  const sessionUser = async (token: string) =>
    (await authRepo?.findSession(hashSessionToken(token), clock()))?.user ?? null;
  // The friend nudge (#726d): the hub reports a player arriving on a patch;
  // the push service, built with the game routes below, takes it from there.
  let onArrival: ((mapId: string, userId: string) => void) | null = null;
  // A real member opened the patch: computer mates may act (#386c, rule C).
  let onKeeperSeen: ((mapId: string) => void) | null = null;
  const wsHub =
    db && authRepo
      ? createWsHub({
          repo: createWsRepo(db),
          views: PUBLIC_VIEWS,
          sessionIsValid: async (token) => (await sessionUser(token)) !== null,
          logger: app.log,
          clock,
          onSubscribed: (mapId, userId) => {
            onKeeperSeen?.(mapId);
            onArrival?.(mapId, userId);
          },
          ...options.wsHubOptions,
        })
      : null;
  app.decorate('wsHub', wsHub);
  if (wsHub) {
    // Before @fastify/websocket's own preClose, so players get "going away" (1001).
    app.addHook('preClose', () => wsHub.close());
    await app.register(websocket, { options: { maxPayload: MAX_CLIENT_MESSAGE_BYTES } });
    await app.register(wsRoutes(wsHub, { sessionUser, publicOrigin: config.PUBLIC_ORIGIN }));
  }

  await app.register(
    async (api) => {
      registerRequestGuards(api);
      await api.register(healthRoutes(health));

      // Modules that need a logged-in player (they all need the database too)
      // register inside this block and take `authHooks.requireAuth` (and
      // `wsHub`, if they write game events).
      if (db && auth && authHooks && signupCodes) {
        await api.register(
          authRoutes(auth, {
            hooks: authHooks,
            secureCookies,
            ...(config.HP_DEV_SIGNUP_LIMIT_PER_IP !== undefined
              ? { signupPerIpMax: config.HP_DEV_SIGNUP_LIMIT_PER_IP }
              : {}),
          }),
        );

        await api.register(signupCodesRoutes(signupCodes, { hooks: authHooks }));
        await api.register(
          accountHelpersRoutes(createAccountHelpersService({ db, clock }), { hooks: authHooks }),
        );

        const keepers = createKeepersService({ db, clock });
        await api.register(keepersRoutes(keepers, { hooks: authHooks }));

        // The opening cinematic (#46): plays once after the Keeper pick.
        const cinematic = createCinematicService({ db, clock });
        await api.register(cinematicRoutes(cinematic, { hooks: authHooks }));

        // The on-device perf report (#501): a slow device logs one row a minute at most.
        await api.register(perfRoutes(createPerfService(), { hooks: authHooks }));

        // Trades, gifts and the mailbox (#271); leaving a patch calls off the leaver's offers.
        const trades = createTradesService({
          db,
          clock,
          ...(wsHub ? { publish: wsHub.publish } : {}),
        });
        // A Keeper leaving calls off their trade offers (#271) and their asks (#29).
        // Each on its own: one failing never keeps the other from running.
        const departed = async (mapId: string, userId: string, actorUserId: string) => {
          const results = await Promise.allSettled([
            trades.memberLeft(mapId, userId, actorUserId),
            callOffAsksOf(
              { db, clock, ...(wsHub ? { publish: wsHub.publish } : {}) },
              mapId,
              userId,
              actorUserId,
            ),
          ]);
          for (const result of results) {
            if (result.status === 'rejected') throw result.reason;
          }
        };
        const maps = createMapsService({
          db,
          house,
          departed,
          computerMates,
          tutorialRequired: config.HP_TUTORIAL_REQUIRED,
          keeperRequired: config.HP_KEEPER_REQUIRED,
          // Who can make a Wild Isle (#621), off by default.
          wildIsle: wildIsleSwitchOf(config),
          // Who can make a Clockwork Isle (#874), off by default.
          clockworkIsle: clockworkIsleSwitchOf(config),
          longNight,
          // `MapView.christmas.eve` follows `/boss` (#37 X2).
          miniBosses: minibossSwitchOf(config),
          clock,
          log: app.log,
          ...(wsHub ? { publish: wsHub.publish } : {}),
        });
        await api.register(
          mapsRoutes(maps, {
            hooks: authHooks,
            ...(config.HP_DEV_MAP_CREATE_LIMIT_PER_IP !== undefined
              ? { createPerIpMax: config.HP_DEV_MAP_CREATE_LIMIT_PER_IP }
              : {}),
          }),
        );

        // The operator admin console (#196): admins only, its own session and
        // cookie. Sessions and codes run on real time (authenticator apps follow
        // it); game data reads use the game clock.
        await api.register(
          adminRoutes(
            createAdminService({
              db,
              auth,
              maps,
              signupCodes,
              now: options.adminNow,
              clock,
              log: app.log,
            }),
            {
              secureCookies,
            },
          ),
        );

        // Wild squishies (#14) plug into battles through `findWildEncounter`,
        // and territory (#15) through `tileBattles` (attempts and captures).
        const spawns = createSpawnsService({ db, clock });
        await api.register(spawnsRoutes(spawns, { hooks: authHooks }));
        const battles = createBattlesService({
          db,
          clock,
          findWildEncounter: spawns.findWildEncounter,
          // Live battles (#29) give a player whose app isn't open one away-grace.
          ...(wsHub ? { isOnline: wsHub.isOnline } : {}),
          liveRules: {
            ...LIVE_BATTLE_RULES,
            ...(config.HP_DEV_LIVE_TURN_SECONDS !== undefined && {
              turnSeconds: config.HP_DEV_LIVE_TURN_SECONDS,
            }),
            ...(config.HP_DEV_LIVE_GRACE_SECONDS !== undefined && {
              awayGraceSeconds: config.HP_DEV_LIVE_GRACE_SECONDS,
            }),
          },
          tileBattles: createTileBattlePort(),
          // Journeys to trading posts (#270): the visit pass in the finish.
          journeys: createJourneyBattlePort(),
          // Mini-bosses (#190): a win ends the visit for its Keeper.
          minibosses: createMinibossBattlePort(options.bossRules),
          ...(wsHub ? { publish: wsHub.publish } : {}),
        });
        const idempotencyStore = createIdempotencyStore(db);
        await api.register(
          battlesRoutes(battles, {
            hooks: authHooks,
            idempotency: (plugin) =>
              registerIdempotency(plugin, { store: idempotencyStore, clock }),
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );

        const publish = wsHub ? { publish: wsHub.publish } : {};
        const idempotency = (plugin: Parameters<typeof registerIdempotency>[0]) =>
          registerIdempotency(plugin, { store: idempotencyStore, clock });
        // Friendly battles (#29): "Battle me?" between two Keepers who are both here.
        await api.register(
          challengesRoutes(
            createChallengesService({
              db,
              battles,
              clock,
              ...publish,
              ...(wsHub ? { isOnline: wsHub.isOnline } : {}),
            }),
            { hooks: authHooks, idempotency },
          ),
        );
        await api.register(
          inventoryRoutes(createInventoryService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        await api.register(
          gatheringRoutes(createGatheringService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Clearing land (#242): a homestead becomes cleared land, ready to build on.
        await api.register(
          clearingRoutes(createClearingService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Finished crafts, gathers and gatherers' cycles go straight to the bag
        // (owner decision 2026-10-06).
        await api.register(
          settleRoutes(createSettleService({ db, clock, ...publish }), { hooks: authHooks }),
        );
        // The Crafting Factory (#294): batches that go on while the kid is away.
        await api.register(
          factoryRoutes(createFactoryService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Squishy jobs (owner decisions 2026-10-04): the team, gatherers, the job board.
        await api.register(
          squishyJobsRoutes(createSquishyJobsService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        const territory = createTerritoryService({
          db,
          clock,
          battles,
          ...publish,
          // "Defend now?" (#29-C) goes to a defender whose app is open.
          ...(wsHub ? { isOnline: wsHub.isOnline } : {}),
        });
        await api.register(
          territoryRoutes(territory, {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // The raid log and defense style (#16); the raid-log consumer writes
        // the rows (`modules/raids/consumer.ts`, started in index.ts).
        await api.register(
          raidsRoutes(createRaidsService({ db, clock }), { hooks: authHooks, idempotency }),
        );
        await api.register(
          buildingsRoutes(createBuildingsService({ db, clock, log: app.log, house, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Fences on the edges of my land (#203).
        await api.register(
          fencesRoutes(createFencesService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Roads on my Wild Isle land (#621).
        await api.register(
          roadsRoutes(createRoadsService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // The Research Bench on a Clockwork Isle (#874).
        await api.register(
          researchRoutes(createResearchService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Wires and rails on my Clockwork Isle land (#874).
        await api.register(
          linesRoutes(createLinesService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Wild Isle weather (#621): the forecast, and storms that knock buildings about.
        await api.register(
          weatherRoutes(createWeatherService({ db, clock, ...publish }), {
            hooks: authHooks,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Exploring my land (#199).
        await api.register(
          exploreRoutes(createExploreService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Restoring and naming grey villages (#306 PR 3).
        await api.register(
          communityRoutes(createRestoreService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // The key hunt and the hidden cellar of a won village (#306 PR 2c).
        await api.register(
          cellarRoutes(createCellarService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Journeys to trading posts (#270), and the far road (#306 PR 6).
        await api.register(
          journeysRoutes(createJourneysService({ battles }), { hooks: authHooks, idempotency }),
        );
        // The far Hollow, each Keeper's own every season (#306 PR 6).
        await api.register(
          farHollowRoutes(
            createFarHollowService({
              db,
              clock,
              battles,
              ...publish,
              log: (message, error) => {
                app.log.error({ err: error }, message);
              },
            }),
            {
              hooks: authHooks,
              idempotency,
              devTools: config.HP_DEV_SQUISHY_GRANTS,
            },
          ),
        );
        await api.register(
          tradesRoutes(trades, {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // The trading post's Glimmer swap (#523).
        await api.register(
          glimmerSwapRoutes(createGlimmerSwapService({ db, clock }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Selling extras to the trading post for Heart Coins (#601 PR 3).
        await api.register(
          postSellRoutes(createPostSellService({ db, clock }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // The trading post's Shop: consumables for Heart Coins (#729).
        await api.register(
          postShopRoutes(createPostShopService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Trick-or-treat at patch-mates' homes (#515).
        await api.register(
          trickOrTreatRoutes(createTrickOrTreatService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // The Hollow Man (#21): nightfall runs as a job (`src/index.ts`), and
        // rescues are battles the `hollow` event consumer settles.
        const hollow = createHollowService({ db, clock, battles, longNight, ...publish });
        options.onHollow?.(hollow);
        await api.register(
          hollowRoutes(hollow, {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Computer patch-mates (#386): the owner's switch; mates hold seats only so far.
        await api.register(
          computerMatesRoutes(
            createComputerMatesService({
              db,
              clock,
              computerMates,
              departed,
              log: app.log,
              ...publish,
            }),
            { hooks: authHooks },
          ),
        );
        // Their steps (#386c): a paced job in `src/index.ts`, only while a kid is around.
        if (computerMates.mode !== 'off') {
          const steps = createComputerMateSteps({
            db,
            clock,
            // Their challenges and battles (#386e), through territory's and battles' own code.
            territory,
            battles,
            ...publish,
            // A mate challenges only a kid with the patch open right now (#823 ruling).
            ...(wsHub ? { openMaps: wsHub.openMaps, isOnline: wsHub.isOnline } : {}),
            log: app.log,
          });
          onKeeperSeen = (mapId) => {
            void steps.seen(mapId).catch((err: unknown) => {
              app.log.error({ err, mapId }, 'computer mates: stamping a visit failed');
            });
          };
          options.onComputerMates?.(steps);
        }
        // The Long Night (#727): the owner's weekday and Juniper's Gap
        // encounters (wild battles); nightfall resolves it.
        await api.register(
          longNightRoutes(createLongNightService({ db, clock, longNight, battles, ...publish }), {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Mini-bosses (#190): this week's visit and its fights. The sweep job
        // (`src/index.ts`) opens visits; no boss visits while the bag is empty
        // or the mini-boss switch (#234, `HP_MINI_BOSSES`) is closed for the patch.
        const boss = createBossService({
          db,
          clock,
          battles,
          miniBosses: minibossSwitchOf(config),
          ...publish,
          ...(options.bossRules && { rules: options.bossRules }),
        });
        options.onBoss?.(boss);
        await api.register(
          bossRoutes(boss, {
            hooks: authHooks,
            idempotency,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Push nudges (#726), off by default until the client lane (#726e).
        // Config makes sure the VAPID keys are there whenever it isn't off.
        const vapid = vapidOf(config);
        const pushSwitch = pushSwitchOf(config);
        const pushService = createPushService({
          db,
          clock,
          log: app.log,
          push: pushSwitch,
          vapid,
          // The sweep's Long Night calls follow the Night's own switch.
          longNight,
          // No sender (and no subject warning at boot) while push is off.
          sender:
            vapid && pushSwitch.mode !== 'off'
              ? createWebPushSender(vapid, { log: app.log })
              : null,
          // The sweep's gatherers nudge skips a player who's on that patch now;
          // the friend nudge also asks when they left it.
          ...(wsHub ? { isOnline: wsHub.isOnline, lastOfflineAt: wsHub.lastOfflineAt } : {}),
        });
        // Fire-and-forget: the hub never waits on (or hears about) a send.
        onArrival = (mapId, userId) => {
          void pushService.friendArrived(mapId, userId).catch((err: unknown) => {
            app.log.error({ err, mapId }, 'push: friend nudge failed');
          });
        };
        await api.register(pushRoutes(pushService, { hooks: authHooks }));
        options.onPush?.(pushService, pushSwitch.mode !== 'off');
        // The tutorial (#47, #24) runs the Glade on these same modules; its
        // scripted night is the Hollow's own nightfall.
        const tutorial = createTutorialService({
          db,
          tutorialRequired: config.HP_TUTORIAL_REQUIRED,
          clock,
          runNightfall: hollow.runNightfall,
          ...publish,
        });
        await api.register(
          tutorialRoutes(tutorial, { hooks: authHooks, devTools: config.HP_DEV_SQUISHY_GRANTS }),
        );
        // The Lorebook (design doc §16): the `lore` consumer records finds.
        await api.register(
          loreRoutes(createLoreService({ db, clock }), {
            hooks: authHooks,
            devTools: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Found clothing rolls inside gathers, rescues and tile captures.
        setDevDropChance(config.HP_DEV_DROP_CHANCE ?? null);
        await api.register(
          wardrobeRoutes(createWardrobeService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Patch Coins and the Boutique (#45): account-level, earned in play.
        await api.register(
          coinsRoutes(createCoinsService({ db, clock }), {
            hooks: authHooks,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // Heart Coins (#601): per player per patch, earned by playing there.
        await api.register(
          heartCoinsRoutes(createHeartCoinsService({ db, clock }), {
            hooks: authHooks,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        // The day-N playtest seed (#736): dev only, no route at all otherwise.
        await api.register(
          fastForwardRoutes(createFastForwardService({ db, clock, ...publish }), {
            hooks: authHooks,
            devGrants: config.HP_DEV_SQUISHY_GRANTS,
          }),
        );
        await api.register(
          boutiqueRoutes(createBoutiqueService({ db, clock }), { hooks: authHooks, idempotency }),
        );
        // The Keeper's house (#381), behind `HP_HOUSE` (off by default).
        await api.register(
          houseRoutes(createHouseService({ db, clock, house, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Advent presents (#37 1c): the calendar, a day's claim, opening a present.
        await api.register(
          adventRoutes(createAdventService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // Keeper milestones (#44): the `milestones` consumer counts progress.
        await api.register(
          milestonesRoutes(createMilestonesService({ db, clock }), { hooks: authHooks }),
        );
        await api.register(
          careRoutes(createCareService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
        // The starter pick (owner decision 2026-10-03): 1 of 3, once per patch.
        await api.register(
          startersRoutes(createStartersService({ db, clock }), { hooks: authHooks, idempotency }),
        );
        // Quick messages (#23): preset phrases, emoji and stickers, by id only.
        await api.register(
          chatRoutes(createChatService({ db, clock, ...publish }), {
            hooks: authHooks,
            idempotency,
          }),
        );
      }
    },
    { prefix: '/api/v1' },
  );

  return app;
}

/** Private and loopback ranges: where Caddy sits on the Docker network. */
const proxyNetworks = new BlockList();
proxyNetworks.addSubnet('10.0.0.0', 8);
proxyNetworks.addSubnet('172.16.0.0', 12);
proxyNetworks.addSubnet('192.168.0.0', 16);
proxyNetworks.addSubnet('127.0.0.0', 8);
proxyNetworks.addSubnet('fc00::', 7, 'ipv6');
proxyNetworks.addAddress('::1', 'ipv6');

/**
 * Exactly one proxy (Caddy) sits in front, so trust one hop: the direct peer,
 * and only when it's on a private network. `trustProxy: true` would trust every
 * X-Forwarded-For entry, letting a client spoof its IP past per-IP rate limits.
 * (Fastify treats a numeric hop count as "trust nothing", so it can't be used.)
 */
export function trustOneProxyHop(address: string, hop: number): boolean {
  return hop === 0 && proxyNetworks.check(address, isIPv6(address) ? 'ipv6' : 'ipv4');
}

function defaultLogger(config: Config): FastifyServerOptions['logger'] {
  if (config.NODE_ENV === 'test') return false;
  if (config.NODE_ENV === 'development') {
    return { level: config.LOG_LEVEL, transport: { target: 'pino-pretty' } };
  }
  return { level: config.LOG_LEVEL };
}
