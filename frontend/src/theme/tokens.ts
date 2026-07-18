import type { ThemeConfig } from 'antd';
import { SEQUENTIAL_BLUE } from './chartColors';

export const themeConfig: ThemeConfig = {
  token: {
    colorPrimary: SEQUENTIAL_BLUE,
    borderRadius: 8,
    fontFamily:
      "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    colorBgLayout: '#f9f9f7',
  },
  components: {
    Layout: {
      siderBg: '#ffffff',
      headerBg: '#ffffff',
    },
    Menu: {
      itemSelectedBg: '#eaf1fb',
      itemSelectedColor: SEQUENTIAL_BLUE,
    },
    Card: {
      borderRadiusLG: 12,
    },
  },
};
