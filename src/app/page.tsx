import { Check } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { AndroidDownload, Screen, SiteFooter, StoreBadges } from '@/features/site/site-chrome';
import { SiteHeader } from '@/features/site/site-header';
import { quoteVersion } from '@/lib/scripture';
import { cn } from '@/lib/utils';

/** The public website's home page (the admin studio lives on the admin address). */

const API_URL = (process.env.API_URL || 'http://localhost:4100').replace(/\/+$/, '');
/**
 * The page's API data is kept for 5 minutes, so visitors don't wait on the
 * API and a busy day costs it one call per 5 minutes. A new day's devotion
 * shows within 5 minutes of its release.
 */
const FRESH = { next: { revalidate: 300 } };

/**
 * The features, each with a piece of the real app cut from a screenshot
 * (public/app/parts). Laid out as a bento grid on large screens.
 */
const FEATURES = [
  {
    part: 'verse',
    size: [1126, 635],
    title: 'One verse to start the day',
    text: 'Every morning opens with a verse from Scripture to carry with you.',
    alt: 'The day’s key verse in the app',
    tile: 'bg-primary text-white lg:col-span-3',
  },
  {
    part: 'header',
    size: [1126, 480],
    title: 'Read it, or have it read to you',
    text: 'Each devotion takes a minute or two. Tap Listen and the app reads it aloud.',
    alt: 'A devotion’s title with its reading time and the Listen button',
    tile: 'bg-[#F4F5F7] lg:col-span-3',
  },
  {
    part: 'reading',
    size: [1126, 1130],
    title: 'Scripture one tap away',
    text: 'Tap any reference to read the verses. Hold a sentence to highlight it.',
    alt: 'A devotion’s text with Bible references to tap',
    tile: 'bg-[#F4F5F7] lg:col-span-2',
  },
  {
    part: 'question',
    size: [1126, 400],
    title: 'Next steps to reflect on',
    text: 'Write your reflection on the day’s practical next steps in a private journal that stays on your phone.',
    alt: 'The day’s next steps in the journal',
    tile: 'bg-[#F4F5F7] lg:col-span-2',
  },
  {
    part: 'month',
    size: [1126, 825],
    title: 'The whole month, day by day',
    text: 'Each month is a series. Go back to any day you missed.',
    alt: 'Earlier devotions this month, listed by day',
    tile: 'bg-[#F4F5F7] lg:col-span-2',
  },
];

const PREMIUM = [
  'Every devotion, for 30 days',
  'One payment. It never renews by itself',
  'The days you read stay open after it ends',
];

type Day = { dayNumber: number; title: string; reference: string | null; keyVerse: string | null; version: string | null };
type Month = { name: string; weekday: string; todayNumber: number; today: Day | null; days: Day[] };

/** This month's devotions released so far, newest first, and today's. */
async function thisMonth(): Promise<Month | null> {
  try {
    const editions = (await (await fetch(`${API_URL}/content/editions`, FRESH)).json()) as {
      id: string;
      slug: string;
      timezone: string;
    }[];
    for (const edition of editions) {
      const date = new Intl.DateTimeFormat('en-CA', {
        timeZone: edition.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      if (date.slice(0, 7) !== edition.slug) continue;
      const month = (await (await fetch(`${API_URL}/content/editions/${edition.id}`, FRESH)).json()) as {
        days: {
          dayNumber: number;
          title: string;
          scriptureReference: string | null;
          keyVerse?: string | null;
          scriptureVersion?: string | null;
          access: string;
        }[];
      };
      const todayNumber = Number(date.slice(8));
      const noon = new Date(`${date}T12:00:00Z`);
      const days = month.days
        .filter((day) => day.dayNumber <= todayNumber && day.access !== 'not_released')
        .sort((a, b) => b.dayNumber - a.dayNumber)
        .map((day) => ({
          dayNumber: day.dayNumber,
          title: day.title,
          reference: day.scriptureReference,
          keyVerse: day.keyVerse ?? null,
          version: day.scriptureVersion ?? null,
        }));
      return {
        name: noon.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }),
        weekday: noon.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }),
        todayNumber,
        today: days.find((day) => day.dayNumber === todayNumber) ?? null,
        days: days.slice(0, 8),
      };
    }
  } catch {
    // The home page works without it.
  }
  return null;
}

const H2 = 'font-display text-[2rem] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[2.75rem]';
const INTRO =
  'Next Level Devotional is a short devotion every day: a scripture, a reading you can read, watch or hear, practical next steps to reflect on, a prayer and a confession.';

