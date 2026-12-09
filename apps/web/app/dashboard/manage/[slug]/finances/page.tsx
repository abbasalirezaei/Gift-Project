import Link from 'next/link';
import { formatGiftAmount } from '../../../../create/quote';
import { localDate, ManagementPage, managementRead } from '../management-page';
import styles from './finances.module.css';

type Finances = {
  title: string;
  currency: string;
  goal: string | null;
  gross: string;
  refunded: string;
  net: string;
  pending: string;
  canRequestRefund: boolean;
  items: {
    id: string;
    paymentId: string;
    refundable: boolean;
    type: 'CAPTURE' | 'REFUND';
    amount: string;
    currency: string;
    createdAt: string;
  }[];
  nextCursor: string | null;
};

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const ledgerTypes = { CAPTURE: 'دریافت', REFUND: 'بازپرداخت' };

export const metadata = { title: 'خلاصهٔ مالی | هم‌هدیه', robots: { index: false } };

export default async function FinancesPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ after?: string | string[] }>;
}) {
  const [{ slug }, { after }] = await Promise.all([params, searchParams]);
  const cursor = typeof after === 'string' && uuid.test(after) ? after : undefined;
  const path = `/dashboard/manage/${encodeURIComponent(slug)}/finances`;
  const query = cursor ? `?after=${encodeURIComponent(cursor)}` : '';
  const finances = await managementRead<Finances>(slug, `finances${query}`);

  return <ManagementPage current="finances" slug={slug} title="خلاصهٔ مالی">
    <nav className="manage-links" aria-label="بخش‌های مالی"><Link href={`${path}/refunds`}>بازپرداخت‌ها</Link></nav>
    {!finances ? <p role="alert">دریافت اطلاعات مالی ممکن نشد. <Link href={path}>بازگشت به ابتدای فهرست</Link></p> : <>
      <p className={styles.celebration} dir="auto">{finances.title}</p>
      <dl className={styles.summary} aria-label="مبالغ مشارکت">
        <div className={styles.net}>
          <dt>دریافتی خالص</dt>
          <dd><bdi>{formatGiftAmount(finances.net, finances.currency)}</bdi></dd>
        </div>
        <div>
          <dt>دریافتی کل</dt>
          <dd><bdi>{formatGiftAmount(finances.gross, finances.currency)}</bdi></dd>
        </div>
        <div>
          <dt>بازپرداخت</dt>
          <dd><bdi>{formatGiftAmount(finances.refunded, finances.currency)}</bdi></dd>
        </div>
        <div>
          <dt>در انتظار پرداخت</dt>
          <dd><bdi>{formatGiftAmount(finances.pending, finances.currency)}</bdi></dd>
        </div>
        <div>
          <dt>هدف جمع‌آوری</dt>
          <dd>{finances.goal === null ? 'تعیین نشده' : <bdi>{formatGiftAmount(finances.goal, finances.currency)}</bdi>}</dd>
        </div>
      </dl>
      <section className={`manage-section ${styles.ledger}`} aria-labelledby="gift-ledger-title">
        <h2 id="gift-ledger-title">دفتر تراکنش‌ها</h2>
        {finances.items.length ? <table>
          <thead>
            <tr><th scope="col">نوع تراکنش</th><th scope="col">مبلغ</th><th scope="col">زمان</th></tr>
          </thead>
          <tbody>
            {finances.items.map(item => <tr key={item.id}>
              <th scope="row">{ledgerTypes[item.type]}</th>
              <td className={styles.amount} data-type={item.type}><bdi>{formatGiftAmount(item.amount, item.currency)}</bdi></td>
              <td className={styles.date}>
                <time dateTime={item.createdAt}>{localDate.format(new Date(item.createdAt))}</time>
                {finances.canRequestRefund && item.refundable && <Link className={styles.refundLink}
                  href={`${path}/refunds?payment=${encodeURIComponent(item.paymentId)}`}>درخواست بازپرداخت</Link>}
              </td>
            </tr>)}
          </tbody>
        </table> : <p>در این صفحه تراکنشی برای نمایش وجود ندارد.</p>}
        {(cursor || finances.nextCursor) && <nav className={`manage-links ${styles.pagination}`} aria-label="صفحه‌های دفتر تراکنش‌ها">
          {cursor && <Link href={path}>صفحهٔ اول</Link>}
          {finances.nextCursor && <Link href={`${path}?after=${encodeURIComponent(finances.nextCursor)}`}>تراکنش‌های بعدی</Link>}
        </nav>}
      </section>
    </>}
  </ManagementPage>;
}
