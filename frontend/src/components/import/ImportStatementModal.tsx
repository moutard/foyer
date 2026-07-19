import { useState } from 'react';
import {
  Modal,
  Upload,
  Button,
  Table,
  Input,
  InputNumber,
  Select,
  Checkbox,
  Typography,
  Alert,
  Space,
  DatePicker,
} from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import type { AssetKind, CreateAssetInput, Currency, ValuationType } from '@finance/shared';
import { CURRENCIES } from '@finance/shared';
import { useAnalyzeStatement, useCreateImportedAssets } from '../../api/import';
import { useFamilyMembers } from '../../api/familyMembers';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../api/client';
import { AssetKindTag } from '../common/AssetKindTag';
import { BrandLoader } from '../common/BrandLoader';
import { formatMoney } from '../common/MoneyValue';

interface ImportStatementModalProps {
  open: boolean;
  onClose: () => void;
}

interface Row {
  key: number;
  include: boolean;
  name: string;
  isin: string | null;
  kind: AssetKind;
  valuationType: ValuationType;
  currency: Currency;
  quantity: string;
  unitPrice: number;
  value: number;
}

const ENVELOPE_OPTIONS = ['PEA', 'PEA-PME', 'CTO', 'Assurance-vie', 'Compte-titres'];

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function ImportStatementModal({ open, onClose }: ImportStatementModalProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: familyMembers = [] } = useFamilyMembers();
  const analyze = useAnalyzeStatement();
  const create = useCreateImportedAssets();

  const [rows, setRows] = useState<Row[]>([]);
  const [ownerId, setOwnerId] = useState<number | undefined>(user?.familyMemberId);
  const [envelope, setEnvelope] = useState<string | undefined>(undefined);
  const [statementDate, setStatementDate] = useState<dayjs.Dayjs | null>(null);

  function reset() {
    setRows([]);
    setEnvelope(undefined);
    setStatementDate(null);
    analyze.reset();
    create.reset();
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function handleFile(file: File) {
    const base64 = await readAsBase64(file);
    analyze.mutate(base64, {
      onSuccess: (res) => {
        setEnvelope(res.envelope ?? undefined);
        setStatementDate(res.statementDate ? dayjs(res.statementDate) : dayjs());
        setRows(
          res.proposals.map((p, i) => ({
            key: i,
            include: true,
            name: p.name,
            isin: p.isin,
            kind: p.kind,
            valuationType: p.valuationType,
            currency: p.currency,
            quantity: p.quantity ?? '',
            unitPrice: (p.unitPriceCents ?? 0) / 100,
            value: (p.currentValueCents ?? p.computedValueCents) / 100,
          })),
        );
      },
    });
  }

  function patchRow(key: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function rowValueCents(r: Row): number {
    return r.valuationType === 'quantity'
      ? Math.round(Number(r.quantity || 0) * r.unitPrice * 100)
      : Math.round(r.value * 100);
  }

  function handleCreate() {
    if (!ownerId) return;
    const selected = rows.filter((r) => r.include && r.name.trim());
    const assets: CreateAssetInput[] = selected.map((r) => ({
      name: r.name.trim(),
      kind: r.kind,
      valuationType: r.valuationType,
      currency: r.currency,
      envelope: envelope ?? null,
      isin: r.isin,
      ...(r.valuationType === 'quantity'
        ? { quantity: r.quantity || '0', unitPriceCents: Math.round(r.unitPrice * 100) }
        : { currentValueCents: Math.round(r.value * 100) }),
      owners: [{ familyMemberId: ownerId, ownershipBps: 10000 }],
    }));
    create.mutate(
      { asOfDate: statementDate ? statementDate.format('YYYY-MM-DD') : null, assets },
      { onSuccess: handleClose },
    );
  }

  const selectedCount = rows.filter((r) => r.include).length;
  const totalCents = rows.filter((r) => r.include).reduce((s, r) => s + rowValueCents(r), 0);
  const analyzeError =
    analyze.error instanceof ApiError ? analyze.error.message : analyze.isError ? t('import.analyzeError') : null;

  const envelopeOptions = Array.from(new Set([...ENVELOPE_OPTIONS, ...(envelope ? [envelope] : [])])).map(
    (e) => ({ value: e, label: e }),
  );

  return (
    <Modal
      title={t('import.title')}
      open={open}
      onCancel={handleClose}
      width={rows.length > 0 ? 960 : 520}
      footer={
        rows.length > 0
          ? [
              <Button key="cancel" onClick={handleClose}>
                {t('common.cancel')}
              </Button>,
              <Button
                key="create"
                type="primary"
                loading={create.isPending}
                disabled={selectedCount === 0 || !ownerId}
                onClick={handleCreate}
              >
                {t('import.createCount', { count: selectedCount })}
              </Button>,
            ]
          : null
      }
    >
      {rows.length === 0 ? (
        <>
          <Typography.Paragraph type="secondary">{t('import.dropHint')}</Typography.Paragraph>
          {analyze.isPending ? (
            <div style={{ textAlign: 'center', padding: 32 }}>
              <BrandLoader size={44} />
              <div style={{ marginTop: 12 }}>
                <Typography.Text type="secondary">{t('import.analyzing')}</Typography.Text>
              </div>
            </div>
          ) : (
            <Upload.Dragger
              accept="application/pdf,.pdf"
              maxCount={1}
              showUploadList={false}
              beforeUpload={(file) => {
                void handleFile(file);
                return false;
              }}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">{t('import.dragText')}</p>
              <p className="ant-upload-hint">{t('import.dragHint')}</p>
            </Upload.Dragger>
          )}
          {analyzeError && <Alert style={{ marginTop: 16 }} type="error" showIcon message={analyzeError} />}
        </>
      ) : (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Space size={20} wrap>
            <Space>
              <Typography.Text>{t('import.assignTo')}</Typography.Text>
              <Select
                style={{ width: 200 }}
                value={ownerId}
                onChange={setOwnerId}
                placeholder={t('import.ownerPlaceholder')}
                options={familyMembers.map((m) => ({ value: m.id, label: `${m.firstName} ${m.lastName}` }))}
              />
            </Space>
            <Space>
              <Typography.Text>{t('import.envelope')}</Typography.Text>
              <Select
                style={{ width: 170 }}
                value={envelope}
                onChange={setEnvelope}
                allowClear
                placeholder={t('import.envelopeNone')}
                options={envelopeOptions}
              />
            </Space>
            <Space>
              <Typography.Text>{t('import.statementDate')}</Typography.Text>
              <DatePicker value={statementDate} onChange={setStatementDate} format="DD/MM/YYYY" />
            </Space>
          </Space>

          <Table<Row>
            rowKey="key"
            dataSource={rows}
            pagination={false}
            size="small"
            scroll={{ y: 320 }}
            columns={[
              {
                title: '',
                dataIndex: 'include',
                width: 40,
                render: (v: boolean, r) => (
                  <Checkbox checked={v} onChange={(e) => patchRow(r.key, { include: e.target.checked })} />
                ),
              },
              {
                title: t('common.name'),
                dataIndex: 'name',
                render: (v: string, r) => (
                  <Input value={v} onChange={(e) => patchRow(r.key, { name: e.target.value })} />
                ),
              },
              {
                title: t('common.type'),
                dataIndex: 'kind',
                width: 190,
                render: (kind: AssetKind) => <AssetKindTag kind={kind} />,
              },
              {
                title: t('assetDetail.quantity'),
                dataIndex: 'quantity',
                width: 100,
                render: (v: string, r) =>
                  r.valuationType === 'quantity' ? (
                    <Input value={v} onChange={(e) => patchRow(r.key, { quantity: e.target.value })} />
                  ) : (
                    <Typography.Text type="secondary">{t('common.none')}</Typography.Text>
                  ),
              },
              {
                title: t('import.priceOrValue'),
                key: 'price',
                width: 120,
                render: (_, r) =>
                  r.valuationType === 'quantity' ? (
                    <InputNumber<number>
                      value={r.unitPrice}
                      min={0}
                      step={0.01}
                      style={{ width: '100%' }}
                      onChange={(val) => patchRow(r.key, { unitPrice: val ?? 0 })}
                    />
                  ) : (
                    <InputNumber<number>
                      value={r.value}
                      min={0}
                      step={0.01}
                      style={{ width: '100%' }}
                      onChange={(val) => patchRow(r.key, { value: val ?? 0 })}
                    />
                  ),
              },
              {
                title: t('common.currency'),
                dataIndex: 'currency',
                width: 85,
                render: (v: Currency, r) => (
                  <Select
                    value={v}
                    style={{ width: '100%' }}
                    onChange={(cur) => patchRow(r.key, { currency: cur })}
                    options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                  />
                ),
              },
              {
                title: t('common.total'),
                key: 'total',
                align: 'right',
                width: 110,
                render: (_, r) => (
                  <Typography.Text>{formatMoney(rowValueCents(r), r.currency)}</Typography.Text>
                ),
              },
            ]}
          />

          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t('import.lineCount', { count: selectedCount })} · {t('common.total')} {formatMoney(totalCents, 'EUR')}
            {envelope ? ` · ${t('import.envelopeSuffix', { envelope })}` : ''}.{' '}
            {t('import.datedNote', {
              date: statementDate ? statementDate.format('DD/MM/YYYY') : t('import.importDay'),
            })}
          </Typography.Text>

          {create.isError && <Alert type="error" showIcon message={t('import.createError')} />}
        </Space>
      )}
    </Modal>
  );
}
