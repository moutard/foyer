import { Router } from 'express';
import { z } from 'zod';
import type {
  CreateScenarioEventInput,
  DuplicateScenarioInput,
  ScenarioEventType,
  UpdateScenarioAssumptionsInput,
  UpdateScenarioEventInput,
  UpdateScenarioMetaInput,
} from '@finance/shared';
import { SCENARIO_EVENT_TYPES } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as planService from './plan.service';

export const planRouter = Router();
planRouter.use(requireAuth);

const eventTypeSchema = z.enum(SCENARIO_EVENT_TYPES as [ScenarioEventType, ...ScenarioEventType[]]);

planRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(planService.getOrCreateBaseline());
  }),
);

planRouter.get(
  '/scenarios',
  asyncHandler(async (_req, res) => {
    res.json(planService.listScenarios());
  }),
);

planRouter.post(
  '/reseed',
  asyncHandler(async (_req, res) => {
    res.json(planService.reseedBaseline());
  }),
);

planRouter.post(
  '/onboarding/seed-timeline',
  asyncHandler(async (_req, res) => {
    res.json(planService.ensureOnboardingTimelineEvents());
  }),
);

planRouter.get(
  '/compare',
  asyncHandler(async (req, res) => {
    const raw = String(req.query.ids ?? '');
    const ids = raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length < 2) {
      res.status(400).json({ error: 'Provide at least two scenario ids via ?ids=1,2' });
      return;
    }
    if (ids.length > 4) {
      res.status(400).json({ error: 'Compare at most 4 scenarios at a time' });
      return;
    }
    res.json(planService.getProjections(ids));
  }),
);

const duplicateSchema = z.object({
  name: z.string().min(1).max(120),
  hypothesis: z.string().max(2000).nullish(),
});

const metaSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  hypothesis: z.string().max(2000).nullish(),
});

planRouter.post(
  '/:scenarioId/duplicate',
  asyncHandler(async (req, res) => {
    const input = duplicateSchema.parse(req.body) as DuplicateScenarioInput;
    res
      .status(201)
      .json(planService.duplicateScenario(Number(req.params.scenarioId), input.name, input.hypothesis));
  }),
);

planRouter.patch(
  '/:scenarioId/meta',
  asyncHandler(async (req, res) => {
    const input = metaSchema.parse(req.body) as UpdateScenarioMetaInput;
    if (input.name === undefined && input.hypothesis === undefined) {
      res.status(400).json({ error: 'Provide name and/or hypothesis' });
      return;
    }
    res.json(planService.updateScenarioMeta(Number(req.params.scenarioId), input));
  }),
);

planRouter.delete(
  '/:scenarioId',
  asyncHandler(async (req, res) => {
    planService.deleteScenario(Number(req.params.scenarioId));
    res.status(204).send();
  }),
);

planRouter.get(
  '/:scenarioId',
  asyncHandler(async (req, res) => {
    res.json(planService.getScenario(Number(req.params.scenarioId)));
  }),
);

const assumptionsSchema = z.object({
  inflationBps: z.number().int().min(0).max(5000).optional(),
  salaryGrowthBps: z.number().int().min(0).max(5000).optional(),
  investmentReturnBps: z.number().int().min(-5000).max(20000).optional(),
  cashReturnBps: z.number().int().min(-2000).max(5000).optional(),
  annualInvestmentContributionCents: z.number().int().nonnegative().optional(),
  retirementAge: z.number().int().min(40).max(100).optional(),
  retirementSpendingCents: z.number().int().nonnegative().nullish(),
  projectionEndAge: z.number().int().min(50).max(120).optional(),
  annualSpendingCents: z.number().int().nonnegative().nullish(),
  emergencyFundFloorCents: z.number().int().nonnegative().optional(),
});

planRouter.patch(
  '/:scenarioId/assumptions',
  asyncHandler(async (req, res) => {
    const input = assumptionsSchema.parse(req.body) as UpdateScenarioAssumptionsInput;
    res.json(planService.updateAssumptions(Number(req.params.scenarioId), input));
  }),
);

planRouter.get(
  '/:scenarioId/projection',
  asyncHandler(async (req, res) => {
    res.json(planService.getProjection(Number(req.params.scenarioId)));
  }),
);

const createEventSchema = z.object({
  type: eventTypeSchema,
  year: z.number().int().min(2000).max(2200),
  title: z.string().nullish(),
  label: z.string().nullish(),
  description: z.string().nullish(),
  enabled: z.boolean().optional(),
  payload: z.record(z.unknown()).optional(),
});

planRouter.post(
  '/:scenarioId/events',
  asyncHandler(async (req, res) => {
    const input = createEventSchema.parse(req.body) as CreateScenarioEventInput;
    res.status(201).json(planService.createEvent(Number(req.params.scenarioId), input));
  }),
);

planRouter.post(
  '/:scenarioId/events/preview',
  asyncHandler(async (req, res) => {
    const input = createEventSchema.parse(req.body) as CreateScenarioEventInput;
    res.json(planService.previewEventImpact(Number(req.params.scenarioId), input));
  }),
);

const updateEventSchema = z.object({
  type: eventTypeSchema.optional(),
  year: z.number().int().min(2000).max(2200).optional(),
  title: z.string().nullish(),
  label: z.string().nullish(),
  description: z.string().nullish(),
  enabled: z.boolean().optional(),
  payload: z.record(z.unknown()).optional(),
});

planRouter.patch(
  '/:scenarioId/events/:eventId',
  asyncHandler(async (req, res) => {
    const input = updateEventSchema.parse(req.body) as UpdateScenarioEventInput;
    res.json(planService.updateEvent(Number(req.params.scenarioId), Number(req.params.eventId), input));
  }),
);

planRouter.post(
  '/:scenarioId/events/:eventId/duplicate',
  asyncHandler(async (req, res) => {
    res
      .status(201)
      .json(planService.duplicateEvent(Number(req.params.scenarioId), Number(req.params.eventId)));
  }),
);

planRouter.delete(
  '/:scenarioId/events/:eventId',
  asyncHandler(async (req, res) => {
    planService.deleteEvent(Number(req.params.scenarioId), Number(req.params.eventId));
    res.status(204).send();
  }),
);
