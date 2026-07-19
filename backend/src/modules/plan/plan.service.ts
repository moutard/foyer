import { asc, eq, inArray } from 'drizzle-orm';
import type {
  CreateScenarioEventInput,
  EventImpactPreviewDTO,
  ProjectionDTO,
  ScenarioAssumptionSummaryDTO,
  ScenarioAssumptionsDTO,
  ScenarioBalanceDTO,
  ScenarioBalanceKind,
  ScenarioDTO,
  ScenarioEventDTO,
  ScenarioEventPayload,
  ScenarioEventType,
  ScenarioMemberDTO,
  ScenarioSummaryDTO,
  UpdateScenarioAssumptionsInput,
  UpdateScenarioEventInput,
  UpdateScenarioMetaInput,
} from '@finance/shared';
import { db } from '../../db/client';
import {
  scenarioAssumptions,
  scenarioBalances,
  scenarioEvents,
  scenarioMembers,
  scenarios,
} from '../../db/schema';
import { AppError } from '../../utils/AppError';
import { convert } from '../../utils/currency';
import { listAssets, computeValueCents } from '../assets/assets.service';
import { getAnnualSpendingCents } from '../budget/budget.service';
import { listFamilyMembers } from '../familyMembers/familyMembers.service';
import { listLiabilities } from '../liabilities/liabilities.service';
import { getDisplayCurrency } from '../settings/settings.service';
import { previewImmediateImpact, runProjection } from './projection.engine';

function parsePayload(json: string): ScenarioEventPayload {
  try {
    return JSON.parse(json) as ScenarioEventPayload;
  } catch {
    return {};
  }
}

