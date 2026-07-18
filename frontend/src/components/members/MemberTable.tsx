import { Table, Tag, Typography, Dropdown, Button, Space } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import type { FamilyMemberDTO } from '@finance/shared';
import { MemberAvatar } from '../common/MemberAvatar';
import { MoneyValue } from '../common/MoneyValue';

interface MemberTableProps {
  members: FamilyMemberDTO[];
  onEdit: (member: FamilyMemberDTO) => void;
  onDelete: (member: FamilyMemberDTO) => void;
  onAttachCredentials: (member: FamilyMemberDTO) => void;
}

function ageFromDob(dateOfBirth: string | null, asOf = new Date()): number | null {
  if (!dateOfBirth) {
    return null;
  }
  const dob = new Date(dateOfBirth);
  let age = asOf.getFullYear() - dob.getFullYear();
  const monthDiff = asOf.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && asOf.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

export function MemberTable({ members, onEdit, onDelete, onAttachCredentials }: MemberTableProps) {
  return (
    <Table<FamilyMemberDTO>
      rowKey="id"
      dataSource={members}
      pagination={false}
      columns={[
        {
          title: 'Prénom',
          dataIndex: 'firstName',
          render: (name: string, member) => (
            <Space>
              <MemberAvatar avatar={member.avatar} firstName={member.firstName} lastName={member.lastName} />
              <Typography.Text strong>{name}</Typography.Text>
            </Space>
          ),
        },
        { title: 'Nom', dataIndex: 'lastName' },
        {
          title: 'Âge',
          key: 'age',
          render: (_, member) => {
            const age = ageFromDob(member.dateOfBirth);
            return age != null ? `${age} ans` : '—';
          },
        },
        {
          title: 'Salaire annuel',
          key: 'salary',
          render: (_, member) =>
            member.annualSalaryCents != null && member.salaryCurrency ? (
              <MoneyValue cents={member.annualSalaryCents} currency={member.salaryCurrency} />
            ) : (
              '—'
            ),
        },
        {
          title: 'Accès',
          dataIndex: 'hasLogin',
          render: (hasLogin: boolean) =>
            hasLogin ? <Tag color="#1baf7a">Compte actif</Tag> : <Tag color="#898781">Pas de connexion</Tag>,
        },
        {
          key: 'actions',
          width: 48,
          render: (_, member) => {
            const items: MenuProps['items'] = [
              { key: 'edit', label: 'Modifier', onClick: () => onEdit(member) },
              ...(!member.hasLogin
                ? [{ key: 'credentials', label: 'Créer un accès', onClick: () => onAttachCredentials(member) }]
                : []),
              { key: 'delete', label: 'Supprimer', danger: true, onClick: () => onDelete(member) },
            ];
            return (
              <Dropdown menu={{ items }} trigger={['click']}>
                <Button type="text" icon={<MoreOutlined />} />
              </Dropdown>
            );
          },
        },
      ]}
    />
  );
}
