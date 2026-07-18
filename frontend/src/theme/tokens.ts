import { theme, type ThemeConfig } from 'antd';
import { ACTIVE } from './brand';

export const themeConfig: ThemeConfig = {
  algorithm: ACTIVE.dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
  token: {
    colorPrimary: ACTIVE.primary,
    colorLink: ACTIVE.primary,
    colorInfo: ACTIVE.primary,
    colorError: ACTIVE.danger,
    borderRadius: 10,
    fontFamily: "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    colorBgLayout: ACTIVE.bgLayout,
    colorBgContainer: ACTIVE.bgContainer,
    colorTextHeading: ACTIVE.heading,
    colorText: ACTIVE.text,
    colorBorderSecondary: ACTIVE.borderSecondary,
  },
  components: {
    Layout: {
      siderBg: ACTIVE.bgContainer,
      headerBg: ACTIVE.bgContainer,
    },
    Menu: {
      itemSelectedBg: ACTIVE.menuSelectedBg,
      itemSelectedColor: ACTIVE.primary,
      itemColor: ACTIVE.menuItemColor,
    },
    Card: {
      borderRadiusLG: 16,
      colorBorderSecondary: ACTIVE.borderSecondary,
    },
    Button: {
      primaryShadow: 'none',
    },
    Table: {
      headerBg: ACTIVE.tableHeaderBg,
      headerColor: ACTIVE.menuItemColor,
    },
  },
};
