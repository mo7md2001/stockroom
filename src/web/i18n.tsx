import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type Lang = 'ar' | 'en';

export const LANGS: readonly Lang[] = ['ar', 'en'] as const;
export const DEFAULT_LANG: Lang = 'ar';
export const LANG_STORAGE_KEY = 'stockroom.lang.v1';

/** Every user-facing string in the app, English side. Arabic must cover the same keys. */
const en = {
  'app.brandName': 'Stockroom',
  'app.brandTag': 'stock and orders',
  'app.langLabel': 'Language',
  'app.langAr': 'عربي',
  'app.langEn': 'English',
  'app.newOrder': 'New order',
  'app.reset': 'Reset sample data',
  'app.dismiss': 'Dismiss',
  'app.loading': 'Loading the stockroom.',
  'app.errorFallback': 'Something went wrong.',

  'nav.label': 'Sections',
  'nav.overview': 'Today',
  'nav.orders': 'Orders',
  'nav.stock': 'Stock',
  'nav.ledger': 'Ledger',
  'nav.hint.overview': 'What needs work today',
  'nav.hint.orders': 'Every order: allocate stock, ship, cancel',
  'nav.hint.stock': 'Quantities per product and restocking',
  'nav.hint.ledger': 'Every stock movement, one line each',

  'head.overview.title': 'Today at the desk',
  'head.overview.sub': 'What needs allocating, what needs shipping, and what is running out.',
  'head.orders.title': 'Orders',
  'head.orders.sub': 'Reserve units from real stock, ship what is reserved, cancel what is not shipping.',
  'head.stock.title': 'Stock',
  'head.stock.sub': 'On hand, reserved and free units for every product, with restock in one click.',
  'head.ledger.title': 'Ledger',
  'head.ledger.sub': 'Every movement behind every stock number.',

  'intro.title': 'A stock and order system for a small shop',
  'intro.body':
    'Place an order, reserve the units from real stock, ship what is reserved, and every stock change is written to the ledger. Nothing sells that is not there.',
  'intro.stepsLabel': 'How it works',
  'intro.step1': 'New order',
  'intro.step2': 'Reserve stock',
  'intro.step3': 'Ship',
  'intro.step4': 'Ledger entry',
  'intro.promise':
    'Allocation stops at the free units, shipping only moves a fully allocated order, and cancelling hands the reservation back.',
  'intro.explore': 'Where each part goes',
  'intro.open': 'Open',

  'tile.openOrders': 'Open orders',
  'tile.openOrdersNote': '{value} still to ship',
  'tile.unitsToPick': 'Units to pick',
  'tile.unitsToPickNote': 'Reserved against stock right now',
  'tile.lowStock': 'Low stock',
  'tile.lowStockNote': 'At or below the reorder point',
  'tile.stockValue': 'Stock value',
  'tile.stockValueNote': 'On hand at selling price',

  'panel.restock': 'Needs restocking',
  'panel.restockAllClear': 'All clear',
  'panel.restockEmpty': 'Every product is above its reorder point.',
  'panel.pick': 'Pick list',
  'panel.pickMeta': 'reserved units by product',
  'panel.pickEmpty': 'Nothing is reserved. Allocate an order to build a pick list.',
  'panel.noteHead': 'How the numbers move',
  'panel.noteBody':
    'Stock only changes through a recorded movement. Allocating an order reserves units, shipping removes them, cancelling returns the reservation, and a restock adds units. The ledger lists every movement, and these totals always match it.',
  'row.free': '{n} free',
  'row.reorderAt': 'reorder at {n}',
  'action.restockTen': '+10',
  'action.restockTenAria': 'Restock {name} with 10 units',

  'filter.all': 'All',
  'filter.open': 'Open',
  'filter.fulfilled': 'Shipped',
  'filter.cancelled': 'Cancelled',
  'filter.label': 'Filter orders',
  'search.orders': 'Search reference, customer or SKU',
  'search.ordersAria': 'Search orders',
  'search.stock': 'Filter by name or SKU',
  'search.stockAria': 'Filter products',

  'col.order': 'Order',
  'col.customer': 'Customer',
  'col.placed': 'Placed',
  'col.allocated': 'Allocated',
  'col.total': 'Total',
  'col.status': 'Status',
  'col.actions': 'Actions',
  'col.sku': 'SKU',
  'col.product': 'Product',
  'col.ordered': 'Ordered',
  'col.unitPrice': 'Unit price',
  'col.lineTotal': 'Line total',
  'col.price': 'Price',
  'col.onHand': 'On hand',
  'col.reserved': 'Reserved',
  'col.free': 'Free',
  'col.reorder': 'Reorder at',
  'col.state': 'State',
  'col.restock': 'Restock',
  'col.when': 'When',
  'col.movement': 'Movement',
  'col.deltaOnHand': 'On hand',
  'col.deltaReserved': 'Reserved',
  'col.note': 'Note',

  'row.showLines': 'Show lines for {ref}',
  'row.short': '{n} short',
  'action.allocate': 'Allocate',
  'action.topUp': 'Top up',
  'action.fulfil': 'Ship',
  'action.cancel': 'Cancel',
  'action.add': 'Add',
  'aria.allocate': 'Allocate stock for {ref}',
  'aria.fulfil': 'Ship {ref}',
  'aria.cancel': 'Cancel {ref}',
  'orders.empty': 'No orders match this view.',
  'stock.empty': 'No product matches that filter.',
  'stock.head': 'Catalogue and stock',
  'state.low': 'Low',
  'state.ok': 'OK',
  'restock.qtyAria': 'Restock quantity for {sku}',
  'restock.addAria': 'Add stock for {sku}',

  'ledger.head': 'Stock ledger',
  'ledger.balanced': 'matches stock',
  'ledger.unbalanced': 'out of balance',
  'ledger.intro':
    'Append only. Every change to on hand or reserved stock is one row, so any stock number can be traced back to the movement that caused it.',
  'reason.restock': 'Restock',
  'reason.allocation': 'Reserve',
  'reason.release': 'Release',
  'reason.fulfilment': 'Shipped',
  'note.restock': 'Received {n} units',
  'note.allocation': 'Reserved {n} for {ref}',
  'note.release': 'Released {n} from {ref}',
  'note.fulfilment': 'Shipped {n} on {ref}',

  'status.pending': 'Pending',
  'status.partially_allocated': 'Part allocated',
  'status.allocated': 'Allocated',
  'status.fulfilled': 'Shipped',
  'status.cancelled': 'Cancelled',

  'dialog.new': 'New order',
  'dialog.close': 'Close',
  'field.customer': 'Customer',
  'field.customerAria': 'Customer name',
  'field.customerPlaceholder': 'Who is the order for?',
  'field.lines': 'Lines',
  'line.productAria': 'Product for line {n}',
  'line.qtyAria': 'Quantity for line {n}',
  'line.remove': 'Remove',
  'line.removeAria': 'Remove line {n}',
  'line.add': 'Add line',
  'option.product': '{sku} · {name} ({n} free)',
  'problem.customer': 'Add a customer name.',
  'problem.qty': 'Every line needs a whole quantity above zero.',
  'problem.duplicate': 'Each product can appear only once. Change the quantity instead.',
  'dialog.foot': 'The order starts as pending. Allocate it to reserve stock.',
  'action.create': 'Create order',

  'error.insufficient_stock': 'There is not enough free stock for that.',
  'error.order_status': 'That order is not in a state that allows this.',
  'error.order_not_found': 'That order does not exist.',
  'error.product_not_found': 'That product does not exist.',
  'error.invalid_quantity': 'The quantity must be a whole number above zero.',
  'error.invalid_input': 'Some of that input is missing or not valid.',

  'foot.demo': 'Demo build with sample data. No real customers, orders or stock.',
  'foot.source': 'Source on GitHub',
  'foot.stack': 'TypeScript · React · Node · Vitest',
} as const;

