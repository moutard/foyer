import { Table, Tag, Typography, Dropdown, Button, Space } from 'antd';
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { FamilyMemberDTO } from '@finance/shared';
import { MemberAvatar } from '../common/MemberAvatar';
import { MoneyValue } from '../common/MoneyValue';

interface MemberTableProps {
  members: FamilyMemberDTO[];
  onEdit: (member: FamilyMemberDTO) => void;
  onDelete: (member: FamilyMemberDTO) => void;
  onAttachCredentials?: (member: FamilyMemberDTO) => void;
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
  const { t } = useTranslation();
  return (
    <Table<FamilyMemberDTO>
      rowKey="id"
      dataSource={members}
      pagination={false}
      columns={[
        {
          title: t('family.firstName'),
          dataIndex: 'firstName',
          render: (name: string, member) => (
            <Space>
              <MemberAvatar avatar={member.avatar} firstName={member.firstName} lastName={member.lastName} />
              <Typography.Text strong>{name}</Typography.Text>
            </Space>
          ),
        },
        { title: t('family.lastName'), dataIndex: 'lastName' },
        {
          title: t('common.age'),
          key: 'age',
          render: (_, member) => {
            const age = ageFromDob(member.dateOfBirth);
            return age != null ? t('family.age', { count: age }) : t('common.none');
          },
        },
        {
          title: t('family.salary'),
          key: 'salary',
          render: (_, member) =>
            member.annualSalaryCents != null && member.salaryCurrency ? (
              <MoneyValue cents={member.annualSalaryCents} currency={member.salaryCurrency} />
            ) : (
              t('common.none')
            ),
        },
        {
          title: t('family.access'),
          dataIndex: 'hasLogin',
          render: (hasLogin: boolean) =>
            hasLogin ? (
              <Tag color="#1baf7a">{t('family.accountActive')}</Tag>
            ) : (
              <Tag color="#898781">{t('family.noLogin')}</Tag>
            ),
        },
        {
          key: 'actions',
          width: 48,
          render: (_, member) => {
            const items: MenuProps['items'] = [
              { key: 'edit', label: t('common.edit'), onClick: () => onEdit(member) },
              ...(!member.hasLogin && onAttachCredentials
                ? [
                    {
                      key: 'credentials',
                      label: t('family.createAccess'),
                      onClick: () => onAttachCredentials(member),
                    },
                  ]
                : []),
              { key: 'delete', label: t('common.delete'), danger: true, onClick: () => onDelete(member) },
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
