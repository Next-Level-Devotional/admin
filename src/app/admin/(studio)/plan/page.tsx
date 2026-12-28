import type { Metadata } from 'next';
import { Plan } from '@/features/studio/views/plan';

export const metadata: Metadata = { title: 'Plan · NDL Admin' };

export default function PlanPage() {
  return <Plan />;
}
