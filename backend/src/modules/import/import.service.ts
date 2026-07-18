import type { AssetKind, Currency, ImportedAssetProposalDTO } from '@finance/shared';
import { CURRENCIES } from '@finance/shared';
import { config } from '../../config';
import { getAssistantStatus } from '../assistant/assistant.service';
import { AppError } from '../../utils/AppError';
import { extractLayoutText } from './pdf';

const MAX_TEXT_CHARS = 24000;

function buildPrompt(text: string): string {
  return [
    "Tu es un extracteur de données financières. Voici le texte d'un relevé bancaire (compte-titres, PEA, portefeuille…) où les colonnes d'une même ligne sont séparées par \" | \".",
    "Pour une position de titre, les colonnes sont généralement : QUANTITÉ | LIBELLÉ (ISIN) | forme | particularité | COURS unitaire | VALORISATION totale | % portefeuille | prix de revient.",
    '',
    'Extrais chaque position (action, ETF, fonds, OPCVM) et le solde espèces éventuel. Réponds UNIQUEMENT en JSON valide :',
    '{"holdings":[{"name":string,"isin":string|null,"quantity":number|null,"unitPriceEur":number|null,"valuationEur":number|null,"currency":"EUR"|"USD"|"GBP","kind":"investment_account"|"cash"}]}',
    '',
    '- name = libellé du titre sans le code ISIN ni la quantité.',
    '- isin = le code entre parenthèses (2 lettres + 10 caractères), sinon null.',
    '- quantity = nombre de titres (1re colonne). unitPriceEur = le COURS unitaire. valuationEur = la VALORISATION totale de la ligne.',
    '- Pour un solde espèces / liquidités : kind="cash", name="Solde espèces", quantity et unitPriceEur = null, valuationEur = le montant.',
    '- Pour un titre : kind="investment_account".',
    '- Nombres au format décimal avec un point, sans séparateur de milliers. N\'invente aucune valeur : mets null si absent.',
    '',
    'TEXTE DU RELEVÉ :',
    text.slice(0, MAX_TEXT_CHARS),
  ].join('\n');
}

interface RawHolding {
  name?: string;
  isin?: string | null;
  quantity?: number | string | null;
  unitPriceEur?: number | string | null;
  valuationEur?: number | string | null;
  currency?: string | null;
  kind?: string | null;
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = value.replace(/\s/g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function normalizeCurrency(value: string | null | undefined): Currency {
  const upper = (value ?? '').toUpperCase();
  return (CURRENCIES as string[]).includes(upper) ? (upper as Currency) : 'EUR';
}

function cleanIsin(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.toUpperCase().match(/[A-Z]{2}[A-Z0-9]{9}[0-9]/);
  return match ? match[0] : null;
}

function toProposal(raw: RawHolding): ImportedAssetProposalDTO | null {
  const name = (raw.name ?? '').trim();
  if (!name) return null;

  const currency = normalizeCurrency(raw.currency);
  const kind: AssetKind = raw.kind === 'cash' ? 'cash' : 'investment_account';
  const quantity = toNumber(raw.quantity);
  const unitPriceEur = toNumber(raw.unitPriceEur);
  const valuationEur = toNumber(raw.valuationEur);

  if (kind === 'cash') {
    if (valuationEur == null) return null;
    const cents = Math.round(valuationEur * 100);
    return {
      name,
      isin: null,
      kind: 'cash',
      valuationType: 'direct',
      currency,
      quantity: null,
      unitPriceCents: null,
      currentValueCents: cents,
      computedValueCents: cents,
    };
  }

  if (quantity == null) return null;
  const unitPriceCents =
    unitPriceEur != null
      ? Math.round(unitPriceEur * 100)
      : valuationEur != null && quantity !== 0
        ? Math.round((valuationEur / quantity) * 100)
        : null;
  if (unitPriceCents == null) return null;

  return {
    name,
    isin: cleanIsin(raw.isin),
    kind: 'investment_account',
    valuationType: 'quantity',
    currency,
    quantity: String(quantity),
    unitPriceCents,
    currentValueCents: null,
    computedValueCents: Math.round(quantity * unitPriceCents),
  };
}

async function callOllamaJson(prompt: string): Promise<string> {
  const response = await fetch(`${config.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.ollamaModel,
      format: 'json',
      stream: false,
      options: { temperature: 0 },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) {
    throw AppError.badRequest(`Ollama a répondu ${response.status}`);
  }
  const data = (await response.json()) as { message?: { content?: string } };
  return data.message?.content ?? '';
}

export async function analyzeStatement(fileBase64: string): Promise<ImportedAssetProposalDTO[]> {
  const status = await getAssistantStatus();
  if (!status.available) {
    throw AppError.badRequest("Ollama n'est pas démarré (http://localhost:11434 injoignable).");
  }
  if (!status.modelReady) {
    throw AppError.badRequest(`Le modèle « ${status.model} » n'est pas installé (ollama pull ${status.model}).`);
  }

  const buffer = Buffer.from(fileBase64, 'base64');
  const text = await extractLayoutText(buffer);
  if (!text.trim()) {
    throw AppError.badRequest('Impossible de lire le texte de ce PDF (document scanné ou protégé ?).');
  }

  const content = await callOllamaJson(buildPrompt(text));
  let parsed: { holdings?: RawHolding[] } | RawHolding[];
  try {
    parsed = JSON.parse(content);
  } catch {
    throw AppError.badRequest("La réponse de l'assistant n'a pas pu être interprétée. Réessayez.");
  }

  const holdings = Array.isArray(parsed) ? parsed : (parsed.holdings ?? []);
  return holdings.map(toProposal).filter((p): p is ImportedAssetProposalDTO => p !== null);
}
