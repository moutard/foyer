import { useEffect, useMemo, type ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import frFR from 'antd/locale/fr_FR';
import dayjs from 'dayjs';
import 'dayjs/locale/en';
import 'dayjs/locale/fr';
import { useTranslation } from 'react-i18next';
import { buildThemeConfig } from '../theme/tokens';
import { useBrand } from '../theme/useBrand';
import { resolveAppLanguage } from './index';

export function AntdLocaleProvider({ children }: { children: ReactNode }) {
  const { i18n, t } = useTranslation();
  const brand = useBrand();
  const lang = resolveAppLanguage(i18n.language);
  const locale = lang === 'en' ? enUS : frFR;
  const themeConfig = useMemo(() => buildThemeConfig(brand), [brand]);

  useEffect(() => {
    dayjs.locale(lang);
    document.title = t('app.documentTitle', { name: brand.name });
    document.documentElement.lang = lang;
  }, [lang, t, brand.name]);

  return (
    <ConfigProvider theme={themeConfig} locale={locale}>
      {children}
    </ConfigProvider>
  );
}
