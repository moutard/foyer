import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import type { Currency, NetWorthHistoryPointDTO } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { formatMoney } from '../common/MoneyValue';

interface NetWorthLineChartProps {
  history: NetWorthHistoryPointDTO[];
  currency: Currency;
}

export function NetWorthLineChart({ history, currency }: NetWorthLineChartProps) {
  const { t, i18n } = useTranslation();
  const { sequential, chartInk, chartGrid } = useChartPalette();
  const lng = i18n.language;
  const data = history.map((point) => ({
    date: new Date(point.date),
    value: point.totalNetWorthCents / 100,
  }));

  return (
    <Line
      data={data}
      xField="date"
      yField="value"
      shapeField="smooth"
      height={280}
      scale={{ x: { type: 'time' } }}
      style={{ lineWidth: 2, stroke: sequential }}
      area={{ style: { fillOpacity: 0.08, fill: sequential } }}
      axis={{
        y: {
          labelFormatter: (v: number) => formatMoney(v * 100, currency, lng),
          labelFill: chartInk,
          gridStroke: chartGrid,
        },
        x: {
          size: 32,
          tickCount: 5,
          labelFill: chartInk,
          lineStroke: chartGrid,
          labelAutoRotate: false,
          labelFormatter: (d: Date | string | number) => dayjs(d).locale(lng).format('MMM YYYY'),
        },
      }}
      tooltip={{
        title: (d: { date: Date }) => dayjs(d.date).locale(lng).format('D MMM YYYY'),
        items: [
          (d: { value: number }) => ({
            name: t('plan.seriesNetWorth'),
            value: formatMoney(d.value * 100, currency, lng),
          }),
        ],
      }}
    />
  );
}
