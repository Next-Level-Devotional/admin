import Image from 'next/image';
import Link from 'next/link';

export default function NotFound() {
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
        <h1>Page not found</h1>
        <p className="muted">
          That page does not exist or may have moved.
        </p>
        <nav className="policy-nav">
          <Link className="button primary" href="/">
            Admin sign in
          </Link>
          <Link className="button secondary" href="/privacy">
            Privacy policy
          </Link>
        </nav>
      </section>
    </main>
  );
}
