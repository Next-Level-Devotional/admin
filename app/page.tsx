import { devotionalPlan } from '@nld/contracts';

export default function HomePage() {
  return (
    <main style={{ padding: 32, maxWidth: 960, margin: '0 auto' }}>
      <h1 style={{ fontSize: 32, marginBottom: 16 }}>Next Level Devotional Admin</h1>
      <p style={{ fontSize: 18, color: '#475569', marginBottom: 32 }}>
        This is the starter admin dashboard for the NLD platform.
      </p>

      <div style={{ display: 'grid', gap: 16 }}>
        {devotionalPlan.map((item) => (
          <div key={item.day} style={{ padding: 20, border: '1px solid #e2e8f0', borderRadius: 12 }}>
            <strong>Day {item.day}:</strong> {item.title}
          </div>
        ))}
      </div>
    </main>
  );
}
