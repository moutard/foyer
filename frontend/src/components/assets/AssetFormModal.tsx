import { useEffect } from 'react';
import { Modal, Form, Input, Select, InputNumber, Radio, Button, Space, Typography, Alert } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { ASSET_KINDS, CURRENCIES } from '@finance/shared';
import type { AssetDTO, CreateAssetInput, FamilyMemberDTO, UpdateAssetInput } from '@finance/shared';
import { ASSET_KIND_LABELS } from '../../theme/chartColors';
import { useCreateAsset, useUpdateAsset } from '../../api/assets';

interface AssetFormModalProps {
  open: boolean;
  onClose: () => void;
  asset?: AssetDTO;
  familyMembers: FamilyMemberDTO[];
}

interface FormValues {
  name: string;
  kind: AssetDTO['kind'];
  currency: AssetDTO['currency'];
  valuationType: AssetDTO['valuationType'];
  quantity?: string;
  unitPrice?: number;
  currentValue?: number;
  notes?: string;
  owners: { familyMemberId: number; ownershipPct: number }[];
}

export function AssetFormModal({ open, onClose, asset, familyMembers }: AssetFormModalProps) {
  const [form] = Form.useForm<FormValues>();
  const createMutation = useCreateAsset();
  const updateMutation = useUpdateAsset();
  const isEditing = !!asset;
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) {
      return;
    }
    if (asset) {
      form.setFieldsValue({
        name: asset.name,
        kind: asset.kind,
        currency: asset.currency,
        valuationType: asset.valuationType,
        quantity: asset.quantity ?? undefined,
        unitPrice: asset.unitPriceCents != null ? asset.unitPriceCents / 100 : undefined,
        currentValue: asset.currentValueCents != null ? asset.currentValueCents / 100 : undefined,
        notes: asset.notes ?? undefined,
        owners: asset.owners.map((o) => ({ familyMemberId: o.familyMemberId, ownershipPct: o.ownershipBps / 100 })),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        valuationType: 'direct',
        currency: 'EUR',
        owners: familyMembers.length === 1 ? [{ familyMemberId: familyMembers[0]!.id, ownershipPct: 100 }] : [],
      });
    }
  }, [open, asset, familyMembers, form]);

  const valuationType = Form.useWatch('valuationType', form);
  const owners = Form.useWatch('owners', form) ?? [];
  const ownershipTotal = owners.reduce((sum: number, o: { ownershipPct?: number }) => sum + (o.ownershipPct ?? 0), 0);

  function handleSubmit(values: FormValues) {
    const ownersInput = values.owners.map((o) => ({
      familyMemberId: o.familyMemberId,
      ownershipBps: Math.round(o.ownershipPct * 100),
    }));

    if (isEditing) {
      const input: UpdateAssetInput = {
        name: values.name,
        notes: values.notes ?? null,
        owners: ownersInput,
        ...(values.valuationType === 'quantity'
          ? { quantity: values.quantity, unitPriceCents: Math.round((values.unitPrice ?? 0) * 100) }
          : { currentValueCents: Math.round((values.currentValue ?? 0) * 100) }),
      };
      updateMutation.mutate({ id: asset!.id, input }, { onSuccess: onClose });
    } else {
      const input: CreateAssetInput = {
        name: values.name,
        kind: values.kind,
        currency: values.currency,
        valuationType: values.valuationType,
        notes: values.notes ?? null,
        owners: ownersInput,
        ...(values.valuationType === 'quantity'
          ? { quantity: values.quantity, unitPriceCents: Math.round((values.unitPrice ?? 0) * 100) }
          : { currentValueCents: Math.round((values.currentValue ?? 0) * 100) }),
      };
      createMutation.mutate(input, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? "Modifier l'actif" : 'Ajouter un actif'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
      width={560}
    >
      <Form<FormValues> form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label="Nom" rules={[{ required: true }]}>
          <Input placeholder="ex: PEA BoursoBank" />
        </Form.Item>

        <Space.Compact block>
          <Form.Item name="kind" label="Type" rules={[{ required: true }]} style={{ flex: 1 }}>
            <Select disabled={isEditing} options={ASSET_KINDS.map((k) => ({ value: k, label: ASSET_KIND_LABELS[k] }))} />
          </Form.Item>
          <Form.Item name="currency" label="Devise" rules={[{ required: true }]} style={{ width: 120, marginLeft: 12 }}>
            <Select disabled={isEditing} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
          </Form.Item>
        </Space.Compact>

        <Form.Item name="valuationType" label="Mode de valorisation" rules={[{ required: true }]}>
          <Radio.Group disabled={isEditing} optionType="button">
            <Radio.Button value="direct">Valeur directe</Radio.Button>
            <Radio.Button value="quantity">Quantité × prix unitaire</Radio.Button>
          </Radio.Group>
        </Form.Item>

        {valuationType === 'quantity' ? (
          <Space.Compact block>
            <Form.Item name="quantity" label="Quantité" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Input placeholder="ex: 12.5" />
            </Form.Item>
            <Form.Item name="unitPrice" label="Prix unitaire" rules={[{ required: true }]} style={{ flex: 1, marginLeft: 12 }}>
              <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
            </Form.Item>
          </Space.Compact>
        ) : (
          <Form.Item name="currentValue" label="Valeur actuelle" rules={[{ required: true }]}>
            <InputNumber<number> style={{ width: '100%' }} min={0} step={0.01} precision={2} />
          </Form.Item>
        )}

        <Form.Item label="Propriétaires" required>
          <Form.List name="owners">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item
                      name={[field.name, 'familyMemberId']}
                      rules={[{ required: true, message: 'Membre requis' }]}
                      noStyle
                    >
                      <Select
                        style={{ width: 220 }}
                        placeholder="Membre de la famille"
                        options={familyMembers.map((m) => ({ value: m.id, label: `${m.firstName} ${m.lastName}` }))}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, 'ownershipPct']} rules={[{ required: true }]} noStyle>
                      <InputNumber<number> min={0} max={100} step={1} addonAfter="%" style={{ width: 110 }} />
                    </Form.Item>
                    <Button type="text" icon={<DeleteOutlined />} onClick={() => remove(field.name)} />
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ ownershipPct: 0 })} icon={<PlusOutlined />}>
                  Ajouter un propriétaire
                </Button>
              </>
            )}
          </Form.List>
          {ownershipTotal !== 100 && owners.length > 0 && (
            <Alert
              style={{ marginTop: 8 }}
              type="warning"
              showIcon
              message={`La répartition doit totaliser 100% (actuellement ${ownershipTotal}%)`}
            />
          )}
        </Form.Item>

        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} />
        </Form.Item>

        {(createMutation.isError || updateMutation.isError) && (
          <Alert type="error" showIcon message="Une erreur est survenue lors de l'enregistrement" />
        )}

        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Le type, la devise et le mode de valorisation ne sont pas modifiables après création.
        </Typography.Text>
      </Form>
    </Modal>
  );
}
