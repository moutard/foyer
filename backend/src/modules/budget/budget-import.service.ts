import type {
  AnalyzeBudgetStatementResultDTO,
  BudgetIconKey,
  BudgetStatementTransactionDTO,
  Currency,
} from '@finance/shared';
import { BUDGET_ICON_KEYS, CURRENCIES } from '@finance/shared';
import { callOllamaJson, requireOllamaReady } from '../assistant/ollama';
import { AppError } from '../../utils/AppError';
import { extractLayoutText } from '../import/pdf';
import { ensureDefaultCategories, listCategories } from './budget.service';
import { parseAmountToCents } from './budget-import.amount';
import {
  listLearnedCategoryRules,
  lookupLearnedCategory,
  type LearnedCategoryRule,
} from './budget-category-learning';

const MAX_TEXT_CHARS = 32000;

const CATEGORY_HINTS: Record<BudgetIconKey, string> = {
  home: 'loyer, charges, électricité, gaz, eau, internet, assurance habitation, works, IKEA',
  bank: 'frais bancaires, intérêts, cotisation carte, assurance emprunteur',
  shopping: 'Amazon, Zara, H&M, Fnac, vêtements, high-tech, cadeaux',
  education: 'école, crèche, cantine, activités enfants, livres scolaires',
  withdrawals: 'retrait DAB, cash, ATM',
  food: 'courses, Carrefour, Monoprix, Lidl, restaurant, Deliveroo, Uber Eats, café',
  care: 'coiffeur, esthétique, pharmacie non remboursée, gym, sport',
  transport: 'essence, SNCF, RATP, Uber, parking, péage, assurance auto',
  health: 'médecin, dentiste, mutuelle, optique, labo',
  other: 'tout le reste (hors virements internes / salaires / remboursements)',
};

function buildPrompt(
  text: string,
  categoryLines: string[],
  learnedRules: LearnedCategoryRule[],
): string {
  const learnedBlock =
    learnedRules.length > 0
      ? [
          '- Mémoire utilisateur (PRIORITAIRE si le commerçant correspond) :',
          ...learnedRules.map(
            (r) => `  · "${r.matchKey}" → categoryKey "${r.categoryKey}" (${r.categoryName})`,
          ),
        ]
      : [];

  return [
    "Tu extrais les opérations d'un relevé de compte bancaire français (compte courant).",
    'Les colonnes d\'une même ligne sont séparées par " | ".',
    '',
    'Réponds UNIQUEMENT en JSON valide :',
    '{',
    '  "year": number,',
    '  "month": number,',
    '  "currency": "EUR"|"USD"|"GBP",',
    '  "transactions": [{',
    '    "date": "YYYY-MM-DD"|null,',
    '    "label": string,',
    '    "amountCents": number,',
    '    "direction": "debit"|"credit",',
    '    "categoryKey": string',
    '  }]',
    '}',
    '',
    'Règles :',
    '- year/month = le mois du relevé (période couverte), pas la date d\'édition.',
    '- Inclus UNIQUEMENT les débits (dépenses). Ignore crédits, salaires, virements entrants, remboursements.',
    '- Ignore les virements internes entre comptes du même client si identifiable.',
    '- amountCents = montant absolu en CENTIMES (entier). Exemples : 2,36 € → 236 ; 51,00 € → 5100 ; 634,50 € → 63450.',
    '- Ne convertis JAMAIS les centimes une seconde fois. N\'utilise pas amountEur.',
    '- direction doit être "debit" pour chaque dépense retenue.',
    '- categoryKey DOIT être l\'une de : ' + BUDGET_ICON_KEYS.join(', '),
    '- Catégories (choisis la plus pertinente) :',
    ...categoryLines.map((l) => `  · ${l}`),
    ...learnedBlock,
    '- Nettoie le libellé (enlève dates, références inutiles) mais garde le commerçant identifiable.',
    "- N'invente aucune opération absente du texte.",
    '',
    'TEXTE DU RELEVÉ :',
    text.slice(0, MAX_TEXT_CHARS),
  ].join('\n');
}

interface RawTx {
  date?: string | null;
  label?: string;
  amountCents?: number | string | null;
  amountEur?: number | string | null;
  amount?: number | string | null;
  direction?: string | null;
  categoryKey?: string | null;
}

function normalizeCurrency(value: string | null | undefined): Currency {
  const upper = (value ?? '').toUpperCase();
  return (CURRENCIES as string[]).includes(upper) ? (upper as Currency) : 'EUR';
}

