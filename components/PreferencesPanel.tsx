'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  KeyRound,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { usePreferences } from './PreferencesProvider';
import { useToast } from './ToastProvider';
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  FONT_SCALE_STEP,
  SYSTEM_FONTS,
  customFontKey,
  resolveFontFamily,
} from '@/lib/fonts';
import type { UserFont } from '@/lib/types';

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function PreferencesPanel() {
  const { scale, fontKey, fonts, setScale, setFontKey, addFont, removeFont } = usePreferences();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draftScale, setDraftScale] = useState(scale);
  const [uploading, setUploading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => setDraftScale(scale), [scale]);

  const activeFont = fonts.find((font) => customFontKey(font.id) === fontKey) ?? null;
  const previewFamily = resolveFontFamily(fontKey, activeFont);

  async function changeScale(next: number) {
    const clamped = Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, next));
    setDraftScale(clamped);
    await setScale(clamped);
  }

  async function selectFont(key: string) {
    if (key === fontKey) return;
    await setFontKey(key);
    toast('字体已切换');
  }

  async function uploadFont(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/fonts', { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '上传失败');
      const font = data.font as UserFont;
      addFont(font);
      await setFontKey(data.key);
      toast(`已上传并启用「${data.name}」`);
    } catch (error) {
      toast(error instanceof Error ? error.message : '字体上传失败', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function deleteFont(font: UserFont) {
    try {
      const response = await fetch(`/api/fonts/${font.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      removeFont(font.id);
      toast('字体已删除');
    } catch {
      toast('删除失败，请重试', 'error');
    }
  }

  async function changePassword() {
    if (newPassword.length < 8 || newPassword.length > 128) {
      toast('新密码长度需在 8–128 位之间', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('两次输入的新密码不一致', 'error');
      return;
    }
    setChangingPassword(true);
    try {
      const response = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '修改失败');
      toast('密码已修改，下次登录请使用新密码');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast(error instanceof Error ? error.message : '修改失败', 'error');
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink-950">
          <Type className="h-6 w-6 text-sun-600" /> 个人偏好
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          字号与字体会自动保存到你的个人账户，下次登录仍然生效。
        </p>
      </div>

      <section className="card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="section-title text-base">界面字号</h2>
            <p className="mt-1 text-xs text-slate-500">
              以 10% 为单位缩放整套界面，含文字、间距与卡片。
            </p>
          </div>
          <span className="rounded-xl bg-sun-50 px-4 py-2 text-xl font-extrabold text-sun-700">
            {scale}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => void changeScale(scale - FONT_SCALE_STEP)}
            disabled={scale <= FONT_SCALE_MIN}
            className="btn-ghost h-10 w-10 px-0"
            title="缩小 10%"
          >
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={FONT_SCALE_MIN}
            max={FONT_SCALE_MAX}
            step={FONT_SCALE_STEP}
            value={draftScale}
            onChange={(event) => setDraftScale(Number(event.target.value))}
            onPointerUp={() => void changeScale(draftScale)}
            onKeyUp={() => void changeScale(draftScale)}
            className="h-2 min-w-[180px] flex-1 cursor-pointer accent-sun-500"
            aria-label="界面字号缩放"
          />
          <button
            onClick={() => void changeScale(scale + FONT_SCALE_STEP)}
            disabled={scale >= FONT_SCALE_MAX}
            className="btn-ghost h-10 w-10 px-0"
            title="放大 10%"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button onClick={() => void changeScale(100)} className="btn-subtle py-2" title="恢复 100%">
            <RotateCcw className="h-4 w-4" /> 重置
          </button>
        </div>
        <p className="text-[0.6875rem] text-slate-400">
          范围 {FONT_SCALE_MIN}% – {FONT_SCALE_MAX}%，每次调整 10%。
        </p>
      </section>

      <section className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="section-title text-base">界面字体</h2>
            <p className="mt-1 text-xs text-slate-500">
              内置字体均为开源免费字体，按 SIL OFL 1.1 授权发布。
            </p>
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="btn-primary py-2"
          >
            {uploading ? <Upload className="h-4 w-4 animate-pulse" /> : <Upload className="h-4 w-4" />}
            上传我的字体
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".woff2,.woff,.ttf,.otf"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void uploadFont(file);
            }}
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {SYSTEM_FONTS.map((font) => {
            const active = fontKey === font.id;
            return (
              <button
                key={font.id}
                onClick={() => void selectFont(font.id)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-sun-400 bg-sun-50/70 ring-2 ring-sun-100'
                    : 'border-slate-200 hover:border-sun-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-bold ${active ? 'text-sun-800' : 'text-ink-950'}`}>
                    {font.name}
                  </span>
                  {active && <Check className="h-4 w-4 text-sun-600" />}
                </div>
                <p
                  className="mt-2 truncate text-base text-ink-800"
                  style={{ fontFamily: font.family }}
                >
                  {font.sample}
                </p>
                <p className="mt-2 text-[0.6875rem] text-slate-500">{font.description}</p>
                <span className="chip mt-2 bg-white text-slate-500 ring-slate-200">
                  {font.license}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="section-title">我上传的字体</h3>
          {fonts.length ? (
            <div className="mt-3 space-y-2">
              {fonts.map((font) => {
                const key = customFontKey(font.id);
                const active = fontKey === key;
                return (
                  <div
                    key={font.id}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${
                      active ? 'border-sun-400 bg-sun-50/60' : 'border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink-900">{font.display_name}</p>
                      <p className="text-[0.6875rem] text-slate-500">
                        {font.content_type.replace('font/', '').toUpperCase()} · {formatSize(font.size)}
                      </p>
                    </div>
                    {active ? (
                      <span className="chip bg-sun-100 text-sun-700 ring-sun-200">使用中</span>
                    ) : (
                      <button
                        onClick={() => void selectFont(key)}
                        className="btn-ghost py-1.5"
                      >
                        使用
                      </button>
                    )}
                    <button
                      onClick={() => void deleteFont(font)}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="删除字体"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-400">
              还没有上传字体。支持 WOFF2 / WOFF / TTF / OTF，单个文件不超过 20MB。
            </p>
          )}
        </div>
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-sun-600" />
          <h2 className="section-title text-base">修改密码</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          输入当前密码确认身份后设置新密码，修改后立即生效。
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="current-password">
              当前密码
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="input mt-2"
              disabled={changingPassword}
            />
          </div>
          <div>
            <label className="label" htmlFor="new-password">
              新密码
            </label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="input mt-2"
              placeholder="至少 8 位"
              disabled={changingPassword}
            />
          </div>
          <div>
            <label className="label" htmlFor="confirm-password">
              确认新密码
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="input mt-2"
              disabled={changingPassword}
            />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            onClick={() => void changePassword()}
            disabled={
              changingPassword ||
              !currentPassword ||
              newPassword.length < 8 ||
              newPassword !== confirmPassword
            }
            className="btn-primary py-2"
          >
            {changingPassword ? '修改中…' : '修改密码'}
          </button>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="section-title text-base">实时预览</h2>
        <div
          className="mt-4 rounded-xl border border-slate-200 bg-white/70 p-6"
          style={{ fontFamily: previewFamily }}
        >
          <p className="text-lg font-bold text-ink-950">晴夏知识库 · 阅读预览</p>
          <p className="mt-3 leading-7 text-ink-800">
            知识像夏日的阳光，值得被认真收藏。The quick brown fox jumps over the lazy dog. 0123456789
          </p>
          <p className="mt-3 leading-7 text-slate-500">
            这是一段用于观察字体与字号效果的正文。调整上方设置后，整个界面的文字都会立即变化。
          </p>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-ink-950 p-3 text-[0.8125rem] text-slate-100">
            <code>{'const wiki = { font: "your choice", scale: 100 };'}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
