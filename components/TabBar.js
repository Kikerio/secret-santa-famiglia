'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Ico } from './Icons';

// Ordine: Profilo · Regali · Home (al centro, più grande) · Famiglia · Chi è per te
const TABS = [
  { href: '/desideri', label: 'Profilo', icon: 'user' },
  { href: '/regali', label: 'Regali', icon: 'shirt' },
  { href: '/home', label: 'Home', icon: 'home', center: true },
  { href: '/famiglia', label: 'Famiglia', icon: 'family' },
  { href: '/profilo#rel-h', label: 'Relazioni', icon: 'heart' },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Navigazione principale">
      {TABS.map((t) => {
        // senza l'ancora (#...), così anche "Relazioni" si evidenzia
        const base = t.href.split('#')[0];
        const active = path === base || path.startsWith(base + '/');
        const I = Ico[t.icon];
        return (
          <Link key={t.href} href={t.href} className={`tab${t.center ? ' tab-home' : ''}`} aria-current={active ? 'page' : undefined}>
            <I strokeWidth={active ? 2.2 : 1.8} />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
