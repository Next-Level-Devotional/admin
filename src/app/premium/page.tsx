import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import PremiumAccount from '@/features/pass/premium-account';
import { SiteFooter } from '@/features/site/site-chrome';
import { SiteHeader } from '@/features/site/site-header';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Devotion Premium — Next Level Devotional',
  description: 'Sign in to your Next Level Devotional account and manage Devotion Premium.',
  robots: { index: false },
};

const INCLUDED = [
  'Every devotion, for 30 days',
  'One payment. It never renews by itself',
  'The days you read stay open after it ends',
];

const PLANS = [
  { where: 'In Nigeria', price: '₦1,000', card: 'bg-primary text-white' },
  { where: 'Everywhere else', price: '$1', card: 'bg-white text-primary' },
];

/**
 * The page the app's account link opens (on iPhone, through Apple's link
 * rules: no token, no redirect), and the page shared in church and on
 * WhatsApp. Members sign in here with an emailed code, see their Premium
 * and pay for it.
 */
export default function PremiumPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-primary">
      <SiteHeader />
      <main className="flex-1 px-2 pb-2 sm:px-3 sm:pb-3">
        <div className="rounded-[1.75rem] bg-[#F4F5F7] sm:rounded-[2rem]">
          {/* On a phone: the heading, then the sign-in card, then the details. */}
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_27rem] lg:gap-x-20 lg:py-24">
            <div className="lg:pt-6">
              <h1 className="font-display text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
                Devotion Premium
              </h1>
              <p className="mt-5 max-w-md text-lg leading-8 text-[#5B6475]">
                Open every devotion in the app. Sign in with the email you use in the app, then pay here.
              </p>
            </div>

            <section
              aria-label="Your account"
              className="rounded-[1.75rem] border border-[#E6E8EC] bg-white p-6 shadow-[0_24px_48px_-28px_rgb(11_31_59/0.3)] sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
            >
              <PremiumAccount />
            </section>

            <div>
              <ul className="grid gap-3">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <Check aria-hidden className="size-5 shrink-0 text-coral" strokeWidth={2.5} />
                    {item}
                  </li>
                ))}
              </ul>
              <dl className="mt-10 grid gap-3 sm:grid-cols-2">
                {PLANS.map((plan) => (
                  <div key={plan.where} className={cn('rounded-[1.5rem] p-6', plan.card)}>
                    <dt className="text-sm font-semibold opacity-70">{plan.where}</dt>
                    <dd className="mt-3 flex flex-wrap items-baseline gap-x-2">
                      <span className="font-display text-4xl font-extrabold tracking-[-0.04em]">{plan.price}</span>
                      <span className="whitespace-nowrap text-sm opacity-60">for 30 days</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
