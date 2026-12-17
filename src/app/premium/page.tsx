import type { Metadata } from 'next';
import PremiumAccount from '@/features/pass/premium-account';
import { SiteFooter } from '@/features/site/site-chrome';
import { SiteHeader } from '@/features/site/site-header';

export const metadata: Metadata = {
  title: 'Devotion Premium — Next Level Devotional',
  description: 'Sign in to your Next Level Devotional account and manage Devotion Premium.',
  robots: { index: false },
};

/**
 * The page the app's account link opens (on iPhone, through Apple's link
 * rules: no token, no redirect), and the page shared in church and on
 * WhatsApp. Members sign in here with an emailed code, see their Premium
 * and pay for it.
 */
export default function PremiumPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#F4F5F7] text-primary">
      <SiteHeader />
      <main className="flex-1 px-5 py-16 sm:py-24">
        <div className="mx-auto w-full max-w-md">
          <h1 className="font-display text-[2.25rem] font-extrabold leading-tight tracking-[-0.03em]">Devotion Premium</h1>
          <p className="mt-3 leading-7 text-[#5B6475]">
            Every devotion for 30 days. ₦1,000 in Nigeria, $1 everywhere else.
          </p>
          <section className="site-card mt-8 rounded-2xl border border-[#E6E8EC] bg-white p-6 sm:p-8">
            <h2 className="text-lg font-bold tracking-tight">Your account</h2>
            <PremiumAccount />
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
