import type { UserFont } from './types';

export const FONT_SCALE_MIN = 50;
export const FONT_SCALE_MAX = 200;
export const FONT_SCALE_STEP = 10;

export interface FontOption {
  id: string;
  name: string;
  description: string;
  family: string;
  license: string;
  sample: string;
}

/** Free/open-source fonts bundled with the app (SIL Open Font License). */
export const SYSTEM_FONTS: FontOption[] = [
  {
    id: 'system',
    name: '系统默认',
    description: '跟随操作系统与浏览器的默认无衬线字体',
    family: 'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
    license: '系统自带',
    sample: '清爽、熟悉，适合长时间浏览',
  },
  {
    id: 'noto-sans',
    name: '思源黑体',
    description: 'Noto Sans SC，现代无衬线，屏幕阅读清晰',
    family: '"Noto Sans SC Variable", "Noto Sans CJK SC", system-ui, sans-serif',
    license: 'SIL OFL 1.1',
    sample: 'Clarity 清晰 · 晴夏知识库 0123',
  },
  {
    id: 'noto-serif',
    name: '思源宋体',
    description: 'Noto Serif SC，传统衬线，适合长文阅读',
    family: '"Noto Serif SC Variable", "Noto Serif CJK SC", serif',
    license: 'SIL OFL 1.1',
    sample: '书香气息 · 晴夏知识库 0123',
  },
  {
    id: 'mono',
    name: 'JetBrains Mono',
    description: '等宽字体，适合代码、表格与对齐文本',
    family: '"JetBrains Mono", ui-monospace, "SFMono-Regular", Consolas, monospace',
    license: 'SIL OFL 1.1',
    sample: 'const hello = "晴夏知识库";',
  },
];

export function isSystemFont(id: string): boolean {
  return SYSTEM_FONTS.some((font) => font.id === id);
}

export function customFontKey(id: number): string {
  return `custom:${id}`;
}

export function customFontFamilyName(id: number): string {
  return `WikiCustomFont${id}`;
}

/** CSS format() hint for an uploaded font file. */
export function fontFormat(fileName: string): string {
  const ext = fileName.split('.').pop()?.toLowerCase();
  if (ext === 'woff') return 'woff';
  if (ext === 'otf') return 'opentype';
  if (ext === 'ttf') return 'truetype';
  return 'woff2';
}

export function isCustomFontKey(key: string): boolean {
  return key.startsWith('custom:');
}

export function customFontIdFromKey(key: string): number | null {
  if (!isCustomFontKey(key)) return null;
  const id = Number(key.slice('custom:'.length));
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Resolves the CSS font-family stack for a preference value. */
export function resolveFontFamily(key: string, customFont?: UserFont | null): string {
  const builtIn = SYSTEM_FONTS.find((font) => font.id === key);
  if (builtIn) return builtIn.family;
  const id = customFontIdFromKey(key);
  if (id && customFont?.id === id) {
    return `"${customFontFamilyName(id)}", ${SYSTEM_FONTS[0].family}`;
  }
  return SYSTEM_FONTS[0].family;
}

export function normalizeFontScale(value: unknown): number | null {
  const scale = Number(value);
  if (!Number.isInteger(scale)) return null;
  if (scale < FONT_SCALE_MIN || scale > FONT_SCALE_MAX) return null;
  if (scale % FONT_SCALE_STEP !== 0) return null;
  return scale;
}
