import { Pie } from '@ant-design/plots';
import { useTranslation } from 'react-i18next';
import type { Currency, NetWorthByTypeDTO } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { assetKindLabel } from '../../i18n/assetKindLabels';
import { formatMoney } from '../common/MoneyValue';

interface AllocationDonutChartProps {
  byType: NetWorthByTypeDTO[];
  currency: Currency;
}

export function AllocationDonutChart({ byType, currency }: AllocationDonutChartProps) {
  const { t, i18n } = useTranslation();
  const { assetKind, chartInk } = useChartPalette();
  const lng = i18n.language;
  const data = byType.map((entry) => ({
    kind: entry.kind,
    label: assetKindLabel(entry.kind, t),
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
      scale={{ color: { range: data.map((d) => assetKind[d.kind]) } }}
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
            value: `${formatMoney(d.value, currency, lng)} · ${new Intl.NumberFormat(lng.startsWith('en') ? 'en-GB' : 'fr-FR', {
              style: 'percent',
              maximumFractionDigits: 1,
            }).format(d.pct)}`,
          }),
        ],
      }}
    />
  );
}
