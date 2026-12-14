'use client';

import { useState, type FormEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useStudio } from '@/features/studio/studio-provider';
import { Card, PageHeader, formatDate } from '@/features/studio/studio-ui';
import type { AppPlatform, AppVersionRequirement } from '@/features/studio/types';

const VERSION_PATTERN = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const MESSAGE_LIMIT = 280;

const PLATFORMS: Record<AppPlatform, { name: string; store: string; example: string }> = {
  ios: { name: 'iPhone', store: 'App Store', example: 'https://apps.apple.com/app/id…' },
  android: { name: 'Android', store: 'Google Play', example: 'https://play.google.com/store/apps/details?id=com.nld.mobile' },
};

/** Compares 1.2.0-style versions; negative when a is older than b. */
function compareVersions(a: string, b: string) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

export function AppVersion() {
  const studio = useStudio();
  return (
    <>
      <PageHeader
        title="App version"
        description="Stop old versions of the app from opening. Anyone on an older version sees a full-screen message asking them to update, and can't use the app until they do."
      />
      <div role="note" className="flex gap-3 rounded-xl bg-[#C8202F] p-4 text-white sm:items-center sm:px-5">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 sm:mt-0" />
        <p className="text-sm leading-relaxed">
          <span className="font-semibold">Do not touch this page if you are not a developer.</span>{' '}
          A wrong version here stops everyone from opening the app.
        </p>
      </div>
      <div className="grid gap-6">
        {studio.appVersions.map((requirement) => (
          <PlatformForm
            key={`${requirement.platform}-${requirement.updatedAt ?? 'new'}`}
            requirement={requirement}
          />
        ))}
      </div>
    </>
  );
}

function PlatformForm({ requirement }: { requirement: AppVersionRequirement }) {
  const studio = useStudio();
  const platform = PLATFORMS[requirement.platform];
  const [minimumVersion, setMinimumVersion] = useState(requirement.minimumVersion ?? '');
  const [storeUrl, setStoreUrl] = useState(requirement.storeUrl ?? '');
  const [message, setMessage] = useState(requirement.message ?? '');

  const version = minimumVersion.trim();
  const link = storeUrl.trim();
  const versionError = version && !VERSION_PATTERN.test(version) ? 'Use three numbers, like 1.2.0.' : '';
  const linkError =
    link && !link.startsWith('https://')
      ? 'Paste the full store link, starting with https://'
      : version && !link
        ? `Add the ${platform.store} link so people can update.`
        : '';
  const changed =
    version !== (requirement.minimumVersion ?? '') ||
    link !== (requirement.storeUrl ?? '') ||
    message.trim() !== (requirement.message ?? '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (versionError || linkError) return;
    const current = requirement.minimumVersion;
    const raising = version && (!current || compareVersions(version, current) > 0);
    if (
      raising &&
      !(await studio.confirm({
        title: `Require version ${version} on ${platform.name}?`,
        description: `Anyone with an older version is blocked the next time they open the app, until they update from the ${platform.store}.`,
        confirmLabel: 'Require update',
      }))
    ) {
      return;
    }
    await studio.saveAppVersion(requirement.platform, { minimumVersion: version, storeUrl: link, message: message.trim() });
  };

  return (
    <Card className="grid gap-8 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <form onSubmit={submit} className="grid content-start gap-5" noValidate>
        <div>
          <h3 className="font-semibold">{platform.name}</h3>
          <p className="text-sm text-muted-foreground">
            {requirement.minimumVersion
              ? `Versions older than ${requirement.minimumVersion} must update.`
              : 'Off. Every version can open the app.'}
            {requirement.updatedAt && ` Changed ${formatDate(requirement.updatedAt, true)}.`}
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${requirement.platform}-version`}>Minimum version</Label>
          <Input
            id={`${requirement.platform}-version`}
            value={minimumVersion}
            onChange={(event) => setMinimumVersion(event.target.value)}
            placeholder="1.2.0"
            inputMode="decimal"
            autoComplete="off"
            className="max-w-40"
            aria-invalid={Boolean(versionError)}
            aria-describedby={`${requirement.platform}-version-help`}
          />
          <p id={`${requirement.platform}-version-help`} className={versionError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
            {versionError || 'The version shown in the store listing. Leave empty to let every version in.'}
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${requirement.platform}-store`}>{platform.store} link</Label>
          <Input
            id={`${requirement.platform}-store`}
            value={storeUrl}
            onChange={(event) => setStoreUrl(event.target.value)}
            placeholder={platform.example}
            inputMode="url"
            autoComplete="off"
            aria-invalid={Boolean(linkError)}
            aria-describedby={`${requirement.platform}-store-help`}
          />
          <p id={`${requirement.platform}-store-help`} className={linkError ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
            {linkError || 'Where the Update button takes people.'}
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`${requirement.platform}-message`}>Message (optional)</Label>
          <Textarea
            id={`${requirement.platform}-message`}
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, MESSAGE_LIMIT))}
            placeholder="Update Next Level Devotional to keep reading. Your journeys and progress are saved."
            rows={3}
          />
          <p className="text-right text-xs tabular-nums text-muted-foreground">
            {message.length} / {MESSAGE_LIMIT}
          </p>
        </div>

        <div>
          <Button type="submit" variant="brand" disabled={!changed || studio.busy || Boolean(versionError || linkError)}>
            Save {platform.name}
          </Button>
        </div>
      </form>

      <Preview message={message.trim()} version={version} />
    </Card>
  );
}

/** A small copy of the app's "update required" screen, as people will see it. */
function Preview({ message, version }: { message: string; version: string }) {
  return (
    <figure className="mx-auto w-full max-w-[200px] lg:max-w-[260px]">
      <div
        aria-hidden="true"
        className="flex aspect-[390/844] flex-col rounded-[28px] bg-[#0B1F3B] px-5 pb-6 pt-12 text-[#F8F5ED] ring-4 ring-black/5"
      >
        <p className="text-[17px] font-semibold leading-snug">Behold, I make all things new.</p>
        <p className="mt-2 text-[11px] font-medium text-[#D4AF6B]">Revelation 21:5</p>
        <span className="mt-3 h-[2px] w-14 rounded bg-[#EF2D3D]" />
        <div className="flex-1" />
        <p className="font-display text-[15px] font-extrabold leading-tight">The app has something new for you</p>
        <p className="mt-2 line-clamp-5 text-[11px] leading-relaxed text-[#A9B7C9]">
          {message || 'Update Next Level Devotional to keep reading. Your journeys and progress are saved.'}
        </p>
        <span className="mt-4 grid h-9 place-items-center rounded-full bg-[#F8F5ED] text-[12px] font-bold text-[#0B1F3B]">Update the app</span>
        <p className="mt-2 text-center text-[10px] text-[#A9B7C9]">{VERSION_PATTERN.test(version) ? `Needs version ${version}.` : 'Needs the newest version.'}</p>
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted-foreground">What people on an older version see</figcaption>
    </figure>
  );
}
