import type { Lang } from './i18n';

/**
 * Sample-data names in Arabic. The demo data is generated in English, and the
 * domain keeps it that way, so the Arabic names live here in the UI layer,
 * keyed by SKU and by the customer name captured on the order.
 */
const arabicProducts: Record<string, string> = {
  'NB-01': 'نوت بوك A5 منقّط',
  'PN-02': 'قلم حبر نحاسي',
  'CD-03': 'شمعة خشب الأرز 220 جم',
  'MG-04': 'مج فخّار',
  'TT-05': 'شنطة كتان',
  'WL-06': 'محفظة كروت جلد',
  'ST-07': 'طقم تنظيم المكتب',
  'GF-08': 'طقم تغليف هدايا',
};

const arabicCustomers: Record<string, string> = {
  'Hana M.': 'هنا م.',
  'Omar F.': 'عمر ف.',
  'Karim T.': 'كريم ط.',
  'Mariam S.': 'مريم س.',
  'Youssef A.': 'يوسف أ.',
  'Salma K.': 'سلمى ك.',
  'Nour H.': 'نور ح.',
};

export function productName(product: { sku: string; name: string }, lang: Lang): string {
  if (lang !== 'ar') {
    return product.name;
  }
  return arabicProducts[product.sku] ?? product.name;
}

export function customerName(name: string, lang: Lang): string {
  if (lang !== 'ar') {
    return name;
  }
  return arabicCustomers[name] ?? name;
}