function parseMetadata(json: string | null): Record<string, unknown> | null {
  if (!json) {
    return null;
  }
  try {
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function assumptionsToDTO(row: typeof scenarioAssumptions.$inferSelect): ScenarioAssumptionsDTO {
  return {
    inflationBps: row.inflationBps,
    salaryGrowthBps: row.salaryGrowthBps,
    investmentReturnBps: row.investmentReturnBps,
    cashReturnBps: row.cashReturnBps,
    annualInvestmentContributionCents: row.annualInvestmentContributionCents,
    retirementAge: row.retirementAge,
    retirementSpendingCents: row.retirementSpendingCents,
    projectionEndAge: row.projectionEndAge,
    annualSpendingCents: row.annualSpendingCents,
    displayCurrency: row.displayCurrency,
    emergencyFundFloorCents: row.emergencyFundFloorCents ?? 0,
  };
}

function memberToDTO(row: typeof scenarioMembers.$inferSelect): ScenarioMemberDTO {
  return {
    id: row.id,
    familyMemberId: row.familyMemberId,
    firstName: row.firstName,
    lastName: row.lastName,
    dateOfBirth: row.dateOfBirth,
    annualSalaryCents: row.annualSalaryCents,
    salaryCurrency: row.salaryCurrency,
  };
}

function balanceToDTO(row: typeof scenarioBalances.$inferSelect): ScenarioBalanceDTO {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    amountCents: row.amountCents,
    currency: row.currency,
    metadata: parseMetadata(row.metadataJson),
  };
}

function eventToDTO(row: typeof scenarioEvents.$inferSelect): ScenarioEventDTO {
  return {
    id: row.id,
    type: row.type,
    year: row.year,
    title: row.title ?? null,
    label: row.label,
    description: row.description ?? null,
    enabled: row.enabled !== false,
    payload: parsePayload(row.payloadJson),
  };
}

const EVENT_TYPE_LABELS: Record<ScenarioEventType, string> = {
  home_purchase: 'Achat immobilier',
  retirement: 'Retraite',
  income_change: 'Changement de revenus',
  stop_working: "Arrêt d'activité",
  one_time_income: 'Revenu ponctuel',
  one_time_expense: 'Dépense ponctuelle',
  spending_change: 'Changement de dépenses',
  investment_contribution_change: 'Changement de versements',
  inheritance: 'Héritage',
  marriage: 'Mariage',
};

function buildAssumptionSummary(
  assumptions: typeof scenarioAssumptions.$inferSelect,
  seededAnnualSpendingCents: number,
  events: Array<{ type: ScenarioEventType; year: number; label: string | null }>,
): ScenarioAssumptionSummaryDTO {
  return {
    inflationBps: assumptions.inflationBps,
    salaryGrowthBps: assumptions.salaryGrowthBps,
    investmentReturnBps: assumptions.investmentReturnBps,
    cashReturnBps: assumptions.cashReturnBps,
    retirementAge: assumptions.retirementAge,
    annualSpendingCents: assumptions.annualSpendingCents,
    seededAnnualSpendingCents,
    eventLabels: events
      .slice()
      .sort((a, b) => a.year - b.year)
      .map((e) => `${e.year}: ${e.label?.trim() || EVENT_TYPE_LABELS[e.type]}`),
  };
}

function loadScenarioDto(scenarioId: number): ScenarioDTO {
  const scenario = db.select().from(scenarios).where(eq(scenarios.id, scenarioId)).get();
  if (!scenario) {
    throw AppError.notFound('Scenario not found');
  }
  const assumptions = db
    .select()
    .from(scenarioAssumptions)
    .where(eq(scenarioAssumptions.scenarioId, scenarioId))
    .get();
  if (!assumptions) {
    throw AppError.notFound('Scenario assumptions not found');
  }
  const members = db.select().from(scenarioMembers).where(eq(scenarioMembers.scenarioId, scenarioId)).all();
  const balances = db.select().from(scenarioBalances).where(eq(scenarioBalances.scenarioId, scenarioId)).all();
  const events = db.select().from(scenarioEvents).where(eq(scenarioEvents.scenarioId, scenarioId)).all();

  return {
    id: scenario.id,
    name: scenario.name,
    hypothesis: scenario.hypothesis,
    isBaseline: scenario.isBaseline,
    seededAt: scenario.seededAt.toISOString(),
    seededAnnualSpendingCents: scenario.seededAnnualSpendingCents,
    assumptions: assumptionsToDTO(assumptions),
    members: members.map(memberToDTO),
    balances: balances.map(balanceToDTO),
    events: events.map(eventToDTO).sort((a, b) => a.year - b.year),
    createdAt: scenario.createdAt.toISOString(),
    updatedAt: scenario.updatedAt.toISOString(),
  };
}

function assetKindToBalanceKind(kind: string): ScenarioBalanceKind {
  switch (kind) {
    case 'cash':
      return 'cash';
    case 'investment_account':
    case 'crypto':
    case 'startup_equity':
      return 'investments';
    case 'real_estate':
      return 'real_estate';
    case 'pension':
      return 'pension';
    default:
      return 'other_asset';
  }
}

function clearScenarioSnapshot(scenarioId: number): void {
  db.delete(scenarioMembers).where(eq(scenarioMembers.scenarioId, scenarioId)).run();
  db.delete(scenarioBalances).where(eq(scenarioBalances.scenarioId, scenarioId)).run();
}

function seedSnapshotInto(scenarioId: number): { annualSpendingCents: number; displayCurrency: ReturnType<typeof getDisplayCurrency> } {
  const displayCurrency = getDisplayCurrency();
  const annualSpendingCents = getAnnualSpendingCents();
  const members = listFamilyMembers();
  const assets = listAssets(false);
  const liabilities = listLiabilities();

  for (const member of members) {
    const salaryCents =
      member.annualSalaryCents != null && member.salaryCurrency
        ? convert(member.annualSalaryCents, member.salaryCurrency, displayCurrency)
        : member.annualSalaryCents;
    db.insert(scenarioMembers)
      .values({
        scenarioId,
        familyMemberId: member.id,
        firstName: member.firstName,
        lastName: member.lastName,
        dateOfBirth: member.dateOfBirth,
        annualSalaryCents: salaryCents ?? null,
        salaryCurrency: salaryCents != null ? displayCurrency : null,
      })
      .run();
  }

  // Aggregate assets by balance kind for a cleaner projection state.
  const aggregates = new Map<ScenarioBalanceKind, { name: string; amountCents: number }>();
  const kindLabels: Record<ScenarioBalanceKind, string> = {
    cash: 'Cash / Épargne',
    investments: 'Investissements',
    real_estate: 'Immobilier',
    pension: 'Retraite',
    other_asset: 'Autres actifs',
    mortgage: 'Crédit immobilier',
  };

  for (const asset of assets) {
    const kind = assetKindToBalanceKind(asset.kind);
    const value = convert(computeValueCents(asset), asset.currency, displayCurrency);
    const existing = aggregates.get(kind);
    if (existing) {
      existing.amountCents += value;
    } else {
      aggregates.set(kind, { name: kindLabels[kind], amountCents: value });
    }
  }

  for (const [kind, agg] of aggregates) {
    if (agg.amountCents === 0) {
      continue;
    }
    db.insert(scenarioBalances)
      .values({
        scenarioId,
        kind,
        name: agg.name,
        amountCents: agg.amountCents,
        currency: displayCurrency,
        metadataJson: null,
      })
      .run();
  }

  for (const liability of liabilities) {
    // Projection MVP: amortising mortgages and loans only (fixed_due_date / other skipped).
    const amortisingDebt =
      liability.repaymentType === 'amortising' &&
      (liability.kind === 'mortgage' || liability.kind === 'loan');
    if (!amortisingDebt) {
      continue;
    }
    const balance = convert(liability.currentBalanceCents, liability.currency, displayCurrency);
    db.insert(scenarioBalances)
      .values({
        scenarioId,
        kind: 'mortgage',
        name: liability.name,
        amountCents: balance,
        currency: displayCurrency,
        metadataJson: JSON.stringify({
          interestRateBps: liability.interestRateBps,
          termMonths: liability.termMonths,
          startDate: liability.startDate,
          originalAmountCents:
            liability.originalAmountCents != null
              ? convert(liability.originalAmountCents, liability.currency, displayCurrency)
              : balance,
        }),
      })
      .run();
  }

  db.update(scenarios)
    .set({
      seededAt: new Date(),
      seededAnnualSpendingCents: annualSpendingCents,
      updatedAt: new Date(),
    })
    .where(eq(scenarios.id, scenarioId))
    .run();

  db.update(scenarioAssumptions)
    .set({ displayCurrency })
    .where(eq(scenarioAssumptions.scenarioId, scenarioId))
    .run();

  return { annualSpendingCents, displayCurrency };
}

function createBaselineScenario(): ScenarioDTO {
  const displayCurrency = getDisplayCurrency();
  const scenario = db
    .insert(scenarios)
    .values({
      name: 'Plan de base',
      hypothesis: 'Scénario de référence du foyer',
      isBaseline: true,
      seededAnnualSpendingCents: 0,
    })
    .returning()
    .get();

  db.insert(scenarioAssumptions)
    .values({
      scenarioId: scenario.id,
      displayCurrency,
    })
    .run();

  seedSnapshotInto(scenario.id);
  return loadScenarioDto(scenario.id);
}

export function getOrCreateBaseline(): ScenarioDTO {
  const existing = db.select().from(scenarios).where(eq(scenarios.isBaseline, true)).get();
  if (existing) {
    return loadScenarioDto(existing.id);
  }
  return createBaselineScenario();
}

export function listScenarios(): ScenarioSummaryDTO[] {
  getOrCreateBaseline();
  const rows = db.select().from(scenarios).orderBy(asc(scenarios.id)).all();
  const allEvents = db.select().from(scenarioEvents).all();
  const assumptionsRows = db.select().from(scenarioAssumptions).all();
  const assumptionsByScenario = new Map(assumptionsRows.map((a) => [a.scenarioId, a]));
  const eventsByScenario = new Map<number, typeof allEvents>();
  for (const e of allEvents) {
    const list = eventsByScenario.get(e.scenarioId) ?? [];
    list.push(e);
    eventsByScenario.set(e.scenarioId, list);
  }

  return rows.map((row) => {
    const assumptions = assumptionsByScenario.get(row.id);
    const events = eventsByScenario.get(row.id) ?? [];
    return {
      id: row.id,
      name: row.name,
      hypothesis: row.hypothesis,
      isBaseline: row.isBaseline,
      seededAt: row.seededAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      eventCount: events.length,
      assumptionSummary: assumptions
        ? buildAssumptionSummary(assumptions, row.seededAnnualSpendingCents, events)
        : {
            inflationBps: 0,
            salaryGrowthBps: 0,
            investmentReturnBps: 0,
            cashReturnBps: 0,
            retirementAge: 65,
            annualSpendingCents: null,
            seededAnnualSpendingCents: row.seededAnnualSpendingCents,
            eventLabels: [],
          },
    };
  });
}

export function getScenario(id: number): ScenarioDTO {
  return loadScenarioDto(id);
}

export function duplicateScenario(
  sourceId: number,
  name: string,
  hypothesis?: string | null,
): ScenarioDTO {
  const source = loadScenarioDto(sourceId);
  const trimmed = name.trim();
  if (!trimmed) {
    throw AppError.badRequest('Scenario name is required');
  }

  const created = db
    .insert(scenarios)
    .values({
      name: trimmed,
      hypothesis: hypothesis !== undefined ? hypothesis?.trim() || null : source.hypothesis,
      isBaseline: false,
      seededAt: new Date(source.seededAt),
      seededAnnualSpendingCents: source.seededAnnualSpendingCents,
    })
    .returning()
    .get();

  const a = source.assumptions;
  db.insert(scenarioAssumptions)
    .values({
      scenarioId: created.id,
      inflationBps: a.inflationBps,
      salaryGrowthBps: a.salaryGrowthBps,
      investmentReturnBps: a.investmentReturnBps,
      cashReturnBps: a.cashReturnBps,
      annualInvestmentContributionCents: a.annualInvestmentContributionCents,
      retirementAge: a.retirementAge,
      retirementSpendingCents: a.retirementSpendingCents,
      projectionEndAge: a.projectionEndAge,
      annualSpendingCents: a.annualSpendingCents,
      displayCurrency: a.displayCurrency,
      emergencyFundFloorCents: a.emergencyFundFloorCents ?? 0,
    })
    .run();

  for (const member of source.members) {
    db.insert(scenarioMembers)
      .values({
        scenarioId: created.id,
        familyMemberId: member.familyMemberId,
        firstName: member.firstName,
        lastName: member.lastName,
        dateOfBirth: member.dateOfBirth,
        annualSalaryCents: member.annualSalaryCents,
        salaryCurrency: member.salaryCurrency,
      })
      .run();
  }

  for (const balance of source.balances) {
    db.insert(scenarioBalances)
      .values({
        scenarioId: created.id,
        kind: balance.kind,
        name: balance.name,
        amountCents: balance.amountCents,
        currency: balance.currency,
        metadataJson: balance.metadata ? JSON.stringify(balance.metadata) : null,
      })
      .run();
  }

  for (const event of source.events) {
    db.insert(scenarioEvents)
      .values({
        scenarioId: created.id,
        type: event.type,
        year: event.year,
        title: event.title,
        label: event.label,
        description: event.description,
        enabled: event.enabled,
        payloadJson: JSON.stringify(event.payload ?? {}),
      })
      .run();
  }

  return loadScenarioDto(created.id);
}

export function updateScenarioMeta(id: number, input: UpdateScenarioMetaInput): ScenarioDTO {
  getScenario(id);
  const patch: { name?: string; hypothesis?: string | null; updatedAt: Date } = {
    updatedAt: new Date(),
  };
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (!trimmed) {
      throw AppError.badRequest('Scenario name is required');
    }
    patch.name = trimmed;
  }
  if (input.hypothesis !== undefined) {
    patch.hypothesis = input.hypothesis?.trim() || null;
  }
  db.update(scenarios).set(patch).where(eq(scenarios.id, id)).run();
  return loadScenarioDto(id);
}

