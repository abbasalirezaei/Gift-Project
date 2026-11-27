import Link from 'next/link';
import { hasActiveSession } from './session';
import { giftApi, type Celebration } from './data';
import { ArrowIcon, OccasionIcon, occasionLabels } from './components';
import { HomeHeader } from './homepage';
import { CelebrationCard, cardThemes } from './celebrations/card';

export const dynamic = 'force-dynamic';

async function listCelebrations(): Promise<Celebration[] | null> {
  try {
    const response = await giftApi('celebrations');
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

const occasions = [
  ['BIRTHDAY', 'تولد'], ['WEDDING', 'عروسی'], ['ANNIVERSARY', 'سالگرد'],
  ['GRADUATION', 'فارغ‌التحصیلی'], ['OTHER', 'مناسبت‌های دیگر'],
] as const;

const faNumber = (value: number) => new Intl.NumberFormat('fa-IR').format(value);

export default async function Home() {
  const [celebrations, signedIn] = await Promise.all([listCelebrations(), hasActiveSession()]);
  const accountHref = signedIn ? '/dashboard' : '/create';
  const accountLabel = signedIn ? 'داشبورد' : 'ساخت کارت';

  return <div className="site-shell home-minimal">
    <HomeHeader accountHref={accountHref} accountLabel={accountLabel} />
    <main>
      <section className="home-intro container" aria-labelledby="hero-title">
        <div className="home-intro-copy">
          <p className="home-kicker">هم‌هدیه · کارت تبریک گروهی</p>
          <h1 id="hero-title">یک کارت، از طرف همه</h1>
          <p className="home-lead">دوستانتان را دعوت کنید تا برای یک نفر، پیام‌ها و خاطره‌هایشان را در یک کارت جمع کنند.</p>
          <Link className="home-primary" href="/create">ساخت کارت<ArrowIcon /></Link>
        </div>
        <figure className="home-preview">
          <CelebrationCard theme="HAFT_RANG" title="تولدت مبارک" beneficiary="نیلوفر" description="با مهر، از طرف دوستانت" />
          <figcaption>یک نمونه از کارت‌های آماده</figcaption>
        </figure>
      </section>

      <section className="home-section container" id="occasions" aria-labelledby="occasion-title">
        <div className="home-section-heading">
          <h2 id="occasion-title">برای چه مناسبتی؟</h2>
          <Link href="/cards">دیدن همهٔ مناسبت‌ها <ArrowIcon /></Link>
        </div>
        <ul className="home-occasion-list">
          {occasions.map(([type, label]) => <li key={type}>
            <Link href={`/cards?occasion=${type.toLowerCase()}`}><OccasionIcon type={type} /><span>{label}</span><span aria-hidden="true">←</span></Link>
          </li>)}
        </ul>
      </section>

      <section className="home-how" id="how" aria-labelledby="how-title">
        <div className="container">
          <div className="home-section-heading"><h2 id="how-title">ساده و جمعی</h2></div>
          <ol className="home-steps">
            <li><span>۰۱</span><div><h3>کارت را بسازید</h3><p>عنوان، مناسبت و طرح را انتخاب کنید.</p></div></li>
            <li><span>۰۲</span><div><h3>پیوند را بفرستید</h3><p>دوستان را دعوت کنید تا به کارت دسترسی داشته باشند.</p></div></li>
            <li><span>۰۳</span><div><h3>پیام‌ها را جمع کنید</h3><p>همه می‌توانند برای صاحب جشن یادداشتی بنویسند.</p></div></li>
          </ol>
        </div>
      </section>

      <section className="home-section container" id="cards" aria-labelledby="cards-title">
        <div className="home-section-heading">
          <h2 id="cards-title">طرح‌های کارت</h2>
          <Link href="/cards">همهٔ طرح‌ها <ArrowIcon /></Link>
        </div>
        <div className="home-themes">
          {cardThemes.map(([theme, label]) => <Link key={theme} href={`/create?theme=${theme}`}>
            <CelebrationCard theme={theme} title={label} />
            <span>{label}<span aria-hidden="true"> ←</span></span>
          </Link>)}
        </div>
      </section>

      <section className="home-section home-public" id="celebrations" aria-labelledby="celebrations-title">
        <div className="container">
          <div className="home-section-heading">
            <h2 id="celebrations-title">جشن‌های عمومی</h2>
            <Link href="/create">ساخت جشن <ArrowIcon /></Link>
          </div>
          {celebrations === null ? <p className="home-state" role="status">فهرست جشن‌های عمومی فعلاً در دسترس نیست.</p>
            : celebrations.length === 0 ? <p className="home-state">هنوز جشن عمومی‌ای برای نمایش وجود ندارد.</p>
              : <ul className="home-celebration-list">{celebrations.map((item, index) => <li key={item.slug}>
                <span>{faNumber(index + 1)}</span><div><small>{occasionLabels[item.occasion ?? 'OTHER']}</small><h3>{item.title}</h3>
                  {item.beneficiary && <p>برای {item.beneficiary.displayName}</p>}</div>
                <Link href={`/celebrations/${encodeURIComponent(item.slug)}`} aria-label={`دیدن جشن ${item.title}`}><ArrowIcon /></Link>
              </li>)}</ul>}
        </div>
      </section>

      <section className="home-section container home-faq" id="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">پرسش‌های کوتاه</h2>
        <details><summary>آیا مهمان‌ها باید هدیهٔ نقدی بدهند؟</summary><p>خیر. در حال حاضر مهمان‌ها می‌توانند پیام تبریک ثبت کنند. دریافت هدیهٔ نقدی هنوز فعال نیست.</p></details>
        <details><summary>چه کسانی جشن را می‌بینند؟</summary><p>میزبان هنگام ساخت جشن، سطح دسترسی را انتخاب می‌کند.</p></details>
      </section>
    </main>
    <footer className="home-footer">
      <div className="container home-footer-inner">
        <Link href="/" className="home-footer-brand">هم‌هدیه</Link>
        <nav aria-label="پیوندهای بیشتر">
          <Link href="/help">راهنما</Link><Link href="/about">دربارهٔ ما</Link>
          <Link href="/contact">تماس</Link><Link href="/privacy">حریم خصوصی</Link>
          <Link href="/terms">شرایط استفاده</Link>
        </nav>
      </div>
    </footer>
  </div>;
}
