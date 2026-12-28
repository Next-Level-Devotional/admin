import type { Metadata } from 'next';
import { Team } from '@/features/studio/views/team';

export const metadata: Metadata = { title: 'Team · NDL Admin' };

export default function TeamPage() {
  return <Team />;
}
