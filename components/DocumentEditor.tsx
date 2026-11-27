'use client';

import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, ChangeEvent } from 'react';
import Link from 'next/link';
import {
  Bold,
  Check,
  ChevronLeft,
  Code2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Loader2,
  Pencil,
  Quote,
  Save,
  Settings2,
  Table2,
} from 'lucide-react';
import { MarkdownView } from './MarkdownView';
import { useToast } from './ToastProvider';
import { VersionHistory } from './VersionHistory';
import type { Doc } from '@/lib/types';

type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

const ICONS = ['📄', '📝', '👋', '🎨', '📚', '🔒', '🌱', '💡', '🚀', '🧩', '📌', '✨'];

export function DocumentEditor({
  doc,
  canManage,
}: {
  doc: Doc;
  canManage: boolean;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(doc.title);
  const [content, setContent] = useState(doc.content);
  // Keep the textarea instant; parsing/rendering follows without blocking input.
  const deferredContent = useDeferredValue(content);
  const [icon, setIcon] = useState(doc.icon);
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [showIcons, setShowIcons] = useState(false);
  const [uploading, setUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latest = useRef({ title, content, icon });
  const firstRender = useRef(true);

  // Scroll syncing: without a caret the two panes follow each other by ratio;
  // with a caret the preview follows the rendered block at the caret's source line.
  const caretActive = useRef(false);
  const programmaticScroll = useRef<{ editor: number | null; preview: number | null }>({
    editor: null,
    preview: null,
  });
  const alignFrame = useRef<number | null>(null);
  const blockCache = useRef<{ content: string; blocks: HTMLElement[] } | null>(null);
  const dirty = useRef(false);

  function scrollRange(el: HTMLElement) {
    return Math.max(0, el.scrollHeight - el.clientHeight);
  }

  function setScroll(which: 'editor' | 'preview', el: HTMLElement, top: number) {
    const target = Math.max(0, Math.min(top, scrollRange(el)));
    programmaticScroll.current[which] = Math.round(target);
    el.scrollTop = target;
  }

  function wasProgrammatic(which: 'editor' | 'preview', el: HTMLElement) {
    const expected = programmaticScroll.current[which];
    programmaticScroll.current[which] = null;
    return expected !== null && Math.abs(el.scrollTop - expected) <= 1;
  }

  function syncFromEditor() {
    const editor = textareaRef.current;
    const preview = previewRef.current;
    if (!editor || !preview || !editor.clientHeight || !preview.clientHeight) return;
    if (wasProgrammatic('editor', editor)) return;
    if (caretActive.current) {
      scheduleAlign();
      return;
    }
    const range = scrollRange(editor);
    setScroll('preview', preview, (range ? editor.scrollTop / range : 0) * scrollRange(preview));
  }

  function syncFromPreview() {
    const editor = textareaRef.current;
    const preview = previewRef.current;
    // While editing, the preview is driven by the caret, not by its scrollbar.
    if (!editor || !preview || !editor.clientHeight || !preview.clientHeight) return;
    if (wasProgrammatic('preview', preview) || caretActive.current) return;
    const range = scrollRange(preview);
    setScroll('editor', editor, (range ? preview.scrollTop / range : 0) * scrollRange(editor));
  }

  function scheduleAlign() {
    if (alignFrame.current !== null) return;
    alignFrame.current = requestAnimationFrame(() => {
      alignFrame.current = null;
      alignPreviewToCaret();
    });
  }

  function alignPreviewToCaret() {
    const editor = textareaRef.current;
    const preview = previewRef.current;
    if (!editor || !preview || !preview.clientHeight) return;
    const line = editor.value.slice(0, editor.selectionStart).split('\n').length;
    const cached = blockCache.current;
    const blocks =
      cached?.content === deferredContent
        ? cached.blocks
        : Array.from(preview.querySelectorAll<HTMLElement>('[data-source-line]'));
    if (cached?.content !== deferredContent) {
      blockCache.current = { content: deferredContent, blocks };
    }
    if (!blocks.length) {
      setScroll('preview', preview, 0);
      return;
    }
    let target: HTMLElement | null = null;
    let targetLine = 0;
    for (const block of blocks) {
      const blockLine = Number(block.dataset.sourceLine);
      if (!Number.isFinite(blockLine) || blockLine > line) continue;
      if (!target || blockLine > targetLine) {
        target = block;
        targetLine = blockLine;
      }
    }
    const anchor = target ?? blocks[0];
    const top =
      anchor.getBoundingClientRect().top -
      preview.getBoundingClientRect().top +
      preview.scrollTop -
      12;
    setScroll('preview', preview, top);
  }

  useEffect(() => {
    latest.current = { title, content, icon };
  }, [title, content, icon]);

  useEffect(() => {
    blockCache.current = null;
    scheduleAlign();
  }, [deferredContent]);

  useEffect(
    () => () => {
      if (alignFrame.current !== null) cancelAnimationFrame(alignFrame.current);
    },
    [],
  );

  const persist = useCallback(
    async (forceVersion: boolean, keepalive = false) => {
      setStatus('saving');
      try {
        const response = await fetch(`/api/documents/${doc.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...latest.current, forceVersion }),
          keepalive,
        });
        if (!response.ok) throw new Error();
        dirty.current = false;
        setStatus('saved');
      } catch {
        setStatus('error');
        toast('保存失败，请检查网络后重试', 'error');
      }
    },
    [doc.id, toast],
  );

  const save = useCallback(() => persist(false), [persist]);
  const saveSnapshot = useCallback(
    (keepalive = false) => {
      if (dirty.current) void persist(true, keepalive);
    },
    [persist],
  );

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    dirty.current = true;
    setStatus('dirty');
    const timer = setTimeout(() => void save(), 1200);
    return () => clearTimeout(timer);
  }, [title, content, icon, save]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveSnapshot();
      }
    };
    const flush = () => saveSnapshot(true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [saveSnapshot]);

  function wrap(before: string, after: string, placeholder: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    setContent(content.slice(0, start) + before + selected + after + content.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
      scheduleAlign();
    });
  }

  function prefixLine(prefix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    setContent(content.slice(0, lineStart) + prefix + content.slice(lineStart));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
      scheduleAlign();
    });
  }

  /** Uploads an image and inserts a Markdown reference at the cursor. */
  async function insertImages(files: File[]) {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (!images.length) return;
    setUploading(true);
    try {
      for (const file of images) {
        const form = new FormData();
        form.append('file', file);
        const response = await fetch('/api/uploads', { method: 'POST', body: form });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? '图片上传失败');

        const el = textareaRef.current;
        const current = latest.current.content;
        const start = el?.selectionStart ?? current.length;
        const end = el?.selectionEnd ?? start;
        const before = current.slice(0, start);
        const after = current.slice(end);
        const prefix = before && !before.endsWith('\n') ? (before.endsWith('\n') ? '' : '\n\n') : '';
        const suffix = after && !after.startsWith('\n') ? '\n\n' : '\n';
        const insertion = `${prefix}![${file.name}](${data.url})${suffix}`;
        const next = before + insertion + after;
        latest.current = { ...latest.current, content: next };
        setContent(next);
        requestAnimationFrame(() => {
          el?.focus();
          const cursor = start + insertion.length;
          el?.setSelectionRange(cursor, cursor);
          scheduleAlign();
        });
      }
      toast('图片已上传到服务器并插入文档');
    } catch (error) {
      toast(error instanceof Error ? error.message : '图片上传失败', 'error');
    } finally {
      setUploading(false);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.items)
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!files.length) return;
    event.preventDefault();
    void insertImages(files);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void insertImages(files);
  }

  const statusText = {
    saved: '已保存',
    dirty: '有未保存的更改',
    saving: '保存中…',
    error: '保存失败',
  }[status];

  const tools = [
    { icon: Bold, label: '加粗', action: () => wrap('**', '**', '加粗文字') },
    { icon: Italic, label: '斜体', action: () => wrap('*', '*', '斜体文字') },
    { icon: Heading2, label: '标题', action: () => prefixLine('## ') },
    { icon: Link2, label: '链接', action: () => wrap('[', '](https://)', '链接文字') },
    { icon: Code2, label: '代码', action: () => wrap('`', '`', '代码') },
    { icon: Quote, label: '引用', action: () => prefixLine('> ') },
    { icon: List, label: '列表', action: () => prefixLine('- ') },
    {
      icon: Table2,
      label: '表格',
      action: () => wrap('\n| 列一 | 列二 |\n| --- | --- |\n| ', ' | 内容 |\n', '内容'),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/documents/${doc.id}`} className="btn-ghost py-2">
          <ChevronLeft className="h-4 w-4" /> 返回文档
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <span
            className={`flex items-center gap-1.5 text-xs font-medium ${
              status === 'error' ? 'text-rose-600' : 'text-slate-400'
            }`}
          >
            {status === 'saving' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : status === 'saved' ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            )}
            {statusText}
          </span>
          <VersionHistory docId={doc.id} className="btn-ghost py-2" reloadOnRestore />
          <button onClick={() => saveSnapshot()} className="btn-ghost py-2" disabled={status === 'saving'}>
            <Save className="h-4 w-4" /> 保存
          </button>
          {canManage && (
            <Link href={`/documents/${doc.id}/settings`} className="btn-primary py-2">
              <Settings2 className="h-4 w-4" /> 权限与分享
            </Link>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="relative">
            <button
              onClick={() => setShowIcons((value) => !value)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-sun-50 text-2xl transition hover:bg-sun-100"
              title="更换图标"
            >
              {icon}
            </button>
            {showIcons && (
              <div className="absolute left-0 top-12 z-20 grid w-56 grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                {ICONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      setIcon(emoji);
                      setShowIcons(false);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-slate-100"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="给文档起个标题…"
            className="min-w-0 flex-1 border-0 bg-transparent text-xl font-extrabold text-ink-950 outline-none placeholder:text-slate-300"
          />
          <span className="hidden text-[0.6875rem] text-slate-400 sm:block">
            {content.length} 字符
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-slate-50/60 px-4 py-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                onClick={tool.action}
                title={tool.label}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-sun-600 hover:shadow-sm"
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            title="上传图片（也可以直接 Ctrl/⌘ + V 粘贴截图）"
            disabled={uploading}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-sun-600 hover:shadow-sm disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          </button>
          <div className="ml-auto flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200 lg:hidden">
            <button
              onClick={() => setMobileTab('edit')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                mobileTab === 'edit' ? 'bg-sun-500 text-white' : 'text-slate-500'
              }`}
            >
              <Pencil className="h-3 w-3" /> 编辑
            </button>
            <button
              onClick={() => setMobileTab('preview')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                mobileTab === 'preview' ? 'bg-sun-500 text-white' : 'text-slate-500'
              }`}
            >
              <Eye className="h-3 w-3" /> 预览
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-2">
          <div className={`${mobileTab === 'preview' ? 'hidden lg:block' : ''} border-slate-100 lg:border-r`}>
            <div className="px-3 py-2 text-[0.625rem] font-bold uppercase tracking-[0.15em] text-slate-400">
              Markdown
            </div>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                scheduleAlign();
              }}
              onFocus={() => {
                caretActive.current = true;
                scheduleAlign();
              }}
              onBlur={() => {
                caretActive.current = false;
              }}
              onScroll={syncFromEditor}
              onSelect={scheduleAlign}
              onKeyUp={scheduleAlign}
              onClick={scheduleAlign}
              onPaste={handlePaste}
              placeholder={'从这里开始写…\n\n# 标题\n写下你的想法，支持 **加粗**、列表、代码和表格。\n直接粘贴截图即可上传到服务器。'}
              spellCheck={false}
              className="thin-scroll h-[min(68vh,720px)] w-full resize-none bg-transparent px-5 pb-6 font-mono text-[0.8125rem] leading-7 text-ink-800 outline-none placeholder:text-slate-300"
            />
          </div>
          <div className={`${mobileTab === 'edit' ? 'hidden lg:block' : ''} bg-white`}>
            <div className="px-6 py-2 text-[0.625rem] font-bold uppercase tracking-[0.15em] text-slate-400">
              {deferredContent === content ? '实时预览' : '预览同步中…'}
            </div>
            <div
              ref={previewRef}
              onScroll={syncFromPreview}
              className="thin-scroll h-[min(68vh,720px)] overflow-y-auto px-6 pb-10"
            >
              {deferredContent.trim() ? (
                <MarkdownView content={deferredContent} />
              ) : (
                <p className="pt-10 text-center text-sm text-slate-300">预览会显示在这里</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-[0.6875rem] text-slate-400">
        更改会在停止输入后自动保存 · 按 Ctrl / ⌘ + S 立即保存 · 直接粘贴截图自动上传
      </p>
    </div>
  );
}
