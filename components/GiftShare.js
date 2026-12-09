'use client';
import { Ico } from './Icons';
import { Switch } from './UI';
import { StateLabel } from './Claims';
import { Counter } from './Pots';

/** Stato di un regalo, anche quando si divide tra più persone. */
export function GiftStatus({ claim, share }) {
  if (!claim && share.length) return <span className="state reserved">Cercasi una mano</span>;
  return <StateLabel claim={claim} />;
}

/**
 * Pulsanti di un regalo nella lista di un altro:
 * lo prendo io · l'ho già comprato · chiedo una mano (spesa divisa).
 * `canShare` è vero solo con la migrazione 003.
 */
export default function GiftActions({ item, claim, share, canShare, claims, pot, onReserve, onBought, onShare, onInvite, onAnonymous, onCancel }) {
  const busy = claims.busyId === item.id || pot.busy;
  const mine = share.find((p) => p.mine);
  const shared = share.length > 0;
  const organizer = !!claim?.mine;
  const btn = (label, onClick, kind = 'ghost', icon = null) => (
    <button type="button" className={`btn ${kind} claim-btn`} disabled={busy} onClick={onClick}>{icon}{label}</button>
  );
  // chi compra: sempre una sola persona, quella che ha prenotato il regalo
  const buyer = !claim ? 'Ancora nessuno lo compra: chi vuole può scrivere “Lo compro io”'
    : claim.mine ? 'Lo compri tu'
    : claim.claimer_name ? `Lo compra ${claim.claimer_name}` : 'Lo compra qualcuno in famiglia (anonimo)';
  return (
    <>
      {shared && <div className="share-box"><b>Spesa divisa</b><p className="small buyer-line">{buyer}</p><Counter goal={item.price_chf} list={share} label="Spesa divisa" /></div>}

      {!claim && !shared && (
        <>
          {btn('Lo prendo io', () => onReserve(item), 'primary')}
          {btn('L’ho già comprato', () => onBought(item))}
          {canShare && btn('Chiedo una mano', () => onShare({ item, share, start: true }))}
          {canShare && onInvite && btn('Chiedo una mano a…', () => onInvite(item))}
        </>
      )}

      {shared && (mine
        ? <>
            {btn('Cambia la mia parte', () => onShare({ item, share, mine, anonymous: claim?.mine && claim.anonymous }))}
            {/* chi organizza può smettere di chiedere aiuto finché c’è solo la sua parte */}
            {(!organizer || share.length === 1) && btn(organizer ? 'Non mi serve più una mano' : 'Togli la mia parte', () => { if (confirm('Togliere la tua parte?')) pot.remove(item.id); })}
          </>
        : btn('Partecipo anch’io', () => onShare({ item, share, anonymous: claim?.mine && claim.anonymous }), claim ? 'primary' : 'ghost'))}
      {shared && !claim && btn('Lo compro io', () => onReserve(item), 'primary')}

      {organizer && (
        <>
          {claim.status === 'reserved'
            ? btn(' L’ho comprato', () => claims.act(item, 'purchase'), 'green', <Ico.check width={20} height={20} />)
            : btn('Segna “non ancora”', () => claims.act(item, 'unpurchase'))}
          {canShare && !shared && claim.status === 'reserved' && btn('Chiedo una mano', () => onShare({ item, share, start: true, anonymous: claim.anonymous }))}
          {btn('Annulla prenotazione', () => onCancel(item, mine))}
          {claims.anonReady && (
            <label className="anon-row"><span>In anonimo</span>
              <Switch checked={claim.anonymous} disabled={busy} onChange={(v) => onAnonymous(item, v, mine)} label={`Prenotazione anonima: ${item.title}`} />
            </label>
          )}
        </>
      )}
    </>
  );
}
