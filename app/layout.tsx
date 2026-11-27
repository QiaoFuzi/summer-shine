import type { Metadata } from 'next';
import '@fontsource-variable/noto-sans-sc';
import '@fontsource-variable/noto-serif-sc';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import './globals.css';
import { PreferencesProvider } from '@/components/PreferencesProvider';
import { ToastProvider } from '@/components/ToastProvider';
import { getCurrentUser } from '@/lib/auth';
import { getPreferences, listUserFonts } from '@/lib/data';
import {
  customFontFamilyName,
  customFontIdFromKey,
  fontFormat,
  resolveFontFamily,
} from '@/lib/fonts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '晴夏知识库 · 让知识被看见',
  description: '一个支持权限管理、圈子协作与匿名分享存档的 Markdown 知识库。',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const preferences = user ? getPreferences(user.id) : null;
  const fonts = user ? listUserFonts(user.id) : [];
  const scale = preferences?.font_scale ?? 100;
  const fontKey = preferences?.font_family ?? 'system';
  const customFont = fonts.find((font) => font.id === customFontIdFromKey(fontKey)) ?? null;
  const family = resolveFontFamily(fontKey, customFont);
  // Server-render the preferences so there is no flash of the default size/font
  // before the client provider hydrates.
  const initialCss = `:root{--wiki-font-scale:${scale / 100};--wiki-font-family:${family};}`;
  const fontFaceCss = fonts
    .map(
      (font) =>
        `@font-face{font-family:"${customFontFamilyName(font.id)}";src:url("/api/fonts/${font.id}/file") format("${fontFormat(font.file_name)}");font-display:swap;}`,
    )
    .join('');

  return (
    <html lang="zh-CN">
      <body>
        <style>{initialCss + fontFaceCss}</style>
        <ToastProvider>
          <PreferencesProvider
            key={user ? `user-${user.id}` : 'anonymous'}
            initialScale={preferences?.font_scale ?? 100}
            initialFontKey={preferences?.font_family ?? 'system'}
            customFonts={fonts}
          >
            {children}
          </PreferencesProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
