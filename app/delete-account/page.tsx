import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import AccountDeletionForm from './account-deletion-form';

export const metadata: Metadata = {
  title: 'Delete Account — NXT LEVEL',
  description: 'Permanently delete your NXT LEVEL account and personal data.',
};

export default function DeleteAccountPage() {
  return (
    <main className="login-shell">
      <section className="login-card">
        <Image
          className="brand-mark"
          src="/brand/nld-icon-mark.svg"
          alt="NXT LEVEL"
          width={46}
          height={46}
          priority
        />
        <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
        <h1>Delete your account</h1>
        <p className="muted">
          Confirm your details below to permanently delete your account. This takes
          effect immediately.
        </p>
        <p className="danger-note">
          Your profile, contact details, community posts, buddy messages and device
          notifications will be removed. Purchase records required for billing may be
          retained. This cannot be undone.
        </p>
        <AccountDeletionForm />
        <p className="small muted">
          Read our{' '}
          <Link href="/privacy">privacy policy</Link> for details about what we store
          and how deletion works.
        </p>
      </section>
    </main>
  );
}
