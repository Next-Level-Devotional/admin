'use client';

import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { StudioProvider, useStudio } from '@/features/studio/studio-provider';
import { Shell } from '@/features/studio/shell';
import { SignIn } from '@/features/studio/sign-in';
import { Overview } from '@/features/studio/views/overview';
import { Plan } from '@/features/studio/views/plan';
import { Members } from '@/features/studio/views/members';
import { Payments } from '@/features/studio/views/payments';
import { Team } from '@/features/studio/views/team';
import { AppVersion } from '@/features/studio/views/app-version';

/** Loading screen: the 30 day bars fill in turn, led by a coral bar. */
function Splash({ stalled, onRetry, onSignOut }: { stalled?: boolean; onRetry?: () => void; onSignOut?: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-6">
      <div className="flex w-full max-w-[280px] flex-col items-center text-center">
        <Image src="/brand/nld-icon-mark.svg" alt="" width={48} height={48} className="rounded-[11px]" priority />
        <p className="mt-4 font-display text-[17px] font-extrabold tracking-[-0.01em]">NDL Admin</p>

        {stalled ? (
          <>
            <p className="mt-6 text-sm leading-relaxed text-muted-foreground" role="alert">
              The studio could not load. Check that the API is running, then try again.
            </p>
            <div className="mt-5 flex gap-2">
              <Button onClick={onRetry}>Try again</Button>
              <Button variant="outline" onClick={onSignOut} className="h-10">Sign out</Button>
            </div>
          </>
        ) : (
          <div role="status" aria-label="Loading NDL Admin" className="mt-7 grid h-6 w-full grid-cols-[repeat(30,minmax(0,1fr))] gap-[3px]">
            {Array.from({ length: 30 }, (_, index) => (
              <span key={index} className="splash-bar rounded-[2px] bg-border" style={{ animationDelay: `${index * 45}ms` }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ActiveView() {
  const studio = useStudio();
  switch (studio.view) {
    case 'plan':
      return <Plan />;
    case 'members':
      return <Members />;
    case 'payments':
      return <Payments />;
    case 'team':
      return <Team />;
    case 'app-version':
      return <AppVersion />;
    default:
      return <Overview />;
  }
}

function Gate() {
  const studio = useStudio();
  if (studio.restoring) return <Splash />;
  if (!studio.token) return <SignIn />;
  // The roles arrive with the first load; until then, keep the splash up.
  if (!studio.isAdmin) {
    return <Splash stalled={!studio.loading} onRetry={() => void studio.load()} onSignOut={() => void studio.signOut()} />;
  }
  return (
    <Shell>
      <ActiveView />
    </Shell>
  );
}

export function StudioApp() {
  return (
    <StudioProvider>
      <Gate />
    </StudioProvider>
  );
}
