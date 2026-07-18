import { Treemap } from '@ant-design/plots';
import type { Currency, NetWorthByTypeDTO } from '@finance/shared';
import { ASSET_KIND_COLORS, ASSET_KIND_LABELS } from '../../theme/chartColors';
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
  const sorted = [...byType].sort((a, b) => b.valueCents - a.valueCents);
  const pctByLabel = new Map(sorted.map((e) => [ASSET_KIND_LABELS[e.kind], e.pct]));

  const data = {
    name: 'root',
    children: sorted.map((entry) => ({
      name: ASSET_KIND_LABELS[entry.kind],
      value: entry.valueCents,
    })),
  };

  const leafName = (d: TreemapNode) => d.path[d.path.length - 1] ?? '';

  return (
    <Treemap
      data={data}
      height={280}
      legend={false}
      // Color is encoded from d.path[1] (the category name); pin domain→range so each
      // category keeps its palette colour regardless of internal sort order.
      scale={{
        color: {
          domain: sorted.map((e) => ASSET_KIND_LABELS[e.kind]),
          range: sorted.map((e) => ASSET_KIND_COLORS[e.kind]),
        },
      }}
      style={{
        stroke: '#fff',
        lineWidth: 2,
        labelText: (d: TreemapNode) => {
          const name = leafName(d);
          return name === 'root' ? '' : `${name}\n${formatMoney(d.value, currency)}`;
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
            const pct = pctByLabel.get(leafName(d));
            return {
              name: 'Valeur',
              value: `${formatMoney(d.value, currency)}${pct != null ? ` · ${(pct * 100).toFixed(1)}%` : ''}`,
            };
          },
        ],
      }}
    />
  );
}
