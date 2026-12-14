import { daysBetween, parseISO } from './dates.js';
import { formatMoney, isSettled } from './money.js';

// key: [Arabic, English]
export const TEXT = {
  app: ['متابعة الاشتراكات', 'Subscription tracker'],
  today: ['اليوم', 'Today'], customers: ['الزبائن', 'Customers'], add: ['إضافة', 'Add'], reports: ['التقارير', 'Reports'], settings: ['الإعدادات', 'Settings'],
  nav: ['القائمة الرئيسية', 'Main menu'], back: ['رجوع', 'Back'], close: ['إغلاق', 'Close'], save: ['حفظ', 'Save'], edit: ['تعديل', 'Edit'], remove: ['حذف', 'Delete'], undo: ['تراجع', 'Undo'],
  needsAction: ['يحتاج متابعة اليوم', 'Needs action today'],
  late: ['منتهي', 'Expired'], soon: ['خلال 7 أيام', 'Within 7 days'], owing: ['عليهم مبالغ', 'Owe money'], ok: ['فعّال', 'Active'], all: ['الكل', 'All'],
  allDone: ['كل شيء تمام اليوم. لا يوجد ما يحتاج متابعة.', 'All clear today. Nothing needs action.'],
  expiredRel: ['انتهى {rel}', 'Expired {rel}'], expiresRel: ['ينتهي {rel}', 'Expires {rel}'],
  noSubs: ['بلا اشتراك', 'No subscription'],
  renew: ['تجديد', 'Renew'], renewTitle: ['تجديد {name}', 'Renew {name}'], until: ['حتى {date}', 'until {date}'],
  pickMonths: ['اضغط على المدة للتجديد', 'Tap a duration to renew'],
  renewed: ['تم التجديد حتى {date}', 'Renewed until {date}'], undone: ['تم التراجع', 'Undone'],
  whatsapp: ['واتساب', 'WhatsApp'], addPhone: ['أضف الرقم', 'Add phone'],
  payment: ['دفعة', 'Payment'], recordPayment: ['تسجيل دفعة', 'Record payment'], debt: ['دين', 'Debt'], addDebt: ['إضافة دين', 'Add debt'],
  howPaid: ['الدفع', 'Payment'], full: ['كامل', 'In full'], part: ['جزء', 'Part'], none: ['لم يدفع', 'Not paid'], old: ['مدفوع سابقاً', 'Paid before'],
  oldHint: ['لزبون حالي دفع قبل استعمال التطبيق. لن تُسجَّل أي دفعة.', 'For a current customer who paid before you used this app. No payment is recorded.'],
  paidAmount: ['المبلغ المدفوع', 'Amount paid'], payCurrency: ['عملة الدفع', 'Paid in'], USD: ['دولار', 'USD'], LBP: ['ليرة', 'LBP'],
  name: ['الاسم', 'Name'], phone: ['رقم الهاتف', 'Phone'], area: ['المنطقة أو البلدة', 'Area or village'], notes: ['ملاحظات', 'Notes'], optional: ['منطقة وملاحظات (اختياري)', 'Area and notes (optional)'],
  package: ['الباقة', 'Package'], price: ['السعر', 'Price'], currency: ['العملة', 'Currency'], months: ['المدة', 'Duration'], expires: ['تاريخ الانتهاء', 'Expires on'], amount: ['المبلغ', 'Amount'], date: ['التاريخ', 'Date'],
  addCustomer: ['إضافة زبون', 'Add customer'], editCustomer: ['تعديل الزبون', 'Edit customer'], addSub: ['إضافة اشتراك', 'Add subscription'], editSub: ['تعديل الاشتراك', 'Edit subscription'],
  stopSub: ['إيقاف الاشتراك', 'Stop subscription'], confirmStop: ['إيقاف اشتراك {name}؟ يبقى الزبون وسجل الدفعات.', 'Stop {name}? The customer and payment history stay.'],
  deleteCustomer: ['حذف الزبون', 'Delete customer'],
  confirmDelete: ['حذف {name} مع كل سجل الدفعات؟ سيتغير مجموع التقارير ولا يمكن التراجع. إذا توقف الزبون فقط، استعمل "إيقاف الاشتراك".', 'Delete {name} and all payment history? Report totals will change and this cannot be undone. If the customer only stopped, use "Stop subscription" instead.'],
  saved: ['تم الحفظ', 'Saved'], deleted: ['تم الحذف', 'Deleted'],
  subs: ['الاشتراكات', 'Subscriptions'], history: ['سجل الحساب', 'Account history'], noHistory: ['لا توجد حركات بعد.', 'No entries yet.'],
  charge: ['قيمة اشتراك أو دين', 'Charge'], confirmEntry: ['حذف هذه الحركة من الحساب؟', 'Delete this entry from the account?'],
  owedNow: ['الرصيد المستحق', 'Balance owed'], credit: ['رصيد للزبون', 'Customer credit'], settled: ['لا يوجد مبلغ مستحق', 'Nothing owed'], owesAmount: ['عليه {amount}', 'Owes {amount}'],
  search: ['ابحث بالاسم أو الرقم أو المنطقة', 'Search name, phone or area'], noMatch: ['لا توجد نتائج.', 'No matches.'], noCustomers: ['لا يوجد زبائن بعد.', 'No customers yet.'],
  collected: ['المقبوض هذا الشهر', 'Collected this month'], received: ['المستلم: {usd} + {lbp}', 'Received: {usd} + {lbp}'], stillOwed: ['مجموع الديون الآن', 'Total owed now'],
  dueNext: ['تجديدات الشهر التالي', 'Renewals next month'], dueCount: ['{n} بقيمة {amount}', '{n} worth {amount}'], noneDue: ['لا توجد تجديدات في الشهر التالي.', 'No renewals next month.'],
  prevMonth: ['الشهر السابق', 'Previous month'], nextMonth: ['الشهر التالي', 'Next month'],
  language: ['اللغة', 'Language'], rate: ['سعر الصرف: ليرة لكل دولار', 'Exchange rate: LBP per US dollar'], rateHint: ['تغيير السعر لا يغيّر الدفعات والديون المسجلة سابقاً.', 'Changing the rate does not change payments or debts already recorded.'],
  packages: ['الباقات', 'Packages'], addPackage: ['إضافة باقة', 'Add package'], editPackage: ['تعديل الباقة', 'Edit package'], confirmPackage: ['حذف باقة {name}؟ الاشتراكات الحالية تبقى كما هي.', 'Delete package {name}? Current subscriptions stay as they are.'],
  packageUpdated: ['تم الحفظ. تغيّر سعر {n} من الاشتراكات التي كانت على السعر القديم.', 'Saved. {n} subscriptions on the old price were updated.'],
  backup: ['النسخة الاحتياطية', 'Backup'], backupHint: ['بياناتك موجودة على هذا الهاتف فقط. احفظ الملف في مكان آخر، مثل Google Drive. الملف يحتوي أسماء وأرقام زبائنك، فلا ترسله لأحد.', 'Your data is only on this phone. Keep the file somewhere else, such as Google Drive. It holds your customers\' names and numbers, so do not share it.'],
  makeBackup: ['حفظ نسخة احتياطية', 'Save a backup'], restore: ['استرجاع من ملف', 'Restore from file'], lastBackup: ['آخر نسخة: {date}', 'Last backup: {date}'], never: ['لا يوجد', 'never'],
  backupDue: ['مرّ 7 أيام أو أكثر بلا نسخة احتياطية.', 'No backup for 7 days or more.'],
  restoreTitle: ['استرجاع النسخة', 'Restore backup'], restoreSummary: ['الملف سليم وفيه {customers} من الزبائن و{entries} حركة حساب.', 'The file is valid: {customers} customers and {entries} account entries.'],
  restoreWarn: ['سيحل محل بياناتك الحالية ({n} من الزبائن). احفظ نسخة من الحالية أولاً إذا كنت تحتاجها.', 'It will replace your current data ({n} customers). Save a backup of it first if you need it.'], restoreNow: ['استبدال البيانات', 'Replace my data'], restored: ['تم استرجاع البيانات', 'Data restored'],
  badBackup: ['هذا الملف ليس نسخة سليمة من التطبيق. لم يتغير شيء من بياناتك.', 'This file is not a valid backup from this app. None of your data changed.'], tooBig: ['الملف كبير جداً.', 'The file is too large.'],
  csv: ['ملف Excel / CSV', 'Excel / CSV file'], exportCsv: ['تصدير CSV', 'Export CSV'], importCsv: ['استيراد CSV', 'Import CSV'],
  csvHint: ['الأعمدة: Name, Phone, Area, Notes, Package, Price, Currency, Months, Expires. الاستيراد لا يجلب الدفعات والديون؛ لذلك استعمل النسخة الاحتياطية.', 'Columns: Name, Phone, Area, Notes, Package, Price, Currency, Months, Expires. Import does not bring payments or debts; use a backup for that.'],
  importTitle: ['مراجعة قبل الحفظ', 'Check before saving'], importReady: ['جاهز للإضافة: {n}', 'Ready to add: {n}'], importDup: ['موجود مسبقاً (لن يضاف): {n}', 'Already here (skipped): {n}'], importBad: ['فيه خطأ (لن يضاف): {n}', 'Has an error (skipped): {n}'],
  importNow: ['إضافة {n}', 'Add {n}'], imported: ['تمت إضافة {n}', 'Added {n}'], rowError: ['السطر {line}: {field}', 'Row {line}: {field}'], more: ['و{n} غيرها', 'and {n} more'],
  header: ['لا يوجد عمود Name أو الاسم', 'no Name column'], tooMany: ['عدد كبير جداً', 'too many'],
  storage: ['التخزين', 'Storage'], protectedYes: ['المتصفح وافق على حماية البيانات من الحذف التلقائي.', 'The browser agreed to protect the data from automatic clearing.'], protectedNo: ['المتصفح لم يؤكد حماية البيانات من الحذف التلقائي. ثبّت التطبيق على الهاتف واحفظ نسخاً احتياطية.', 'The browser has not confirmed protection from automatic clearing. Install the app on the phone and keep backups.'],
  sampleNote: ['هذه أسماء تجريبية. تُحذف تلقائياً عند إضافة أول زبون حقيقي.', 'These are sample customers. They are removed when you add your first real one.'], clearSamples: ['حذف التجريبي', 'Clear samples'],
  moved: ['نُقل {count} من الزبائن من النسخة القديمة. أضف أرقام هواتفهم ليعمل زر واتساب.', '{count} customers moved from the old version. Add their phone numbers to use WhatsApp.'], movedSkipped: ['تعذّرت قراءة {skipped} من السجلات القديمة. لم تُحذف من المتصفح.', '{skipped} old records could not be read. They were not deleted from the browser.'], gotIt: ['حسناً', 'OK'],
  eName: ['اكتب الاسم.', 'Enter the name.'], ePhone: ['رقم الهاتف غير صحيح. مثال: 71 123 456', 'The phone number is not valid. Example: 71 123 456'], ePrice: ['اكتب سعراً صحيحاً، مثل 25 أو 12.5', 'Enter a valid price, such as 25 or 12.5'], eAmount: ['اكتب مبلغاً صحيحاً أكبر من صفر.', 'Enter a valid amount above zero.'], eMonths: ['المدة يجب أن تكون بين 1 و60 شهراً.', 'The duration must be 1 to 60 months.'], eDate: ['اختر تاريخاً صحيحاً.', 'Choose a valid date.'], eFuture: ['لا يمكن أن يكون التاريخ في المستقبل.', 'The date cannot be in the future.'], eRate: ['اكتب سعر صرف صحيحاً، مثل 89500', 'Enter a valid rate, such as 89500'], ePackage: ['اختر باقة، أو أضف واحدة من الإعدادات.', 'Choose a package, or add one in Settings.'],
  error: ['حدث خطأ ولم يتم الحفظ. حاول مرة أخرى.', 'Something went wrong and nothing was saved. Try again.'],
  fatal: ['تعذّر فتح البيانات. تأكد أن المتصفح ليس في وضع التصفح الخاص وأن في الهاتف مساحة، ثم أعد فتح الصفحة.', 'The data could not be opened. Check that the browser is not in private mode and the phone has free space, then reopen the page.'],
  notFound: ['الصفحة أو الزبون غير موجود.', 'This page or customer does not exist.']
};