export type MessageKey = keyof typeof en;

const ar: Record<MessageKey, string> = {
  'app.brandName': 'ستوك روم',
  'app.brandTag': 'مخزون وأوردرات',
  'app.langLabel': 'اللغة',
  'app.langAr': 'عربي',
  'app.langEn': 'English',
  'app.newOrder': 'أوردر جديد',
  'app.reset': 'رجّع بيانات التجربة',
  'app.dismiss': 'تمام',
  'app.loading': 'بنجهّز المخزن…',
  'app.errorFallback': 'حصلت مشكلة. جرّب تاني.',

  'nav.label': 'أقسام النظام',
  'nav.overview': 'لوحة اليوم',
  'nav.orders': 'الأوردرات',
  'nav.stock': 'المخزون',
  'nav.ledger': 'الدفتر',
  'nav.hint.overview': 'اللي محتاج شغل النهاردة',
  'nav.hint.orders': 'كل أوردر: حجز من المخزون، شحن، إلغاء',
  'nav.hint.stock': 'كميات كل منتج وإعادة الطلب',
  'nav.hint.ledger': 'كل حركة في المخزون، سطر لكل حركة',

  'head.overview.title': 'لوحة اليوم',
  'head.overview.sub': 'اللي محتاج حجز، اللي محتاج شحن، واللي قرب يخلص من المخزون.',
  'head.orders.title': 'الأوردرات',
  'head.orders.sub': 'احجز الكمية من المخزون الحقيقي، اشحن المحجوز، أو الغي اللي مش هيتشحن.',
  'head.stock.title': 'المخزون',
  'head.stock.sub': 'المتاح والمحجوز والحر لكل منتج، وإعادة الطلب بضغطة.',
  'head.ledger.title': 'الدفتر',
  'head.ledger.sub': 'كل حركة غيّرت رقم في المخزون، سطر ورا سطر.',

  'intro.title': 'سيستم مخزون وأوردرات لمتجر صغير',
  'intro.body':
    'تعمل أوردر، تحجز الكمية من المخزون الحقيقي، تشحن المحجوز، وكل حركة في المخزون بتتسجل في الدفتر. مفيش حاجة بتتباع وهي مش موجودة.',
  'intro.stepsLabel': 'طريقة الشغل',
  'intro.step1': 'أوردر جديد',
  'intro.step2': 'حجز من المخزون',
  'intro.step3': 'شحن',
  'intro.step4': 'قيد في الدفتر',
  'intro.promise':
    'الحجز بيقف عند المتاح، والشحن مش بيمشي غير للأوردر المحجوز بالكامل، والإلغاء بيرجّع الحجز للمخزون.',
  'intro.explore': 'كل قسم بيروح فين',
  'intro.open': 'افتح',

  'tile.openOrders': 'أوردرات مفتوحة',
  'tile.openOrdersNote': 'بقيمة {value} لسه ما اتشحنتش',
  'tile.unitsToPick': 'وحدات للتحضير',
  'tile.unitsToPickNote': 'محجوزة من المخزون دلوقتي',
  'tile.lowStock': 'منتجات قربت تخلص',
  'tile.lowStockNote': 'عند حد إعادة الطلب أو أقل',
  'tile.stockValue': 'قيمة المخزون',
  'tile.stockValueNote': 'الموجود بسعر البيع',

  'panel.restock': 'محتاج إعادة طلب',
  'panel.restockAllClear': 'كله تمام',
  'panel.restockEmpty': 'كل المنتجات فوق حد إعادة الطلب.',
  'panel.pick': 'قائمة التحضير',
  'panel.pickMeta': 'الوحدات المحجوزة لكل منتج',
  'panel.pickEmpty': 'مفيش حاجة محجوزة. احجز أوردر عشان تتكوّن قائمة التحضير.',
  'panel.noteHead': 'الأرقام بتتحرك إزاي',
  'panel.noteBody':
    'المخزون مش بيتغير غير بحركة مسجلة. الحجز بيحجز وحدات، والشحن بيطلعها من المخزون، والإلغاء بيرجّع الحجز، وإعادة الطلب بتزوّد وحدات. الدفتر فيه كل حركة، والأرقام دي دايمًا مطابقة له.',
  'row.free': 'متاح {n}',
  'row.reorderAt': 'إعادة الطلب عند {n}',
  'action.restockTen': '+10',
  'action.restockTenAria': 'زوّد 10 وحدات لـ {name}',

  'filter.all': 'الكل',
  'filter.open': 'المفتوح',
  'filter.fulfilled': 'المشحون',
  'filter.cancelled': 'الملغي',
  'filter.label': 'فلترة الأوردرات',
  'search.orders': 'ابحث برقم الأوردر أو العميل أو الكود',
  'search.ordersAria': 'بحث في الأوردرات',
  'search.stock': 'فلتر بالاسم أو الكود',
  'search.stockAria': 'فلترة المنتجات',

  'col.order': 'الأوردر',
  'col.customer': 'العميل',
  'col.placed': 'التاريخ',
  'col.allocated': 'محجوز',
  'col.total': 'الإجمالي',
  'col.status': 'الحالة',
  'col.actions': 'إجراءات',
  'col.sku': 'الكود',
  'col.product': 'المنتج',
  'col.ordered': 'المطلوب',
  'col.unitPrice': 'سعر الوحدة',
  'col.lineTotal': 'إجمالي السطر',
  'col.price': 'السعر',
  'col.onHand': 'في المخزن',
  'col.reserved': 'محجوز',
  'col.free': 'متاح',
  'col.reorder': 'حد إعادة الطلب',
  'col.state': 'الحالة',
  'col.restock': 'إعادة طلب',
  'col.when': 'الوقت',
  'col.movement': 'الحركة',
  'col.deltaOnHand': 'في المخزن',
  'col.deltaReserved': 'محجوز',
  'col.note': 'التفاصيل',

  'row.showLines': 'اعرض بنود {ref}',
  'row.short': 'ناقص {n}',
  'action.allocate': 'احجز',
  'action.topUp': 'كمّل الحجز',
  'action.fulfil': 'اشحن',
  'action.cancel': 'الغي',
  'action.add': 'زوّد',
  'aria.allocate': 'احجز مخزون للأوردر {ref}',
  'aria.fulfil': 'اشحن الأوردر {ref}',
  'aria.cancel': 'الغي الأوردر {ref}',
  'orders.empty': 'مفيش أوردرات في الفلتر ده.',
  'stock.empty': 'مفيش منتج بالفلتر ده.',
  'stock.head': 'الكتالوج والمخزون',
  'state.low': 'قرب يخلص',
  'state.ok': 'تمام',
  'restock.qtyAria': 'كمية إعادة الطلب للكود {sku}',
  'restock.addAria': 'زوّد مخزون الكود {sku}',

  'ledger.head': 'دفتر المخزون',
  'ledger.balanced': 'مطابق للمخزون',
  'ledger.unbalanced': 'فيه فرق',
  'ledger.intro':
    'سجل بس زيادة، مفيش تعديل ولا حذف. كل تغيير في الموجود أو المحجوز هو سطر واحد، فأي رقم في المخزون تقدر ترجعه للحركة اللي عملته.',
  'reason.restock': 'استلام',
  'reason.allocation': 'حجز',
  'reason.release': 'تحرير',
  'reason.fulfilment': 'شحن',
  'note.restock': 'استلام {n} وحدات',
  'note.allocation': 'حجز {n} للأوردر {ref}',
  'note.release': 'تحرير {n} من الأوردر {ref}',
  'note.fulfilment': 'شحن {n} من الأوردر {ref}',

  'status.pending': 'بانتظار الحجز',
  'status.partially_allocated': 'محجوز جزئيًا',
  'status.allocated': 'محجوز بالكامل',
  'status.fulfilled': 'اتشحن',
  'status.cancelled': 'ملغي',

  'dialog.new': 'أوردر جديد',
  'dialog.close': 'إغلاق',
  'field.customer': 'العميل',
  'field.customerAria': 'اسم العميل',
  'field.customerPlaceholder': 'الأوردر لمين؟',
  'field.lines': 'البنود',
  'line.productAria': 'المنتج في السطر {n}',
  'line.qtyAria': 'كمية السطر {n}',
  'line.remove': 'احذف',
  'line.removeAria': 'احذف السطر {n}',
  'line.add': 'زوّد سطر',
  'option.product': '{sku} · {name} (متاح {n})',
  'problem.customer': 'اكتب اسم العميل.',
  'problem.qty': 'كل سطر محتاج كمية صحيحة أكبر من صفر.',
  'problem.duplicate': 'كل منتج يظهر مرة واحدة. عدّل الكمية بدل ما تكرره.',
  'dialog.foot': 'الأوردر بيبدأ «بانتظار الحجز». احجزه عشان تحجز الكمية من المخزون.',
  'action.create': 'اعمل الأوردر',

  'error.insufficient_stock': 'الكمية المتاحة في المخزون مش كفاية للطلب ده.',
  'error.order_status': 'حالة الأوردر مش بتسمح بالإجراء ده.',
  'error.order_not_found': 'الأوردر مش موجود.',
  'error.product_not_found': 'المنتج مش موجود.',
  'error.invalid_quantity': 'الكمية لازم تكون رقم صحيح أكبر من صفر.',
  'error.invalid_input': 'فيه بيانات ناقصة أو مش مظبوطة.',

  'foot.demo': 'نسخة تجريبية ببيانات وهمية. مفيش عملاء ولا أوردرات ولا مخزون حقيقي.',
  'foot.source': 'الكود على GitHub',
  'foot.stack': 'TypeScript · React · Node · Vitest',
};

