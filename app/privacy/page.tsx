import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — NXT LEVEL',
  description: 'How NXT LEVEL collects, uses and deletes your data.',
};

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();

export default function PrivacyPage() {
  return (
    <main className="policy-shell">
      <article className="policy-card">
        <Image
          className="brand-mark"
          src="/brand/nld-icon-mark.svg"
          alt="NXT LEVEL"
          width={46}
          height={46}
          priority
        />
        <p className="eyebrow">NEXT LEVEL DEVOTIONAL</p>
        <h1>Privacy Policy</h1>
        <p className="muted">Effective 29 November 2026</p>
        <p className="policy-note">
          NXT LEVEL is a devotional app with private member profiles, moderated
          community discussions, optional buddy connections and subscriptions.
          This policy explains what we store, why we store it and how to delete it.
        </p>

        <h2>Information we collect</h2>
        <ul>
          <li>Account details: email address, password hash and verification status.</li>
          <li>
            Profile details: display name, first and last name, country, phone number,
            date of birth, avatar image, timezone and locale.
          </li>
          <li>
            Community activity: questions, answers, reflections, reports and
            moderation actions.
          </li>
          <li>
            Buddy activity: preferences, requests, connections and messages. Your buddy
            messages are private until a connection is accepted.
          </li>
          <li>
            Subscription and purchase records from Google Play or the Apple App Store,
            including purchase tokens and entitlement history.
          </li>
          <li>
            Device and notification details: push tokens, app version and queued
            notifications.
          </li>
          <li>Session records, including hashed refresh tokens and sign-in times.</li>
        </ul>

        <h2>How we use it</h2>
        <p>
          We use this information to sign you in, personalise your profile and devotional
          experience, publish and moderate community content, operate buddy connections,
          deliver purchase entitlements, send important notifications and keep the app
          secure. We do not sell your personal information.
        </p>

        <h2>Who we share it with</h2>
        <p>
          We use service providers to operate the app: Cloudinary for profile images,
          an SMTP email provider for verification and account emails, Google Play and
          the Apple App Store for subscriptions, and Firebase Cloud Messaging or Apple
          Push Notification service for device notifications. Our database and API are
          hosted by our infrastructure provider. These providers may process data only
          to deliver their services to us.
        </p>

        <h2>How long we keep it</h2>
        <p>
          Your account data stays active while your account is open. When you delete
          your account, we immediately mark it deleted, scrub your profile and contact
          details, remove your community posts and messages, delete device tokens and
          pending notifications, and revoke every session. Purchase and entitlement
          records may be retained where required for billing, tax or fraud-prevention
          purposes; they are no longer linked to a usable profile.
        </p>

        <h2>Your choices</h2>
        <p>
          You can update your profile in the app, manage or revoke device sessions in
          Settings, and turn off notifications in your device settings. You can delete
          your account in the app from Profile → Delete account, or using the web form
          linked below. Deletion takes effect immediately and cannot be undone.
        </p>

        <h2>Children</h2>
        <p>
          NXT LEVEL is not directed at children under 13. We do not knowingly collect
          personal information from children under 13. Parental guidance is advised for
          younger users of community features.
        </p>

        <h2>Security</h2>
        <p>
          Passwords are stored using Argon2id hashes, refresh tokens are stored as
          hashes, administrator authenticator secrets are encrypted, and data in transit
          uses HTTPS in production. No system is completely secure, so please protect
          your device and password.
        </p>

        <h2>Contact us</h2>
        <p>
          {supportEmail ? (
            <>
              For privacy questions or data requests, email{' '}
              <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.
            </>
          ) : (
            'For privacy questions or data requests, use the support email listed in our Google Play store listing.'
          )}
        </p>

        <h2>Changes to this policy</h2>
        <p>
          We may update this policy as the app grows. The effective date above will
          change when we do.
        </p>

        <nav className="policy-nav">
          <Link className="button secondary" href="/">
            Admin sign in
          </Link>
          <Link className="button primary" href="/delete-account">
            Delete my account
          </Link>
        </nav>
      </article>
    </main>
  );
}
