import { useState } from 'react';
import { Card, Button, Empty, Modal, Spin } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { FamilyMemberDTO } from '@finance/shared';
import { useFamilyMembers, useDeleteFamilyMember } from '../api/familyMembers';
import { MemberTable } from '../components/members/MemberTable';
import { MemberFormModal } from '../components/members/MemberFormModal';
import { CredentialsModal } from '../components/members/CredentialsModal';

export function FamilyMembersPage() {
  const { t } = useTranslation();
  const { data: members, isLoading } = useFamilyMembers();
  const deleteMutation = useDeleteFamilyMember();
  const [formState, setFormState] = useState<{ open: boolean; member?: FamilyMemberDTO }>({ open: false });
  const [credentialsState, setCredentialsState] = useState<{ open: boolean; member?: FamilyMemberDTO }>({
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
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <Card
      title={t('family.title')}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
          {t('family.add')}
        </Button>
      }
    >
      {members.length > 0 ? (
        <MemberTable
          members={members}
          onEdit={(member) => setFormState({ open: true, member })}
          onDelete={handleDelete}
          onAttachCredentials={(member) => setCredentialsState({ open: true, member })}
        />
      ) : (
        <Empty description={t('family.empty')} style={{ padding: 40 }} />
      )}

      <MemberFormModal
        open={formState.open}
        member={formState.member}
        onClose={() => setFormState({ open: false })}
      />
      <CredentialsModal
        open={credentialsState.open}
        member={credentialsState.member}
        onClose={() => setCredentialsState({ open: false })}
      />
    </Card>
  );
}
