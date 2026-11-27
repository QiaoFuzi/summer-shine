'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useToast } from './ToastProvider';
import {
  customFontFamilyName,
  customFontIdFromKey,
  fontFormat,
  resolveFontFamily,
} from '@/lib/fonts';
import type { UserFont } from '@/lib/types';

interface PreferencesContextValue {
  scale: number;
  fontKey: string;
  fonts: UserFont[];
  setScale: (scale: number) => Promise<void>;
  setFontKey: (key: string) => Promise<void>;
  addFont: (font: UserFont) => void;
  removeFont: (id: number) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function usePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside PreferencesProvider');
  return value;
}

export function PreferencesProvider({
  initialScale,
  initialFontKey,
  customFonts,
  children,
}: {
  initialScale: number;
  initialFontKey: string;
  customFonts: UserFont[];
  children: React.ReactNode;
}) {
  const toast = useToast();
  const [scale, setScaleState] = useState(initialScale);
  const [fontKey, setFontKeyState] = useState(initialFontKey);
  const [fonts, setFonts] = useState(customFonts);

  const customFont = useMemo(
    () => fonts.find((font) => font.id === customFontIdFromKey(fontKey)) ?? null,
    [fonts, fontKey],
  );
  const family = useMemo(() => resolveFontFamily(fontKey, customFont), [fontKey, customFont]);

  useEffect(() => {
    document.documentElement.style.setProperty('--wiki-font-scale', String(scale / 100));
    document.documentElement.dataset.fontScale = String(scale);
  }, [scale]);

  useEffect(() => {
    document.documentElement.style.setProperty('--wiki-font-family', family);
  }, [family]);

  const fontFaceCss = useMemo(
    () =>
      fonts
        .map(
          (font) => `@font-face {
  font-family: "${customFontFamilyName(font.id)}";
  src: url("/api/fonts/${font.id}/file") format("${fontFormat(font.file_name)}");
  font-display: swap;
}`,
        )
        .join('\n'),
    [fonts],
  );

  async function persist(patch: Record<string, unknown>) {
    try {
      const response = await fetch('/api/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '保存失败');
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : '保存偏好失败', 'error');
      return false;
    }
  }

  const setScale = useCallback(
    async (next: number) => {
      const previous = scale;
      if (next === previous) return;
      setScaleState(next);
      if (!(await persist({ font_scale: next }))) setScaleState(previous);
    },
    [scale, toast],
  );

  const setFontKey = useCallback(
    async (next: string) => {
      const previous = fontKey;
      if (next === previous) return;
      setFontKeyState(next);
      if (!(await persist({ font_family: next }))) setFontKeyState(previous);
    },
    [fontKey, toast],
  );

  const addFont = useCallback((font: UserFont) => {
    setFonts((current) => [font, ...current.filter((item) => item.id !== font.id)]);
  }, []);

  const removeFont = useCallback((id: number) => {
    setFonts((current) => current.filter((font) => font.id !== id));
    setFontKeyState((current) => (customFontIdFromKey(current) === id ? 'system' : current));
  }, []);

  const value = useMemo(
    () => ({ scale, fontKey, fonts, setScale, setFontKey, addFont, removeFont }),
    [scale, fontKey, fonts, setScale, setFontKey, addFont, removeFont],
  );

  return (
    <PreferencesContext.Provider value={value}>
      <style>{fontFaceCss}</style>
      {children}
    </PreferencesContext.Provider>
  );
}
