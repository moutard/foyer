import { useState } from 'react';
import { Button, Empty, Modal, Space, Spin } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { FamilyMemberDTO } from '@finance/shared';
import { useDeleteFamilyMember, useFamilyMembers } from '../../api/familyMembers';
import { MemberFormModal } from '../members/MemberFormModal';
import { MemberTable } from '../members/MemberTable';

export function OnboardingFamilyStep() {
  const { t } = useTranslation();
  const { data: members, isLoading } = useFamilyMembers();
  const deleteMutation = useDeleteFamilyMember();
  const [formState, setFormState] = useState<{ open: boolean; member?: FamilyMemberDTO }>({
    open: false,
  });

  function handleDelete(member: FamilyMemberDTO) {
    Modal.confirm({
      title: t('family.deleteTitle', { name: `${member.firstName} ${member.lastName}` }),
      content: t('family.deleteBody'),
      okText: t('common.delete'),
      okButtonProps: { danger: true },
      onOk: () => deleteMutation.mutate(member.id),
    });
  }

  if (isLoading || !members) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  }

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
          {t('family.add')}
        </Button>
      </Space>
      {members.length > 0 ? (
        <MemberTable
          members={members}
          onEdit={(member) => setFormState({ open: true, member })}
          onDelete={handleDelete}
        />
      ) : (
        <Empty description={t('family.empty')} />
      )}
      <MemberFormModal
        open={formState.open}
        member={formState.member}
        onClose={() => setFormState({ open: false })}
      />
    </div>
  );
}
