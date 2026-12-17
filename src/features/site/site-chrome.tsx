import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** The public website's header, footer, app store badges and app screens. */

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
const androidDownload = process.env.NEXT_PUBLIC_ANDROID_DOWNLOAD_URL?.trim();

const STORES = [
  {
    id: 'apple',
    small: 'Download on the',
    label: 'App Store',
    href: process.env.NEXT_PUBLIC_APP_STORE_URL?.trim(),
    icon: (
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    ),
  },
  {
    id: 'google',
    small: 'Get it on',
    label: 'Google Play',
    href: process.env.NEXT_PUBLIC_PLAY_STORE_URL?.trim(),
    icon: (
      <path d="M22.018 13.298l-3.919 2.218-3.515-3.493 3.543-3.521 3.891 2.202a1.49 1.49 0 0 1 0 2.594zM1.337.924a1.486 1.486 0 0 0-.112.568v21.017c0 .217.045.419.124.6l11.155-11.087L1.337.924zm12.207 10.065l3.258-3.238L3.45.195a1.466 1.466 0 0 0-.946-.179l11.04 10.973zm0 2.067l-11 10.933c.298.036.612-.016.906-.183l13.324-7.54-3.23-3.21z" />
    ),
  },
];

/**
 * App Store and Google Play badges. A store without an address yet shows
 * "Coming soon" instead of a link. `light` badges sit on a dark background.
 */
export function StoreBadges({ light = false, className }: { light?: boolean; className?: string }) {
  const badge = cn(
    'flex h-[3.25rem] items-center gap-2.5 rounded-xl pl-4 pr-5 text-left',
    light ? 'bg-white text-black' : 'bg-black text-white',
  );
  return (
    <div className={cn('flex flex-wrap gap-3', className)}>
      {STORES.map((store) => {
        const content = (
          <>
            <svg aria-hidden viewBox="0 0 24 24" className="size-[1.4rem] shrink-0 fill-current">
              {store.icon}
            </svg>
            <span className="leading-none">
              <span className="block text-[10.5px] font-medium opacity-75">
                {store.href ? store.small : 'Coming soon to'}
              </span>
              <span className="mt-1 block text-[1.05rem] font-semibold tracking-tight">{store.label}</span>
            </span>
          </>
        );
        return store.href ? (
          <a key={store.id} href={store.href} className={cn(badge, light ? 'hover:bg-white/90' : 'hover:bg-black/85')}>
            {content}
          </a>
        ) : (
          <div key={store.id} className={badge}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

/** The Android app from this site, for phones without Google Play. */
export function AndroidDownload({ className }: { className?: string }) {
  if (!androidDownload) return null;
  return (
    <a href={androidDownload} className={cn('text-sm font-semibold underline underline-offset-4', className)}>
      No Google Play? Download the Android app
    </a>
  );
}

/**
 * The site footer: a midnight panel inset from the page edges, with the
 * download links, the site links and the name set large across the bottom.
 */
export function SiteFooter() {
  return (
    <footer id="app" className="scroll-mt-4 p-2 sm:p-3">
      <div className="overflow-hidden rounded-[1.75rem] bg-primary text-white sm:rounded-[2rem]">
        <div className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
          <div className="grid gap-12 border-b border-white/10 pb-16 lg:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <h2 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Get the app</h2>
              <p className="mt-4 max-w-sm leading-7 text-white/70">
                Free on iPhone and Android. A new devotion every morning.
              </p>
              <StoreBadges light className="mt-8" />
              <AndroidDownload className="mt-5 inline-block text-white/70" />
            </div>
            <div className="text-sm">
              <h3 className="font-semibold">The app</h3>
              <ul className="mt-4 grid gap-3">
                <li>
                  <Link href="/#premium" className="text-white/60 hover:text-white">
                    Devotion Premium
                  </Link>
                </li>
                <li>
                  <Link href="/premium" className="text-white/60 hover:text-white">
                    Sign in
                  </Link>
                </li>
              </ul>
            </div>
            <div className="text-sm">
              <h3 className="font-semibold">Help</h3>
              <ul className="mt-4 grid gap-3">
                <li>
                  <Link href="/privacy" className="text-white/60 hover:text-white">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link href="/delete-account" className="text-white/60 hover:text-white">
                    Delete your account
                  </Link>
                </li>
                {supportEmail ? (
                  <li>
                    <a href={`mailto:${supportEmail}`} className="text-white/60 hover:text-white">
                      {supportEmail}
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>
          </div>
          <p className="pt-8 text-sm text-white/50">© {new Date().getFullYear()} Next Level Devotional</p>
        </div>
        <p
          aria-hidden
          className="-mb-[0.22em] mt-6 select-none whitespace-nowrap text-center font-display text-[17.5vw] font-extrabold leading-none tracking-[-0.05em] text-white/[0.07]"
        >
          Next Level
        </p>
      </div>
    </footer>
  );
}

/** A screen from the app: the screenshot alone, with the phone's rounded corners. */
export function Screen({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={1206}
      height={1960}
      priority={priority}
      sizes="(min-width: 1024px) 330px, 75vw"
      className="h-auto w-full rounded-[2rem] border border-[#E6E8EC] bg-white shadow-[0_1px_2px_rgb(11_31_59/0.04),0_12px_32px_-12px_rgb(11_31_59/0.14)]"
    />
  );
}
