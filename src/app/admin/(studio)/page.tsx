import type { Metadata } from 'next';
import { Overview } from '@/features/studio/views/overview';

export const metadata: Metadata = { title: 'Overview · NDL Admin' };

export default function OverviewPage() {
  return <Overview />;
}
