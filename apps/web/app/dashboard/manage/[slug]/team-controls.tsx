import { redirect } from 'next/navigation';
import { giftApi } from '../../../data';
import { sessionHeaders } from '../../../session';

type CoAdmin = { id: string; displayName: string; email: string | null };

export async function TeamControls({ slug, status, result }: { slug: string; status: string; result?: string }) {
  const encoded = encodeURIComponent(slug);
  const endpoint = `owner/celebrations/${encoded}`;
  const manage = `/dashboard/manage/${encoded}`;
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const response = await giftApi(`${endpoint}/team`, { headers }).catch(() => null);
  if (response?.status === 401) redirect('/login');
  if (response?.status === 404) return null;
  const team: CoAdmin[] | null = response?.ok ? (await response.json().catch(() => null))?.coAdmins ?? null : null;
  const closed = status === 'CLOSED';

  async function add(data: FormData) {
    'use server';
    const result = await change(`${endpoint}/team`, { email: data.get('email') });
    redirect(`${manage}?result=${result?.ok ? 'team-added' : 'team-add-error'}#team`);
  }

  async function remove(data: FormData) {
    'use server';
    const result = await change(`${endpoint}/team/remove`, { userId: data.get('userId') });
    redirect(`${manage}?result=${result?.ok ? 'team-removed' : 'team-error'}#team`);
  }

  async function clone() {
    'use server';
    const result = await change(`${endpoint}/clone`);
    const saved = result?.ok ? await result.json().catch(() => null) : null;
    if (typeof saved?.slug === 'string') redirect(`/dashboard/manage/${encodeURIComponent(saved.slug)}?result=cloned`);
    redirect(`${manage}?result=clone-error#card-actions`);
  }

  async function archive(data: FormData) {
    'use server';
    const result = await change(`${endpoint}/archive`, { confirmed: data.get('confirm') === 'yes' });
    redirect(`${manage}?result=${result?.ok ? 'archived' : 'archive-error'}#card-actions`);
  }

  return <>
    <section id="team" aria-labelledby="team-title">
      <h2 id="team-title">هم‌مدیران</h2>
      {result === 'team-added' && <p role="status">دسترسی هم‌مدیری ثبت شد.</p>}
      {result === 'team-removed' && <p role="status">دسترسی هم‌مدیری حذف شد.</p>}
      {result === 'team-add-error' && <p role="alert">افزودن هم‌مدیر انجام نشد. ایمیل یک حساب تأییدشدهٔ دیگر را بررسی کنید.</p>}
      {result === 'team-error' && <p role="alert">تغییر دسترسی انجام نشد. دوباره تلاش کنید.</p>}
      {team === null ? <p role="status">فهرست هم‌مدیران موقتاً در دسترس نیست.</p> : team.length ? (
        <ul className="dashboard-list">{team.map(member => <li key={member.id}>
          <strong>{member.displayName}</strong>{member.email && <p><bdi>{member.email}</bdi></p>}
          {!closed && <form action={remove}>
            <input name="userId" value={member.id} type="hidden" />
            <button className="button button-small" aria-label={`حذف دسترسی ${member.displayName}`}>حذف دسترسی</button>
          </form>}
        </li>)}</ul>
      ) : <p>هنوز هم‌مدیری اضافه نشده است.</p>}
      {!closed && <form className="dashboard-form" action={add}>
        <label>ایمیل حساب تأییدشدهٔ هم‌مدیر<input name="email" type="email" dir="ltr" maxLength={254} required /></label>
        <button className="button button-small">افزودن هم‌مدیر</button>
      </form>}
    </section>
    <section id="card-actions" aria-labelledby="card-actions-title">
      <h2 id="card-actions-title">کپی و بایگانی جشن</h2>
      {result === 'cloned' && <p role="status">کپی خصوصی جشن به‌صورت پیش‌نویس ایجاد شد.</p>}
      {result === 'archived' && <p role="status">جشن بایگانی شد.</p>}
      {result === 'clone-error' && <p role="alert">کپی جشن ایجاد نشد.</p>}
      {result === 'archive-error' && <p role="alert">بایگانی انجام نشد. وضعیت ارسال و تأیید را بررسی کنید.</p>}
      <form className="dashboard-form" action={clone}>
        <p>طرح و تنظیمات جشن در یک پیش‌نویس خصوصی تازه کپی می‌شوند.</p>
        <button className="button button-small">ساخت کپی خصوصی</button>
      </form>
      {!closed && <details>
        <summary>بایگانی جشن</summary>
        <form className="dashboard-form" action={archive}>
          <p>صفحهٔ جشن بسته می‌شود و دسترسی هم‌مدیران پایان می‌یابد. سوابق جشن در حساب شما می‌ماند.</p>
          <label><input type="checkbox" name="confirm" value="yes" required /> بایگانی این جشن را تأیید می‌کنم.</label>
          <button className="button button-small">تأیید بایگانی</button>
        </form>
      </details>}
    </section>
  </>;
}

async function change(endpoint: string, body?: Record<string, unknown>) {
  const headers = await sessionHeaders();
  if (!headers) redirect('/login');
  const result = await giftApi(endpoint, {
    method: 'POST',
    headers: body ? { ...headers, 'content-type': 'application/json' } : headers,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (result?.status === 401) redirect('/login');
  return result;
}