const messages: Record<Lang, Record<MessageKey, string>> = { ar, en };

export type Vars = Record<string, string | number>;

function interpolate(template: string, vars?: Vars): string {
  if (!vars) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  return interpolate(messages[lang][key], vars);
}

export function dirOf(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function isLang(value: unknown): value is Lang {
  return value === 'ar' || value === 'en';
}

/** Arabic counts need three forms; English only needs one. */
export function countOf(n: number, lang: Lang, unit: 'sku' | 'movement'): string {
  if (lang === 'en') {
    const plural = unit === 'sku' ? 'SKUs' : 'movements';
    return `${n} ${n === 1 ? (unit === 'sku' ? 'SKU' : 'movement') : plural}`;
  }
  if (unit === 'sku') {
    if (n === 1) return 'منتج واحد';
    if (n === 2) return 'منتجين';
    return n <= 10 ? `${n} منتجات` : `${n} منتج`;
  }
  if (n === 1) return 'حركة واحدة';
  if (n === 2) return 'حركتين';
  return n <= 10 ? `${n} حركات` : `${n} حركة`;
}

function readStoredLang(storage: Storage | undefined): Lang | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(LANG_STORAGE_KEY);
    return isLang(raw) ? raw : null;
  } catch {
    return null;
  }
}

/** `?lang=en` wins, so a link can point straight at either version. */
function readUrlLang(): Lang | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const value = new URLSearchParams(window.location.search).get('lang');
    return isLang(value) ? value : null;
  } catch {
    return null;
  }
}

