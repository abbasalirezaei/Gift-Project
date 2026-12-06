import { defaultOptions, type CreationOptions } from '../../../api/src/creation-options';
import { formatCreationAmount, type CreationQuote } from './quote';

export function OptionsForm({ value = defaultOptions, change, quotes = [] }: {
  value?: CreationOptions; change: (options: CreationOptions) => void; quotes?: CreationQuote[];
}) {
  function set<K extends keyof CreationOptions>(key: K, next: CreationOptions[K]) {
    change({ ...value, [key]: next, ...(key === 'financialEnabled' && !next ? { goalAmount: '' } : {}) });
  }
  function toggle(key: 'showAmounts' | 'anonymousEnabled' | 'privateMessagesEnabled' | 'guestMessagesEnabled' | 'financialEnabled', label: string) {
    return <label className="wizard-choice"><input type="checkbox" checked={value[key]}
      onChange={e => set(key, e.target.checked)} />{label}</label>;
  }
  return <div className="wizard-fields">
    <fieldset><legend>هدیهٔ گروهی</legend>
      {toggle('financialEnabled', 'جمع‌آوری هدیهٔ نقدی')}
      {value.financialEnabled && <>
        <label>واحد پول<select value={value.currency} onChange={e => set('currency', e.target.value as CreationOptions['currency'])}>
          <option value="IRR">ریال ایران</option><option value="USD">دلار آمریکا</option><option value="EUR">یورو</option>
        </select></label>
        <label>هدف اختیاری ({value.currency === 'IRR' ? 'ریال' : 'سنت'})<input dir="ltr" inputMode="numeric"
          value={value.goalAmount} onChange={e => {
            const amount = e.target.value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10)).replace(/[٬,]/g, '');
            if (amount.length <= 18) set('goalAmount', amount);
          }} /></label>
        <label>مشارکت مالی برای<select value={String(value.guestContributionsEnabled)} onChange={e => set('guestContributionsEnabled', e.target.value === 'true')}>
          <option value="true">همهٔ همراهان</option><option value="false">فقط کاربران واردشده</option>
        </select></label>
        <label>نمایش مجموع هدیه‌ها برای<select value={String(value.showTotal)} onChange={e => set('showTotal', e.target.value === 'true')}>
          <option value="true">همراهان جشن</option><option value="false">فقط میزبان</option>
        </select></label>
        {toggle('showAmounts', 'نمایش مبلغ هر مشارکت')}
      </>}
    </fieldset>
    <fieldset><legend>مشارکت و پیام‌ها</legend>
      {toggle('anonymousEnabled', 'امکان مشارکت ناشناس')}
      {toggle('guestMessagesEnabled', 'ارسال پیام بدون ثبت‌نام')}
      {toggle('privateMessagesEnabled', 'ارسال پیام خصوصی به میزبان')}
    </fieldset>
    <fieldset><legend>پلن کارت</legend>
      {(['CLASSIC', 'PREMIUM'] as const).map(code => {
        const quote = quotes.find(item => item.code === code);
        return <label key={code} className="wizard-choice"><input type="radio" name="plan" checked={value.plan === code}
          disabled={!quote} onChange={() => set('plan', code)} />
          <span><strong>{code === 'CLASSIC' ? 'کلاسیک' : 'پریمیوم'}</strong>
            <small>{code === 'CLASSIC' ? 'قالب‌های رایگان و دریافت پیام' : 'امکانات کلاسیک و دسترسی به قالب‌های پریمیوم برای همین جشن پس از فعال‌شدن پلن'}</small>
            <small>{quote ? (quote.amount === '0' ? 'رایگان' : formatCreationAmount(quote.amount, quote.currency)) : 'فعلاً قابل انتخاب نیست'}</small></span>
        </label>;
      })}
    </fieldset>
  </div>;
}