export function deleteScenario(id: number): void {
  const scenario = db.select().from(scenarios).where(eq(scenarios.id, id)).get();
  if (!scenario) {
    throw AppError.notFound('Scenario not found');
  }
  if (scenario.isBaseline) {
    throw AppError.badRequest('Cannot delete the baseline scenario');
  }
  db.delete(scenarios).where(eq(scenarios.id, id)).run();
}

export function getProjections(scenarioIds: number[]): ProjectionDTO[] {
  const unique = [...new Set(scenarioIds.filter((id) => Number.isFinite(id)))];
  if (unique.length === 0) {
    return [];
  }
  const existing = db.select({ id: scenarios.id }).from(scenarios).where(inArray(scenarios.id, unique)).all();
  const found = new Set(existing.map((r) => r.id));
  for (const id of unique) {
    if (!found.has(id)) {
      throw AppError.notFound(`Scenario ${id} not found`);
    }
  }
  return unique.map((id) => getProjection(id));
}

export function reseedBaseline(): ScenarioDTO {
  const baseline = db.select().from(scenarios).where(eq(scenarios.isBaseline, true)).get();
  if (!baseline) {
    return createBaselineScenario();
  }
  clearScenarioSnapshot(baseline.id);
  seedSnapshotInto(baseline.id);
  return loadScenarioDto(baseline.id);
}

