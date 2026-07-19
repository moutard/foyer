import { useEffect } from 'react';
import { Drawer, Button, Space, Alert, Typography, Form, Descriptions } from 'antd';
import { useTranslation } from 'react-i18next';
import type { EventImpactPreviewDTO, ScenarioEventDTO, ScenarioMemberDTO } from '@finance/shared';
import {
  useDeleteEvent,
  useDuplicateEvent,
  usePreviewEventImpact,
  useUpdateEvent,
} from '../../api/plan';
import { MoneyValue } from '../common/MoneyValue';
import {
  EventEditorForm,
  buildEventInput,
  fillEventForm,
  type EventEditorFormValues,
} from './EventEditorForm';

interface EventDetailDrawerProps {
  open: boolean;
  scenarioId: number;
  event: ScenarioEventDTO | null;
  members: ScenarioMemberDTO[];
  currency: 'EUR' | 'USD' | 'GBP';
  onClose: () => void;
}

export function EventDetailDrawer({
  open,
  scenarioId,
  event,
  members,
  currency,
  onClose,
}: EventDetailDrawerProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<EventEditorFormValues>();
  const update = useUpdateEvent();
  const remove = useDeleteEvent();
  const duplicate = useDuplicateEvent();
  const preview = usePreviewEventImpact();

  useEffect(() => {
    if (!open || !event) return;
    fillEventForm(form, event);
    preview.mutate({
      scenarioId,
      input: {
        type: event.type,
        year: event.year,
        title: event.title,
        label: event.label,
        description: event.description,
        enabled: event.enabled,
        payload: event.payload,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- preview on open only
  }, [open, event?.id]);

  function handleSave(values: EventEditorFormValues) {
    if (!event) return;
    const input = buildEventInput(values);
    update.mutate({ scenarioId, eventId: event.id, input }, { onSuccess: onClose });
  }

  const impact: EventImpactPreviewDTO | undefined = preview.data;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={440}
      title={event?.title || event?.label || t(`plan.eventsTypes.${event?.type ?? 'home_purchase'}`)}
      extra={
        <Space>
          <Button
            size="small"
            onClick={() => event && duplicate.mutate({ scenarioId, eventId: event.id })}
          >
            {t('timeline.duplicate')}
          </Button>
          <Button
            size="small"
            danger
            onClick={() =>
              event &&
              remove.mutate({ scenarioId, eventId: event.id }, { onSuccess: onClose })
            }
          >
            {t('common.delete')}
          </Button>
        </Space>
      }
      footer={
        <Space style={{ justifyContent: 'flex-end', width: '100%' }}>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="primary" loading={update.isPending} onClick={() => form.submit()}>
            {t('common.save')}
          </Button>
        </Space>
      }
    >
      {event && (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <EventEditorForm
            form={form}
            members={members}
            lockType
            showEnabled
            onFinish={handleSave}
          />

          {impact && (
            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t('timeline.immediateImpact')}
              </Typography.Title>
              <Descriptions size="small" column={1} bordered>
                <Descriptions.Item label={t('eventForm.cash')}>
                  <MoneyValue cents={impact.cashDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('eventForm.investments')}>
                  <MoneyValue cents={impact.investmentsDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('timeline.mortgage')}>
                  <MoneyValue cents={impact.mortgageDeltaCents} currency={currency} signed />
                </Descriptions.Item>
                <Descriptions.Item label={t('timeline.monthlyPayment')}>
                  <MoneyValue cents={impact.monthlyPaymentDeltaCents} currency={currency} signed />
                </Descriptions.Item>
              </Descriptions>
              {impact.warnings.map((w) => (
                <Alert key={w} type="warning" showIcon message={w} style={{ marginTop: 8 }} />
              ))}
            </div>
          )}
        </Space>
      )}
    </Drawer>
  );
}
