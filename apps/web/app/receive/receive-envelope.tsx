'use client';

import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';

import { useEffect, useRef, useState, useTransition } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Brand, Button } from '../components';
import styles from './receive.module.css';

const clockUnits = [
  { label: 'روز', english: 'Days', size: 86400 },
  { label: 'ساعت', english: 'Hours', size: 3600 },
  { label: 'دقیقه', english: 'Minutes', size: 60 },
  { label: 'ثانیه', english: 'Seconds', size: 1 },
];

export function RetryReceive() {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    {pending ? t("در حال بررسی…", "Checking…") : t("تلاش دوباره", "Try again")}
  </Button>;
}

export function ReceiveEnvelope({ scheduledFor, serverTime, ready, children }: {
  scheduledFor: number;
  serverTime: number;
  ready: boolean;
  children?: ReactNode;
}) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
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

  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Tehran' });
  const numberFormat = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  let rest = seconds;
  const countdown = clockUnits.map(unit => {
    const value = Math.floor(rest / unit.size);
    rest %= unit.size;
    return { label: t(unit.label, unit.english), value };
  });

  return (
    <main className={styles.page} lang={locale} dir={locale === 'en-US' ? 'ltr' : 'rtl'}>
      <div className={styles.stationery} data-open={opened}>
        <div className={styles.story}>
          <Brand />
          <div className={styles.copy}>
            <h1> {t("هدیه‌ای برای شما", "A gift for you")} </h1>
            {ready ? opened ? (
              <div>
                <h2 tabIndex={-1} ref={revealHeading} className={styles.revealHeading}> {t("هدیه آماده است", "Your gift is ready")} </h2>
                <a className="text-link" href="#gift-content">{t('دیدن کارت و خاطره‌ها', 'View your card and memories')}</a>
              </div>
            ) : (
              <Button type="button" onClick={() => setOpened(true)}> {t("باز کردن پاکت", "Open envelope")} </Button>
            ) : (
              <section aria-label={t("زمان باقی‌مانده تا تحویل", "Time until delivery")}>
                <p className={styles.date}> {t("زمان تحویل", "Delivery time")} <time dateTime={new Date(scheduledFor).toISOString()}>
                  {dateFormat.format(scheduledFor)}
                </time></p>
                <dl className={styles.countdown} role="timer">
                  {countdown.map(({ value, label }) => <div key={label}>
                    <dt>{label}</dt><dd>{numberFormat.format(value)}</dd>
                  </div>)}
                </dl>
                {seconds === 0 && <p role="status" className={styles.waiting}> {t("در حال بررسی وضعیت تحویل…", "Checking delivery status…")} </p>}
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
      {ready && opened && <div id="gift-content" tabIndex={-1} className={styles.giftContent}>{children}</div>}
    </main>
  );
}
