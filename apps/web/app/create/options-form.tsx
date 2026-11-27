import { defaultOptions, type CreationOptions } from '../../../api/src/creation-options';

export function OptionsForm({ value = defaultOptions, change }: {
  value?: CreationOptions; change: (options: CreationOptions) => void;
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
          maxLength={18} value={value.goalAmount} onChange={e => set('goalAmount', e.target.value.replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776)))} /></label>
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
      <label className="wizard-choice"><input type="radio" name="plan" checked={value.plan === 'CLASSIC'} onChange={() => set('plan', 'CLASSIC')} />
        <span><strong>کلاسیک</strong><small>کارت یا برد با طرح‌های عمومی</small></span></label>
      <label className="wizard-choice"><input type="radio" name="plan" checked={value.plan === 'PREMIUM'} onChange={() => set('plan', 'PREMIUM')} />
        <span><strong>پریمیوم</strong><small>پلن ارتقای کارت؛ هزینه و وضعیت پرداخت در مرحلهٔ بعد نمایش داده می‌شود.</small></span></label>
    </fieldset>
  </div>;
}
