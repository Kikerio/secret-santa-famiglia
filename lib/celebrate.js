'use client';
export async function celebrate() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const confetti = (await import('canvas-confetti')).default;
  const colors = ['#D1132F', '#0F7B52', '#FFFFFF', '#C7C7CC'];
  confetti({ particleCount: 90, spread: 75, startVelocity: 40, origin: { y: 0.55 }, colors });
}
