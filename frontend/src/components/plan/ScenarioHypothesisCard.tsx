import type { ScenarioAssumptionSummaryDTO, ScenarioDTO } from '@finance/shared';
import { Card, Space, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';

interface ScenarioHypothesisCardProps {
  name: string;
  hypothesis: string | null;
  isBaseline?: boolean;
  color?: string;
  assumptionSummary?: ScenarioAssumptionSummaryDTO;
  scenario?: ScenarioDTO;
  compact?: boolean;
}

function bpsToPct(bps: number): string {
  return `${(bps / 100).toFixed(1)} %`;
}

export function ScenarioHypothesisCard({
  name,
  hypothesis,
  isBaseline,
  color,
  assumptionSummary,
  scenario,
  compact,
}: ScenarioHypothesisCardProps) {
  const { t } = useTranslation();
  const summary =
    assumptionSummary ??
    (scenario
      ? {
          inflationBps: scenario.assumptions.inflationBps,
          salaryGrowthBps: scenario.assumptions.salaryGrowthBps,
          investmentReturnBps: scenario.assumptions.investmentReturnBps,
          cashReturnBps: scenario.assumptions.cashReturnBps,
          retirementAge: scenario.assumptions.retirementAge,
          annualSpendingCents: scenario.assumptions.annualSpendingCents,
          seededAnnualSpendingCents: scenario.seededAnnualSpendingCents,
          eventLabels: scenario.events.map(
            (e) =>
              `${e.year}: ${e.label?.trim() || t(`plan.eventsTypes.${e.type}`, { defaultValue: e.type })}`,
          ),
        }
      : null);

  return (
    <Card
      size="small"
      style={{
        height: '100%',
        borderTop: color ? `3px solid ${color}` : undefined,
      }}
    >
      <Typography.Text strong>
        {name}
        {isBaseline ? ` (${t('plan.baseBadge')})` : ''}
      </Typography.Text>
      <Typography.Paragraph
        type={hypothesis ? undefined : 'secondary'}
        style={{ marginTop: 8, marginBottom: compact ? 8 : 12 }}
        ellipsis={compact ? { rows: 3 } : false}
      >
        {hypothesis?.trim() || t('plan.noHypothesis')}
      </Typography.Paragraph>
      {summary && (
        <Space size={[4, 8]} wrap>
          <Tag>{t('plan.tagInflation', { value: bpsToPct(summary.inflationBps) })}</Tag>
          <Tag>{t('plan.tagInvest', { value: bpsToPct(summary.investmentReturnBps) })}</Tag>
          <Tag>{t('plan.tagRetirement', { age: summary.retirementAge })}</Tag>
          {summary.eventLabels.slice(0, 4).map((label) => (
            <Tag key={label} color="blue">
              {label}
            </Tag>
          ))}
          {summary.eventLabels.length > 4 && <Tag>+{summary.eventLabels.length - 4}</Tag>}
        </Space>
      )}
    </Card>
  );
}
