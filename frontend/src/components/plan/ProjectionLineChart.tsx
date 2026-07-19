import { Line } from '@ant-design/plots';
import { useTranslation } from 'react-i18next';
import type { Currency, ProjectionYearDTO } from '@finance/shared';
import { useChartPalette } from '../../theme/chartColors';
import { formatMoney } from '../common/MoneyValue';

export type ProjectionValueBasis = 'real' | 'nominal' | 'both';

export interface ProjectionSeries {
  key: string;
  label: string;
  years: ProjectionYearDTO[];
  color?: string;
}

interface ProjectionLineChartProps {
  years?: ProjectionYearDTO[];
  series?: ProjectionSeries[];
  currency: Currency;
  /** Default: both constant euros and nominal. */
  valueBasis?: ProjectionValueBasis;
}

export function ProjectionLineChart({
  years,
  series,
  currency,
  valueBasis = 'both',
}: ProjectionLineChartProps) {
  const { t, i18n } = useTranslation();
  const lng = i18n.language;
  const { sequential, accent, categorical, chartInk, chartGrid } = useChartPalette();
  const resolvedSeries: ProjectionSeries[] =
    series ??
    (years
      ? [{ key: 'main', label: t('plan.seriesNetWorth'), years, color: sequential }]
      : []);

  const data = resolvedSeries.flatMap((s, seriesIndex) => {
    const baseColor = s.color ?? categorical[seriesIndex % categorical.length]!;
    const points: Array<{ year: number; value: number; series: string; color: string }> = [];

    if (valueBasis === 'real' || valueBasis === 'both') {
      for (const y of s.years) {
        points.push({
          year: y.year,
          value: y.netWorthCents / 100,
          series:
            valueBasis === 'both' && resolvedSeries.length === 1
              ? t('plan.seriesConstant')
              : valueBasis === 'both'
                ? t('plan.seriesConstantOf', { label: s.label })
                : s.label,
          color: baseColor,
        });
      }
    }

    if (valueBasis === 'nominal' || valueBasis === 'both') {
      for (const y of s.years) {
        points.push({
          year: y.year,
          value: y.netWorthNominalCents / 100,
          series:
            valueBasis === 'both' && resolvedSeries.length === 1
              ? t('plan.seriesNominal')
              : valueBasis === 'both'
                ? t('plan.seriesNominalOf', { label: s.label })
                : s.label,
          color:
            valueBasis === 'both' && resolvedSeries.length === 1
              ? accent
              : baseColor,
        });
      }
    }

    return points;
  });

  const yearCount = resolvedSeries[0]?.years.length ?? 0;
  const tickCount = Math.min(8, Math.max(2, yearCount));
  const seriesKeys = [...new Set(data.map((d) => d.series))];
  const isMulti = seriesKeys.length > 1;
  const colorRange = seriesKeys.map((key, i) => {
    const sample = data.find((d) => d.series === key);
    return sample?.color ?? categorical[i % categorical.length]!;
  });

  return (
    <Line
      data={data}
      xField="year"
      yField="value"
      colorField={isMulti ? 'series' : undefined}
      shapeField="smooth"
      height={280}
      scale={{
        x: { type: 'linear', tickCount, nice: false },
        ...(isMulti ? { color: { range: colorRange } } : {}),
      }}
      style={
        isMulti
          ? { lineWidth: 2 }
          : { lineWidth: 2.5, stroke: resolvedSeries[0]?.color ?? sequential }
      }
      area={false}
      legend={isMulti ? { color: { position: 'bottom' } } : false}
      axis={{
        y: {
          labelFormatter: (v: number) => formatMoney(v * 100, currency, lng),
          labelFill: chartInk,
          gridStroke: chartGrid,
        },
        x: {
          size: 36,
          tickCount,
          labelFill: chartInk,
          lineStroke: chartGrid,
          labelAutoRotate: false,
          labelFormatter: (v: number) => String(Math.round(v)),
        },
      }}
      tooltip={{
        title: (d: { year: number }) => String(Math.round(d.year)),
        items: [
          (d: { series?: string; value: number }) => ({
            name: d.series ?? t('plan.seriesNetWorth'),
            value: formatMoney(d.value * 100, currency, lng),
          }),
        ],
      }}
    />
  );
}
