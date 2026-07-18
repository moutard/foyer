import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Button, Spin, Space, Progress, Row, Col, Statistic, Tag, Alert, Empty } from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';
import type { AmortizationDTO } from '@finance/shared';
import { useLiability, useLiabilityAmortization, useDeleteLiability } from '../api/liabilities';
import { useAssets } from '../api/assets';
import { LiabilityFormModal } from '../components/liabilities/LiabilityFormModal';
import { MoneyValue, formatMoney } from '../components/common/MoneyValue';
import { SEQUENTIAL_BRAND, CHART_INK, CHART_GRID } from '../theme/chartColors';

dayjs.locale('fr');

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
        Retour
      </Button>

      <Card
        title={
          <Space>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {liability.name}
            </Typography.Title>
            <Tag color={liability.kind === 'mortgage' ? '#4a3aa7' : '#898781'}>
              {liability.kind === 'mortgage' ? 'Crédit immobilier' : 'Autre'}
            </Tag>
            {liability.linkedAssetName && <Tag>{liability.linkedAssetName}</Tag>}
          </Space>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
            Modifier
          </Button>
        }
      >
        {amortization ? (
          <LoanOverview amortization={amortization} />
        ) : (
          <>
            <Typography.Title level={2} style={{ margin: 0 }}>
              <MoneyValue cents={liability.currentBalanceCents} currency={liability.currency} />
            </Typography.Title>
            <Typography.Text type="secondary">Capital restant dû</Typography.Text>
            <Alert
              style={{ marginTop: 16 }}
              type="info"
              showIcon
              message="Renseignez le montant initial, le taux d'intérêt, la durée et la date de début pour afficher le tableau d'amortissement."
            />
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
          <Typography.Text type="secondary">Supprimer définitivement ce crédit</Typography.Text>
          <Button
            danger
            loading={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate(liability.id, { onSuccess: () => navigate('/liabilities') })}
          >
            Supprimer
          </Button>
        </Space>
      </Card>
    </Space>
  );
}

function LoanOverview({ amortization }: { amortization: AmortizationDTO }) {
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
          <Typography.Text type="secondary">Vous avez remboursé</Typography.Text>
          <Progress
            type="circle"
            size={20}
            percent={Math.round(amortization.repaidPct * 100)}
            showInfo={false}
            strokeColor={SEQUENTIAL_BRAND}
          />
          <Typography.Text strong style={{ color: SEQUENTIAL_BRAND }}>
            {(amortization.repaidPct * 100).toFixed(2)}%
          </Typography.Text>
          <Typography.Text type="secondary">de votre crédit</Typography.Text>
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
          style={{ lineWidth: 2, stroke: SEQUENTIAL_BRAND }}
          area={{ style: { fillOpacity: 0.08, fill: SEQUENTIAL_BRAND } }}
          axis={{
            y: {
              labelFormatter: (v: number) => formatMoney(v * 100, amortization.currency),
              labelFill: CHART_INK,
              gridStroke: CHART_GRID,
            },
            x: {
              size: 32,
              tickCount: 6,
              labelFill: CHART_INK,
              lineStroke: CHART_GRID,
              labelAutoRotate: false,
              labelFormatter: (d: Date | string | number) => dayjs(d).format('MMM YYYY'),
            },
          }}
          tooltip={{
            title: (d: { date: Date }) => dayjs(d.date).format('MMM YYYY'),
            items: [
              (d: { value: number }) => ({
                name: 'Capital restant dû',
                value: formatMoney(d.value * 100, amortization.currency),
              }),
            ],
          }}
        />
      ) : (
        <Empty description="Pas de tableau d'amortissement" />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={8} lg={5}>
          <StatCard label="Taux d'intérêt">{(amortization.interestRateBps / 100).toFixed(2)}%</StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label="Mensualité">
            <MoneyValue cents={amortization.monthlyPaymentCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label="Coût total">
            <MoneyValue cents={amortization.totalCostCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={5}>
          <StatCard label="Capital remboursé">
            <MoneyValue cents={amortization.reimbursedCapitalCents} currency={amortization.currency} />
          </StatCard>
        </Col>
        <Col xs={12} md={8} lg={4}>
          <StatCard label="Capital restant dû">
            <MoneyValue cents={amortization.outstandingCapitalCents} currency={amortization.currency} />
          </StatCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card size="small" title="Prochaine mensualité">
            <Row gutter={16}>
              <Col span={8}>
                <Statistic
                  title="Capital"
                  value={amortization.monthlyCapitalCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="Intérêts"
                  value={amortization.monthlyInterestCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
              <Col span={8}>
                <Statistic
                  title="Intérêts totaux"
                  value={amortization.totalInterestCents / 100}
                  precision={0}
                  suffix={amortization.currency === 'EUR' ? '€' : ''}
                />
              </Col>
            </Row>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card size="small" title="Échéancier">
            <Row gutter={16}>
              <Col span={8}>
                <Statistic title="Mois payés" value={amortization.paidMonths} />
              </Col>
              <Col span={8}>
                <Statistic title="Mois restants" value={amortization.remainingMonths} />
              </Col>
              <Col span={8}>
                <Statistic title="Dernière échéance" value={dayjs(amortization.lastPaymentDate).format('MMM YYYY')} />
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </Space>
  );
}
