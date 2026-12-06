type OccasionEntry = {
  slug: string;
  title: string;
  description: string;
  occasion: 'BIRTHDAY' | 'WEDDING' | 'ANNIVERSARY' | 'GRADUATION' | 'OTHER';
  theme: 'TAZHIB' | 'HAFT_RANG' | 'GOL_MORGH' | 'HELLO_BABY';
  parentSlug?: string;
};

export const occasionCatalog: readonly OccasionEntry[] = [
  { slug: 'birthday', title: 'تولد', description: 'برای تبریک و جمع‌کردن خاطرات یک سال دیگر', occasion: 'BIRTHDAY', theme: 'TAZHIB' },
  { slug: 'wedding', title: 'ازدواج', description: 'برای تبریک آغاز زندگی مشترک', occasion: 'WEDDING', theme: 'HAFT_RANG' },
  { slug: 'anniversary', title: 'سالگرد ازدواج', description: 'برای یادآوری روزی که دو نفر کنار هم شروع کردند', occasion: 'ANNIVERSARY', theme: 'GOL_MORGH' },
  { slug: 'thank-you', title: 'تشکر و قدردانی', description: 'برای تشکر از کسی که کنارمان بوده', occasion: 'OTHER', theme: 'TAZHIB' },
  { slug: 'farewell', title: 'خداحافظی', description: 'برای نوشتن خاطره و آرزوی موفقیت در مسیر تازه', occasion: 'OTHER', theme: 'HAFT_RANG' },
  { slug: 'retirement', title: 'بازنشستگی', description: 'برای قدردانی از سال‌ها کار و همراهی', occasion: 'OTHER', theme: 'GOL_MORGH' },
  { slug: 'graduation', title: 'فارغ‌التحصیلی', description: 'برای جشن گرفتن پایان یک دوره و شروع مسیری تازه', occasion: 'GRADUATION', theme: 'TAZHIB' },
  { slug: 'get-well', title: 'آرزوی سلامتی', description: 'برای فرستادن دلگرمی و آرزوی بهبودی', occasion: 'OTHER', theme: 'HAFT_RANG' },
  { slug: 'congratulations', title: 'تبریک موفقیت', description: 'برای جشن گرفتن یک موفقیت شخصی یا کاری', occasion: 'OTHER', theme: 'GOL_MORGH' },
  { slug: 'new-baby', title: 'تولد نوزاد', description: 'برای خوشامدگویی به تازه‌ترین عضو خانواده', occasion: 'OTHER', theme: 'HELLO_BABY' },
  { slug: 'mothers-day', title: 'روز مادر', description: 'برای جمع‌کردن پیام‌های قدردانی خانواده', occasion: 'OTHER', theme: 'HAFT_RANG' },
  { slug: 'fathers-day', title: 'روز پدر', description: 'برای فرستادن پیام‌های خانواده به پدر', occasion: 'OTHER', theme: 'GOL_MORGH' },
  { slug: 'valentines', title: 'ولنتاین', description: 'برای نوشتن یک یادداشت دوستانه یا عاشقانه', occasion: 'OTHER', theme: 'TAZHIB' },
  { slug: 'nowruz', title: 'نوروز', description: 'برای تبریک سال نو و فرستادن آرزوهای بهاری', occasion: 'OTHER', theme: 'HAFT_RANG' },
  { slug: 'yalda', title: 'شب یلدا', description: 'برای همراه شدن با دورهمی بلندترین شب سال', occasion: 'OTHER', theme: 'GOL_MORGH' },
  { slug: 'christmas', title: 'کریسمس', description: 'برای تبریک کریسمس به دوستان و خانواده', occasion: 'OTHER', theme: 'TAZHIB' },
  { slug: 'corporate', title: 'مناسبت‌های سازمانی', description: 'برای قدردانی تیمی و جشن رویدادهای کاری', occasion: 'OTHER', theme: 'HAFT_RANG' },
  { slug: 'other', title: 'سایر مناسبت‌ها', description: 'برای مناسبت‌هایی که عنوان اختصاصی می‌خواهند', occasion: 'OTHER', theme: 'GOL_MORGH' },
  { slug: 'birthday-friends', title: 'تولد دوست', description: 'برای جمع‌کردن پیام‌ها و خاطرات دوستان', occasion: 'BIRTHDAY', theme: 'TAZHIB', parentSlug: 'birthday' },
  { slug: 'birthday-family', title: 'تولد اعضای خانواده', description: 'برای تبریک دسته‌جمعی از طرف خانواده', occasion: 'BIRTHDAY', theme: 'HAFT_RANG', parentSlug: 'birthday' },
  { slug: 'team-milestone', title: 'موفقیت تیمی', description: 'برای جشن گرفتن یک دستاورد مشترک در محل کار', occasion: 'OTHER', theme: 'GOL_MORGH', parentSlug: 'corporate' },
];
