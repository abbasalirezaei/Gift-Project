import Link from 'next/link';
import { hasActiveSession } from './session';
import { giftApi, type Celebration } from './data';
import { ArrowIcon, Brand, OccasionIcon, SectionIntro, occasionLabels } from './components';

export const dynamic = 'force-dynamic';

async function list(): Promise<Celebration[] | null> {
  try {
    const response = await giftApi('celebrations');
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

const occasions = [
  { type: 'BIRTHDAY', title: 'تولد', copy: 'برای شمعی که با هم روشن می‌کنیم' },
  { type: 'WEDDING', title: 'عروسی', copy: 'برای شروع یک فصل تازه' },
  { type: 'ANNIVERSARY', title: 'سالگرد', copy: 'برای خاطره‌ای که هنوز زنده است' },
  { type: 'GRADUATION', title: 'فارغ‌التحصیلی', copy: 'برای یک قدم بزرگ رو به جلو' },
  { type: 'OTHER', title: 'هر بهانهٔ خوب', copy: 'گاهی خودِ آدم‌ها دلیل جشن‌اند' },
];
const faNumber = (value: number) => new Intl.NumberFormat('fa-IR').format(value);

export default async function Home() {
  const [celebrations, signedIn] = await Promise.all([list(), hasActiveSession()]);
  const accountHref = signedIn ? '/dashboard' : '/login';
  const accountLabel = signedIn ? 'ورود به داشبورد' : 'ورود و ساخت جشن';
  return <div className="site-shell">
    <header className="site-header"><nav className="nav container" aria-label="ناوبری اصلی">
      <Link href="/" className="brand-link" aria-label="هم‌هدیه، صفحهٔ اصلی"><Brand /></Link>
      <div className="nav-links"><a href="#occasions">مناسبت‌ها</a><a href="#how">چطور کار می‌کند؟</a><a href="#celebrations">جشن‌ها</a><a href="#faq">پرسش‌ها</a></div>
      <Link className="button button-small button-primary" href={accountHref}>{accountLabel} <ArrowIcon /></Link>
    </nav></header>

    <main>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy">
          <span className="eyebrow"><span aria-hidden="true">✦</span> جشن، وقتی جمعی‌ست زیباتر می‌شود</span>
          <h1 id="hero-title">یک هدیه،<br /><em>از طرف همه.</em></h1>
          <p>برای آدم‌های دوست‌داشتنی زندگی‌تان یک جشن بسازید؛ دوستان را دعوت کنید تا با هدیه یا پیام، کنار هم خاطره‌ای ماندگار شکل دهید.</p>
          <div className="hero-actions"><Link className="button button-primary" href={accountHref}>{accountLabel} <ArrowIcon /></Link><a className="text-link" href="#celebrations">دیدن جشن‌های عمومی <span aria-hidden="true">↓</span></a></div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span className="confetti confetti-one" /><span className="confetti confetti-two" /><span className="confetti confetti-three" />
          <div className="note-card note-card-top"><span>برای تو</span><b>با عشقِ همهٔ ما</b><i>♥</i></div>
          <div className="gift-stack"><div className="gift gift-back"><span className="ribbon" /></div><div className="gift gift-front"><span className="ribbon" /><span className="bow bow-left" /><span className="bow bow-right" /><span className="bow-knot" /></div></div>
          <div className="note-card note-card-bottom"><span>یک آرزوی خوب</span><b>برای روزهای روشن</b><i>✦</i></div>
        </div>
      </section>

      <section className="occasions section" id="occasions" aria-labelledby="occasion-title"><div className="container">
        <SectionIntro eyebrow="هر روزی می‌تواند خاص باشد" title="بهانه‌اش با شما، جشنش با همه" titleId="occasion-title" />
        <div className="occasion-strip">{occasions.map((item, index) => <article className="occasion-item" key={item.type}><span className="occasion-number">۰{faNumber(index + 1)}</span><span className="occasion-icon-wrap"><OccasionIcon type={item.type} /></span><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div>
      </div></section>

      <section className="how section container" id="how" aria-labelledby="how-title">
        <SectionIntro eyebrow="ساده و جمعی" title="سه قدم تا یک خاطرهٔ مشترک" titleId="how-title">هر کس سهم خودش را می‌آورد؛ یک هدیه، یک پیام یا فقط حضورش را.</SectionIntro>
        <ol className="steps"><li><span className="step-number">۱</span><div><h3>جشن را بسازید</h3><p>نام، مناسبت و تنظیمات جشن را مشخص کنید.</p></div></li><li><span className="step-number">۲</span><div><h3>دوستان را خبر کنید</h3><p>لینک جشن را برای آدم‌هایی که باید کنار شما باشند بفرستید.</p></div></li><li><span className="step-number">۳</span><div><h3>کنار هم هدیه بدهید</h3><p>مهمان‌ها مطابق تنظیمات جشن، پیام می‌گذارند یا در هدیه همراه می‌شوند.</p></div></li></ol>
      </section>

      <section className="public-section section" id="celebrations" aria-labelledby="celebrations-title"><div className="container">
        <div className="public-heading"><SectionIntro eyebrow="در جریان جشن" title="جشن‌های عمومی" titleId="celebrations-title" />{celebrations?.length ? <span className="result-count">{faNumber(celebrations.length)} جشن برای دیدن</span> : null}</div>
        {!celebrations ? <div className="state-card" role="status"><span className="state-icon" aria-hidden="true">↻</span><div><h3>فعلاً به جشن‌ها دسترسی نداریم</h3><p>ارتباط با فهرست جشن‌های عمومی موقتاً برقرار نیست. کمی بعد دوباره سر بزنید.</p></div></div> : celebrations.length === 0 ? <div className="state-card"><span className="state-icon" aria-hidden="true">✦</span><div><h3>اولین چراغ هنوز روشن نشده</h3><p>هنوز جشن عمومی فعالی ثبت نشده است. شاید جشن شما آغاز این فهرست باشد.</p></div><a href="#how" className="text-link">با روند ساخت جشن آشنا شوید</a></div> :
          <ul className="celebration-list">{celebrations.map((item, index) => <li key={item.slug} className="celebration-row"><span className="celebration-index">{faNumber(index + 1)}</span><span className="celebration-symbol" aria-hidden="true"><OccasionIcon type={item.occasion ?? 'OTHER'} /></span><div><span className="celebration-label">{occasionLabels[item.occasion ?? 'OTHER']}</span><h3>{item.title}</h3>{item.beneficiary && <p className="beneficiary">برای {item.beneficiary.displayName}</p>}{item.description && <p>{item.description}</p>}</div><Link className="row-link" href={'/celebrations/' + encodeURIComponent(item.slug)} aria-label={`دیدن جشن ${item.title}`}><ArrowIcon /></Link></li>)}</ul>}
      </div></section>

      <section className="features section container" aria-labelledby="features-title">
        <div className="feature-lead"><SectionIntro eyebrow="جشن، به انتخاب شما" title="هر جمع، شکل خودش را دارد" titleId="features-title" /><p>ساختار هم‌هدیه طوری طراحی شده که میزبان بتواند شیوهٔ همراهی مهمان‌ها و آنچه در صفحه دیده می‌شود را متناسب با جشن انتخاب کند.</p></div>
        <div className="feature-grid"><article className="feature feature-coral"><span className="feature-glyph" aria-hidden="true">＋</span><h3>هدیه یا فقط یک پیام</h3><p>میزبان می‌تواند همراهی مالی، پیام دوستانه یا هر دو را برای جشن فعال کند.</p></article><article className="feature feature-green"><span className="feature-glyph" aria-hidden="true">◐</span><h3>نمایش به انتخاب میزبان</h3><p>نمایش نام همراهان، مبلغ‌ها و مجموع مشارکت‌ها از طریق تنظیمات جشن قابل انتخاب است.</p></article><article className="feature feature-gold"><span className="feature-glyph" aria-hidden="true">✎</span><h3>پیام‌هایی برای ماندن</h3><p>هر همراه می‌تواند در کنار هدیه یا به‌تنهایی، پیامی برای صاحب جشن بگذارد.</p></article></div>
      </section>

      <section className="faq section container" id="faq" aria-labelledby="faq-title"><SectionIntro eyebrow="شاید برای شما هم سؤال باشد" title="پرسش‌های پرتکرار" titleId="faq-title" /><div className="faq-list">
        <details><summary>آیا برای همراهی در جشن حتماً باید هدیهٔ مالی داد؟ <span aria-hidden="true">＋</span></summary><p>نه. بسته به تنظیماتی که میزبان انتخاب کرده، می‌توانید فقط پیام بگذارید یا همراه هدیه پیام‌تان را هم ثبت کنید.</p></details>
        <details><summary>همه می‌توانند جشن من را ببینند؟ <span aria-hidden="true">＋</span></summary><p>میزبان هنگام ساخت جشن سطح دسترسی آن را مشخص می‌کند. جشن می‌تواند عمومی، فقط با لینک یا خصوصی باشد.</p></details>
        <details><summary>آیا نام و مبلغ همراهان نمایش داده می‌شود؟ <span aria-hidden="true">＋</span></summary><p>این مورد به تنظیمات همان جشن بستگی دارد. میزبان می‌تواند نمایش همراهان، مبلغ‌ها و مجموع را جداگانه تنظیم کند.</p></details>
        <details><summary>برای چه مناسبت‌هایی می‌شود جشن ساخت؟ <span aria-hidden="true">＋</span></summary><p>تولد، عروسی، سالگرد، فارغ‌التحصیلی و هر مناسبت دیگری که برای شما ارزش جشن گرفتن دارد.</p></details>
      </div></section>
    </main>

    <footer className="site-footer"><div className="footer-confetti" aria-hidden="true">✦　·　✺</div><div className="container footer-grid"><div className="footer-brand"><Brand /><p>جایی برای کنار هم بودن، حتی وقتی از هم دوریم.</p></div><div><h2>از اینجا</h2><a href="#occasions">مناسبت‌ها</a><a href="#how">چطور کار می‌کند؟</a><a href="#celebrations">جشن‌های عمومی</a></div><div><h2>بیشتر بدانید</h2><a href="#features-title">امکانات</a><a href="#faq">پرسش‌های پرتکرار</a></div></div><div className="container footer-bottom"><span>هم‌هدیه؛ از طرف همه، برای یک نفر.</span><a href="#hero-title">بازگشت به بالا ↑</a></div></footer>
  </div>;
}