function syncUrl(lang: Lang) {
  if (typeof window === 'undefined' || !window.history?.replaceState) {
    return;
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('lang', lang);
    window.history.replaceState(null, '', url.toString());
  } catch {
    // A blocked history API should never break the switch.
  }
}

function applyDocument(lang: Lang) {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.lang = lang;
  document.documentElement.dir = dirOf(lang);
}

interface LangContextValue {
  lang: Lang;
  dir: 'rtl' | 'ltr';
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  count: (n: number, unit: 'sku' | 'movement') => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({
  children,
  initialLang,
  storage,
}: {
  children: ReactNode;
  initialLang?: Lang;
  storage?: Storage;
}) {
  const store = storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
  const [lang, setLangState] = useState<Lang>(
    () => initialLang ?? readUrlLang() ?? readStoredLang(store) ?? DEFAULT_LANG,
  );

  useEffect(() => {
    applyDocument(lang);
  }, [lang]);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      applyDocument(next);
      syncUrl(next);
      try {
        store?.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // A blocked storage should never break the switch.
      }
    },
    [store],
  );

  const value = useMemo<LangContextValue>(
    () => ({
      lang,
      dir: dirOf(lang),
      setLang,
      t: (key, vars) => translate(lang, key, vars),
      count: (n, unit) => countOf(n, lang, unit),
    }),
    [lang, setLang],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangContextValue {
  const value = useContext(LangContext);
  if (!value) {
    throw new Error('useLang must be used inside LangProvider');
  }
  return value;
}
