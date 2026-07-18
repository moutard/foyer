import type { ThemeConfig } from 'antd';
import { BRAND_PRIMARY, BRAND_DEEP, BRAND_CREAM, BRAND_SURFACE, DANGER_COLOR } from './chartColors';

export const themeConfig: ThemeConfig = {
  token: {
    colorPrimary: BRAND_PRIMARY,
    colorLink: BRAND_PRIMARY,
    colorInfo: BRAND_PRIMARY,
    colorError: DANGER_COLOR,
    borderRadius: 10,
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    colorBgLayout: BRAND_CREAM,
    colorBgContainer: BRAND_SURFACE,
    colorTextHeading: BRAND_DEEP,
    colorText: '#3d3229',
    colorBorderSecondary: '#ece2d5',
  },
  components: {
    Layout: {
      siderBg: BRAND_SURFACE,
      headerBg: BRAND_SURFACE,
    },
    Menu: {
      itemSelectedBg: '#f6e4dc',
      itemSelectedColor: BRAND_PRIMARY,
      itemColor: '#6a5c50',
    },
    Card: {
      borderRadiusLG: 16,
      colorBorderSecondary: '#efe6d9',
    },
    Button: {
      primaryShadow: 'none',
    },
    Table: {
      headerBg: '#faf5ee',
      headerColor: '#6a5c50',
    },
  },
};
