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

export const BUDGET_ICON_OPTIONS: Array<{ value: BudgetIconKey; label: string }> = [
  { value: 'home', label: 'Maison' },
  { value: 'bank', label: 'Banque' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'education', label: 'Éducation' },
  { value: 'withdrawals', label: 'Retraits' },
  { value: 'food', label: 'Alimentation' },
  { value: 'care', label: 'Soins' },
  { value: 'transport', label: 'Transport' },
  { value: 'health', label: 'Santé' },
  { value: 'other', label: 'Autre' },
];
