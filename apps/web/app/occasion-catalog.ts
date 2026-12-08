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

const englishOccasions: Record<string, Pick<OccasionEntry, "title" | "description">> = {
  "birthday": {"title":"Birthday","description":"Celebrate another year and collect favorite memories."},
  "wedding": {"title":"Wedding","description":"Congratulate the couple as they begin their life together."},
  "anniversary": {"title":"Wedding anniversary","description":"Celebrate the day the couple started their life together."},
  "thank-you": {"title":"Thank you","description":"Thank someone who has been there for you."},
  "farewell": {"title":"Farewell","description":"Share a memory and wish someone well on their next step."},
  "retirement": {"title":"Retirement","description":"Celebrate years of work and friendship."},
  "graduation": {"title":"Graduation","description":"Celebrate a milestone and the start of something new."},
  "get-well": {"title":"Get well soon","description":"Send encouragement and wishes for a speedy recovery."},
  "congratulations": {"title":"Congratulations","description":"Celebrate a personal or professional achievement."},
  "new-baby": {"title":"New baby","description":"Welcome the newest member of the family."},
  "mothers-day": {"title":"Mother's Day","description":"Collect messages of appreciation from the family."},
  "fathers-day": {"title":"Father's Day","description":"Send Dad messages from the whole family."},
  "valentines": {"title":"Valentine's Day","description":"Write a friendly or romantic note."},
  "nowruz": {"title":"Nowruz","description":"Send New Year greetings and wishes for spring."},
  "yalda": {"title":"Yalda Night","description":"Celebrate the longest night of the year together."},
  "christmas": {"title":"Christmas","description":"Send Christmas greetings to friends and family."},
  "corporate": {"title":"Work occasions","description":"Recognize colleagues and celebrate workplace events."},
  "other": {"title":"Other occasions","description":"Find a design for an occasion of your own."},
  "birthday-friends": {"title":"Friend's birthday","description":"Collect messages and memories from friends."},
  "birthday-family": {"title":"Family birthday","description":"Send birthday wishes from the whole family."},
  "team-milestone": {"title":"Team milestone","description":"Celebrate a shared achievement at work."},
};

export function localizedOccasion(entry: OccasionEntry, locale: string): OccasionEntry {
  return locale === "en-US" ? { ...entry, ...englishOccasions[entry.slug] } : entry;
}
