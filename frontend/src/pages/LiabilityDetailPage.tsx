import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Button, Space, Progress, Row, Col, Statistic, Alert, Empty, Spin } from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { AmortizationDTO } from '@finance/shared';
import { useLiability, useLiabilityAmortization, useDeleteLiability } from '../api/liabilities';
import { useAssets } from '../api/assets';
import { LiabilityFormModal } from '../components/liabilities/LiabilityFormModal';
import { LiabilityKindTag } from '../components/liabilities/LiabilityKindTag';
import { TypeTag } from '../components/common/TypeTag';
import { MoneyValue, formatMoney } from '../components/common/MoneyValue';
import { useChartPalette } from '../theme/chartColors';

function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Card size="small">
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>
        {label}
      </Typography.Text>
      <div style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>{children}</div>
    </Card>
  );
}

export function LiabilityDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const liabilityId = Number(id);
  const navigate = useNavigate();
  const { data: liability, isLoading } = useLiability(liabilityId);
  const { data: amortization } = useLiabilityAmortization(liabilityId);
  const { data: assets = [] } = useAssets();
  const deleteMutation = useDeleteLiability();
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading || !liability) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const realEstateAssets = assets.filter((a) => a.kind === 'real_estate');

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} type="text">
        {t('common.back')}
      </Button>

      <Card
        title={
          <Space>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {liability.name}
            </Typography.Title>
            <LiabilityKindTag kind={liability.kind} />
            <TypeTag>
              {liability.repaymentType === 'fixed_due_date'
                ? t('liabilities.fixedDueDate')
                : t('liabilities.amortising')}
            </TypeTag>
            {liability.linkedAssetName && <TypeTag>{liability.linkedAssetName}</TypeTag>}
          </Space>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
            {t('common.edit')}
          </Button>
        }
      >
        {amortization ? (
          <LoanOverview amortization={amortization} t={t} />
        ) : (
          <>
            <Typography.Title level={2} style={{ margin: 0 }}>
              <MoneyValue cents={liability.currentBalanceCents} currency={liability.currency} />
            </Typography.Title>
            <Typography.Text type="secondary">{t('liabilities.remainingCapital')}</Typography.Text>
            {liability.repaymentType === 'fixed_due_date' && liability.dueDate ? (
              <Typography.Paragraph style={{ marginTop: 12, marginBottom: 0 }}>
                {t('liabilities.dueOn', { date: dayjs(liability.dueDate).format('LL') })}
              </Typography.Paragraph>
            ) : (
              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                message={t('liabilities.amortizationMissing')}
              />
            )}
          </>
        )}
      </Card>

      <LiabilityFormModal
        open={editOpen}
        liability={liability}
        realEstateAssets={realEstateAssets}
        onClose={() => setEditOpen(false)}
      />

      <Card size="small" style={{ borderColor: '#ffccc7' }}>
        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
          <Typography.Text type="secondary">{t('liabilities.deletePermanently')}</Typography.Text>
          <Button
            danger
            loading={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate(liability.id, { onSuccess: () => navigate('/') })}
          >
            {t('common.delete')}
          </Button>
        </Space>
      </Card>
    </Space>
  );
}

function LoanOverview({ amortization, t }: { amortization: AmortizationDTO; t: TFunction }) {
  const { sequential, chartInk, chartGrid } = useChartPalette();
  const chartData = amortization.schedule.map((point) => ({
    date: new Date(point.date),
    value: point.outstandingCapitalCents / 100,
  }));

  return (
    <Space direction="vertical" size={20} style={{ width: '100%' }}>
      <div>
        <Typography.Title level={2} style={{ margin: 0 }}>
          <MoneyValue cents={amortization.outstandingCapitalCents} currency={amortization.currency} />
        </Typography.Title>
        <Space align="center" size={10} style={{ marginTop: 4 }}>
          <Progress
            type="circle"
            size={20}
            percent={Math.round(amortization.repaidPct * 100)}
            showInfo={false}
            strokeColor={sequential}
          />
          <Typography.Text type="secondary">
            {t('liabilities.repaidProgress', { pct: (amortization.repaidPct * 100).toFixed(2) })}
          </Typography.Text>
        </Space>
      </div>

      {chartData.length > 1 ? (
        <Line
          data={chartData}
          xField="date"
          yField="value"
          shapeField="smooth"
          height={260}
          scale={{ x: { type: 'time' } }}
          style={{ lineWidth: 2, stroke: sequential }}
          area={{ style: { fillOpacity: 0.08, fill: sequential } }}
          axis={{
            y: {
              labelFormatter: (v: number) => formatMoney(v * 100, amortization.currency),
              labelFill: chartInk,
              gridStroke: chartGrid,
            },
            x: {
              size: 32,
              tickCount: 6,
              labelFill: chartInk,
              lineStroke: chartGrid,
              labelAutoRotate: false,
              labelFormatter: (d: Date | string | number) => dayjs(d).format('MMM YYYY'),
            },
          }}
          tooltip={{
            title: (d: { date: Date }) => dayjs(d.date).format('MMM YYYY'),
            items: [
              (d: { value: number }) => ({
                name: t('liabilities.remainingCapital'),
                value: formatMoney(d.value * 100, amortization.currency),
              }),
            ],
          }}
        />
      ) : (
        <Empty description={t('liabilities.noSchedule')} />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={8} lg={5}>
          <StatCard label={t('liabilities.interestRate')}>{(amortization.interestRateBps / 100).toFixed(2)}%</StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label={t('liabilities.monthlyPayment')}>
            <MoneyValue cents={amortization.monthlyPaymentCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label={t('liabilities.totalCost')}>
            <MoneyValue cents={amortization.totalCostCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label={t('liabilities.capitalRepaid')}>
            <MoneyValue cents={amortization.reimbursedCapitalCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <StatCard label={t('liabilities.remainingCapital')}>
            <MoneyValue cents={amortization.outstandingCapitalCents} currency={amortization.currency} />
          </StatCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card size="small" title={t('liabilities.nextPayment')}>
            <Row gutter={16}>
              <Col span={8}>
                <Statistic
                  title={t('liabilities.capital')}
                  value={amortization.monthlyCapitalCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title={t('liabilities.interest')}
                  value={amortization.monthlyInterestCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title={t('liabilities.totalInterest')}
                  value={amortization.totalInterestCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
            </Row>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title={t('liabilities.schedule')}>
            <Row gutter={16}>
              <Col span={8}>
                <Statistic title={t('liabilities.monthsPaid')} value={amortization.paidMonths} />
              </Col>
              <Col span={8}>
                <Statistic title={t('liabilities.monthsLeft')} value={amortization.remainingMonths} />
              </Col>
              <Col span={8}>
                <Statistic
                  title={t('liabilities.lastPayment')}
                  value={dayjs(amortization.lastPaymentDate).format('MMM YYYY')}
                />
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
