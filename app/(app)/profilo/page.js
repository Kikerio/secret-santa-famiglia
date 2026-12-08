'use client';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import RelationsEditor from '@/components/RelationsEditor';
import { Ico } from '@/components/Icons';

export default function ChiEPerTe() {
  const { profile } = useAuth();
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>Chi è per te?</h1><p className="sub">Partner, figli, genitori e altre relazioni</p></div>
        <Link href="/impostazioni" className="btn ghost icon" aria-label="Impostazioni"><Ico.more width={22} height={22} /></Link>
      </div>
      <section className="stack" aria-labelledby="rel-h">
        <h2 id="rel-h" className="sr-only">Relazioni</h2>
        <RelationsEditor />
      </section>
      <p className="tiny center">{profile.display_name}</p>
    </div>
  );
}
