import { AccountView, type AccountPageProps } from '../account/account-view';

export const metadata = { title: 'تنظیمات حساب | هم‌هدیه', robots: { index: false, follow: false } };

export default function SettingsPage(props: AccountPageProps) {
  return <AccountView {...props} area="settings" />;
}
