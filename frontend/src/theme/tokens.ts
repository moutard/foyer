import { theme, type ThemeConfig } from 'antd';
import type { Brand } from './brand';

export function buildThemeConfig(brand: Brand): ThemeConfig {
  return {
    algorithm: brand.dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: brand.primary,
      colorLink: brand.primary,
      colorInfo: brand.primary,
      colorError: brand.danger,
      borderRadius: 10,
      fontFamily: "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
      colorBgLayout: brand.bgLayout,
      colorBgContainer: brand.bgContainer,
      colorTextHeading: brand.heading,
      colorText: brand.text,
      colorBorderSecondary: brand.borderSecondary,
    },
    components: {
      Layout: {
        siderBg: brand.bgContainer,
        headerBg: brand.bgContainer,
      },
      Menu: {
        itemSelectedBg: brand.menuSelectedBg,
        itemSelectedColor: brand.primary,
        itemColor: brand.menuItemColor,
      },
      Card: {
        borderRadiusLG: 16,
        colorBorderSecondary: brand.borderSecondary,
      },
      Button: {
        primaryShadow: 'none',
      },
      Table: {
        headerBg: brand.tableHeaderBg,
        headerColor: brand.menuItemColor,
      },
      Segmented: {
        borderRadius: 8,
        borderRadiusSM: 6,
        // Track must contrast with the warm layout bg; selected chip stays on the card surface.
        trackBg: brand.dark ? '#2c231c' : '#ece2d5',
        itemSelectedBg: brand.bgContainer,
        itemSelectedColor: brand.heading,
      },
    },
  };
}
