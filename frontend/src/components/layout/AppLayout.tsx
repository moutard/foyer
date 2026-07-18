import { Layout, Menu, Dropdown, Typography } from 'antd';
import type { MenuProps } from 'antd';
import {
  WalletOutlined,
  BankOutlined,
  TeamOutlined,
  SettingOutlined,
  LogoutOutlined,
  MoreOutlined,
  PieChartOutlined,
  FundProjectionScreenOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AssistantWidget } from '../assistant/AssistantWidget';
import { Logo } from '../common/Logo';
import { MemberAvatar } from '../common/MemberAvatar';

const { Sider, Content } = Layout;

const NAV_ITEMS: MenuProps['items'] = [
  { key: '/', icon: <WalletOutlined />, label: <Link to="/">Patrimoine</Link> },
  { key: '/budget', icon: <PieChartOutlined />, label: <Link to="/budget">Budget</Link> },
  { key: '/liabilities', icon: <BankOutlined />, label: <Link to="/liabilities">Crédits</Link> },
  { key: '/plan', icon: <FundProjectionScreenOutlined />, label: <Link to="/plan">Plan</Link> },
  { key: '/family', icon: <TeamOutlined />, label: <Link to="/family">Famille</Link> },
  { key: '/settings', icon: <SettingOutlined />, label: <Link to="/settings">Paramètres</Link> },
];

export function AppLayout() {
  const location = useLocation();
  const { user, logout } = useAuth();

  const selectedKey =
    NAV_ITEMS?.find((item) => item && location.pathname.startsWith(item.key as string) && item.key !== '/')
      ?.key ?? '/';

  const userMenuItems: MenuProps['items'] = [
    { key: 'logout', icon: <LogoutOutlined />, label: 'Se déconnecter', onClick: () => logout() },
  ];

  return (
    <Layout style={{ height: '100vh', overflow: 'hidden' }}>
      <Sider width={220} theme="light" style={{ borderRight: '1px solid #f0f0f0', height: '100vh' }}>
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '20px 20px 12px' }}>
            <Logo size={26} />
          </div>
          <Menu
            mode="inline"
            selectedKeys={[typeof selectedKey === 'string' ? selectedKey : '/']}
            items={NAV_ITEMS}
            style={{ border: 'none', flex: 1 }}
          />
          <Dropdown menu={{ items: userMenuItems }} placement="topRight" trigger={['click']}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                padding: '12px 16px',
                margin: 12,
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}
            >
              <MemberAvatar
                avatar={user?.avatar}
                firstName={user?.firstName}
                lastName={user?.lastName}
                size="small"
              />
              <Typography.Text style={{ flex: 1 }} ellipsis>
                {user?.firstName} {user?.lastName}
              </Typography.Text>
              <MoreOutlined style={{ color: '#898781' }} />
            </div>
          </Dropdown>
        </div>
      </Sider>
      <Layout>
        <Content style={{ padding: 24, overflow: 'auto' }}>
          <Outlet />
        </Content>
      </Layout>
      <AssistantWidget />
    </Layout>
  );
}
