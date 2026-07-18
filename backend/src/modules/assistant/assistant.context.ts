import type { Currency } from '@finance/shared';
import { getNetWorthSummary, getNetWorthHistory } from '../netWorth/netWorth.service';
import { listAssets } from '../assets/assets.service';
import { listLiabilities, getLiabilityAmortization } from '../liabilities/liabilities.service';
import { listFamilyMembers } from '../familyMembers/familyMembers.service';
import { getSettings } from '../settings/settings.service';
import { ASSET_KIND_LABELS } from './labels';

function money(cents: number, currency: Currency): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    cents / 100,
  );
}

function pct(value: number | null): string {
  return value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`;
}

/**
 * Builds a compact, information-dense snapshot of the household's finances to
 * inject into the LLM system prompt. Everything is already converted to the
 * display currency where relevant so the model reasons on consistent figures.
 */
export function buildPortfolioContext(): string {
  const settings = getSettings();
  const dc = settings.displayCurrency;
  const summary = getNetWorthSummary();
  const assets = listAssets(false);
  const liabilities = listLiabilities();
  const members = listFamilyMembers();
  const history = getNetWorthHistory();

  const lines: string[] = [];

  lines.push(`Devise d'affichage : ${dc}`);
  lines.push(`Date du jour : ${new Date().toISOString().slice(0, 10)}`);
  lines.push('');

  lines.push('## Synthèse');
  lines.push(`- Patrimoine net total : ${money(summary.totalNetWorthCents, dc)}`);
  lines.push(`- Total des actifs : ${money(summary.totalAssetsCents, dc)}`);
  lines.push(`- Total des passifs : ${money(summary.totalLiabilitiesCents, dc)}`);
  lines.push(
    `- Variation totale : ${money(summary.allTimeChangeCents, dc)} (${pct(summary.allTimeChangePct)})`,
  );
  lines.push('- Répartition par type :');
  for (const t of summary.byType) {
    lines.push(`  - ${ASSET_KIND_LABELS[t.kind]} : ${money(t.valueCents, dc)} (${pct(t.pct)})`);
  }
  lines.push('');

  lines.push('## Membres de la famille');
  for (const m of members) {
    lines.push(`- ${m.firstName} ${m.lastName}`);
  }
  lines.push('');

  lines.push('## Actifs');
  for (const a of assets) {
    const owners = a.owners
      .map((o) => `${o.firstName} ${o.lastName} ${(o.ownershipBps / 100).toFixed(0)}%`)
      .join(', ');
    const native =
      a.currency === dc ? money(a.computedValueCents, a.currency) : `${money(a.computedValueCents, a.currency)} = ${money(a.valueInDisplayCurrencyCents, dc)}`;
    let line = `- ${a.name} [${ASSET_KIND_LABELS[a.kind]}] : ${native}, variation ${money(a.allTimeChangeCents, a.currency)} (${pct(a.allTimeChangePct)}), détenu par ${owners}`;
    if (a.linkedLiabilitiesBalanceCents > 0) {
      line += `, crédit lié ${money(a.linkedLiabilitiesBalanceCents, a.currency)}, valeur nette ${money(a.netEquityCents, a.currency)}`;
    }
    lines.push(line);
  }
  lines.push('');

  if (liabilities.length > 0) {
    lines.push('## Crédits / passifs');
    for (const l of liabilities) {
      const amo = getLiabilityAmortization(l.id);
      let line = `- ${l.name} : solde ${money(l.currentBalanceCents, l.currency)}`;
      if (l.interestRateBps != null) line += `, taux ${(l.interestRateBps / 100).toFixed(2)}%`;
      if (l.linkedAssetName) line += `, adossé à ${l.linkedAssetName}`;
      if (amo) {
        line += `, mensualité ${money(amo.monthlyPaymentCents, amo.currency)}, ${amo.remainingMonths} mois restants sur ${amo.termMonths}, coût total ${money(amo.totalCostCents, amo.currency)}`;
      }
      lines.push(line);
    }
    lines.push('');
  }

  if (history.length > 1) {
    const first = history[0]!;
    const last = history[history.length - 1]!;
    lines.push('## Évolution du patrimoine net');
    lines.push(`- ${first.date} : ${money(first.totalNetWorthCents, dc)}`);
    lines.push(`- ${last.date} : ${money(last.totalNetWorthCents, dc)}`);
    lines.push('');
  }

  return lines.join('\n');
}
