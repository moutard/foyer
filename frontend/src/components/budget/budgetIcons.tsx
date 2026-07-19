import type { ReactNode } from 'react';
import {
  HomeOutlined,
  BankOutlined,
  ShoppingOutlined,
  ReadOutlined,
  WalletOutlined,
  CoffeeOutlined,
  SmileOutlined,
  CarOutlined,
  MedicineBoxOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import type { TFunction } from 'i18next';
import type { BudgetIconKey } from '@finance/shared';

export const BUDGET_ICON_MAP: Record<BudgetIconKey, ReactNode> = {
  home: <HomeOutlined />,
  bank: <BankOutlined />,
  shopping: <ShoppingOutlined />,
  education: <ReadOutlined />,
  withdrawals: <WalletOutlined />,
  food: <CoffeeOutlined />,
  care: <SmileOutlined />,
  transport: <CarOutlined />,
  health: <MedicineBoxOutlined />,
  other: <AppstoreOutlined />,
};

const BUDGET_ICON_KEYS: BudgetIconKey[] = [
  'home',
  'bank',
  'shopping',
  'education',
  'withdrawals',
  'food',
  'care',
  'transport',
  'health',
  'other',
];

export function getBudgetIconOptions(t: TFunction): Array<{ value: BudgetIconKey; label: string }> {
  return BUDGET_ICON_KEYS.map((key) => ({ value: key, label: t(`budget.icons.${key}`) }));
}
