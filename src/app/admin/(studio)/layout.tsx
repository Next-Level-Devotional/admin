import { StudioApp } from '@/features/studio/studio-app';

/** Every studio section shares one studio, so its data stays loaded between pages. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return <StudioApp>{children}</StudioApp>;
}
