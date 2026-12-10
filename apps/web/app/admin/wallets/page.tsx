import { notFound, redirect } from 'next/navigation';
import { translator } from '../../account/language';
import { interfaceLanguage } from '../../interface-language';
import { giftApi } from '../../data';
import { sessionHeaders } from '../../session';
import { AdminShell } from '../admin-shell';

type WalletRow = { userId: string; balanceToman: string; user: { id: string; displayName: string; email: string | null } };
type WalletPage = { items: WalletRow[]; hasMore: boolean };

async function adminRead<T>(path: string, headers: HeadersInit): Promise<T | null> {
  const response = await giftApi(path, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 403) notFound();
  return response?.ok ? await response.json() as T : null;
}

function formatNumber(value: string) {
  return new Intl.NumberFormat('fa-IR').format(Number(value));
}

export default async function AdminWallets({ searchParams }: { searchParams: Promise<{ page?: string; result?: string }> }) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const locale = await interfaceLanguage(headers);
  const t = translator(locale);
  const query = await searchParams;
  const page = /^[1-9]\d{0,5}$/.test(query.page ?? '') ? Number(query.page) : 1;

  const data = await adminRead<WalletPage>(`admin/wallets?page=${page}`, headers);

  return (
    <AdminShell locale={locale} current="wallets" title={t('مدیریت کیف پول‌ها', 'Wallets management')}>
      {query.result === 'saved' && <p role="status" className="alert">{t('عملیات با موفقیت انجام شد.', 'Operation completed successfully.')}</p>}
      <section className="admin-section">
        <h2>{t('کیف پول‌های کاربران', 'User wallets')}</h2>
        {!data ? <p role="alert" className="alert">{t('دریافت کیف پول‌ها ممکن نیست.', 'Could not load wallets.')}</p>
          : !data.items.length ? <p>{t('کیف پولی در این صفحه نیست.', 'No wallets on this page.')}</p>
          : <ul className="admin-list">{data.items.map(wallet => <li key={wallet.userId}>
            <h3>{wallet.user.displayName}</h3>
            <p><bdi>{wallet.user.email}</bdi> · {t('موجودی', 'Balance')}: <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatNumber(wallet.balanceToman)}</span> {t('تومان', 'Toman')}</p>
            <form action={async () => { return redirect('/admin/wallets/' + wallet.userId); }} method="GET">
              <button className="primary">{t('جزئیات بیشتر', 'View details')}</button>
            </form>
          </li>)}</ul>}
        {(page > 1 || data?.hasMore) && <nav className="admin-pagination" aria-label={t('صفحه‌بندی', 'Pagination')}>
          {page > 1 && <a href={`/admin?tab=wallets&page=${page - 1}`}>{t('صفحهٔ قبل', 'Previous page')}</a>}
          {data?.hasMore && <a href={`/admin?tab=wallets&page=${page + 1}`}>{t('صفحهٔ بعد', 'Next page')}</a>}
        </nav>}
      </section>
    </AdminShell>
  );
}
