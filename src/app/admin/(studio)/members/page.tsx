import type { Metadata } from 'next';
import { Members } from '@/features/studio/views/members';

export const metadata: Metadata = { title: 'Members · NDL Admin' };

export default function MembersPage() {
  return <Members />;
}
