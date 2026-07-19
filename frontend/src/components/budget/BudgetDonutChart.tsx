import { Pie } from '@ant-design/plots';
import type { BudgetCategoryDTO, Currency } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { formatMoney } from '../common/MoneyValue';

interface BudgetDonutChartProps {
  categories: BudgetCategoryDTO[];
  currency: Currency;
  mode: 'monthly' | 'annual';
}

export function BudgetDonutChart({ categories, currency, mode }: BudgetDonutChartProps) {
  const { chartInk } = useChartPalette();
  const data = categories
    .filter((c) => (mode === 'monthly' ? c.monthlyTotalCents : c.annualTotalCents) > 0)
    .map((c) => ({
      label: c.name,
      value: mode === 'monthly' ? c.monthlyTotalCents : c.annualTotalCents,
      pct: c.pctOfTotal,
      color: c.color,
    }));

  if (data.length === 0) {
    return null;
  }

  return (
    <Pie
      data={data}
      angleField="value"
      colorField="label"
      innerRadius={0.68}
      height={300}
      scale={{ color: { range: data.map((d) => d.color) } }}
      label={false}
      legend={{
        color: {
          position: 'bottom',
          rowPadding: 4,
          itemLabelFontSize: 12,
          itemLabelFill: chartInk,
        },
      }}
      tooltip={{
        title: (d: { label: string }) => d.label,
        items: [
          (d: { label: string; value: number; pct: number }) => ({
            name: d.label,
            value: `${formatMoney(d.value, currency)} · ${(d.pct * 100).toFixed(0)}%`,
          }),
        ],
      }}
    />
  );
}