function normalizeCategoryKey(raw: string | null | undefined): BudgetIconKey {
  const key = (raw ?? '').toLowerCase().trim();
  if ((BUDGET_ICON_KEYS as readonly string[]).includes(key)) {
    return key as BudgetIconKey;
  }
  // French name fallbacks
  const map: Record<string, BudgetIconKey> = {
    maison: 'home',
    logement: 'home',
    banque: 'bank',
    shopping: 'shopping',
    achats: 'shopping',
    education: 'education',
    éducation: 'education',
    enfants: 'education',
    retraits: 'withdrawals',
    retrait: 'withdrawals',
    alimentation: 'food',
    courses: 'food',
    food: 'food',
    soins: 'care',
    transport: 'transport',
    santé: 'health',
    sante: 'health',
    health: 'health',
    autre: 'other',
    other: 'other',
  };
  return map[key] ?? 'other';
}

/** Deterministic period detection from common French bank phrasing. */
export function detectStatementPeriod(text: string): { year: number; month: number } | null {
  const range =
    text.match(
      /p[ée]riode\s+(?:du\s+)?(\d{2})\/(\d{2})\/(\d{4})\s+au\s+(\d{2})\/(\d{2})\/(\d{4})/i,
    ) ||
    text.match(/du\s+(\d{2})\/(\d{2})\/(\d{4})\s+au\s+(\d{2})\/(\d{2})\/(\d{4})/i);
  if (range) {
    return { year: Number(range[6]), month: Number(range[5]) };
  }
  const monthName = text.match(
    /(?:relev[ée]|mois|p[ée]riode)\s+(?:de\s+)?(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)\s+(\d{4})/i,
  );
  if (monthName) {
    const names: Record<string, number> = {
      janvier: 1,
      fevrier: 2,
      février: 2,
      mars: 3,
      avril: 4,
      mai: 5,
      juin: 6,
      juillet: 7,
      aout: 8,
      août: 8,
      septembre: 9,
      octobre: 10,
      novembre: 11,
      decembre: 12,
      décembre: 12,
    };
    const m = names[monthName[1]!.toLowerCase()];
    if (m) return { year: Number(monthName[2]), month: m };
  }
  return null;
}

function normalizeDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const fr = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (fr) return `${fr[3]}-${fr[2]}-${fr[1]}`;
  return null;
}

export async function analyzeBudgetStatement(fileBase64: string): Promise<AnalyzeBudgetStatementResultDTO> {
  await requireOllamaReady();
  ensureDefaultCategories();

  const buffer = Buffer.from(fileBase64, 'base64');
  const text = await extractLayoutText(buffer);
  if (!text.trim()) {
    throw AppError.badRequest('Impossible de lire le texte de ce PDF (document scanné ou protégé ?).');
  }

  const categories = listCategories();
  const categoryLines = categories.map(
    (c) => `${c.iconKey} — ${c.name} (${CATEGORY_HINTS[c.iconKey]})`,
  );
  const byKey = new Map(categories.map((c) => [c.iconKey, c]));
  const byId = new Map(categories.map((c) => [c.id, c]));
  const learnedRules = listLearnedCategoryRules();

  const content = await callOllamaJson(buildPrompt(text, categoryLines, learnedRules));
  let parsed: {
    year?: number;
    month?: number;
    currency?: string;
    transactions?: RawTx[];
  };
  try {
    parsed = JSON.parse(content);
  } catch {
    throw AppError.badRequest("La réponse de l'assistant n'a pas pu être interprétée. Réessayez.");
  }

  const detected = detectStatementPeriod(text);
  const now = new Date();
  let year = Number(parsed.year) || detected?.year || now.getFullYear();
  let month = Number(parsed.month) || detected?.month || now.getMonth() + 1;
  if (month < 1 || month > 12) {
    month = detected?.month ?? now.getMonth() + 1;
  }
  if (year < 2000 || year > 2100) {
    year = detected?.year ?? now.getFullYear();
  }

  const currency = normalizeCurrency(parsed.currency);
  const rawTxs = Array.isArray(parsed.transactions) ? parsed.transactions : [];

  const transactions: BudgetStatementTransactionDTO[] = [];
  for (const raw of rawTxs) {
    const direction = (raw.direction ?? 'debit').toLowerCase();
    if (direction === 'credit') continue;

    const amountCents = parseAmountToCents(raw);
    if (amountCents == null || amountCents <= 0) continue;

    const label = (raw.label ?? '').trim();
    if (!label) continue;

    // User corrections always win over the model.
    const learned = lookupLearnedCategory(label);
    const categoryKey = normalizeCategoryKey(learned?.categoryKey ?? raw.categoryKey);
    const cat =
      (learned ? byId.get(learned.categoryId) : null) ??
      byKey.get(categoryKey) ??
      byKey.get('other')!;

    transactions.push({
      date: normalizeDate(raw.date ?? null),
      label,
      amountCents,
      currency,
      categoryId: cat.id,
      categoryKey: cat.iconKey,
      include: true,
    });
  }

  if (transactions.length === 0) {
    throw AppError.badRequest(
      'Aucune dépense détectée sur ce relevé. Vérifiez qu’il s’agit d’un relevé de compte courant (pas un relevé titres).',
    );
  }

  return { year, month, currency, transactions };
}