export function updateAssumptions(scenarioId: number, input: UpdateScenarioAssumptionsInput): ScenarioDTO {
  getScenario(scenarioId);
  db.update(scenarioAssumptions)
    .set(input)
    .where(eq(scenarioAssumptions.scenarioId, scenarioId))
    .run();
  db.update(scenarios).set({ updatedAt: new Date() }).where(eq(scenarios.id, scenarioId)).run();
  return loadScenarioDto(scenarioId);
}

export function createEvent(scenarioId: number, input: CreateScenarioEventInput): ScenarioEventDTO {
  getScenario(scenarioId);
  const row = db
    .insert(scenarioEvents)
    .values({
      scenarioId,
      type: input.type,
      year: input.year,
      title: input.title ?? input.label ?? null,
      label: input.label ?? null,
      description: input.description ?? null,
      enabled: input.enabled ?? true,
      payloadJson: JSON.stringify(input.payload ?? {}),
    })
    .returning()
    .get();
  db.update(scenarios).set({ updatedAt: new Date() }).where(eq(scenarios.id, scenarioId)).run();
  return eventToDTO(row);
}

function hasOnboardingSeed(payloadJson: string): boolean {
  try {
    const payload = JSON.parse(payloadJson) as { seededBy?: string };
    return payload.seededBy === 'onboarding';
  } catch {
    return false;
  }
}

