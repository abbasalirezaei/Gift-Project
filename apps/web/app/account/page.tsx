import { AccountView, type AccountPageProps } from './account-view';

export default function AccountPage(props: AccountPageProps) {
  return <AccountView {...props} area="profile" />;
}
