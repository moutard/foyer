import { useState } from 'react';
import { Card, Button, Spin, Empty, Modal } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { FamilyMemberDTO } from '@finance/shared';
import { useFamilyMembers, useDeleteFamilyMember } from '../api/familyMembers';
import { MemberTable } from '../components/members/MemberTable';
import { MemberFormModal } from '../components/members/MemberFormModal';
import { CredentialsModal } from '../components/members/CredentialsModal';

export function FamilyMembersPage() {
  const { data: members, isLoading } = useFamilyMembers();
  const deleteMutation = useDeleteFamilyMember();
  const [formState, setFormState] = useState<{ open: boolean; member?: FamilyMemberDTO }>({ open: false });
  const [credentialsState, setCredentialsState] = useState<{ open: boolean; member?: FamilyMemberDTO }>({
    open: false,
  });

  function handleDelete(member: FamilyMemberDTO) {
    Modal.confirm({
      title: `Supprimer ${member.firstName} ${member.lastName} ?`,
      content: 'Les actifs qui lui sont assignés perdront ce propriétaire. Cette action est définitive.',
      okText: 'Supprimer',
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
      title="Membres de la famille"
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
          Ajouter un membre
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
        <Empty description="Aucun membre pour le moment" style={{ padding: 40 }} />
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
