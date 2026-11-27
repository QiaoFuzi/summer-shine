import { PreferencesPanel } from '@/components/PreferencesPanel';
import { requireActiveUser } from '@/lib/access';

export default async function PreferencesPage() {
  await requireActiveUser();
  return <PreferencesPanel />;
}
