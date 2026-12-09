import { translator } from '../account/language';
import { useInterfaceLanguage } from '../interface-language-context';
import { defaultOptions, type CreationOptions } from '@gift/shared';
import { formatCreationAmount, type CreationQuote } from './quote';

export function OptionsForm({ value = defaultOptions, change, quotes = [] }: {
  value?: CreationOptions; change: (options: CreationOptions) => void; quotes?: CreationQuote[];
}) {
  const locale = useInterfaceLanguage();
  const t = translator(locale);
  function set<K extends keyof CreationOptions>(key: K, next: CreationOptions[K]) {
    change({ ...value, [key]: next, ...(key === 'financialEnabled' && !next ? { goalAmount: '' } : {}) });
  }
  function toggle(key: 'showAmounts' | 'anonymousEnabled' | 'privateMessagesEnabled' | 'guestMessagesEnabled' | 'financialEnabled', label: string) {
    return <label className="wizard-choice wizard-toggle">
      <input type="checkbox" checked={value[key]} onChange={e => set(key, e.target.checked)} />
      <span>{label}</span>
    </label>;
  }
  return <div className="wizard-fields wizard-options">
    <fieldset><legend>{t("هدیهٔ گروهی", "Group gift")}</legend>
      {toggle('financialEnabled', t("جمع‌آوری هدیهٔ نقدی", "Collect cash gifts"))}
      {value.financialEnabled && <>
        <label>{t("واحد پول", "Currency")}<select value={value.currency} onChange={e => set('currency', e.target.value as CreationOptions['currency'])}>
          <option value="IRR">{t("ریال ایران", "Iranian rial")}</option><option value="USD">{t("دلار آمریکا", "US dollar")}</option><option value="EUR">{t("یورو", "Euro")}</option>
        </select></label>
        <label>{t("هدف اختیاری", "Optional goal")} ({value.currency === 'IRR' ? t("ریال", "rials") : t("سنت", "cents")})<input dir="ltr" inputMode="numeric"
          value={value.goalAmount} onChange={e => {
            const amount = e.target.value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10)).replace(/[٬,]/g, '');
            if (amount.length <= 18) set('goalAmount', amount);
          }} /></label>
        <label>{t("مشارکت مالی برای", "Who can contribute")}<select value={String(value.guestContributionsEnabled)} onChange={e => set('guestContributionsEnabled', e.target.value === 'true')}>
          <option value="true">{t("همهٔ همراهان", "All participants")}</option><option value="false">{t("فقط کاربران واردشده", "Signed-in users only")}</option>
        </select></label>
        <label>{t("نمایش مجموع هدیه‌ها برای", "Who can see the gift total")}<select value={String(value.showTotal)} onChange={e => set('showTotal', e.target.value === 'true')}>
          <option value="true">{t("همراهان جشن", "Celebration participants")}</option><option value="false">{t("فقط میزبان", "Host only")}</option>
        </select></label>
        {toggle('showAmounts', t("نمایش مبلغ هر مشارکت", "Show individual contribution amounts"))}
      </>}
    </fieldset>
    <fieldset><legend>{t("مشارکت و پیام‌ها", "Participation and messages")}</legend>
      {toggle('anonymousEnabled', t("امکان مشارکت ناشناس", "Allow anonymous participation"))}
      {toggle('guestMessagesEnabled', t("ارسال پیام بدون ثبت‌نام", "Allow guest messages"))}
      {toggle('privateMessagesEnabled', t("ارسال پیام خصوصی به میزبان", "Allow private messages to the host"))}
    </fieldset>
    <fieldset><legend>{t("پلن کارت", "Card plan")}</legend>
      {(['CLASSIC', 'PREMIUM'] as const).map(code => {
        const quote = quotes.find(item => item.code === code);
        return <label key={code} className="wizard-choice"><input type="radio" name="plan" checked={value.plan === code}
          disabled={!quote} onChange={() => set('plan', code)} />
          <span><strong>{code === 'CLASSIC' ? t("کلاسیک", "Classic") : t("پریمیوم", "Premium")}</strong>
            <small>{code === 'CLASSIC' ? t("قالب‌های رایگان و دریافت پیام", "Free templates and messages") : t("امکانات کلاسیک و دسترسی به قالب‌های پریمیوم برای همین جشن پس از فعال‌شدن پلن", "Classic features plus premium templates for this celebration once the plan is active")}</small>
            <small>{quote ? (quote.amount === '0' ? t("رایگان", "Free") : formatCreationAmount(quote.amount, quote.currency, locale)) : t("فعلاً قابل انتخاب نیست", "Temporarily unavailable")}</small></span>
        </label>;
      })}
    </fieldset>
  </div>;
}
