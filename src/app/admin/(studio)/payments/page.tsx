import type { Metadata } from 'next';
import { Payments } from '@/features/studio/views/payments';

export const metadata: Metadata = { title: 'Payments · NDL Admin' };

export default function PaymentsPage() {
  return <Payments />;
}