export default async function HomePage() {
  const month = await thisMonth();
  const today = month?.today;
  const intro = today ? (
    <>
      <p className="font-semibold text-white/70">
        {month.weekday} {today.dayNumber} {month.name}
      </p>
      <h1 className="mt-5 font-display text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.035em] sm:text-[4.25rem]">
        {today.title}
      </h1>
      {today.keyVerse ? (
        <blockquote className="mt-7 max-w-xl border-l-[3px] border-coral pl-5 text-xl leading-relaxed text-white/90 sm:text-2xl">
          {today.keyVerse}
          {today.reference ? (
            <span className="mt-2 block text-base text-white/60">
              {today.reference}
              {today.version ? ` (${today.version})` : null}
            </span>
          ) : null}
        </blockquote>
      ) : today.reference ? (
        <p className="mt-5 text-lg text-white/60">{today.reference}</p>
      ) : null}
      <p className="mt-7 max-w-lg leading-7 text-white/65">
        Today’s devotion. Read it, hear it read aloud, and write your reflection on the day’s next steps in the Next Level Devotional app.
      </p>
      {today.keyVerse && quoteVersion(today.version)?.notice ? (
        <p className="mt-6 max-w-lg text-xs leading-5 text-white/45">{quoteVersion(today.version)?.notice}</p>
      ) : null}
    </>
  ) : (
    <>
      <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.03] tracking-[-0.035em] sm:text-[4.5rem]">
        Start each morning in the Word.
      </h1>
      <p className="mt-6 max-w-xl text-lg leading-8 text-white/65">{INTRO}</p>
    </>
  );

  return (
    <div className="min-h-dvh bg-white text-primary">
      <SiteHeader overHero />
      <main>
        {/* The hero is one midnight panel, inset from the window's edges, as tall as the screen. */}
        <div className="p-2 sm:p-3">
          <div
            id="hero"
            className="flex min-h-[calc(100svh-1rem)] flex-col overflow-hidden pt-16 rounded-[1.75rem] bg-primary text-white sm:min-h-[calc(100svh-1.5rem)] sm:rounded-[2rem]"
          >
            <section className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 pt-8 sm:px-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:pt-0">
              <div className="lg:py-16">
                {intro}
                <StoreBadges light className="mt-8" />
                <AndroidDownload className="mt-5 inline-block text-white/80 hover:text-white" />
              </div>
              <div className="relative h-[26rem] self-end sm:h-[32rem] lg:h-[40rem]">
                {today ? (
                  // Today's date, set large, with the app standing in front of it.
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 select-none font-display text-[13rem] font-extrabold leading-[0.8] tracking-[-0.06em] text-coral sm:text-[18rem] lg:text-[22rem]"
                  >
                    {today.dayNumber}
                  </span>
                ) : null}
                <div className="absolute bottom-0 left-1/2 h-[80%] w-[min(22rem,78vw)] -translate-x-1/2 overflow-hidden">
                  <Screen src="/app/devotion.png" alt="A devotion open in the app" priority />
                </div>
              </div>
            </section>
          </div>
        </div>

        <section className="mx-auto max-w-6xl px-5 pb-8 pt-24 sm:px-8" aria-labelledby="features">
          <h2 id="features" className={cn(H2, 'max-w-xl')}>
            Everything in a morning’s devotion
          </h2>
          <ul className="mt-12 grid gap-3 lg:grid-cols-6">
            {FEATURES.map((feature) => (
              <li
                key={feature.part}
                className={cn('flex flex-col overflow-hidden rounded-[1.75rem] lg:h-[27rem]', feature.tile)}
              >
                <div className="px-7 pt-7 sm:px-8 sm:pt-8">
                  <h3 className="text-xl font-bold tracking-tight">{feature.title}</h3>
                  <p className="mt-2 max-w-sm leading-7 opacity-70">{feature.text}</p>
                </div>
                <div className="mt-auto px-7 sm:px-8">
                  <Image
                    src={`/app/parts/${feature.part}.png`}
                    alt={feature.alt}
                    width={feature.size[0]}
                    height={feature.size[1]}
                    sizes="(min-width: 1024px) 520px, 90vw"
                    className="mx-auto mt-8 h-auto w-full max-w-[26rem] translate-y-px rounded-t-[1.25rem] bg-white shadow-[0_-1px_0_rgb(11_31_59/0.06),0_20px_40px_-20px_rgb(11_31_59/0.25)]"
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {month && month.days.length > 0 ? (
          <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8" aria-labelledby="month">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
              <div>
                <h2 id="month" className={H2}>
                  A new devotion every morning
                </h2>
                <p className="mt-5 max-w-sm leading-7 text-[#5B6475]">
                  Here is {month.name} so far. Each month is a series, one day at a time.
                </p>
              </div>
              <ol className="border-t border-[#E6E8EC]">
                {month.days.map((day) => (
                  <li key={day.dayNumber} className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-4 border-b border-[#E6E8EC] py-4">
                    <span className="font-display text-xl font-extrabold tabular-nums">{day.dayNumber}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{day.title}</span>
                      {day.reference ? <span className="block text-sm text-[#5B6475]">{day.reference}</span> : null}
                    </span>
                    {day.dayNumber === month.todayNumber ? (
                      <span className="text-sm font-semibold text-coral">Today</span>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        ) : null}

        <section id="premium" className="scroll-mt-4 px-2 sm:px-3" aria-labelledby="premium-title">
          <div className="rounded-[1.75rem] bg-[#F4F5F7] sm:rounded-[2rem]">
            <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-20">
              <div>
                <h2 id="premium-title" className={H2}>
                  Devotion Premium
                </h2>
                <p className="mt-5 max-w-md text-lg leading-8 text-[#5B6475]">
                  Open every devotion in the app. You pay on this website and sign in with your email, no password.
                </p>
                <ul className="mt-8 grid gap-3">
                  {PREMIUM.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <Check aria-hidden className="size-5 shrink-0 text-coral" strokeWidth={2.5} />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/premium"
                  className="mt-10 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-white hover:bg-primary/90"
                >
                  Sign in to get Premium
                </Link>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {[
                  { where: 'In Nigeria', price: '₦1,000', card: 'bg-primary text-white' },
                  { where: 'Everywhere else', price: '$1', card: 'bg-white text-primary' },
                ].map((plan) => (
                  <div key={plan.where} className={cn('rounded-[1.5rem] p-7 sm:p-8', plan.card)}>
                    <dt className="font-semibold opacity-70">{plan.where}</dt>
                    <dd className="mt-4 flex flex-wrap items-baseline gap-x-3">
                      <span className="font-display text-5xl font-extrabold tracking-[-0.04em] sm:text-6xl">{plan.price}</span>
                      <span className="whitespace-nowrap opacity-60">for 30 days</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
