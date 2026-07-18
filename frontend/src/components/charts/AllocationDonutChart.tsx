import { Pie } from '@ant-design/plots';
import type { Currency, NetWorthByTypeDTO } from '@finance/shared';
import { ASSET_KIND_COLORS, ASSET_KIND_LABELS, CHART_INK } from '../../theme/chartColors';
import { formatMoney } from '../common/MoneyValue';

interface AllocationDonutChartProps {
  byType: NetWorthByTypeDTO[];
  currency: Currency;
}

export function AllocationDonutChart({ byType, currency }: AllocationDonutChartProps) {
  const data = byType.map((entry) => ({
    kind: entry.kind,
    label: ASSET_KIND_LABELS[entry.kind],
    value: entry.valueCents,
    pct: entry.pct,
  }));

  return (
    <Pie
      data={data}
      angleField="value"
      colorField="label"
      innerRadius={0.65}
      height={280}
      scale={{ color: { range: data.map((d) => ASSET_KIND_COLORS[d.kind]) } }}
      label={false}
      legend={{
        color: {
          position: 'bottom',
          rowPadding: 4,
          itemLabelFontSize: 12,
          itemLabelFill: CHART_INK,
        },
      }}
      tooltip={{
        title: (d: { label: string }) => d.label,
        items: [
          (d: { label: string; value: number; pct: number }) => ({
            name: d.label,
            value: `${formatMoney(d.value, currency)} · ${(d.pct * 100).toFixed(1)}%`,
          }),
        ],
      }}
    />
  );
}
