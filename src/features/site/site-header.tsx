'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * The site's top bar. It stays at the top while the page scrolls. At the top
 * of the page it has no background of its own, so it joins what is behind it.
 * Once the page scrolls it becomes frosted glass: dark with white text while
 * the home page's midnight hero (`#hero`, with `overHero`) is behind it, white
 * with dark text below that.
 */
export function SiteHeader({ overHero = false }: { overHero?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [pastHero, setPastHero] = useState(!overHero);

  useEffect(() => {
    const hero = overHero ? document.getElementById('hero') : null;
    const update = () => {
      setScrolled(window.scrollY > 4);
      if (hero) setPastHero(hero.getBoundingClientRect().bottom < 72);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [overHero]);

  const onDark = !pastHero;
  const link = cn('hidden px-3 py-2 sm:block', onDark ? 'text-white/70 hover:text-white' : 'text-[#5B6475] hover:text-primary');

  return (
    <header className={cn('inset-x-0 top-0 z-50 p-2 sm:p-3', overHero ? 'fixed' : 'sticky')}>
      <nav
        className={cn(
          'flex h-16 items-center justify-between gap-4 rounded-[1.25rem] transition-[background-color,box-shadow] duration-200',
          !scrolled && 'bg-transparent',
          scrolled && 'backdrop-blur-xl backdrop-saturate-150',
          scrolled && (onDark ? 'bg-primary/60 shadow-[0_0_0_1px_rgb(255_255_255/0.08)]' : 'bg-white/70 shadow-[0_0_0_1px_rgb(11_31_59/0.08)]'),
        )}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-3 sm:px-5">
          <Link
            href="/"
            className={cn('flex items-center gap-2.5 font-display text-[15px] font-extrabold', onDark ? 'text-white' : 'text-primary')}
          >
            <Image src="/brand/nld-icon-mark.svg" alt="" width={30} height={30} className="rounded-lg" priority />
            Next Level Devotional
          </Link>
          <div className="flex items-center gap-1 text-sm font-semibold">
            <Link href="/#premium" className={link}>
              Premium
            </Link>
            <Link href="/#app" className={link}>
              Get the app
            </Link>
            <Link
              href="/premium"
              className={cn(
                'ml-2 rounded-full px-4 py-2',
                onDark ? 'bg-white text-primary hover:bg-white/90' : 'bg-primary text-white hover:bg-primary/90',
              )}
            >
              Sign in
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}
