import type { Metadata } from 'next';
import { AppVersion } from '@/features/studio/views/app-version';

export const metadata: Metadata = { title: 'App version · NDL Admin' };

export default function AppVersionPage() {
  return <AppVersion />;
}
