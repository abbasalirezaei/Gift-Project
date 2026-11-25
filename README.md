# هم‌هدیه | Gift Project

راهنمای اجرای محلی وب‌اپ فارسی ساخت جشن و کارت هدیه. Docker دیتابیس PostgreSQL و صندوق ایمیل آزمایشی Mailpit را اجرا می‌کند. API و سایت در دو ترمینال جدا اجرا می‌شوند.

## اجرای روزانه

اگر پروژه را قبلاً راه‌اندازی کرده‌اید، Docker Desktop را باز کنید. در ریشهٔ پروژه (پوشهٔ حاوی `compose.yaml`) یک ترمینال باز کنید و اجرا کنید:

```powershell
docker compose up -d --wait postgres mailpit
pnpm dev:api
```

این ترمینال را باز نگه دارید. در ترمینال دوم، از همان پوشه اجرا کنید:

```powershell
pnpm dev:web
```

1. [صفحهٔ ورود](http://127.0.0.1:3000/login) را باز کنید و ایمیل را وارد کنید.
2. کد شش‌رقمی را در [صندوق محلی Mailpit](http://127.0.0.1:8025) بخوانید و در صفحهٔ ورود وارد کنید.
3. در [داشبورد](http://127.0.0.1:3000/dashboard) جشن بسازید. برای تست کارت، پیش‌نویس را ذخیره کنید، پیش‌نمایش را ببینید و با دسترسی «فقط با پیوند» منتشر کنید.

## راه‌اندازی برای اولین بار

روی ویندوز، PowerShell را در ریشهٔ پروژه باز کنید. نسخه‌های استفاده‌شده در این پروژه Node.js 22.15 و pnpm 12.21.0 هستند. Docker Desktop باید با موتور Linux در حال اجرا باشد.

```powershell
pnpm install --frozen-lockfile
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

در نصب تازه، پیش از اولین اجرای PostgreSQL یک رمز محلی برای `GIFT_DB_PASSWORD` در `.env` تعیین کنید. برای `AUTH_SECRET` یک کلید جدا بسازید و خروجی دستور زیر را در همان فایل قرار دهید. فایل واقعی `.env` حاوی رمزهاست و باید فقط روی سیستم خودتان بماند. تنظیمات پیش‌فرض SMTP در `.env.example` برای Mailpit آماده‌اند.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

سپس دیتابیس را آماده کنید:

```powershell
docker compose up -d --wait postgres mailpit
pnpm db:generate
pnpm db:migrate
```

حالا دو دستور `pnpm dev:api` و `pnpm dev:web` را طبق بخش اجرای روزانه اجرا کنید. پس از دریافت تغییرات مدل دیتابیس نیز پیش از اجرای برنامه، تولید Prisma Client و اعمال migrationها را تکرار کنید.

## بررسی سلامت و توقف

- `docker compose ps` باید برای PostgreSQL و Mailpit وضعیت `healthy` نشان دهد.
- پس از اجرای API، [بررسی سلامت API و دیتابیس](http://127.0.0.1:4000/api/health) باید پاسخ `{"status":"ok"}` بدهد.
- برای تست ورود، آدرس سایت را با `127.0.0.1` باز کنید تا با تنظیم پیش‌فرض `WEB_ORIGIN` هماهنگ باشد.
- اگر `db:generate` در ویندوز خطای `EPERM` برای فایل موتور Prisma داد، API همین پروژه را با `Ctrl+C` متوقف کنید، دستور را دوباره اجرا کنید و سپس API را راه بیندازید.
- برای پایان کار، در هر دو ترمینال برنامه `Ctrl+C` بزنید. با `docker compose stop postgres mailpit` سرویس‌های محلی متوقف می‌شوند و داده‌های دیتابیس حفظ می‌شوند.
