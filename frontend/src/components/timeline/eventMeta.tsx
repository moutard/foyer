import type { ReactNode } from 'react';
import {
  HomeOutlined,
  IdcardOutlined,
  CoffeeOutlined,
  GiftOutlined,
  WalletOutlined,
  RiseOutlined,
  FallOutlined,
  StopOutlined,
  HeartOutlined,
} from '@ant-design/icons';
import type { ScenarioEventType } from '@finance/shared';

export const TIMELINE_EVENT_TYPES: ScenarioEventType[] = [
  'home_purchase',
  'retirement',
  'income_change',
  'spending_change',
  'one_time_income',
  'one_time_expense',
  'inheritance',
  'investment_contribution_change',
  'marriage',
];

/** User-facing add-dialog groups → concrete event type. */
export type TimelineAddKind =
  | 'home_purchase'
  | 'retirement'
  | 'income_change'
  | 'spending_change'
  | 'one_time_income'
  | 'one_time_expense'
  | 'marriage';

export const TIMELINE_ADD_KINDS: TimelineAddKind[] = [
  'home_purchase',
  'retirement',
  'income_change',
  'spending_change',
  'one_time_income',
  'one_time_expense',
  'marriage',
];

export function eventIcon(type: ScenarioEventType): ReactNode {
  switch (type) {
    case 'home_purchase':
      return <HomeOutlined />;
    case 'retirement':
      return <CoffeeOutlined />;
    case 'income_change':
      return <IdcardOutlined />;
    case 'spending_change':
      return <WalletOutlined />;
    case 'inheritance':
      return <GiftOutlined />;
    case 'one_time_income':
      return <RiseOutlined />;
    case 'one_time_expense':
      return <FallOutlined />;
    case 'investment_contribution_change':
      return <RiseOutlined />;
    case 'marriage':
      return <HeartOutlined />;
    case 'stop_working':
      return <StopOutlined />;
    default:
      return <WalletOutlined />;
  }
}

export function eventAccent(type: ScenarioEventType): string {
  switch (type) {
    case 'home_purchase':
      return '#c0543a';
    case 'retirement':
      return '#2a78d6';
    case 'income_change':
      return '#1baf7a';
    case 'spending_change':
      return '#d99a2b';
    case 'inheritance':
    case 'one_time_income':
      return '#4a3aa7';
    case 'one_time_expense':
      return '#e34948';
    case 'marriage':
      return '#c45a7a';
    default:
      return '#868E96';
  }
}
