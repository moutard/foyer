import { Table, Tag, Typography, Dropdown, Button, Space } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import type { FamilyMemberDTO } from '@finance/shared';
import { MemberAvatar } from '../common/MemberAvatar';

interface MemberTableProps {
  members: FamilyMemberDTO[];
  onEdit: (member: FamilyMemberDTO) => void;
  onDelete: (member: FamilyMemberDTO) => void;
  onAttachCredentials: (member: FamilyMemberDTO) => void;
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
