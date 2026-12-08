'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Brand, Button } from '../components';
import styles from './receive.module.css';

const dateFormat = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Tehran' });
const numberFormat = new Intl.NumberFormat('fa-IR', { minimumIntegerDigits: 2, useGrouping: false });
const clockUnits = [
  { label: 'روز', size: 86400 },
  { label: 'ساعت', size: 3600 },
  { label: 'دقیقه', size: 60 },
  { label: 'ثانیه', size: 1 },
];

export function RetryReceive() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    {pending ? 'در حال بررسی…' : 'تلاش دوباره'}
  </Button>;
}

export function ReceiveEnvelope({ scheduledFor, serverTime, ready, children }: {
  scheduledFor: number;
  serverTime: number;
  ready: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [clock, setClock] = useState({ serverTime, elapsed: 0 });
  const [opened, setOpened] = useState(false);
  const revealHeading = useRef<HTMLHeadingElement>(null);
  const milliseconds = scheduledFor - serverTime - (clock.serverTime === serverTime ? clock.elapsed : 0);
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));

  useEffect(() => {
    if (ready) return;
    const startedAt = performance.now();
    let remaining = scheduledFor - serverTime;
    let nextCheck = remaining > 0 ? Math.min(remaining, 30000) : 3000;
    const tick = window.setInterval(() => {
      const elapsedNow = performance.now() - startedAt;
      remaining = scheduledFor - serverTime - elapsedNow;
      setClock({ serverTime, elapsed: elapsedNow });
      if (elapsedNow >= nextCheck && document.visibilityState === 'visible') {
        nextCheck = elapsedNow + (remaining > 0 ? Math.min(remaining, 30000) : 3000);
        router.refresh();
      }
    }, 250);
    return () => window.clearInterval(tick);
  }, [router, ready, scheduledFor, serverTime]);

  useEffect(() => {
    if (opened) revealHeading.current?.focus({ preventScroll: true });
  }, [opened]);

  let rest = seconds;
  const countdown = clockUnits.map(unit => {
    const value = Math.floor(rest / unit.size);
    rest %= unit.size;
    return { label: unit.label, value };
  });

  return (
    <main className={styles.page}>
      <div className={styles.stationery} data-open={opened}>
        <div className={styles.story}>
          <Brand />
          <div className={styles.copy}>
            <h1>هدیه‌ای برای شما</h1>
            {ready ? opened ? (
              <h2 tabIndex={-1} ref={revealHeading} className={styles.revealHeading}>هدیه آماده است</h2>
            ) : (
              <Button type="button" onClick={() => setOpened(true)}>باز کردن پاکت</Button>
            ) : (
              <section aria-label="زمان باقی‌مانده تا تحویل">
                <p className={styles.date}>زمان تحویل <time dateTime={new Date(scheduledFor).toISOString()}>
                  {dateFormat.format(scheduledFor)}
                </time></p>
                <dl className={styles.countdown} role="timer">
                  {countdown.map(({ value, label }) => <div key={label}>
                    <dt>{label}</dt><dd>{numberFormat.format(value)}</dd>
                  </div>)}
                </dl>
                {seconds === 0 && <p role="status" className={styles.waiting}>در حال بررسی وضعیت تحویل…</p>}
              </section>
            )}
          </div>
        </div>
        <div className={styles.art} aria-hidden="true">
          <div className={styles.envelope}>
            <div className={styles.flap} />
            <div className={styles.letter}><span>✦</span></div>
            <div className={styles.pocket} />
            <div className={styles.seal}>ه</div>
          </div>
        </div>
      </div>
      {ready && opened && children}
    </main>
  );
}
