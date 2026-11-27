import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Clock3, ShieldCheck, Snowflake } from 'lucide-react';
import { requireUser } from '@/lib/auth';

export default async function PendingApprovalPage() {
  const user = await requireUser();
  if (user.status === 'active' && !user.is_frozen) redirect('/dashboard');
  const frozen = user.is_frozen === 1;
  const rejected = user.status === 'rejected';
  const Icon = frozen ? Snowflake : rejected ? ShieldCheck : Clock3;

  return (
    <div className="mx-auto max-w-2xl">
      <section className="card px-7 py-10 text-center lg:px-12 lg:py-14">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
          <Icon className="h-8 w-8" />
        </span>
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-ink-950">
          {frozen ? '账号已被冻结' : rejected ? '账号审批未通过' : '账号等待审批'}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-500">
          {frozen
            ? '你的账号已被系统管理员冻结。冻结期间只能查看全站公开文档，不能新建、编辑、搜索或加入圈子；如需恢复请联系系统管理员。'
            : rejected
              ? '你的注册申请已被系统管理员拒绝。如需开通权限，请联系系统管理员。'
              : '你的账号已创建，正在等待系统管理员审批。审批前你只能查看全站公开文档，不能新建文档、文档集、搜索或加入圈子。'}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/documents" className="btn-primary">
            查看全站公开文档 <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <p className="mt-6 text-xs text-slate-400">
          当前账号：{user.name} · {user.email}
        </p>
      </section>
    </div>
  );
}