/** Idempotently seed marriage + job-change events for the first-login wizard. */
export function ensureOnboardingTimelineEvents(): ScenarioDTO {
  const baseline = getOrCreateBaseline();
  const existing = db
    .select()
    .from(scenarioEvents)
    .where(eq(scenarioEvents.scenarioId, baseline.id))
    .all();
  if (existing.some((e) => hasOnboardingSeed(e.payloadJson))) {
    return loadScenarioDto(baseline.id);
  }

  const year = new Date().getFullYear();
  createEvent(baseline.id, {
    type: 'marriage',
    year: year + 1,
    title: 'Mariage',
    label: 'Mariage',
    description: 'Complétez la date et le foyer fiscal.',
    payload: { seededBy: 'onboarding', jointTaxation: true },
  });
  createEvent(baseline.id, {
    type: 'income_change',
    year,
    title: 'Changement de poste',
    label: 'Changement de poste',
    description: 'Indiquez le nouveau salaire annuel.',
    payload: {
      mode: 'replace',
      annualAmountCents: 0,
      seededBy: 'onboarding',
    },
  });
  return loadScenarioDto(baseline.id);
}

export function updateEvent(
  scenarioId: number,
  eventId: number,
  input: UpdateScenarioEventInput,
): ScenarioEventDTO {
  const existing = db.select().from(scenarioEvents).where(eq(scenarioEvents.id, eventId)).get();
  if (!existing || existing.scenarioId !== scenarioId) {
    throw AppError.notFound('Event not found');
  }
  const row = db
    .update(scenarioEvents)
    .set({
      ...(input.type != null ? { type: input.type } : {}),
      ...(input.year != null ? { year: input.year } : {}),
      ...(input.title !== undefined ? { title: input.title ?? null } : {}),
      ...(input.label !== undefined ? { label: input.label ?? null } : {}),
      ...(input.description !== undefined ? { description: input.description ?? null } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.payload != null ? { payloadJson: JSON.stringify(input.payload) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(scenarioEvents.id, eventId))
    .returning()
    .get();
  db.update(scenarios).set({ updatedAt: new Date() }).where(eq(scenarios.id, scenarioId)).run();
  return eventToDTO(row);
}

export function deleteEvent(scenarioId: number, eventId: number): void {
  const existing = db.select().from(scenarioEvents).where(eq(scenarioEvents.id, eventId)).get();
  if (!existing || existing.scenarioId !== scenarioId) {
    throw AppError.notFound('Event not found');
  }
  db.delete(scenarioEvents).where(eq(scenarioEvents.id, eventId)).run();
  db.update(scenarios).set({ updatedAt: new Date() }).where(eq(scenarios.id, scenarioId)).run();
}

export function duplicateEvent(scenarioId: number, eventId: number): ScenarioEventDTO {
  const existing = db.select().from(scenarioEvents).where(eq(scenarioEvents.id, eventId)).get();
  if (!existing || existing.scenarioId !== scenarioId) {
    throw AppError.notFound('Event not found');
  }
  return createEvent(scenarioId, {
    type: existing.type,
    year: existing.year,
    title: existing.title ? `${existing.title} (copie)` : existing.label,
    label: existing.label,
    description: existing.description,
    enabled: existing.enabled,
    payload: parsePayload(existing.payloadJson),
  });
}

export function getProjection(scenarioId: number): ProjectionDTO {
  const scenario = loadScenarioDto(scenarioId);
  return runProjection({
    scenarioId: scenario.id,
    assumptions: scenario.assumptions,
    members: scenario.members,
    balances: scenario.balances,
    events: scenario.events.filter((e) => e.enabled),
    seededAnnualSpendingCents: scenario.seededAnnualSpendingCents,
  });
}

export function previewEventImpact(
  scenarioId: number,
  event: ScenarioEventDTO | CreateScenarioEventInput,
): EventImpactPreviewDTO {
  const scenario = loadScenarioDto(scenarioId);
  const dto: ScenarioEventDTO =
    'id' in event && typeof (event as ScenarioEventDTO).id === 'number'
      ? (event as ScenarioEventDTO)
      : {
          id: 0,
          type: event.type,
          year: event.year,
          title: event.title ?? null,
          label: event.label ?? null,
          description: event.description ?? null,
          enabled: event.enabled ?? true,
          payload: event.payload ?? {},
        };
  return previewImmediateImpact(
    {
      scenarioId: scenario.id,
      assumptions: scenario.assumptions,
      members: scenario.members,
      balances: scenario.balances,
      events: [],
      seededAnnualSpendingCents: scenario.seededAnnualSpendingCents,
    },
    dto,
  );
}
