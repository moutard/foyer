import { Treemap } from '@ant-design/plots';
import { useTranslation } from 'react-i18next';
import type { Currency, NetWorthByTypeDTO } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { assetKindLabel } from '../../i18n/assetKindLabels';
import { formatMoney } from '../common/MoneyValue';

interface AllocationTreemapChartProps {
  byType: NetWorthByTypeDTO[];
  currency: Currency;
}

interface TreemapNode {
  path: string[];
  value: number;
}

export function AllocationTreemapChart({ byType, currency }: AllocationTreemapChartProps) {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const { assetKind } = useChartPalette();
  const sorted = [...byType].sort((a, b) => b.valueCents - a.valueCents);
  const pctByLabel = new Map(sorted.map((e) => [assetKindLabel(e.kind, t), e.pct]));
  // Treemap layout callbacks expose a transformed `value` — keep cents keyed by label.
  const centsByLabel = new Map(sorted.map((e) => [assetKindLabel(e.kind, t), e.valueCents]));

  const data = {
    name: 'root',
    children: sorted.map((entry) => ({
      name: assetKindLabel(entry.kind, t),
      value: entry.valueCents,
    })),
  };

  const leafName = (d: TreemapNode) => d.path[d.path.length - 1] ?? '';

  function formatLeaf(name: string): string {
    const cents = centsByLabel.get(name);
    return cents == null ? '' : formatMoney(cents, currency, lng);
  }

  return (
    <Treemap
      data={data}
      height={280}
      legend={false}
      // Color is encoded from d.path[1] (the category name); pin domain→range so each
      // category keeps its palette colour regardless of internal sort order.
      scale={{
        color: {
          domain: sorted.map((e) => assetKindLabel(e.kind, t)),
          range: sorted.map((e) => assetKind[e.kind]),
        },
      }}
      style={{
        stroke: '#fff',
        lineWidth: 2,
        labelText: (d: TreemapNode) => {
          const name = leafName(d);
          if (name === 'root') return '';
          const amount = formatLeaf(name);
          return amount ? `${name}\n${amount}` : name;
        },
        labelFill: '#fff',
        labelFontSize: 12,
        labelPosition: 'top-left',
        labelDx: 8,
        labelDy: 6,
        labelMaxLines: 2,
        labelWordWrap: true,
      }}
      tooltip={{
        title: (d: TreemapNode) => leafName(d),
        items: [
          (d: TreemapNode) => {
            const name = leafName(d);
            const pct = pctByLabel.get(name);
            return {
              name: t('assetDetail.value'),
              value: `${formatLeaf(name)}${
                pct != null
                  ? ` · ${new Intl.NumberFormat(lng.startsWith('en') ? 'en-GB' : 'fr-FR', {
                      style: 'percent',
                      maximumFractionDigits: 1,
                    }).format(pct)}`
                  : ''
              }`,
            };
          },
        ],
      }}
    />
  );
}
