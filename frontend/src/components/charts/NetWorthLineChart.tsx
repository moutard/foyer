import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';
import type { Currency, NetWorthHistoryPointDTO } from '@finance/shared';
import { SEQUENTIAL_BRAND, CHART_INK, CHART_GRID } from '../../theme/chartColors';
import { formatMoney } from '../common/MoneyValue';

dayjs.locale('fr');

interface NetWorthLineChartProps {
  history: NetWorthHistoryPointDTO[];
  currency: Currency;
}

export function NetWorthLineChart({ history, currency }: NetWorthLineChartProps) {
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
      style={{ lineWidth: 2, stroke: SEQUENTIAL_BRAND }}
      area={{ style: { fillOpacity: 0.08, fill: SEQUENTIAL_BRAND } }}
      axis={{
        y: {
          labelFormatter: (v: number) => formatMoney(v * 100, currency),
          labelFill: CHART_INK,
          gridStroke: CHART_GRID,
        },
        x: {
          size: 32,
          tickCount: 5,
          labelFill: CHART_INK,
          lineStroke: CHART_GRID,
          labelAutoRotate: false,
          labelFormatter: (d: Date | string | number) => dayjs(d).format('MMM YYYY'),
        },
      }}
      tooltip={{
        title: (d: { date: Date }) => dayjs(d.date).format('D MMM YYYY'),
        items: [(d: { value: number }) => ({ name: 'Patrimoine net', value: formatMoney(d.value * 100, currency) })],
      }}
    />
  );
}
