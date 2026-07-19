import { useEffect } from 'react';
import { Modal, Alert, Form } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ScenarioEventDTO, ScenarioMemberDTO } from '@finance/shared';
import { useCreateEvent, useUpdateEvent } from '../../api/plan';
import {
  EventEditorForm,
  buildEventInput,
  fillEventForm,
  type EventEditorFormValues,
} from '../timeline/EventEditorForm';

interface EventFormModalProps {
  open: boolean;
  onClose: () => void;
  scenarioId: number;
  event?: ScenarioEventDTO;
  members?: ScenarioMemberDTO[];
}

export function EventFormModal({ open, onClose, scenarioId, event, members = [] }: EventFormModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<EventEditorFormValues>();
  const createMutation = useCreateEvent();
  const updateMutation = useUpdateEvent();
  const isEditing = !!event;
  const isPending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) return;
    if (event) {
      fillEventForm(form, event);
    } else {
      form.resetFields();
      form.setFieldsValue({
        type: 'home_purchase',
        year: new Date().getFullYear() + 3,
        depositType: 'percentage',
        depositValue: 30,
        interestRatePct: 3.5,
        termYears: 25,
        purchaseTax: 0,
        legalCosts: 0,
        maintenancePct: 0,
        fundingPrimary: 'available_cash',
        enabled: true,
        destination: 'cash',
        incomeMode: 'replace',
        spendingMode: 'replace',
      });
    }
  }, [open, event, form]);

  function handleSubmit(values: EventEditorFormValues) {
    const input = buildEventInput(values);
    if (isEditing) {
      updateMutation.mutate({ scenarioId, eventId: event!.id, input }, { onSuccess: onClose });
    } else {
      createMutation.mutate({ scenarioId, input }, { onSuccess: onClose });
    }
  }

  return (
    <Modal
      title={isEditing ? t('eventForm.editTitle') : t('eventForm.addTitle')}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okButtonProps={{ loading: isPending }}
      destroyOnClose
      width={560}
    >
      <EventEditorForm
        form={form}
        members={members}
        lockType={isEditing}
        showEnabled={isEditing}
        onFinish={handleSubmit}
      />
      {(createMutation.isError || updateMutation.isError) && (
        <Alert type="error" showIcon message={t('common.saveError')} style={{ marginTop: 12 }} />
      )}
    </Modal>
  );
}
