# Admin redesign status

The fifteen administrative views share a Persian RTL navigation shell and responsive layouts. The dashboard reads activity buckets and successful payment totals by currency. Users and celebrations support search and status filters. Celebration rows can show the host, cover and funding progress. Reports, refunds and the audit log pair a selectable queue with details.

Gift moderation includes active and removed queues, restore actions and totals. Templates and assets use the existing design registry. The media library can search file names and show temporary image previews for available objects. Notifications and invitations support search and show counts based on stored records. Refund status totals use simulated payments. Audit entries support action, actor and inclusive Persian-calendar date filters.

## Remaining differences from the references

- Permissions display the operations currently available to administrators. Editing scoped roles requires a persisted role model and server-side enforcement.
- Site settings support public registration. Branding and organization-wide regional preferences still lack persistent settings.
- The admin notification list tracks read state. Bulk sending and delivery tracking require separate APIs.
- The media library lacks admin folder creation and upload. Gift suggestions lack product photography and pricing metadata. Some catalog occasions have no dedicated artwork.
- Transactions support CSV export of the visible filtered page, tracking-reference search and global payment totals by status and currency. Fee totals and native Excel export are unavailable. The audit panel shows before/after values when recorded for status and plan price changes.

The Playwright reference suite captures each section at 1672, 1440, 1024 and 390 pixels using a local fixture. It checks section headings, horizontal overflow, the activity chart and selected-record panels. It does not measure pixel-level similarity or exercise production integrations.
