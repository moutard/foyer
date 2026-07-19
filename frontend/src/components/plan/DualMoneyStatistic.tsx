import { Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { Currency } from '@finance/shared';
import { MoneyValue } from '../common/MoneyValue';

interface DualMoneyStatisticProps {
  title: string;
  /** Constant euros / inflation-adjusted (primary). */
  todayCents: number | null | undefined;
  /** Nominal euros (secondary). */
  nominalCents: number | null | undefined;
  currency: Currency;
}

export function DualMoneyStatistic({
  title,
  todayCents,
  nominalCents,
  currency,
}: DualMoneyStatisticProps) {
  const { t } = useTranslation();
  return (
    <div>
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>
        {title}
      </Typography.Text>
      <div style={{ marginTop: 4 }}>
        {todayCents != null ? (
          <Typography.Title level={4} style={{ margin: 0 }}>
            <MoneyValue cents={todayCents} currency={currency} />
          </Typography.Title>
        ) : (
          <Typography.Title level={4} style={{ margin: 0 }}>
            —
          </Typography.Title>
        )}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t('plan.euroConstant')}
        </Typography.Text>
      </div>
      <div style={{ marginTop: 8 }}>
        {nominalCents != null ? (
          <Typography.Text>
            <MoneyValue cents={nominalCents} currency={currency} />
          </Typography.Text>
        ) : (
          <Typography.Text>—</Typography.Text>
        )}
        <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 6 }}>
          {t('plan.nominal')}
        </Typography.Text>
      </div>
    </div>
  );
}