let lang = 'ar';
export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'ar';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

// Values are wrapped in direction-isolate marks, so $25 or an English name reads correctly inside Arabic.
export const t = (key, vars = {}) =>
  TEXT[key][lang === 'ar' ? 0 : 1].replace(/\{(\w+)\}/g, (_, k) => `\u2068${vars[k]}\u2069`);

const AR = 'ar-LB-u-nu-latn'; // Lebanese month names, Latin digits
const locale = () => lang === 'ar' ? AR : 'en-GB';
export const niceDate = (iso, l = locale()) => parseISO(iso).toLocaleDateString(l, { day: 'numeric', month: 'long', year: 'numeric' });
export const monthName = (month) => parseISO(month + '-01').toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
export const monthsText = (n) => new Intl.NumberFormat(locale(), { style: 'unit', unit: 'month', unitDisplay: 'long' }).format(n);
export function statusText(expires, today) {
  const n = daysBetween(today, expires);
  return t(n < 0 ? 'expiredRel' : 'expiresRel', { rel: new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(n, 'day') });
}

// The WhatsApp reminder is always in Arabic, whatever language the app shows.
export function reminder({ customer, sub, owedCents, today }) {
  const lines = [`مرحباً ${customer.name}،`];
  if (sub) {
    lines.push(sub.expires < today
      ? `نذكّركم بأن اشتراك ${sub.name} انتهى بتاريخ ${niceDate(sub.expires, AR)}.`
      : `نذكّركم بأن اشتراك ${sub.name} ينتهي بتاريخ ${niceDate(sub.expires, AR)}.`);
    lines.push(`قيمة التجديد: ${formatMoney(sub.price, sub.currency)}`);
  }
  if (owedCents > 0 && !isSettled(owedCents)) lines.push(`الرصيد المستحق: ${formatMoney(owedCents, 'USD')}`);
  lines.push('شكراً لكم.');
  return lines.join('\n');
}
