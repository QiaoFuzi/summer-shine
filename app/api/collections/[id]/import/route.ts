import { getCurrentUser } from '@/lib/auth';
import { inactiveUserResponse } from '@/lib/access';
import {
  createDocsBatch,
  getCollection,
  isCircleMember,
  logActivity,
} from '@/lib/data';
import { canEditCollection } from '@/lib/permissions';

export const runtime = 'nodejs';

const MAX_FILES = 20;
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MARKDOWN_FILE = /\.(md|markdown)$/i;

function parseFrontmatter(text: string): { meta: Record<string, string>; body: string } {
  const match = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) return { meta: {}, body: text };

  const meta: Record<string, string> = {};
  for (const line of match[1].split('\n')) {
    const field = line.match(/^([a-z_][\w-]*)\s*:\s*(.*)$/i);
    if (!field) continue;
    meta[field[1].toLowerCase()] = field[2].trim().replace(/^['"]|['"]$/g, '');
  }
  return { meta, body: text.slice(match[0].length) };
}

type PreparedFile = { title: string; icon: string; content: string; filename: string };

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: '请先登录' }, { status: 401 });
  const blocked = inactiveUserResponse(user);
  if (blocked) return blocked;

  const id = Number((await params).id);
  const collection = getCollection(id);
  if (!collection) return Response.json({ error: '文档集不存在' }, { status: 404 });
  if (
    !canEditCollection(
      collection,
      user,
      isCircleMember(collection.circle_id, user.id),
    )
  ) {
    return Response.json({ error: '你没有在该文档集中导入文档的权限' }, { status: 403 });
  }
  if (collection.visibility.startsWith('circle') && !collection.circle_id) {
    return Response.json({ error: '该文档集尚未设置圈子' }, { status: 400 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: '请求格式不正确' }, { status: 400 });
  }

  const files = [...form.getAll('files'), ...form.getAll('file')].filter(
    (entry): entry is File => typeof entry !== 'string',
  );
  if (!files.length) return Response.json({ error: '请选择 Markdown 文件' }, { status: 400 });
  if (files.length > MAX_FILES) {
    return Response.json({ error: `单次最多导入 ${MAX_FILES} 个文件` }, { status: 400 });
  }

  const prepared: PreparedFile[] = [];
  for (const file of files) {
    if (!MARKDOWN_FILE.test(file.name)) {
      return Response.json({ error: `「${file.name}」不是 Markdown 文件` }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: `「${file.name}」超过 2 MB 限制` }, { status: 400 });
    }

    const raw = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const { meta, body } = parseFrontmatter(raw);
    const heading = body.match(/^#\s+(.+?)\s*#*$/m)?.[1]?.trim();
    const fallback = file.name.replace(MARKDOWN_FILE, '') || '未命名文档';
    prepared.push({
      title: (meta.title || heading || fallback).slice(0, 120) || '未命名文档',
      icon: (meta.icon || '📄').slice(0, 8) || '📄',
      content: body,
      filename: file.name,
    });
  }

  const ids = createDocsBatch(
    prepared.map((item) => ({
      ownerId: user.id,
      title: item.title,
      content: item.content,
      icon: item.icon,
      visibility: collection.visibility,
      circleId: collection.circle_id,
      collectionId: collection.id,
    })),
  );

  ids.forEach((docId, index) => {
    logActivity(user.id, '导入 Markdown 文档', 'document', docId, prepared[index].filename);
  });

  return Response.json({
    ok: true,
    created: ids.length,
    documents: ids.map((docId, index) => ({ id: docId, title: prepared[index].title })),
  });
}
