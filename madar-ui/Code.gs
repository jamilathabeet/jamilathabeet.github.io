// MADAR-SERVER v=77
/**
 * مدار · الإدارة والمتابعة المدرسية — الإصدار ٢٢
 * مدرسة جميلة بنت ثابت للتعليم الأساسي (١–٨)
 * مشروع مستقل عن تآزر: لا يقرأ بياناتها ولا يكتب فيها.
 */

// الدخول بالبريد الإلكتروني وكلمة المرور (لا يحتاج حساب Google):
// ١) شغّلي الدالة setup من المحرر، فيظهر «رمز تفعيل حساب المالكة» في سجل التنفيذ.
// ٢) افتحي رابط المنصة ← دخول الإدارة ← «تفعيل حساب المالكة»، وأدخلي بريدك والرمز وكلمة مرور.
// ٣) من «الإعدادات ← الحسابات والصلاحيات» أضيفي المديرة والمساعدة بالبريد وكلمة مرور، وحددي صلاحية كل واحدة.
// الزوار دون دخول: يرون التقارير العامة (بلا أسماء) وجداول المناوبة فقط، ويمكن إيقافهما من الإعدادات.
// نسيتِ كلمة مرور المالكة؟ شغّلي الدالة resetOwnerPassword من المحرر لرمز تفعيل جديد.

var VERSION = 22;
var TZ = 'Asia/Muscat';
var FOLDER_NAME = 'MADAR_PRIVATE';

/* ===================== كل المنطق الداخلي محصور هنا، ولا يُستدعى من المتصفح مباشرة ===================== */
/* نقاط الدخول الوحيدة القابلة للاستدعاء من المتصفح هي الدوال المعرّفة بعد هذه الكتلة. */
var MADAR_ = (function () {
/* ===================== تعريف الأقسام والحقول ===================== */
// [المفتاح، العنوان، النوع، الخيارات، مطلوب، يظهر في القائمة]
// الأنواع: t نص، ta نص طويل، n عدد، d تاريخ، tm وقت، s اختيار، st موظفة، su طالب، ow مسؤولة، sc مؤشرات الجولة
var FU = [
  ['action', 'الإجراء المتخذ', 'ta'],
  ['owner', 'المسؤولة عن المتابعة', 'ow', null, 0, 1],
  ['due', 'موعد المتابعة', 'd', null, 0, 1],
  ['status', 'حالة المتابعة', 's', ['قيد التنفيذ', 'مكتملة', 'تحتاج متابعة أخرى'], 0, 1],
  ['result', 'نتيجة الإجراء', 'ta'],
  ['impact', 'الأثر', 'ta']
];

// أنواع الإجازة (للغياب الكامل)، مطابقة لقائمة «نوع الإجازة» في نظام مورد، مع إضافة مرضية ووفاة (غير موجودتين في مورد بهذا الشكل) وعذر قهري/دون عذر لتغطية حالات التغيب غير المرتبط بإجازة مقررة.
// نتائج التحصيل (تحليل المستويات أ–هـ) للحلقة الثانية فقط؛ الحلقة الأولى (١–٤) لها ملف وتحليل مستقلان
var RES_GRADES = ['الخامس', 'السادس', 'السابع', 'الثامن'];
function resGrade_(v) {
  var s = String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/الصف|صف/g, '').replace(/[\s\-_.]/g, '');
  var m = { '5': 0, '6': 1, '7': 2, '8': 3, 'خامس': 0, 'سادس': 1, 'سابع': 2, 'ثامن': 3, 'الخامس': 0, 'السادس': 1, 'السابع': 2, 'الثامن': 3 };
  return m[s] != null ? RES_GRADES[m[s]] : String(v == null ? '' : v).trim();
}
// الأرقام العربية المشرقية (٠١٢…) والفارسية (۰۱۲…) تُكتب بالأرقام 0–9، حتى لا يصير «٢٠٢٦» و«2026» عامين مختلفين
function dig_(v) {
  return String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; });
}
// علامات غير مرئية (اتجاه الكتابة ونحوها) قد تضيفها لوحة المفاتيح أو النسخ، فتجعل «2026» عامين يبدوان متطابقين
function inv_(v) { return String(v == null ? '' : v).replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u00AD]/g, '').replace(/\u00A0/g, ' '); }
function resNorm_(d) {
  if (!d || typeof d !== 'object') return d;
  if (d.year != null && d.year !== '') d.year = dig_(inv_(d.year)).replace(/\s*([\/\-–])\s*/g, '$1').replace(/\s+/g, ' ').trim().replace(/(\d)\s*م$/, '$1');
  if (d.section != null && d.section !== '') d.section = dig_(inv_(d.section)).replace(/\s+/g, ' ').trim();
  if (typeof d.subject === 'string') d.subject = inv_(d.subject).replace(/\s+/g, ' ').trim();
  return d;
}
// اسم المادة للمطابقة فقط: «مادة العلوم» = «العلوم»، و«الإسلامية» = «الاسلامية»
function subjK_(s) { return inv_(s).replace(/^\s*ماد[ةه]\s+/, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
// توحيد كتابة اسم المادة: يُعتمد الاسم الأكثر استعمالًا، ويُفضَّل ما لا يبدأ بكلمة «مادة»
function subjCanon_(L) {
  var c = {}, best = {};
  L.forEach(function (d) { if (!d || typeof d.subject !== 'string' || !d.subject) return; var k = subjK_(d.subject); (c[k] = c[k] || {})[d.subject] = (c[k][d.subject] || 0) + 1; });
  Object.keys(c).forEach(function (k) { var b = null; Object.keys(c[k]).forEach(function (s) { var sc = c[k][s] - (/^\s*ماد[ةه]\s/.test(s) ? 1e6 : 0); if (!b || sc > b.sc) b = { s: s, sc: sc }; }); best[k] = b.s; });
  L.forEach(function (d) { if (d && typeof d.subject === 'string' && d.subject) d.subject = best[subjK_(d.subject)] || d.subject; });
  return L;
}
var LEAVE_TYPES = ['مرضية', 'وفاة', 'إجازة أبوة', 'اجازة أداء امتحان', 'اجازة اعتيادية', 'اجازة العدة', 'اجازة امومة', 'اجازة بدل راحة', 'اجازة تفرغ علمى', 'اجازة تمثيل السلطنة', 'اجازة حج', 'اجازة دراسية', 'اجازة رعاية طفل بدون راتب', 'اجازة زواج', 'عذر قهري/طارئ', 'دون عذر', 'أخرى'];

var TYPES = {
  staff: { sec: 'admin', t: 'القاعدة المهنية للهيئتين', one: 'موظفة', key: ['name'], f: [
    ['name', 'الاسم', 't', null, 1, 1],
    ['spec', 'التخصص', 't', null, 0, 1],
    ['cat', 'الفئة الوظيفية', 's', ['الهيئة التدريسية', 'فنية', 'مساندة'], 1, 1],
    ['state', 'الحالة الوظيفية', 's', ['على رأس العمل', 'في إجازة', 'منتدبة', 'أخرى'], 0, 1],
    ['leaveType', 'نوع الإجازة', 's', LEAVE_TYPES, 0, 1],
    ['grades', 'الصفوف التي تدرّسها', 't'],
    ['load', 'النصاب الأسبوعي', 'n', null, 0, 1],
    ['exp', 'سنوات الخبرة', 'n'],
    ['duties', 'اللجان والتكليفات', 'ta']
  ]},
  attend: { sec: 'admin', t: 'الغياب والاستئذان', one: 'غياب أو استئذان', key: ['staff', 'date', 'kind'], f: [
    ['staff', 'الموظفة', 'st', null, 1, 1],
    ['kind', 'النوع', 's', ['غياب', 'استئذان', 'تأخر'], 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['days', 'عدد الأيام', 'n', null, 0, 1],
    ['leave', 'نوع الإجازة (للغياب)', 's', LEAVE_TYPES, 0, 1],
    ['reason', 'سبب الاستئذان (تصنيف فقط)', 's', ['مهمة رسمية', 'ظرف شخصي', 'ظرف صحي', 'أخرى']],
    ['note', 'ملاحظة مختصرة', 't']
  ]},
  preq: { sec: 'admin', t: 'طلبات الاستئذان', one: 'طلب استئذان', key: ['rid'], f: [
    ['staff', 'المعلمة', 'st', null, 1, 1],
    ['date', 'من تاريخ', 'd', null, 1, 1],
    ['toDate', 'إلى تاريخ (إن استمر لعدة أيام)', 'd', null, 0, 1],
    ['from', 'من الساعة', 'tm', null, 0, 1],
    ['to', 'إلى الساعة', 'tm', null, 0, 1],
    ['reason', 'سبب الاستئذان (تصنيف فقط)', 's', ['مهمة رسمية', 'ظرف شخصي', 'ظرف صحي', 'أخرى'], 1, 1],
    ['leaveType', 'نوع الإجازة (إن كان الطلب إجازة لا استئذانًا بالساعة)', 's', LEAVE_TYPES, 0, 1],
    ['decision', 'القرار', 's', ['بانتظار الاعتماد', 'معتمد', 'مرفوض'], 1, 1],
    ['rid', 'رقم الطلب', 't']
  ]},
  aact: { sec: 'admin', t: 'الملاحظات والإجراءات الإدارية', one: 'ملاحظة إدارية', key: ['date', 'subject'], fu: 1, f: [
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['subject', 'الموضوع', 't', null, 1, 1],
    ['staff', 'الموظفة (إن وجدت)', 'st', null, 0, 1],
    ['leaveType', 'نوع الإجازة (إن كانت الملاحظة بخصوص إجازة)', 's', LEAVE_TYPES, 0, 1],
    ['note', 'الملاحظة', 'ta']
  ]},
  prep: { sec: 'tech', t: 'التحضير في منصة نور', one: 'متابعة تحضير', key: ['teacher', 'date'], fu: 1, f: [
    ['teacher', 'المعلمة', 'st', null, 1, 1],
    ['date', 'تاريخ المتابعة', 'd', null, 1, 1],
    ['state', 'حالة التحضير', 's', ['مستوفي', 'يحتاج إكمال', 'لم يتم التحضير'], 1, 1],
    ['note', 'الملاحظات', 't']
  ]},
  curr: { sec: 'tech', t: 'سير المناهج', one: 'متابعة منهج', key: ['teacher', 'subject', 'grade', 'sections', 'date'], fu: 1, f: [
    ['by', 'المتابعة حسب', 's', ['المعلمة', 'الصف'], 0, 0],
    ['teacher', 'المعلمة', 'st', null, 0, 1],
    ['subject', 'المادة', 't', null, 1, 1],
    ['grade', 'الصف', 't', null, 0, 1],
    ['sections', 'الشعب', 't', null, 0, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['state', 'سير المنهج', 's', ['وفق الخطة', 'متأخر', 'متقدم'], 1, 1],
    ['lag', 'عدد الدروس المتأخرة', 'n', null, 0, 1],
    ['note', 'الملاحظات', 'ta'],
    ['plan', 'خطة التعويض', 'ta']
  ]},
  round: { sec: 'tech', t: 'جولات التعلم', one: 'جولة', key: ['kind', 'date', 'grade', 'section'], f: [
    ['kind', 'نوع الجولة', 's', ['البيئة الصفية', 'تنظيم السبورة'], 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['grade', 'الصف', 't', null, 0, 1],
    ['section', 'الشعبة', 't', null, 0, 1],
    ['subject', 'المادة', 't'],
    ['teacher', 'المعلمة (اختياري)', 'st'],
    ['sc', 'المؤشرات', 'sc'],
    ['evid', 'الشواهد والملاحظات', 'ta'],
    ['ph', 'صور المشاهد', 'ph'],
    ['recs', 'التوصيات والإجراءات (عند الحاجة فقط)', 'ta']
  ]},
  // الزيارات الإشرافية للمعلمات (استمارة الوزارة: ١٣ بندًا، ١ متميز … ٥ يحتاج إلى تدخل)
  tvisit: { sec: 'tech', t: 'الزيارات الإشرافية للمعلمات', one: 'زيارة إشرافية', key: ['teacher', 'date', 'by'], fu: 1, f: [
    ['teacher', 'المعلمة', 'st', null, 1, 1],
    ['date', 'تاريخ الزيارة', 'd', null, 1, 1],
    ['by', 'الزائر', 't', null, 0, 1],
    ['job', 'وظيفة الزائر', 't'],
    ['subject', 'المادة / المجال', 't', null, 0, 1],
    ['grade', 'الصف / الشعبة', 't'],
    ['period', 'الحصة', 't'],
    ['lesson', 'عنوان الدرس', 't'],
    ['no', 'رقم الزيارة', 't'],
    ['form', 'الاستمارة', 't'],
    // بنود استمارة غير استمارة المعلم (معلم أول، أخصائي…): بند في كل سطر
    ['items', 'بنود الاستمارة', 'ta'],
    ['lv', 'الحكم العام', 's', ['متميز', 'جيد', 'ملائم', 'غير ملائم', 'يحتاج إلى تدخل'], 0, 1],
    ['gav', 'متوسط تقدير الزيارة (إن لم تُذكر البنود)', 'n'],
    ['rt', 'تقدير بنود الاستمارة', 'sv'],
    ['good', 'جوانب الإجادة في الأداء وأدلتها', 'ta'],
    ['dev', 'الجوانب التي تحتاج إلى تطوير في الأداء وأدلتها', 'ta'],
    ['notes', 'الملاحظات', 'ta'],
    ['sup', 'الدعم المقدم', 'ta'],
    ['recs', 'التوصيات', 'ta']
  ]},
  // الدعم الذي تقدمه الإدارة للمعلمة (يظهر في ملفها)
  tsup: { sec: 'tech', t: 'الدعم المقدم للمعلمات', one: 'دعم مقدم', key: ['teacher', 'date', 'kind', 'area'], f: [
    ['teacher', 'المعلمة', 'st', null, 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['kind', 'نوع الدعم', 's', ['مداولة إشرافية', 'قراءة موجهة', 'مشغل / ورشة', 'تبادل زيارات', 'درس تطبيقي', 'تدريس تشاركي', 'حلقة نقاشية', 'خطة علاجية', 'متابعة', 'أخرى'], 1, 1],
    ['area', 'مجال الدعم', 's', ['التحصيل الدراسي', 'التقدم الدراسي', 'مهارات التعلم', 'الهوية والقيم', 'الأمن والسلامة', 'التخطيط', 'الإدارة الصفية', 'استراتيجيات التدريس', 'المصادر والموارد', 'أساليب التقويم', 'التقويم الذاتي والتطوير المهني', 'أخلاقيات المهنة', 'المبادرات والأنشطة', 'أخرى'], 0, 1],
    ['by', 'قدّمته', 't', null, 0, 1],
    ['details', 'تفاصيل الدعم', 'ta'],
    ['result', 'الأثر والمتابعة', 'ta']
  ]},
  // زيارات المشرفين والفرق الإشرافية للمدرسة (تقرير «الزيارات المدرسية» في نظام الوزارة)
  schv: { sec: 'school', t: 'زيارات المشرفين للمدرسة', one: 'زيارة للمدرسة', key: ['date', 'by'], f: [
    ['date', 'تاريخ الزيارة', 'd', null, 1, 1],
    ['by', 'اسم الزائر', 't', null, 1, 1],
    ['job', 'الوظيفة', 't'],
    ['dept', 'الجهة', 't', null, 0, 1],
    ['kind', 'نوعية الزيارة', 's', ['إشرافية', 'استطلاعية', 'أخرى'], 0, 1],
    ['visited', 'المزار (المعلمات / الموظفات، يُترك فارغًا إن كانت الزيارة للمدرسة)', 't', null, 0, 1],
    ['topic', 'موضوع الزيارة', 'ta'],
    ['arrive', 'وقت الوصول', 't'],
    ['leave', 'وقت الانصراف', 't'],
    ['opinion', 'رأي الزائر', 'ta'],
    ['recs', 'التوصيات', 'ta'],
    ['act', 'ما نُفّذ من التوصيات', 'ta']
  ]},
  student: { sec: 'stu', t: 'البيانات الأساسية للطلبة', one: 'طالبة', key: ['code'], f: [
    ['code', 'الرمز الداخلي', 't', null, 1, 1],
    ['grade', 'الصف', 't', null, 1, 1],
    ['section', 'الشعبة', 't', null, 0, 1],
    ['name', 'الاسم (اختياري، لا يظهر في التقارير)', 't']
  ]},
  scase: { sec: 'stu', t: 'متابعة الطلبة', one: 'حالة طالبة', key: ['student', 'grade', 'section', 'kind', 'date'], fu: 1, f: [
    ['student', 'رمز الطالبة', 'su', null, 1, 1],
    ['grade', 'الصف', 't', null, 0, 1],
    ['section', 'الشعبة', 't', null, 0, 1],
    ['kind', 'نوع الحالة', 's', ['غياب', 'تأخر', 'سلوكية', 'تحصيلية', 'فردية'], 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['days', 'عدد الأيام (للغياب)', 'n'],
    ['desc', 'وصف مختصر', 'ta'],
    ['parent', 'التواصل مع ولي الأمر', 's', ['لم يتم', 'اتصال هاتفي', 'حضور ولي الأمر', 'رسالة'], 0, 1]
  ]},
  // التواصل مع أولياء الأمور ولقاءاتهم، والأنشطة والفعاليات
  fam: { sec: 'stu', t: 'أولياء الأمور والأنشطة', one: 'تواصل أو نشاط', key: ['kind', 'date', 'title', 'grade', 'section', 'student'], f: [
    ['kind', 'النوع', 's', ['تواصل مع ولي أمر', 'لقاء أولياء الأمور', 'نشاط أو فعالية', 'مشاركة مجتمعية'], 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['title', 'الموضوع', 't', null, 1, 1],
    ['way', 'طريقة التواصل', 's', ['اتصال هاتفي', 'حضور إلى المدرسة', 'رسالة', 'لقاء عن بُعد']],
    ['grade', 'الصف', 't', null, 0, 1],
    ['section', 'الشعبة', 't', null, 0, 1],
    ['student', 'رمز الطالبة (إن كان بشأن طالبة)', 'su'],
    ['n', 'عدد الحضور', 'n', null, 0, 1],
    ['by', 'المنفّذة', 'st', null, 0, 1],
    ['note', 'ما تم أو اتُّفق عليه', 'ta']
  ]},
  res: { sec: 'stats', t: 'نتائج التحصيل', one: 'نتيجة', key: ['year', 'term', 'examNo', 'grade', 'section', 'subject'], f: [
    ['year', 'العام الدراسي', 't', null, 1, 1],
    ['term', 'الفصل', 's', ['الأول', 'الثاني'], 1, 1],
    ['examNo', 'الاختبار', 's', ['الأول', 'الثاني', 'النهائي'], 1, 1],
    ['grade', 'الصف', 's', RES_GRADES, 1, 1],
    ['section', 'الشعبة', 't', null, 0, 1],
    ['subject', 'المادة', 't', null, 1, 1],
    ['n', 'عدد الطلبة', 'n', null, 1, 1],
    ['avg', 'المتوسط ٪', 'n', null, 0, 1],
    ['m75', 'عدد ٧٥٪ فأعلى (الإتقان)', 'n'],
    ['g70', 'عدد أقل من ٧٠٪ (الفجوة)', 'n'],
    ['l50', 'عدد أقل من ٥٠٪', 'n'],
    ['l40', 'عدد أقل من ٤٠٪ (تدخل سريع)', 'n'],
    ['maxScore', 'الدرجة النهائية للاختبار (عند إدخال الدرجات)', 'n'],
    ['aCnt', 'عدد المستوى أ', 'n'],
    ['bCnt', 'عدد المستوى ب', 'n'],
    ['cCnt', 'عدد المستوى ج', 'n'],
    ['dCnt', 'عدد المستوى د', 'n'],
    ['eCnt', 'عدد المستوى هـ', 'n'],
    ['strong', 'نسبة القوة ٪', 'n'],
    ['mid', 'نسبة المتوسط ٪', 'n'],
    ['weak', 'نسبة الضعف ٪', 'n']
  ]},
  task: { sec: 'work', t: 'القرارات والتكليفات', one: 'قرار أو تكليف', key: ['title', 'date'], fu: 1, f: [
    ['kind', 'النوع', 's', ['قرار', 'تكليف', 'توزيع مسؤولية'], 1, 1],
    ['title', 'القرار أو التكليف', 't', null, 1, 1],
    ['date', 'التاريخ', 'd', null, 0, 1],
    ['src', 'المصدر', 't'],
    ['plan', 'الخطة', 's', ['خطة تنفيذ توصيات زيارات المشرفين', 'الاستعداد للمراجعة الخارجية']],
    ['axis', 'المجال', 's', ['التحصيل الدراسي والتقويم', 'الممارسات التدريسية والإنماء المهني', 'الطلبة والبرامج', 'الإدارة المدرسية', 'القيادة والإدارة المدرسية', 'التعليم والتعلم', 'نواتج التعلم والتحصيل الدراسي', 'رعاية الطلبة وانضباطهم', 'البيئة المدرسية والأمن والسلامة', 'التنمية المهنية للهيئة التعليمية والإدارية', 'الشراكة المجتمعية', 'التقييم الذاتي وضمان الجودة', 'الأدلة والشواهد والتوثيق']],
    ['ref', 'ورد في الزيارات', 't'],
    ['how', 'آلية التنفيذ', 'ta'],
    ['evidence', 'دليل الإنجاز', 't'],
    ['link', 'رابط الشاهد', 'ta'],
    ['pri', 'الأولوية', 's', ['عاجلة', 'متوسطة', 'مستمرة']]
  ]},
  chal: { sec: 'work', t: 'التحديات والمعوقات', one: 'تحدٍّ', key: ['title'], fu: 1, f: [
    ['title', 'التحدي', 't', null, 1, 1],
    ['cat', 'التصنيف', 's', ['إدارية', 'مالية', 'فنية', 'أخرى'], 1, 1],
    ['by', 'مقدّمة التحدي', 'st', null, 0, 1],
    ['term', 'الفصل الدراسي', 's', ['الفصل الأول', 'الفصل الثاني'], 0, 1],
    ['date', 'التاريخ', 'd', null, 0, 1],
    ['desc', 'الوصف', 'ta'],
    ['addressed', 'الجهة التي تمت مخاطبتها', 't', null, 0, 1],
    ['plan', 'الخطة', 's', ['خطة تنفيذ توصيات زيارات المشرفين']],
    ['ref', 'ورد في الزيارات', 't'],
    ['how', 'الإجراء المقترح', 'ta'],
    ['party', 'الجهة المختصة', 't'],
    ['pri', 'الأولوية', 's', ['عاجلة', 'متوسطة', 'مستمرة']]
  ]},
  duty: { sec: 'work', t: 'المناوبة والحافلات والصيانة والسلامة', one: 'ملاحظة متابعة', key: ['kind', 'date', 'note'], fu: 1, f: [
    ['kind', 'المجال', 's', ['المناوبة', 'الحافلات', 'الصيانة', 'الأمن والسلامة'], 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['note', 'الملاحظة', 'ta', null, 1, 1]
  ]},
  // جداول المناوبة: لا تظهر كقوائم، بل في صفحتين خاصتين داخل «تنظيم العمل»
  dweek: { sec: '', hide: 1, t: 'جدول المناوبة الأسبوعي', one: 'جدول المناوبة الأسبوعي', key: ['wk'], f: [
    ['wk', 'المعرّف', 't', null, 1],
    ['from', 'يبدأ العمل به من', 'd', null, 0, 1],
    ['days', 'المناوبات', 'dw']
  ]},
  dmonth: { sec: '', hide: 1, t: 'جدول المناوبة الشهري', one: 'جدول المناوبة الشهري', key: ['month'], f: [
    ['month', 'الشهر', 't', null, 1, 1],
    ['days', 'الأيام', 'dm']
  ]},
  // متابعة الطابور الصباحي: سجل واحد لكل يوم، فيه حالة كل معلمة (حاضرة/متأخرة/معفاة/لم تحضر) ومشاركتها
  morn: { sec: '', hide: 1, t: 'متابعة الطابور الصباحي', one: 'متابعة الطابور', key: ['date'], f: [
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['att', 'الحضور', 'mn'],
    ['note', 'ملاحظات المجموعات', 'ta'],
    ['grp', 'المجموعات التي أرسلت', 'ta']
  ]},
  // ترتيب مجموعات الطابور كما تضعه الإدارة (سجل واحد). بدونه تكون المجموعات حسب التخصص
  mgrp: { sec: '', hide: 1, t: 'ترتيب مجموعات الطابور', one: 'ترتيب مجموعات الطابور', key: ['kind'], f: [
    ['kind', 'النوع', 't', null, 1],
    ['cfg', 'المجموعات', 'mg']
  ]},
  // نقاط القوة وأولويات التطوير والملاحظات كما عدّلتها الإدارة: سجل لكل مادة (أو للمدرسة) في الاختبار أو في الزيارات. الخانة الفارغة = النص التلقائي
  anote: { sec: '', hide: 1, t: 'نقاط القوة وأولويات التطوير', one: 'تعديل نقاط القوة والأولويات', key: ['scope'], f: [
    ['scope', 'النطاق', 't', null, 1, 1],
    ['st', 'نقاط القوة', 'ta'],
    ['pr', 'أولويات التطوير', 'ta'],
    ['note', 'ملاحظات', 'ta']
  ]},
  // خاص بمالكة المنصة وحدها: لا يُرسَل لأي حساب آخر، ولا يُحفظ أو يُحذف إلا منها
  svisit: { sec: '', hide: 1, own: 1, t: 'زياراتي الإشرافية', one: 'زيارة إشرافية', key: ['date', 'by'], f: [
    ['date', 'تاريخ الزيارة', 'd', null, 1, 1],
    ['no', 'رقم الزيارة', 'n', null, 0, 1],
    ['by', 'اسم الزائر', 't', null, 0, 1],
    ['job', 'وظيفة الزائر', 't', null, 0, 1],
    ['rt', 'تقدير بنود التقويم', 'sv'],
    ['good', 'جوانب الإجادة في الأداء وأدلتها', 'ta'],
    ['dev', 'الجوانب التي تحتاج إلى تطوير في الأداء وأدلتها', 'ta'],
    ['notes', 'الملاحظات', 'ta'],
    ['sup', 'الدعم المقدم', 'ta'],
    ['recs', 'التوصيات', 'ta'],
    ['act', 'ما نفّذتُه من التوصيات وأدلته', 'ta']
  ]},
  // ملف إنجاز مالكة المنصة: خاص بها كذلك، وصوره وملفاته في مجلد مستقل لا يصل إليه أي حساب آخر
  port: { sec: '', hide: 1, own: 1, t: 'ملف إنجازي', one: 'إنجاز', key: ['title', 'date'], f: [
    ['title', 'عنوان الإنجاز', 't', null, 1, 1],
    ['date', 'التاريخ', 'd', null, 1, 1],
    ['term', 'الفصل الدراسي', 's', ['الفصل الأول', 'الفصل الثاني'], 0, 1],
    ['cat', 'المجال', 's', ['القيادة والتخطيط', 'المتابعة الإدارية', 'المتابعة الفنية', 'الإنماء المهني', 'التحصيل الدراسي', 'شؤون الطلبة', 'الأنشطة والفعاليات', 'المبادرات والمشاريع', 'الشراكة مع الأسرة والمجتمع', 'التكريم والشهادات', 'أخرى'], 0, 1],
    ['desc', 'نبذة بسيطة', 'ta'],
    ['ph', 'الصور', 'ph'],
    ['pdf', 'ملفات PDF', 'pf'],
    ['links', 'الروابط (رابط في كل سطر)', 'ta'],
    ['auto', 'مصدر الإنجاز التلقائي', 't'],
    ['off', 'مخفي من الملف', 't']
  ]},
  portc: { sec: '', hide: 1, own: 1, t: 'غلاف ملف الإنجاز', one: 'غلاف ملف الإنجاز', key: ['kind'], f: [
    ['kind', 'النوع', 't', null, 1],
    ['name', 'الاسم كما يظهر على الغلاف', 't'],
    ['job', 'المسمى الوظيفي', 't'],
    ['intro', 'نبذة تعريفية على الغلاف (اختيارية)', 'ta'],
    ['ph', 'صورة الغلاف (اختيارية)', 'ph']
  ]}
};

var DEFAULT_SETTINGS = {
  school: 'مدرسة جميلة بنت ثابت للتعليم الأساسي (١–٨)',
  motto: 'متابعة دقيقة · إدارة فاعلة · قرار مستنير',
  logo: 'https://tazurom.com/img/p-7abc1505c3.jpg',
  owners: ['المديرة', 'المساعدة الإدارية', 'المساعدة الفنية'],
  absLimit: 5,
  pubReports: true,
  pubDuty: true,
  secs: {},
  goals: [],
  env: ['نظافة الصف وترتيبه', 'التهوية والإضاءة المناسبتان', 'ترتيب المقاعد بما يخدم التعلم', 'ركن تعلم أو مصادر مفعّل', 'عرض أعمال الطالبات وتحديثها', 'وسائل تعليمية مناسبة للدرس', 'قواعد الصف معروضة ومفعّلة', 'وضوح أهداف التعلم للطالبات', 'مناخ صفي آمن ومحفز', 'توظيف التقنية في التعلم'],
  board: ['تقسيم السبورة تقسيمًا واضحًا', 'كتابة التاريخ الهجري والميلادي', 'كتابة عنوان الدرس', 'كتابة أهداف الدرس', 'وضوح الخط وتناسق حجمه', 'استخدام الألوان استخدامًا هادفًا', 'ترتيب المحتوى وتسلسله', 'تخصيص جزء للمفردات أو المفاهيم', 'تدوين الواجب أو المهمة', 'نظافة السبورة وخلوها من غير المطلوب', 'ملخص أو خريطة مفاهيم للدرس']
};

/* ===================== الدخول والصلاحيات ===================== */
// الواجهة (Index.html) تُقرأ أحدث نسخة منها من مستودع موقع المدرسة على GitHub، فتصل تحسينات العرض دون نسخ ولصق.
// إن تعذّر الجلب، أو كانت النسخة تحتاج خادمًا أحدث من هذا، أو أقدم من النسخة المحفوظة هنا: تُعرض Index.html المحفوظة في المشروع.
// للإيقاف: ورقة «ui» في قاعدة البيانات، السطر enabled = false
var UI_API = 51;
var UI_REPO = 'https://raw.githubusercontent.com/jamilathabeet/jamilathabeet.github.io/';
var UI_SRC = UI_REPO + 'refs/heads/claude/intelligent-mendel-0g3jur/madar-ui/Index.html';
function uiMark_(h) { var m = String(h || '').slice(0, 600).match(/<!--MADAR-UI v=(\d+) api=(\d+)-->/); return m ? { v: +m[1], api: +m[2] } : null; }
function uiCfg_() {
  var o = { on: true, src: UI_SRC };
  try {
    var sh = ss_().getSheetByName('ui');
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
      var k = String(r[0]).trim(), v = String(r[1]).trim();
      if (k === 'enabled') o.on = !/^(false|no|0|off|لا)$/i.test(v);
      if (k === 'src' && v.indexOf(UI_REPO) === 0 && /\.html$/.test(v)) o.src = v;
    });
  } catch (e) {}
  return o;
}
function uiStatus_(msg) {
  try {
    var ss = ss_(), sh = ss.getSheetByName('ui') || ss.insertSheet('ui');
    if (sh.getLastRow() < 1) sh.appendRow(['key', 'value']);
    var n = sh.getLastRow(), at = -1;
    if (n > 1) sh.getRange(2, 1, n - 1, 1).getValues().forEach(function (r, j) { if (String(r[0]) === 'status') at = j + 2; });
    var row = ['status', now_() + ' ' + msg];
    if (at > 0) sh.getRange(at, 1, 1, 2).setValues([row]); else sh.appendRow(row);
  } catch (e) {}
}
function uiHtml_(fresh) {
  var cache = CacheService.getScriptCache();
  if (!fresh) {
    var n = Number(cache.get('ui_n'));
    if (n === 0 && cache.get('ui_n') === '0') return { html: null, msg: 'cached: local' };
    if (n > 0) {
      var ks = []; for (var i = 0; i < n; i++) ks.push('ui_' + i);
      var parts = cache.getAll(ks), s = '';
      for (var j = 0; j < n && s != null; j++) s = parts['ui_' + j] == null ? null : s + parts['ui_' + j];
      if (s) return { html: s, msg: 'cached: remote' };
    }
  }
  var html = null, msg = '';
  try {
    var cfg = uiCfg_();
    if (!cfg.on) msg = 'local: disabled';
    else {
      var r = UrlFetchApp.fetch(cfg.src, { muteHttpExceptions: true, followRedirects: true }), code = r.getResponseCode();
      var t = code === 200 ? r.getContentText('UTF-8') : '', mk = uiMark_(t), loc = uiMark_(HtmlService.createHtmlOutputFromFile('Index').getContent());
      if (code !== 200) msg = 'local: http ' + code;
      else if (!mk || t.length < 50000 || t.indexOf('</html>') < 0) msg = 'local: invalid file';
      else if (mk.api > UI_API) msg = 'local: needs server api ' + mk.api;
      else if (loc && mk.v < loc.v) msg = 'local: project copy is newer (v' + loc.v + ')';
      else { html = t; msg = 'remote v' + mk.v; }
    }
  } catch (e) { msg = 'local: ' + e.message; }
  try {
    if (html) { var o = {}, k = 0; for (var q = 0; q < html.length; q += 30000) o['ui_' + (k++)] = html.slice(q, q + 30000); o.ui_n = String(k); cache.putAll(o, 300); }
    else cache.put('ui_n', '0', 300);
  } catch (e) {}
  uiStatus_(msg);
  return { html: html, msg: msg };
}
function uiCheck() { return uiHtml_(true).msg; }
function doGet() {
  var u = null; try { u = uiHtml_(false); } catch (e) { u = null; }
  return (u && u.html ? HtmlService.createHtmlOutput(u.html) : HtmlService.createHtmlOutputFromFile('Index')).setTitle('مدار · الإدارة والمتابعة المدرسية')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

var CUR = null; // الحساب الحالي في الطلب: { email, name, role }
var ROLES = { owner: 'مالكة المنصة', edit: 'إدخال وتعديل', view: 'اطلاع وطباعة' };
function users_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('USERS') || '{}'); } catch (e) { return {}; } }
function saveUsers_(u) { PropertiesService.getScriptProperties().setProperty('USERS', JSON.stringify(u)); }
function hasOwner_() { var u = users_(); return Object.keys(u).some(function (k) { return u[k].role === 'owner'; }); }
function salt_() { return Utilities.getUuid().replace(/-/g, ''); }
// كلمات المرور لا تُحفظ نصًّا، بل بصمة مشفرة (SHA-256 مكررة مع ملح خاص بكل حساب)
function hash_(pw, salt) {
  var h = salt + '|' + pw;
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + salt, Utilities.Charset.UTF_8));
  return h;
}
function normEmail_(e) { return String(e || '').trim().toLowerCase(); }
function checkEmail_(e) { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 120) throw new Error('البريد الإلكتروني غير صحيح.'); }
function checkPw_(pw) {
  pw = String(pw || '');
  if (pw.length < 8) throw new Error('كلمة المرور يجب أن تكون ٨ أحرف أو أرقام على الأقل.');
  if (pw.length > 100) throw new Error('كلمة المرور طويلة جدًا.');
}
function cache_() { return CacheService.getScriptCache(); }
function newSession_(email, u) {
  var t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache_().put('S_' + t, email + '|' + (u.gen || 0), 21600);
  return t;
}
// الجلسة تبقى ٦ ساعات من آخر استخدام، وتنتهي فورًا عند تغيير كلمة المرور أو تعطيل الحساب
function session_(token) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  var v = cache_().get('S_' + token); if (!v) return null;
  var i = v.lastIndexOf('|'), email = v.slice(0, i), u = users_()[email];
  if (!u || !u.active || String(u.gen || 0) !== v.slice(i + 1)) { cache_().remove('S_' + token); return null; }
  cache_().put('S_' + token, v, 21600);
  return { email: email, name: u.name || '', role: u.role };
}
function auth_() { if (!CUR) throw new Error('SESSION'); return CUR.email; }
function isEditor_() { return !!CUR && (CUR.role === 'owner' || CUR.role === 'edit'); }
// كل عمليات الكتابة تمر من هنا
function editor_() {
  var email = auth_();
  if (!isEditor_()) throw new Error('إدخال البيانات وتعديلها غير متاح لحسابك. صلاحيتك: الاطلاع وطباعة التقارير.');
  return email;
}
function owner_() {
  var email = auth_();
  if (CUR.role !== 'owner') throw new Error('إدارة الحسابات خاصة بمالكة المنصة.');
  return email;
}
// الدوال التي تُشغَّل من محرر المشروع فقط (لا يستطيع زائر تشغيلها من الصفحة)
function guardEditor_() {
  var a = '', me = '';
  try { a = normEmail_(Session.getActiveUser().getEmail()); me = normEmail_(Session.getEffectiveUser().getEmail()); } catch (e) {}
  if (!a || a !== me) throw new Error('تُشغَّل هذه الدالة من محرر المشروع فقط.');
}
function newOwnerCode_() {
  var code = String(Math.floor(10000000 + Math.random() * 90000000)), salt = salt_();
  PropertiesService.getScriptProperties().setProperty('OWNER_CODE', JSON.stringify({ salt: salt, hash: hash_(code, salt), exp: Date.now() + 48 * 3600 * 1000 }));
  return code;
}
function resetOwnerPassword() {
  guardEditor_();
  var code = newOwnerCode_();
  Logger.log('رمز التفعيل الجديد: ' + code + ' (صالح ٤٨ ساعة). افتحي المنصة ← دخول الإدارة ← «تفعيل حساب المالكة».');
}

/* ---------- دوال تستدعيها الصفحة دون دخول ---------- */
function login(email, pw) {
  email = normEmail_(email); pw = String(pw || '');
  var c = cache_(), k = 'L_' + email.slice(0, 120), fails = +(c.get(k) || 0);
  if (fails >= 5) throw new Error('محاولات كثيرة غير صحيحة. حاولي مرة أخرى بعد ١٥ دقيقة.');
  var u = users_()[email];
  if (!u || !u.active || !u.hash || hash_(pw, u.salt) !== u.hash) {
    c.put(k, String(fails + 1), 900); Utilities.sleep(700);
    throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }
  c.remove(k);
  log_(email, 'دخول', '', '', '');
  return JSON.stringify({ token: newSession_(email, u) });
}
function activateOwner(email, code, pw) {
  var props = PropertiesService.getScriptProperties(), raw = props.getProperty('OWNER_CODE'), c = cache_(), fails = +(c.get('A_') || 0);
  if (!raw) throw new Error('لا يوجد رمز تفعيل صالح. شغّلي الدالة setup (أو resetOwnerPassword) من محرر المشروع.');
  if (fails >= 5) throw new Error('محاولات كثيرة غير صحيحة. حاولي مرة أخرى بعد ١٥ دقيقة.');
  var o = JSON.parse(raw);
  if (Date.now() > o.exp || hash_(String(code || '').replace(/\s/g, ''), o.salt) !== o.hash) {
    c.put('A_', String(fails + 1), 900); Utilities.sleep(700);
    throw new Error('رمز التفعيل غير صحيح أو انتهت صلاحيته.');
  }
  email = normEmail_(email); checkEmail_(email); checkPw_(pw);
  var lock = LockService.getScriptLock(), x;
  lock.waitLock(20000);
  try {
    var u = users_(), gen = 0;
    Object.keys(u).forEach(function (k) { if (u[k].role === 'owner' || k === email) { gen = Math.max(gen, (u[k].gen || 0) + 1); delete u[k]; } });
    var salt = salt_();
    x = { name: 'مالكة المنصة', role: 'owner', salt: salt, hash: hash_(String(pw), salt), active: true, gen: gen };
    u[email] = x; saveUsers_(u); props.deleteProperty('OWNER_CODE');
  } finally { lock.releaseLock(); }
  c.remove('A_');
  log_(email, 'تفعيل', 'الحسابات', '', 'تفعيل حساب المالكة');
  return JSON.stringify({ token: newSession_(email, x) });
}
function logout(token) { if (/^[a-f0-9]{64}$/.test(String(token))) cache_().remove('S_' + token); return true; }
// ما يراه الزوار دون دخول: التقارير العامة (بلا أسماء) وجداول المناوبة، حسب الإعدادات
function pub_boot() {
  var props = PropertiesService.getScriptProperties();
  var out = { ver: VERSION, today: today_(), hasOwner: hasOwner_(), activation: !!props.getProperty('OWNER_CODE') };
  var s = getSettings_();
  out.school = s.school; out.motto = s.motto; out.logo = s.logo; out.showReports = !!s.pubReports; out.showDuty = !!s.pubDuty;
  if (out.showReports) out.pub = buildPublic_();
  if (out.showDuty) {
    var all = readAll_(), t = today_(), y = +t.slice(0, 4), m = +t.slice(5, 7) - 1;
    if (m === 0) { y--; m = 12; }
    var m0 = y + '-' + ('0' + m).slice(-2), w = all.filter(function (r) { return r.type === 'dweek'; })[0];
    out.week = w ? w.d : null;
    out.months = all.filter(function (r) { return r.type === 'dmonth' && r.d.month >= m0; }).map(function (r) { return r.d; })
      .sort(function (a, b) { return a.month < b.month ? -1 : 1; });
  }
  return JSON.stringify(out);
}
// كل عمليات الإدارة تمر من هنا بعد التحقق من الجلسة
function rpc(token, fn, args) {
  if (!Object.prototype.hasOwnProperty.call(API, fn)) throw new Error('عملية غير معروفة.');
  CUR = session_(String(token || ''));
  if (!CUR) throw new Error('SESSION');
  fx_();
  try { return API[fn].apply(null, Array.isArray(args) ? args : []); } finally { CUR = null; }
}

/* ---------- الحسابات (للمالكة) ---------- */
function api_users_() {
  owner_();
  var u = users_();
  return JSON.stringify(Object.keys(u).map(function (k) { return { email: k, name: u[k].name || '', role: u[k].role, active: !!u[k].active }; })
    .sort(function (a, b) { return a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : (a.email < b.email ? -1 : 1); }));
}
function api_saveUser_(json) {
  var me = owner_(), d = JSON.parse(json), email = normEmail_(d.email), msg;
  checkEmail_(email);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = users_(), x = u[email], isNew = !x;
    if (x && x.role === 'owner') throw new Error('حساب المالكة يُعدَّل من «حسابي».');
    if (['edit', 'view'].indexOf(d.role) < 0) throw new Error('اختاري الصلاحية.');
    if (isNew) {
      if (Object.keys(u).length >= 15) throw new Error('بلغت الحسابات الحد الأعلى (١٥).');
      if (!d.pw) throw new Error('اكتبي كلمة مرور للحساب الجديد.');
      x = { gen: 0, active: true };
    }
    x.name = String(d.name == null ? x.name || '' : d.name).trim().slice(0, 60);
    x.role = d.role;
    var act = d.active !== false;
    if (x.active && !act) x.gen = (x.gen || 0) + 1;
    x.active = act;
    if (d.pw) { checkPw_(d.pw); x.salt = salt_(); x.hash = hash_(String(d.pw), x.salt); if (!isNew) x.gen = (x.gen || 0) + 1; }
    u[email] = x; saveUsers_(u);
    msg = email + ' · ' + ROLES[x.role] + (act ? '' : ' · معطّل') + (d.pw && !isNew ? ' · كلمة مرور جديدة' : '');
    log_(me, isNew ? 'إضافة حساب' : 'تعديل حساب', 'الحسابات', '', msg);
  } finally { lock.releaseLock(); }
  return api_users_();
}
function api_delUser_(email) {
  var me = owner_(); email = normEmail_(email);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = users_();
    if (!u[email]) throw new Error('الحساب غير موجود.');
    if (u[email].role === 'owner') throw new Error('لا يمكن حذف حساب المالكة.');
    delete u[email]; saveUsers_(u);
    log_(me, 'حذف حساب', 'الحسابات', '', email);
  } finally { lock.releaseLock(); }
  return api_users_();
}
function api_changePassword_(oldPw, newPw) {
  var me = auth_(), lock = LockService.getScriptLock(), x;
  lock.waitLock(20000);
  try {
    var u = users_(); x = u[me];
    if (!x || hash_(String(oldPw || ''), x.salt) !== x.hash) throw new Error('كلمة المرور الحالية غير صحيحة.');
    checkPw_(newPw);
    x.salt = salt_(); x.hash = hash_(String(newPw), x.salt); x.gen = (x.gen || 0) + 1;
    saveUsers_(u);
  } finally { lock.releaseLock(); }
  log_(me, 'تغيير كلمة المرور', 'الحسابات', '', '');
  return JSON.stringify({ token: newSession_(me, x) });
}
function esc_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

/* ===================== التهيئة (تُشغَّل مرة واحدة من المحرر) ===================== */
function setup() {
  guardEditor_();
  var props = PropertiesService.getScriptProperties();
  var folder = null, fid = props.getProperty('FOLDER_ID');
  if (fid) { try { folder = DriveApp.getFolderById(fid); } catch (e) { folder = null; } }
  if (!folder) { folder = DriveApp.createFolder(FOLDER_NAME); props.setProperty('FOLDER_ID', folder.getId()); }
  var ssId = props.getProperty('SS_ID'), ss = null;
  if (ssId) { try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('مدار - قاعدة البيانات');
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    props.setProperty('SS_ID', ss.getId());
  }
  ss.setSpreadsheetTimeZone(TZ);
  sheet_(ss, 'records', ['id', 'type', 'data', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'deleted']);
  sheet_(ss, 'log', ['time', 'user', 'action', 'type', 'id', 'summary']);
  sheet_(ss, 'settings', ['key', 'value']);
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('الورقة1');
  if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyBackup' || t.getHandlerFunction() === 'onPermitSubmit') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyBackup').timeBased().everyDays(1).atHour(22).create();
  var form = setupPermitForm_(folder);
  ScriptApp.newTrigger('onPermitSubmit').forForm(form).onFormSubmit().create();
  Logger.log('رابط نموذج الاستئذان للمعلمات: ' + form.getPublishedUrl());
  Logger.log('تمت التهيئة. المجلد: ' + folder.getUrl());
  if (!hasOwner_()) Logger.log('رمز تفعيل حساب المالكة: ' + newOwnerCode_() + ' (صالح ٤٨ ساعة). افتحي المنصة ← دخول الإدارة ← «تفعيل حساب المالكة».');
  else Logger.log('حساب المالكة مفعّل. إن نسيتِ كلمة المرور شغّلي الدالة resetOwnerPassword.');
}

function sheet_(ss, name, head) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) { sh.appendRow(head); sh.setFrozenRows(1); }
  // عمود نص بحت يمنع "جداول جوجل" من تحويل نص الوقت تلقائيًا إلى تاريخ داخلي يكسر مقارنة التعديل المتزامن.
  if (name === 'records') { sh.getRange(1, 4, sh.getMaxRows()).setNumberFormat('@'); sh.getRange(1, 6, sh.getMaxRows()).setNumberFormat('@'); }
  if (name === 'log') sh.getRange(1, 1, sh.getMaxRows()).setNumberFormat('@');
  return sh;
}
// إصلاح ذاتي لمرة واحدة: يعيد كتابة أوقات الإنشاء/التعديل كنص صريح إن كانت "جداول جوجل" حوّلتها إلى تاريخ داخلي،
// ويضبط تنسيق الأعمدة كنص بحت لمنع تكرار المشكلة مستقبلاً.
function fixTimestampFormat_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('TS_FMT_FIXED_V1')) return;
  try {
    var ss = ss_();
    var sh = ss.getSheetByName('records');
    if (sh) {
      sh.getRange(1, 4, sh.getMaxRows()).setNumberFormat('@');
      sh.getRange(1, 6, sh.getMaxRows()).setNumberFormat('@');
      var n = sh.getLastRow();
      if (n > 1) {
        var rng = sh.getRange(2, 1, n - 1, 8), rows = rng.getValues(), changed = false;
        for (var i = 0; i < rows.length; i++) {
          if (rows[i][3] instanceof Date) { rows[i][3] = tsStr_(rows[i][3]); changed = true; }
          if (rows[i][5] instanceof Date) { rows[i][5] = tsStr_(rows[i][5]); changed = true; }
        }
        if (changed) rng.setValues(rows);
      }
    }
    var lg = ss.getSheetByName('log');
    if (lg) {
      lg.getRange(1, 1, lg.getMaxRows()).setNumberFormat('@');
      var m = lg.getLastRow();
      if (m > 1) {
        var lrng = lg.getRange(2, 1, m - 1, 6), lrows = lrng.getValues(), lchanged = false;
        for (var j = 0; j < lrows.length; j++) if (lrows[j][0] instanceof Date) { lrows[j][0] = tsStr_(lrows[j][0]); lchanged = true; }
        if (lchanged) lrng.setValues(lrows);
      }
    }
    p.setProperty('TS_FMT_FIXED_V1', '1');
  } catch (e) {}
}
function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (!id) throw new Error('لم تُهيأ المنصة بعد. شغّلي الدالة setup من المحرر.');
  return SpreadsheetApp.openById(id);
}
function now_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* ===================== واجهة الخادم ===================== */
function api_boot_() {
  var email = auth_();
  fixTimestampFormat_();
  ensurePermitFormItems_();
  ensureChalFormItems_();
  migrateStaffCat_();
  migrateResExamNo_();
  return JSON.stringify({ ver: VERSION, user: email, name: CUR.name, role: CUR.role, roleLabel: ROLES[CUR.role], canEdit: isEditor_(), permitUrl: PropertiesService.getScriptProperties().getProperty('FORM_URL') || '', chalUrl: PropertiesService.getScriptProperties().getProperty('CHAL_FORM_URL') || '', mornUrl: PropertiesService.getScriptProperties().getProperty('MORN_FORM_URL') || '', today: today_(), types: seeTypes_(), fu: FU, settings: getSettings_(), records: readAll_().filter(function (r) { return canSee_(r.type); }) });
}

// تحوّل القيمة إلى نص وقت موحّد؛ تُصلح حالة تحويل "جداول جوجل" نص الوقت تلقائيًا إلى كائن تاريخ داخلي.
// الأقسام الخاصة (own) تخص مالكة المنصة وحدها
function canSee_(type) { var T = TYPES[type]; return !!T && (!T.own || (!!CUR && CUR.role === 'owner')); }
function seeTypes_() { var o = {}; Object.keys(TYPES).forEach(function (k) { if (canSee_(k)) o[k] = TYPES[k]; }); return o; }
function ownGuard_(type, msg) { if (TYPES[type] && !canSee_(type)) throw new Error(msg || 'نوع غير معروف.'); }
function tsStr_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, "yyyy-MM-dd'T'HH:mm:ss") : String(v); }

function readAll_() {
  var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 8).getValues().filter(function (r) { return r[0] && !r[7] && TYPES[String(r[1])]; }).map(function (r) {
    var d = {}; try { d = JSON.parse(r[2]); } catch (e) {}
    if (String(r[1]) === 'res') resNorm_(d);
    return { id: String(r[0]), type: String(r[1]), d: d, ca: tsStr_(r[3]), cb: String(r[4]), ua: tsStr_(r[5]), ub: String(r[6]) };
  });
}

function getSettings_() {
  var o = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  var sh = ss_().getSheetByName('settings'), n = sh.getLastRow();
  if (n > 1) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) { try { o[r[0]] = JSON.parse(r[1]); } catch (e) {} });
  return o;
}

// مؤشرات الإنجاز: المدمجة (مفاتيح ثابتة) لها مستهدف وإظهار فقط، واليدوية (تبدأ بـ x) لها اسم واتجاه وقيمة متحققة
function goalsClean_(v) {
  var out = [], seen = {}, numOk = function (x) { return x !== '' && x != null && isFinite(Number(x)) && Number(x) >= 0 && Number(x) <= 100000; };
  (Array.isArray(v) ? v : []).slice(0, 40).forEach(function (q) {
    if (!q || typeof q !== 'object') return;
    var k = String(q.k || '').trim(); if (!/^[a-z][a-z0-9_]{0,24}$/.test(k) || seen[k]) return;
    var o = { k: k };
    if (numOk(q.t)) o.t = Math.round(Number(q.t) * 100) / 100;
    if (q.off === true || q.off === 1) o.off = 1;
    if (k.charAt(0) === 'x') {
      o.l = String(q.l || '').trim().slice(0, 150); if (!o.l) return;
      o.up = q.up === false || q.up === 0 ? 0 : 1;
      o.u = q.u === '%' ? '%' : '';
      if (numOk(q.v)) o.v = Math.round(Number(q.v) * 100) / 100;
    }
    seen[k] = 1; out.push(o);
  });
  return out;
}
function labelsClean_(v) {
  var o = {}, n = 0;
  if (v && typeof v === 'object') Object.keys(v).forEach(function (k) {
    if (n >= 300 || !/^[sdt]\.[a-z0-9_.]{1,40}$/.test(k)) return;
    var t = String(v[k] == null ? '' : v[k]).replace(/\s+/g, ' ').trim().slice(0, 60);
    if (t) { o[k] = t; n++; }
  });
  return o;
}
function api_saveSettings_(json) {
  var email = editor_(), s = JSON.parse(json), out = {};
  var str = function (v, m) { return String(v == null ? '' : v).trim().slice(0, m); };
  var list = function (v, max) { return (Array.isArray(v) ? v : []).map(function (x) { return str(x, 150); }).filter(String).slice(0, max); };
  out.school = str(s.school, 150) || DEFAULT_SETTINGS.school;
  out.motto = str(s.motto, 150);
  out.logo = /^https:\/\//.test(str(s.logo, 500)) ? str(s.logo, 500) : DEFAULT_SETTINGS.logo;
  out.owners = list(s.owners, 10); if (!out.owners.length) out.owners = DEFAULT_SETTINGS.owners;
  out.absLimit = Math.max(1, Math.min(60, Number(s.absLimit) || 5));
  out.env = list(s.env, 20); if (!out.env.length) out.env = DEFAULT_SETTINGS.env;
  out.board = list(s.board, 20); if (!out.board.length) out.board = DEFAULT_SETTINGS.board;
  out.pubReports = s.pubReports === true; out.pubDuty = s.pubDuty === true;
  // عدد الشعب في كل صف (الحلقة الثانية)
  var sc = s.secs && typeof s.secs === 'object' ? s.secs : {}; out.secs = {};
  RES_GRADES.forEach(function (g) { var v = Math.floor(Number(sc[g])); if (v >= 1 && v <= 30) out.secs[g] = v; });
  // المستهدفات: إن لم تُرسل (حفظ من نموذج الإعدادات العام) تبقى كما هي
  out.goals = s.goals === undefined ? (getSettings_().goals || []) : goalsClean_(s.goals);
  // عناوين الأقسام والتبويبات كما تسميها الإدارة. إن لم تُرسل تبقى كما هي
  out.labels = s.labels === undefined ? (getSettings_().labels || {}) : labelsClean_(s.labels);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('settings'), n = sh.getLastRow();
    if (n > 1) sh.getRange(2, 1, n - 1, 2).clearContent();
    var rows = Object.keys(out).map(function (k) { return [k, JSON.stringify(out[k])]; });
    sh.getRange(2, 1, rows.length, 2).setValues(rows);
    log_(email, 'تعديل', 'settings', '', 'إعدادات المنصة');
  } finally { lock.releaseLock(); }
  return JSON.stringify(out);
}

// حقول إضافية أو تعديل عنوان حقل أو خياراته، من ورقة «ui» في قاعدة البيانات (السطر fields، قيمته JSON)، دون تعديل هذا الملف:
// {"curr":[{"k":"note2","l":"عنوان الحقل","tp":"ta","after":"lag"}],"aact":[{"k":"cat","l":"التصنيف","tp":"s","o":["أ","ب"]}]}
// tp: t نص، ta نص طويل، n عدد، d تاريخ، tm وقت، s اختيار (يلزمه o)، st موظفة. req: مطلوب، list: يظهر في القائمة.
var FX_TP = ['t', 'ta', 'n', 'd', 'tm', 's', 'st'];
var FX_DONE = false;
function fxRaw_() {
  var cache = null;
  try { cache = CacheService.getScriptCache(); var v = cache.get('fx_raw'); if (v != null) return v === '-' ? '' : v; } catch (e) {}
  var raw = '';
  try {
    var sh = ss_().getSheetByName('ui');
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (String(r[0]).trim() === 'fields') raw = String(r[1]).trim(); });
  } catch (e) { return ''; }
  try { if (cache && raw.length < 90000) cache.put('fx_raw', raw || '-', 120); } catch (e) {}
  return raw;
}
function fx_() {
  if (FX_DONE) return; FX_DONE = true;
  var spec; try { spec = JSON.parse(fxRaw_() || 'null'); } catch (e) { return; }
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return;
  var s = function (v, m) { return String(v == null ? '' : v).trim().slice(0, m); };
  Object.keys(spec).forEach(function (type) {
    var T = TYPES[type], L = spec[type];
    if (!T || !Array.isArray(L)) return;
    L.slice(0, 20).forEach(function (x) {
      if (!x || typeof x !== 'object') return;
      var k = s(x.k, 20); if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(k)) return;
      var o = Array.isArray(x.o) ? x.o.map(function (v) { return s(v, 150); }).filter(String).slice(0, 60) : null;
      var cur = null; T.f.forEach(function (f) { if (f[0] === k) cur = f; });
      if (cur) {
        if (s(x.l, 150)) cur[1] = s(x.l, 150);
        if (o && o.length && cur[2] === 's') cur[3] = o;
        if (x.req != null && T.key.indexOf(k) < 0) cur[4] = x.req ? 1 : 0;
        if (x.list != null) cur[5] = x.list ? 1 : 0;
        return;
      }
      if (T.fu && FU.some(function (f) { return f[0] === k; })) return;
      var tp = String(x.tp || 't'); if (FX_TP.indexOf(tp) < 0) return;
      if (tp === 's' && !(o && o.length)) return;
      var nf = [k, s(x.l, 150) || k, tp, tp === 's' ? o : null, x.req ? 1 : 0, x.list ? 1 : 0];
      var at = -1; T.f.forEach(function (f, i) { if (f[0] === x.after) at = i; });
      if (at >= 0) T.f.splice(at + 1, 0, nf); else T.f.push(nf);
    });
  });
}
// الصف بالاسم (الأول … الثامن) مهما كُتب: 6 أو ٦ أو سادس أو الصف السادس
var G8_ = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'];
function grade8_(v) {
  var raw = String(v == null ? '' : v).trim(), s = dig_(inv_(raw)).replace(/الصف|صف/g, '').replace(/[أإآ]/g, 'ا').replace(/[\s\-_.]/g, '').replace(/^ال/, '');
  var i = ['1', '2', '3', '4', '5', '6', '7', '8'].indexOf(s);
  if (i < 0) i = ['اول', 'ثاني', 'ثالث', 'رابع', 'خامس', 'سادس', 'سابع', 'ثامن'].indexOf(s);
  return i >= 0 ? G8_[i] : raw;
}
// الشعب: «٣ و1» أو «1,3» تصبح «1، 3»
function secList_(v) {
  var s = dig_(inv_(v)).trim(), m = s.match(/\d+/g);
  if (!m) return s.slice(0, 200);
  var L = []; m.forEach(function (x) { x = String(+x); if (+x > 0 && +x <= 30 && L.indexOf(x) < 0) L.push(x); });
  return L.sort(function (a, b) { return a - b; }).join('، ');
}

// المسميات القديمة لحالة التحضير (قبل الإصدار ٥١) تُقبل في الاستيراد وتُحوَّل إلى مسميات الجدول الورقي
var PREP_OLD_ = { 'مكتمل': 'مستوفي', 'مستوفى': 'مستوفي', 'مكتمل جزئيًا': 'يحتاج إكمال', 'مكتمل جزئيا': 'يحتاج إكمال', 'يحتاج اكمال': 'يحتاج إكمال', 'غير مكتمل': 'لم يتم التحضير', 'لم يتم': 'لم يتم التحضير' };
function clean_(type, d) {
  fx_();
  var T = TYPES[type]; if (!T) throw new Error('نوع غير معروف.');
  if (type === 'prep' && d && typeof d === 'object' && PREP_OLD_[String(d.state || '').trim()]) {
    var d3 = {}; Object.keys(d).forEach(function (k) { d3[k] = d[k]; }); d3.state = PREP_OLD_[String(d.state).trim()]; d = d3;
  }
  var fields = T.f.concat(T.fu ? FU : []), o = {};
  if (type === 'res' && d && typeof d === 'object') {
    var d2 = {}; Object.keys(d).forEach(function (k) { d2[k] = d[k]; });
    if (d.grade != null && String(d.grade).trim() !== '') d2.grade = resGrade_(d.grade);
    d = resNorm_(d2);
  }
  fields.forEach(function (f) {
    var k = f[0], tp = f[2], v = d ? d[k] : null;
    if (typeof v === 'string') v = inv_(v);
    if (tp === 'ph') {
      var pl = Array.isArray(v) ? v : String(v == null ? '' : v).split(','), ids = [];
      pl.forEach(function (x) { x = String(x == null ? '' : x).trim(); if (/^[A-Za-z0-9_-]{20,80}$/.test(x) && ids.indexOf(x) < 0 && ids.length < 8) ids.push(x); });
      if (ids.length) o[k] = ids;
      return;
    }
    if (tp === 'pf') {
      var pfl = v; if (typeof pfl === 'string') { try { pfl = JSON.parse(pfl || '[]'); } catch (e) { pfl = []; } }
      var fs = [], idOk = function (x) { return /^[A-Za-z0-9_-]{20,80}$/.test(String(x || '')); };
      (Array.isArray(pfl) ? pfl : []).forEach(function (x) {
        if (!x || !idOk(x.id) || fs.length >= 5 || fs.some(function (y) { return y.id === x.id; })) return;
        var q = { id: String(x.id), n: String(x.n || '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'ملف PDF' };
        if (idOk(x.t)) q.t = String(x.t);
        if (Number(x.p) >= 1 && Number(x.p) <= 5000) q.p = Math.floor(Number(x.p));
        fs.push(q);
      });
      if (fs.length) o[k] = fs;
      return;
    }
    if (tp === 'sv') {
      var sv = {};
      if (v && typeof v === 'object') Object.keys(v).forEach(function (i) { if (/^i\d{1,2}$/.test(i) && /^[1-5]$/.test(String(v[i]))) sv[i] = +v[i]; });
      if (Object.keys(sv).length) o[k] = sv;
      return;
    }
    if (tp === 'dw') {
      var w = {}, nm = function (x) { return String(x == null ? '' : x).trim().slice(0, 80); };
      ['sun', 'mon', 'tue', 'wed', 'thu'].forEach(function (dy) {
        var L = v && Array.isArray(v[dy]) ? v[dy] : [];
        w[dy] = L.slice(0, 20).map(function (p) { return { n: nm(p && p.n), s: nm(p && p.s) }; }).filter(function (p) { return p.n; });
      });
      o[k] = w; return;
    }
    if (tp === 'dm') {
      var mo = {}, mon = String(d && d.month || '');
      var two = function (a) { return [0, 1].map(function (i) { return Array.isArray(a) ? String(a[i] == null ? '' : a[i]).trim().slice(0, 80) : ''; }); };
      if (v && typeof v === 'object') Object.keys(v).forEach(function (dt) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt.slice(0, 7) !== mon) return;
        var x = v[dt] || {};
        mo[dt] = { b: two(x.b), p: two(x.p) };
        if (x.off) mo[dt].off = 1;
      });
      o[k] = mo; return;
    }
    if (tp === 'mn') {
      var mn = {}, cnt = 0;
      if (v && typeof v === 'object') Object.keys(v).forEach(function (n) {
        var nk = String(n).trim().slice(0, 100), x = v[n] || {}, s = String(x.s || '');
        if (!nk || cnt >= 250 || ['p', 'l', 'e', 'x'].indexOf(s) < 0) return;
        var e = { s: s };
        if ((s === 'p' || s === 'l') && (x.a === 'y' || x.a === 'n')) e.a = x.a;
        var nt = String(x.n == null ? '' : x.n).trim().slice(0, 200); if (nt) e.n = nt;
        mn[nk] = e; cnt++;
      });
      o[k] = mn; return;
    }
    if (tp === 'mg') {
      var og = v && typeof v === 'object' ? v : {}, gl = Array.isArray(og.g) ? og.g.slice(0, 80) : [], sK = {}, sL = {}, sN = {}, outG = [], al = {};
      gl.forEach(function (x) {
        if (!x || typeof x !== 'object') return;
        var gk = String(x.k || '').trim().slice(0, 80); if (!gk || sK[gk]) return; sK[gk] = 1;
        var lb = String(x.l || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'مجموعة', l0 = lb, li = 2;
        while (sL[lb]) lb = l0 + ' ' + (li++); sL[lb] = 1;
        var nn = (Array.isArray(x.n) ? x.n : []).slice(0, 250).map(function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 150); })
          .filter(function (s) { if (!s || sN[s]) return false; sN[s] = 1; return true; });
        outG.push({ k: gk, l: lb, n: nn });
      });
      var ex = (Array.isArray(og.x) ? og.x : []).slice(0, 250).map(function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 150); })
        .filter(function (s) { if (!s || sN[s]) return false; sN[s] = 1; return true; });
      if (og.al && typeof og.al === 'object') Object.keys(og.al).slice(0, 100).forEach(function (a) { var t = String(og.al[a] || '').slice(0, 80); if (t && sK[t] && t !== a) al[String(a).slice(0, 80)] = t; });
      o[k] = { g: outG, al: al, x: ex }; return;
    }
    if (tp === 'sc') {
      var sc = {};
      if (v && typeof v === 'object') Object.keys(v).forEach(function (i) { if (/^i\d{1,2}$/.test(i) && /^[ypnx]$/.test(v[i])) sc[i] = v[i]; });
      if (Object.keys(sc).length) o[k] = sc;
      return;
    }
    if (v == null || String(v).trim() === '') { if (f[4]) throw new Error('الحقل «' + f[1] + '» مطلوب.'); return; }
    v = String(v).trim();
    if (tp === 'n') {
      v = Number(v.replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace('٫', '.'));
      if (!isFinite(v) || v < 0 || v > 100000) throw new Error('قيمة «' + f[1] + '» ليست عددًا صحيحًا.');
      if (k === 'avg' && v > 100) throw new Error('المتوسط يجب ألا يزيد على ١٠٠.');
    } else if (tp === 'd') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('صيغة التاريخ في «' + f[1] + '» غير صحيحة.');
    } else if (tp === 'tm') {
      if (!/^\d{2}:\d{2}$/.test(v)) throw new Error('صيغة الوقت غير صحيحة.');
    } else if (tp === 's') {
      if (f[3].indexOf(v) < 0) throw new Error(type === 'res' && k === 'grade' ? 'نتائج التحصيل هنا للصفوف من الخامس إلى الثامن فقط (القيمة: ' + v + ').' : 'قيمة «' + f[1] + '» غير مقبولة: ' + v);
    } else {
      v = v.slice(0, tp === 'ta' ? (type === 'tvisit' || type === 'schv' ? 9000 : 3000) : 200);
    }
    o[k] = v;
  });
  if (type === 'dmonth' && !/^\d{4}-\d{2}$/.test(o.month)) throw new Error('صيغة الشهر غير صحيحة.');
  if (type === 'res') {
    ['m75', 'g70', 'l50', 'l40'].forEach(function (k) { if (o[k] != null && o[k] > o.n) throw new Error('عدد الطلبة في أحد المستويات أكبر من عدد الطلبة.'); });
    if (o.l40 != null && o.l50 != null && o.l40 > o.l50) throw new Error('عدد «أقل من ٤٠٪» يجب ألا يزيد على «أقل من ٥٠٪».');
    if (o.l50 != null && o.g70 != null && o.l50 > o.g70) throw new Error('عدد «أقل من ٥٠٪» يجب ألا يزيد على «أقل من ٧٠٪».');
    // إذا أدخلت أعداد المستويات (أ/ب/ج/د/هـ) تُحسب نسب القوة/المتوسط/الضعف تلقائيًا منها (تَجبّ أي نسبة مُدخلة يدويًا)
    var cnts = ['aCnt', 'bCnt', 'cCnt', 'dCnt', 'eCnt'];
    if (cnts.some(function (k) { return o[k] != null; })) {
      var a = o.aCnt || 0, b = o.bCnt || 0, c = o.cCnt || 0, d = o.dCnt || 0, e = o.eCnt || 0, denom = a + b + c + d + e;
      if (denom > 0) {
        o.strong = Math.round((a + b) / denom * 10000) / 100;
        o.mid = Math.round(c / denom * 10000) / 100;
        o.weak = Math.round((d + e) / denom * 10000) / 100;
      }
    }
  }
  if (type === 'curr') {
    if (o.grade) o.grade = grade8_(o.grade);
    if (o.sections) o.sections = secList_(o.sections);
    if (!o.sections) delete o.sections;
    if (o.by === 'الصف') { delete o.teacher; if (!o.grade) throw new Error('اختاري الصف (المتابعة حسب الصف).'); }
    else if (o.by === 'المعلمة' && !o.teacher) throw new Error('اختاري المعلمة، أو اجعلي «المتابعة حسب» الصف.');
  }
  return o;
}

function keyOf_(type, d) {
  return TYPES[type].key.map(function (k) { return type === 'res' && k === 'subject' ? subjK_(d[k]) : dig_(inv_(d[k])).replace(/\s+/g, ' ').trim().toLowerCase(); }).join('|');
}
// التعديل من نسخة أقدم من المنصة لا يمحو خانات لا تعرفها: ما لم ترسله النسخة (_f = الخانات التي تعرفها) يبقى كما كان
function keepOld_(type, sent, d, oldJson) {
  var od = {}; try { od = JSON.parse(oldJson) || {}; } catch (e) { return d; }
  var T = TYPES[type], known = {}, f = sent && Array.isArray(sent._f) ? sent._f : null;
  T.f.concat(T.fu ? FU : []).forEach(function (c) { if (!f || f.indexOf(c[0]) >= 0) known[c[0]] = 1; });
  Object.keys(od).forEach(function (k) { if (!known[k] && d[k] == null && od[k] != null) d[k] = od[k]; });
  return d;
}
function summary_(type, d) {
  var T = TYPES[type];
  if (T.own) return 'سجل خاص';
  return T.f.filter(function (f) { return f[5] && f[2] !== 'sc'; }).slice(0, 3).map(function (f) { return d[f[0]] == null ? '' : d[f[0]]; }).join(' · ').slice(0, 200);
}
function log_(email, action, type, id, sum) {
  ss_().getSheetByName('log').appendRow([now_(), email, action, type, id, sum]);
}

// حفظ سجل جديد أو تعديل سجل موجود. base = وقت آخر تعديل كما رآه المستخدم، لمنع الكتابة فوق تعديل زميلة.
function api_save_(type, id, json, base) {
  var email = editor_(); ownGuard_(type);
  var sent = JSON.parse(json), d = clean_(type, sent), key = keyOf_(type, d);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    var rows = n > 1 ? sh.getRange(2, 1, n - 1, 8).getValues() : [], at = -1;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i]; if (!r[0] || r[7] || String(r[1]) !== type) continue;
      if (id && String(r[0]) === id) { at = i; continue; }
      var od = {}; try { od = JSON.parse(r[2]); } catch (e) {}
      if (keyOf_(type, od) === key) throw new Error('هذا السجل موجود من قبل (' + TYPES[type].one + ' بالبيانات نفسها). عدّلي السجل الموجود بدل إضافة نسخة منه.');
    }
    var t = now_();
    if (id) {
      if (at < 0) throw new Error('السجل غير موجود. ربما حُذف.');
      if (base && tsStr_(rows[at][5]) !== base) throw new Error('عدّلت زميلة هذا السجل قبل قليل. أعيدي فتحه لتري آخر نسخة.');
      d = keepOld_(type, sent, d, rows[at][2]);
      sh.getRange(at + 2, 3, 1, 1).setValue(JSON.stringify(d));
      sh.getRange(at + 2, 6, 1, 2).setValues([[t, email]]);
      if (type === 'round') phTrash_(rows[at][2], d.ph);
      if (type === 'port' || type === 'portc') ptTrash_(rows[at][2], d);
      log_(email, 'تعديل', type, id, summary_(type, d));
      if (type === 'staff') refreshPermitSafe_();
      if (type === 'mgrp') refreshMornSafe_();
      return JSON.stringify({ id: id, type: type, d: d, ca: tsStr_(rows[at][3]), cb: String(rows[at][4]), ua: t, ub: email });
    }
    id = Utilities.getUuid().slice(0, 12);
    sh.appendRow([id, type, JSON.stringify(d), t, email, t, email, '']);
    log_(email, 'إضافة', type, id, summary_(type, d));
    if (type === 'staff') refreshPermitSafe_();
    if (type === 'mgrp') refreshMornSafe_();
    return JSON.stringify({ id: id, type: type, d: d, ca: t, cb: email, ua: t, ub: email });
  } finally { lock.releaseLock(); }
}

// حفظ كشف كامل دفعة واحدة (متابعة التحضير، أو الغياب اليومي): يُعدَّل سجل المعلمة الموجود في التاريخ نفسه، ويُضاف غير الموجود.
function api_bulk_(type, json) {
  var email = editor_(), list = JSON.parse(json);
  if (type !== 'prep' && type !== 'attend') throw new Error('الحفظ الجماعي غير متاح لهذا القسم.');
  if (!Array.isArray(list) || !list.length) throw new Error('لا توجد صفوف للحفظ.');
  if (list.length > 300) throw new Error('عدد الصفوف كبير جدًا (الحد ٣٠٠).');
  var items = list.map(function (x) { var d = clean_(type, x && x.d); return { id: String(x && x.id || ''), d: d, key: keyOf_(type, d) }; });
  var seen = {};
  items.forEach(function (it) { if (seen[it.key]) throw new Error('صفان للمعلمة نفسها في التاريخ نفسه: ' + (it.d.teacher || it.d.staff || '')); seen[it.key] = 1; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    var rows = n > 1 ? sh.getRange(2, 1, n - 1, 8).getValues() : [], byId = {}, byKey = {};
    rows.forEach(function (r, i) {
      if (!r[0] || r[7] || String(r[1]) !== type) return;
      byId[String(r[0])] = i; var od = {}; try { od = JSON.parse(r[2]); } catch (e) {}
      byKey[keyOf_(type, od)] = i;
    });
    var t = now_(), out = [], add = [], upd = 0;
    items.forEach(function (it) {
      if (it.id && byId[it.id] == null) throw new Error('أحد السجلات حُذف أو تغيّر. أغلقي الجدول وافتحيه من جديد.');
      var at = it.id ? byId[it.id] : byKey[it.key];
      if (at != null && byKey[it.key] != null && byKey[it.key] !== at) throw new Error('هذا السجل موجود من قبل: ' + (it.d.teacher || it.d.staff || ''));
      if (at != null) {
        keepOld_(type, null, it.d, rows[at][2]);
        sh.getRange(at + 2, 3, 1, 1).setValue(JSON.stringify(it.d));
        sh.getRange(at + 2, 6, 1, 2).setValues([[t, email]]);
        out.push({ id: String(rows[at][0]), type: type, d: it.d, ca: tsStr_(rows[at][3]), cb: String(rows[at][4]), ua: t, ub: email });
        upd++;
      } else {
        var id = Utilities.getUuid().slice(0, 12);
        add.push([id, type, JSON.stringify(it.d), t, email, t, email, '']);
        out.push({ id: id, type: type, d: it.d, ca: t, cb: email, ua: t, ub: email });
      }
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 8).setValues(add);
    log_(email, 'حفظ جماعي', type, '', (TYPES[type].t + ': ' + add.length + ' جديد، ' + upd + ' معدّل').slice(0, 200));
    return JSON.stringify(out);
  } finally { lock.releaseLock(); }
}

// تحديد المسؤولة وموعد المتابعة لعدة سجلات معًا. لا يتغيّر في السجل إلا هاتان الخانتان.
function api_assign_(json) {
  var email = editor_(), list = JSON.parse(json);
  if (!Array.isArray(list) || !list.length) throw new Error('لا توجد متابعات للحفظ.');
  if (list.length > 300) throw new Error('عدد المتابعات كبير جدًا (الحد ٣٠٠).');
  var want = {};
  list.forEach(function (x) {
    var o = {}; if (!x || !x.id) throw new Error('متابعة غير معروفة.');
    if (x.owner != null) o.owner = String(x.owner).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (x.due != null) { o.due = String(x.due).trim(); if (o.due && !/^\d{4}-\d{2}-\d{2}$/.test(o.due)) throw new Error('موعد غير صحيح: ' + o.due.slice(0, 20)); }
    want[String(x.id)] = o;
  });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow(), t = now_(), out = [], todo = [];
    (n > 1 ? sh.getRange(2, 1, n - 1, 8).getValues() : []).forEach(function (r, i) {
      var id = String(r[0]), w = want[id], type = String(r[1]); if (!w || r[7]) return;
      if (!TYPES[type] || !TYPES[type].fu || TYPES[type].own) throw new Error('هذا القسم ليس له متابعة.');
      todo.push({ i: i, r: r, w: w, type: type, d: JSON.parse(r[2]) }); delete want[id];
    });
    if (Object.keys(want).length) throw new Error('إحدى المتابعات حُذفت. أغلقي النافذة وافتحيها من جديد.');
    todo.forEach(function (x) {
      ['owner', 'due'].forEach(function (k) { if (x.w[k] == null) return; if (x.w[k]) x.d[k] = x.w[k]; else delete x.d[k]; });
      if (!x.d.status) x.d.status = 'قيد التنفيذ';
      sh.getRange(x.i + 2, 3, 1, 1).setValue(JSON.stringify(x.d));
      sh.getRange(x.i + 2, 6, 1, 2).setValues([[t, email]]);
      out.push({ id: String(x.r[0]), type: x.type, d: x.d, ca: tsStr_(x.r[3]), cb: String(x.r[4]), ua: t, ub: email });
    });
    log_(email, 'تعديل جماعي', 'task', '', 'تحديد المسؤولة والموعد: ' + out.length + ' متابعة');
    return JSON.stringify(out);
  } finally { lock.releaseLock(); }
}

// استيراد مجموعة سجلات: المكرر يُتجاهل ولا يُستبدل أي سجل سابق.
function api_import_(type, json) {
  var email = editor_(), list = JSON.parse(json);
  if (TYPES[type] && TYPES[type].own) throw new Error('الاستيراد غير متاح لهذا القسم.');
  if (!Array.isArray(list) || list.length > 2000) throw new Error('عدد الصفوف كبير جدًا (الحد ٢٠٠٠).');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow(), seen = {};
    (n > 1 ? sh.getRange(2, 1, n - 1, 8).getValues() : []).forEach(function (r) {
      if (r[0] && !r[7] && String(r[1]) === type) { try { seen[keyOf_(type, JSON.parse(r[2]))] = 1; } catch (e) {} }
    });
    var t = now_(), out = [], dup = 0, bad = [];
    list.forEach(function (x, i) {
      var d; try { d = clean_(type, x); } catch (e) { bad.push('الصف ' + (i + 1) + ': ' + e.message); return; }
      var k = keyOf_(type, d); if (seen[k]) { dup++; return; } seen[k] = 1;
      out.push([Utilities.getUuid().slice(0, 12), type, JSON.stringify(d), t, email, t, email, '']);
    });
    if (out.length) sh.getRange(sh.getLastRow() + 1, 1, out.length, 8).setValues(out);
    log_(email, 'استيراد', type, '', out.length + ' سجل');
    if (type === 'staff' && out.length) refreshPermitSafe_();
    return JSON.stringify({ added: out.map(function (r) { return { id: r[0], type: type, d: JSON.parse(r[2]), ca: t, cb: email, ua: t, ub: email }; }), dup: dup, bad: bad.slice(0, 20), badCount: bad.length });
  } finally { lock.releaseLock(); }
}

// الحذف ناعم: يبقى السجل في الجدول مع علامة الحذف ويُسجَّل في سجل العمليات.
// حذف جماعي لسجلات «نتائج التحصيل» (مثل السجلات الفارغة) في عملية واحدة
function api_delRes_(json) {
  var email = editor_(), ids = JSON.parse(json);
  if (!Array.isArray(ids) || !ids.length || ids.length > 1000) throw new Error('قائمة السجلات غير صحيحة.');
  var want = {}; ids.forEach(function (x) { want[String(x)] = 1; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    if (n < 2) return [];
    var rows = sh.getRange(2, 1, n - 1, 8).getValues(), col = rows.map(function (r) { return [r[7]]; }), stamp = now_() + ' ' + email, done = [];
    rows.forEach(function (r, i) { if (want[String(r[0])] && String(r[1]) === 'res' && !r[7]) { col[i][0] = stamp; done.push(String(r[0])); } });
    if (done.length) { sh.getRange(2, 8, n - 1, 1).setValues(col); log_(email, 'حذف', 'res', done.slice(0, 30).join(' '), 'حذف جماعي لسجلات مستبعدة من التحليل: ' + done.length + ' سجل'); }
    return done;
  } finally { lock.releaseLock(); }
}
function api_del_(id) {
  var email = editor_();
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    var ids = n > 1 ? sh.getRange(2, 1, n - 1, 2).getValues() : [];
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) {
      ownGuard_(String(ids[i][1]), 'السجل غير موجود.');
      sh.getRange(i + 2, 8).setValue(now_() + ' ' + email);
      log_(email, 'حذف', String(ids[i][1]), id, '');
      return true;
    }
    throw new Error('السجل غير موجود.');
  } finally { lock.releaseLock(); }
}

function api_log_() {
  editor_();
  var sh = ss_().getSheetByName('log'), n = sh.getLastRow();
  if (n < 2) return '[]';
  var from = Math.max(2, n - 199);
  return JSON.stringify(sh.getRange(from, 1, n - from + 1, 6).getDisplayValues().reverse());
}

/* ===================== النسخ الاحتياطي ===================== */
function api_backup_() { var email = editor_(); var name = backup_(); log_(email, 'نسخة احتياطية', '', '', name); return name; }
function dailyBackup() {
  // لا تُكرَّر النسخة إن استُدعيت الدالة أكثر من مرة في اليوم
  var p = PropertiesService.getScriptProperties(), last = +(p.getProperty('LAST_BACKUP') || 0);
  if (Date.now() - last < 6 * 3600 * 1000) return;
  p.setProperty('LAST_BACKUP', String(Date.now()));
  backup_();
}
function backup_() {
  var file = DriveApp.getFileById(PropertiesService.getScriptProperties().getProperty('SS_ID'));
  var parent = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  var it = parent.getFoldersByName('النسخ الاحتياطية'), bf = it.hasNext() ? it.next() : parent.createFolder('النسخ الاحتياطية');
  var name = 'مدار - نسخة ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  file.makeCopy(name, bf);
  var files = [], fi = bf.getFiles();
  while (fi.hasNext()) files.push(fi.next());
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(30).forEach(function (f) { f.setTrashed(true); });
  return name;
}

/* ===================== التقارير العامة للزوار ===================== */
// ملخص إحصائي إجمالي بلا أسماء يراه الزوار دون دخول.
// لا يدخل فيه: أي اسم، أي رمز طالبة، الغياب والاستئذان، جولات التعلم، الشعب، الملاحظات، التوصيات.

function pubYearStart_() {
  var t = today_(), y = +t.slice(0, 4), m = +t.slice(5, 7);
  return (m >= 8 ? y : y - 1) + '-08-15';
}
function pubAgg_(L) {
  var o = { n: 0, s: 0, sn: 0, nm: 0, m75: 0, g70: 0, l50: 0, l40: 0, lA: 0, lM: 0, lW: 0, lT: 0 };
  L.forEach(function (d) {
    var n = +d.n || 0, has = function (k) { return d[k] !== '' && d[k] != null && isFinite(+d[k]); };
    o.n += n;
    if (has('avg')) { o.s += +d.avg * n; o.sn += n; }
    if (has('avg') || ['m75', 'g70', 'l50', 'l40'].some(has)) o.nm += n;
    ['m75', 'g70', 'l50', 'l40'].forEach(function (k) { o[k] += +d[k] || 0; });
    var ks = ['aCnt', 'bCnt', 'cCnt', 'dCnt', 'eCnt'];
    if (ks.some(has)) {
      var c = ks.map(function (k) { return +d[k] || 0; }), t = c[0] + c[1] + c[2] + c[3] + c[4];
      if (t > 0) { o.lA += c[0] + c[1]; o.lM += c[2]; o.lW += c[3] + c[4]; o.lT += t; }
    } else if (['strong', 'mid', 'weak'].some(has)) {
      o.lA += (+d.strong || 0) * n / 100; o.lM += (+d.mid || 0) * n / 100; o.lW += (+d.weak || 0) * n / 100; o.lT += n;
    }
  });
  var p = function (x) { return o.lT ? Math.round(x / o.lT * 10000) / 100 : null; };
  return { n: o.n, nm: o.nm, avg: o.sn ? Math.round(o.s / o.sn * 10) / 10 : null, m75: o.m75, g70: o.g70, l50: o.l50, l40: o.l40, strong: p(o.lA), mid: p(o.lM), weak: p(o.lW) };
}
function pubGroup_(L, f) {
  var m = {}, order = [];
  L.forEach(function (x) { var k = f(x) || 'غير محدد'; if (!m[k]) { m[k] = []; order.push(k); } m[k].push(x); });
  return order.map(function (k) { return { k: k, L: m[k] }; });
}
// سجل نتائج صالح للعرض: ليس فارغًا (عدد طلبته صفر)، وشعبته ضمن عدد شعب الصف المحدد
function resLiveS_(d, secs) {
  if (RES_GRADES.indexOf(resGrade_(d.grade)) < 0) return false;
  var t = 0, has = false;
  ['aCnt', 'bCnt', 'cCnt', 'dCnt', 'eCnt'].forEach(function (k) { var v = parseFloat(d[k]); if (isFinite(v)) { has = true; t += v; } });
  var n = has && t > 0 ? t : parseFloat(d.n);
  if (n === 0 && !['avg', 'm75', 'strong', 'mid'].some(function (k) { return parseFloat(d[k]) > 0; })) return false;
  var m = Number((secs || {})[resGrade_(d.grade)]) || 0, sn = parseFloat(String(d.section == null ? '' : d.section).replace(/[٠-٩]/g, function (ch) { return ch.charCodeAt(0) - 1632; }).replace(/\s+/g, ''));
  return !(m > 0 && isFinite(sn) && (sn < 1 || sn > m));
}
// سجلات «نتائج التحصيل» الصالحة دون تكرار: إن وُجد سجلان بالمفتاح نفسه (مثل عام كُتب مرة «٢٠٢٦» ومرة «2026») يُعتمد الأحدث تعديلًا
function resUniq_(all, secs) {
  var by = {}, keys = [];
  subjCanon_(all.filter(function (r) { return r.type === 'res'; }).map(function (r) { return r.d; }));
  all.forEach(function (r) {
    if (r.type !== 'res' || !resLiveS_(r.d, secs)) return;
    var k = keyOf_('res', r.d), o = by[k];
    if (!o) { by[k] = r; keys.push(k); } else if (String(r.ua) > String(o.ua)) by[k] = r;
  });
  return keys.map(function (k) { return by[k].d; });
}
function buildPublic_() {
  var all = readAll_(), s = getSettings_(), ys = pubYearStart_();
  var of = function (t) { return all.filter(function (r) { return r.type === t; }).map(function (r) { return r.d; }); };
  var gnum = function (g) { var m = String(g).match(/\d+/); return m ? +m[0] : 99; };
  // التحصيل: لكل عام وفصل، إجمالي المدرسة وحسب الصف وحسب المادة (دون الشعب)
  var ach = pubGroup_(resUniq_(all, s.secs), function (d) { return d.year + '|' + d.term; }).map(function (x) {
    var p = x.k.split('|');
    return {
      year: p[0], term: p[1], tot: pubAgg_(x.L),
      grades: pubGroup_(x.L, function (d) { return d.grade; }).sort(function (a, b) { return gnum(a.k) - gnum(b.k); }).map(function (g) { return { g: g.k, a: pubAgg_(g.L) }; }),
      subjects: pubGroup_(x.L, function (d) { return d.subject; }).map(function (g) { return { s: g.k, a: pubAgg_(g.L) }; })
    };
  }).sort(function (a, b) { return a.year === b.year ? (a.term === 'الأول' ? -1 : 1) : (a.year < b.year ? -1 : 1); });
  return {
    v: 1, at: now_(), school: s.school, motto: s.motto, logo: s.logo, yearStart: ys,
    ach: ach
  };
}
/* ===================== الاستئذان الإلكتروني ===================== */
// نموذج Google تملؤه المعلمة، وكل طلب يدخل مدار فورًا في «طلبات الاستئذان» بانتظار اعتماد المديرة.
var PERMIT_REASONS = ['مهمة رسمية', 'ظرف شخصي', 'ظرف صحي', 'أخرى'];
var PERMIT_NO_LEAVE = '— استئذان بالساعة (الافتراضي)';

function setupPermitForm_(folder) {
  var props = PropertiesService.getScriptProperties(), form = null, id = props.getProperty('FORM_ID');
  if (id) { try { form = FormApp.openById(id); if (DriveApp.getFileById(id).isTrashed()) form = null; } catch (e) { form = null; } }
  var isNew = !form;
  if (isNew) { form = FormApp.create('الاستئذان الإلكتروني'); try { DriveApp.getFileById(form.getId()).moveTo(folder); } catch (e) {} props.deleteProperty('FORM_ITEMS'); }
  // تُضاف أي خانة ناقصة فقط (مثل "إلى تاريخ")، فتُستكمل النماذج المنشأة قبل إضافتها دون إنشاء نموذج جديد.
  var items = {}; try { items = JSON.parse(props.getProperty('FORM_ITEMS') || '{}'); } catch (e) {}
  if (!items.name) items.name = form.addListItem().setTitle('اسم المعلمة').setRequired(true).getId();
  if (!items.date) items.date = form.addDateItem().setTitle('من تاريخ').setRequired(true).getId();
  if (!items.toDate) items.toDate = form.addDateItem().setTitle('إلى تاريخ (اتركيه فارغًا إن كان يومًا واحدًا فقط)').setRequired(false).getId();
  if (!items.from) items.from = form.addTimeItem().setTitle('من الساعة').setRequired(true).getId();
  if (!items.to) items.to = form.addTimeItem().setTitle('إلى الساعة').setRequired(true).getId();
  if (!items.reason) items.reason = form.addMultipleChoiceItem().setTitle('سبب الاستئذان').setChoiceValues(PERMIT_REASONS).setRequired(true).getId();
  if (!items.leaveType) items.leaveType = form.addListItem().setTitle('نوع الإجازة (اختاري فقط إن كان طلبك إجازة وليس استئذانًا قصيرًا بالساعة)').setChoiceValues([PERMIT_NO_LEAVE].concat(LEAVE_TYPES)).setRequired(false).getId();
  props.setProperty('FORM_ID', form.getId());
  props.setProperty('FORM_ITEMS', JSON.stringify(items));
  var sch = getSettings_().school;
  form.setTitle('الاستئذان الإلكتروني · ' + sch)
    .setDescription('اختاري اسمك وموعد الاستئذان وتصنيف السبب فقط، دون كتابة أي تفاصيل شخصية أو صحية. يصل الطلب إلى إدارة المدرسة مباشرة، ويُعتمد منها.')
    .setConfirmationMessage('وصل طلبك إلى إدارة المدرسة. شكرًا لك.')
    .setAllowResponseEdits(false).setShowLinkToRespondAgain(false).setAcceptingResponses(true);
  try { form.setCollectEmail(false); } catch (e) {}
  try { form.setPublishingSummary(false); } catch (e) {} // لا تُعرض ملخصات الردود أو ردود الأخريات لمن ترسل الطلب
  try { if (form.setPublished) form.setPublished(true); } catch (e) {}
  refreshPermitForm_(form);
  props.setProperty('FORM_URL', form.getPublishedUrl());
  return form;
}
// إصلاح ذاتي لمرة واحدة: يستكمل خانة "إلى تاريخ" في نموذج استئذان أُنشئ قبل إضافتها، دون أي إجراء يدوي.
function ensurePermitFormItems_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('PERMIT_FORM_V2_FIXED')) return;
  try { if (p.getProperty('FORM_ID')) setupPermitForm_(null); } catch (e) {}
  p.setProperty('PERMIT_FORM_V2_FIXED', '1');
}
// إصلاح ذاتي لمرة واحدة: حُذفت فئة "الهيئة الإدارية" (أصبحت ضمن "الهيئة التدريسية")، فتُحوَّل السجلات القديمة تلقائيًا.
function migrateStaffCat_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('STAFF_CAT_V2_FIXED')) return;
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    if (n > 1) {
      var rng = sh.getRange(2, 1, n - 1, 3), rows = rng.getValues(), changed = false;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][1]) !== 'staff') continue;
        var d; try { d = JSON.parse(rows[i][2]); } catch (e) { continue; }
        if (d.cat === 'الهيئة الإدارية') { d.cat = 'الهيئة التدريسية'; rows[i][2] = JSON.stringify(d); changed = true; }
      }
      if (changed) rng.setValues(rows);
    }
  } catch (e) {}
  p.setProperty('STAFF_CAT_V2_FIXED', '1');
}

// سجلات "نتائج التحصيل" القديمة (قبل إضافة حقل "الاختبار") تُفترض اختبارًا أول، فتتمكن المستخدمة من إضافة نتائج الاختبار الثاني لاحقًا دون تعارض.
function migrateResExamNo_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('RES_EXAM_V1_FIXED')) return;
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow();
    if (n > 1) {
      var rng = sh.getRange(2, 1, n - 1, 3), rows = rng.getValues(), changed = false;
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][1]) !== 'res') continue;
        var d; try { d = JSON.parse(rows[i][2]); } catch (e) { continue; }
        if (!d.examNo) { d.examNo = 'الأول'; rows[i][2] = JSON.stringify(d); changed = true; }
      }
      if (changed) rng.setValues(rows);
    }
  } catch (e) {}
  p.setProperty('RES_EXAM_V1_FIXED', '1');
}

// قائمة الأسماء في النموذج تؤخذ من «القاعدة المهنية للهيئتين» في مدار.
function refreshPermitForm_(form) {
  var props = PropertiesService.getScriptProperties();
  form = form || FormApp.openById(props.getProperty('FORM_ID'));
  var items = JSON.parse(props.getProperty('FORM_ITEMS'));
  var names = readAll_().filter(function (r) { return r.type === 'staff' && r.d.name; }).map(function (r) { return String(r.d.name); });
  names = names.filter(function (n, i) { return names.indexOf(n) === i; }).sort();
  form.getItemById(items.name).asListItem().setChoiceValues(names.length ? names : ['(لم تُضف أسماء الهيئتين في مدار بعد)']);
  return names.length;
}
function refreshPermitSafe_() {
  try { if (PropertiesService.getScriptProperties().getProperty('FORM_ID')) refreshPermitForm_(); } catch (e) { Logger.log(e); }
  try { if (PropertiesService.getScriptProperties().getProperty('CHAL_FORM_ID')) refreshChalForm_(); } catch (e) { Logger.log(e); }
  try { if (PropertiesService.getScriptProperties().getProperty('MORN_FORM_ID')) refreshMornForm_(); } catch (e) { Logger.log(e); }
}
function refreshMornSafe_() { try { if (PropertiesService.getScriptProperties().getProperty('MORN_FORM_ID')) refreshMornForm_(); } catch (e) { Logger.log(e); } }
function api_refreshPermit_() { editor_(); return refreshPermitForm_(); }
function dataFolder_() { try { var it = DriveApp.getFileById(ss_().getId()).getParents(); if (it.hasNext()) return it.next(); } catch (e) {} return null; }
// يضمن وجود مشغّل واحد للدالة على النموذج المعطى
function formTrigger_(handler, form) {
  var fid = form.getId(), trs = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === handler; });
  var ok = trs.some(function (t) { try { return t.getTriggerSourceId() === fid; } catch (e) { return false; } });
  if (!ok) { trs.forEach(function (t) { ScriptApp.deleteTrigger(t); }); ScriptApp.newTrigger(handler).forForm(form).onFormSubmit().create(); }
}
// زر «نسخ رابط الاستئذان للمعلمات»: يُنشئ نموذج الاستئذان ومشغّله إن لم يكونا موجودين، ويعيد رابطه.
function api_permitForm_() {
  editor_();
  var form = setupPermitForm_(dataFolder_());
  formTrigger_('onPermitSubmit', form);
  return JSON.stringify(PropertiesService.getScriptProperties().getProperty('FORM_URL') || '');
}

// يعمل تلقائيًا عند إرسال كل طلب (مشغّل أنشأته الدالة setup).
function onPermitSubmit(e) {
  var props = PropertiesService.getScriptProperties(), items = JSON.parse(props.getProperty('FORM_ITEMS')), resp = e.response, v = {};
  resp.getItemResponses().forEach(function (ir) {
    var id = ir.getItem().getId();
    Object.keys(items).forEach(function (k) { if (items[k] === id) v[k] = String(ir.getResponse()); });
  });
  var tm = function (x) { var m = String(x || '').match(/(\d{1,2}):(\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; };
  var dt = String(v.date || '').slice(0, 10), toDt = String(v.toDate || '').slice(0, 10);
  if (!toDt || toDt <= dt) toDt = ''; // يوم واحد فقط، أو تاريخ انتهاء غير صالح يُتجاهل بدل رفض الطلب كاملاً
  var d = { rid: resp.getId(), staff: v.name, date: dt, toDate: toDt, from: tm(v.from), to: tm(v.to), reason: v.reason, decision: 'بانتظار الاعتماد' };
  if (PERMIT_REASONS.indexOf(d.reason) < 0) d.reason = 'أخرى';
  if (v.leaveType && LEAVE_TYPES.indexOf(v.leaveType) >= 0) d.leaveType = v.leaveType;
  d = clean_('preq', d);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  var added = false;
  try {
    var exists = readAll_().some(function (r) { return r.type === 'preq' && r.d.rid === d.rid; });
    if (exists) return;
    var t = now_(), id = Utilities.getUuid().slice(0, 12);
    ss_().getSheetByName('records').appendRow([id, 'preq', JSON.stringify(d), t, 'نموذج الاستئذان', t, 'نموذج الاستئذان', '']);
    log_('نموذج الاستئذان', 'طلب جديد', 'preq', id, d.staff + ' · ' + d.date);
    added = true;
  } finally { lock.releaseLock(); }
  if (added) notifyNewPermit_(d);
}

/* ===== نموذج «التحديات والمعوقات» للمعلمات: يُنشأ من المنصة بزر واحد، وتصل الردود إلى قسم التحديات مباشرة ===== */
function staffNames_() {
  var names = readAll_().filter(function (r) { return r.type === 'staff' && r.d.name; }).map(function (r) { return String(r.d.name); });
  return names.filter(function (n, i) { return names.indexOf(n) === i; }).sort();
}
function chalTerms_() { var f = TYPES.chal.f.filter(function (x) { return x[0] === 'term'; })[0]; return f[3]; }
// إصلاح ذاتي: يُضاف سؤال «الفصل الدراسي» إلى نموذج تحديات أُنشئ قبل إضافته، دون إنشاء نموذج جديد أو تغيير رابطه.
function ensureChalFormItems_() {
  try {
    var p = PropertiesService.getScriptProperties();
    if (!p.getProperty('CHAL_FORM_ID')) return;
    var it = JSON.parse(p.getProperty('CHAL_FORM_ITEMS') || '{}');
    if (!it.term) setupChalForm_();
  } catch (e) { Logger.log(e); }
}
function chalCats_() { var f = TYPES.chal.f.filter(function (x) { return x[0] === 'cat'; })[0]; return f[3]; }
function setupChalForm_() {
  var props = PropertiesService.getScriptProperties(), form = null, id = props.getProperty('CHAL_FORM_ID');
  if (id) { try { form = FormApp.openById(id); if (DriveApp.getFileById(id).isTrashed()) form = null; } catch (e) { form = null; } }
  if (!form) {
    form = FormApp.create('التحديات والمعوقات');
    try { var it = DriveApp.getFileById(ss_().getId()).getParents(); if (it.hasNext()) DriveApp.getFileById(form.getId()).moveTo(it.next()); } catch (e) {}
    props.deleteProperty('CHAL_FORM_ITEMS');
  }
  var items = {}; try { items = JSON.parse(props.getProperty('CHAL_FORM_ITEMS') || '{}'); } catch (e) {}
  if (!items.name) items.name = form.addListItem().setTitle('اسم المعلمة').setRequired(true).getId();
  if (!items.term) { items.term = form.addMultipleChoiceItem().setTitle('الفصل الدراسي').setChoiceValues(chalTerms_()).setRequired(true).getId(); try { form.moveItem(form.getItemById(items.term), 1); } catch (e) {} }
  if (!items.title) items.title = form.addTextItem().setTitle('التحدي أو المعوق (باختصار)').setRequired(true).getId();
  if (!items.cat) items.cat = form.addMultipleChoiceItem().setTitle('التصنيف').setChoiceValues(chalCats_()).setRequired(true).getId();
  if (!items.desc) items.desc = form.addParagraphTextItem().setTitle('وصف التحدي وأثره على العمل').setRequired(false).getId();
  if (!items.sugg) items.sugg = form.addParagraphTextItem().setTitle('المقترح لمعالجته (اختياري)').setRequired(false).getId();
  props.setProperty('CHAL_FORM_ID', form.getId());
  props.setProperty('CHAL_FORM_ITEMS', JSON.stringify(items));
  form.setTitle('التحديات والمعوقات · ' + getSettings_().school)
    .setDescription('اختاري اسمك والفصل الدراسي، ثم اكتبي التحدي أو المعوق الذي يواجه عملك وصنّفيه. يصل مباشرة إلى إدارة المدرسة في منصة مدار لمتابعته.')
    .setConfirmationMessage('وصل التحدي إلى إدارة المدرسة. شكرًا لك.')
    .setAllowResponseEdits(false).setShowLinkToRespondAgain(true).setAcceptingResponses(true);
  try { form.setCollectEmail(false); } catch (e) {}
  try { form.setPublishingSummary(false); } catch (e) {}
  try { if (form.setPublished) form.setPublished(true); } catch (e) {}
  refreshChalForm_(form);
  var fid = form.getId(), trs = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'onChalSubmit'; });
  var ok = trs.some(function (t) { try { return t.getTriggerSourceId() === fid; } catch (e) { return false; } });
  if (!ok) { trs.forEach(function (t) { ScriptApp.deleteTrigger(t); }); ScriptApp.newTrigger('onChalSubmit').forForm(form).onFormSubmit().create(); }
  props.setProperty('CHAL_FORM_URL', form.getPublishedUrl());
  return form;
}
function refreshChalForm_(form) {
  var props = PropertiesService.getScriptProperties();
  form = form || FormApp.openById(props.getProperty('CHAL_FORM_ID'));
  var items = JSON.parse(props.getProperty('CHAL_FORM_ITEMS')), names = staffNames_();
  form.getItemById(items.name).asListItem().setChoiceValues(names.length ? names : ['(لم تُضف أسماء الهيئتين في مدار بعد)']);
  return names.length;
}
function api_chalForm_() { editor_(); setupChalForm_(); return JSON.stringify(PropertiesService.getScriptProperties().getProperty('CHAL_FORM_URL') || ''); }
// يعمل تلقائيًا عند إرسال كل تحدٍّ من النموذج (مشغّل يُنشأ مع النموذج).
function onChalSubmit(e) {
  var props = PropertiesService.getScriptProperties(), items = JSON.parse(props.getProperty('CHAL_FORM_ITEMS') || '{}'), resp = e.response, v = {};
  resp.getItemResponses().forEach(function (ir) {
    var iid = ir.getItem().getId();
    Object.keys(items).forEach(function (k) { if (items[k] === iid) v[k] = String(ir.getResponse() == null ? '' : ir.getResponse()).trim(); });
  });
  if (!v.title) return;
  var cats = chalCats_(), desc = (v.desc || '') + (v.sugg ? (v.desc ? '\n\n' : '') + 'المقترح للمعالجة: ' + v.sugg : '');
  var d = { title: v.title.slice(0, 300), cat: cats.indexOf(v.cat) >= 0 ? v.cat : 'أخرى', by: v.name || '', date: today_(), desc: desc, status: 'قيد التنفيذ' };
  if (chalTerms_().indexOf(v.term) >= 0) d.term = v.term;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  var added = false;
  try {
    var all = readAll_().filter(function (r) { return r.type === 'chal'; }), k0 = keyOf_('chal', d);
    if (all.some(function (r) { return keyOf_('chal', r.d) === k0 && r.d.by === d.by && r.d.date === d.date; })) return; // إرسال مكرر للرد نفسه
    if (all.some(function (r) { return keyOf_('chal', r.d) === k0; })) d.title = d.title + ' — ' + (d.by || 'من النموذج');
    d = clean_('chal', d);
    var t = now_(), id = Utilities.getUuid().slice(0, 12);
    ss_().getSheetByName('records').appendRow([id, 'chal', JSON.stringify(d), t, 'نموذج التحديات', t, 'نموذج التحديات', '']);
    log_('نموذج التحديات', 'تحدٍّ جديد', 'chal', id, summary_('chal', d));
    added = true;
  } finally { lock.releaseLock(); }
  if (added) notifyNewChal_(d);
}
function notifyNewChal_(d) {
  try {
    var us = users_(), to = [];
    Object.keys(us).forEach(function (e) { var u = us[e]; if (u.active && (u.role === 'owner' || u.role === 'edit')) to.push(e); });
    if (!to.length) return;
    var url = ''; try { url = ScriptApp.getService().getUrl(); } catch (e3) {}
    MailApp.sendEmail({ to: to.join(','), subject: 'مدار: تحدٍّ جديد من ' + (d.by || 'نموذج المعلمات'),
      body: 'وصل تحدٍّ جديد إلى «التحديات والمعوقات» في منصة مدار.\n\nالتحدي: ' + d.title + '\nالتصنيف: ' + d.cat + (d.term ? '\n' + d.term : '') + '\nمن: ' + (d.by || '—') + (d.desc ? '\n\n' + d.desc : '') + (url ? '\n\nافتحي المنصة لمتابعته:\n' + url : '') });
  } catch (e) {}
}

/* ===== متابعة الطابور الصباحي: نموذج واحد للمعلمات الأوائل، لكل تخصص قسم فيه أسماء معلماته ===== */
var MORN_COLS = ['حاضرة', 'متأخرة', 'معفاة', 'لم تحضر'], MORN_S = { 'حاضرة': 'p', 'متأخرة': 'l', 'معفاة': 'e', 'لم تحضر': 'x' };
function mornKey_(s) { return String(s || '').replace(/ـ/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
function mornShort_(n) { var w = String(n || '').trim().split(/\s+/).filter(function (x) { return x !== 'بن' && x !== 'بنت'; }); return w.length > 1 ? w[0] + ' ' + w[w.length - 1] : String(n || '').trim(); }
// المجموعات حسب التخصص: الهيئة التدريسية على رأس العمل فقط، والتخصصات المتقاربة في الكتابة مجموعة واحدة
function mornGroups_() {
  var m = {}, all = readAll_(), cfg = null;
  all.forEach(function (r) { if (r.type === 'mgrp' && r.d.kind === 'morn') cfg = r.d.cfg; });
  all.forEach(function (r) {
    if (r.type !== 'staff' || !r.d.name) return;
    var d = r.d; if (d.cat && d.cat !== 'الهيئة التدريسية') return; if (d.state === 'في إجازة' || d.state === 'منتدبة') return;
    var sp = String(d.spec || '').replace(/ـ/g, '').replace(/\s+/g, ' ').trim(), k = mornKey_(sp) || '-';
    var gr = m[k] || (m[k] = { k: k, lab: {}, names: [] }), nm = String(d.name).trim();
    if (gr.names.indexOf(nm) < 0) gr.names.push(nm);
    var l = sp || 'بلا تخصص محدد'; gr.lab[l] = (gr.lab[l] || 0) + 1;
  });
  var base = Object.keys(m).map(function (k) {
    var gr = m[k], L = Object.keys(gr.lab).sort(function (a, b) { return gr.lab[b] - gr.lab[a] || a.localeCompare(b, 'ar'); });
    gr.names.sort(function (a, b) { return mornShort_(a).localeCompare(mornShort_(b), 'ar'); });
    return { k: k, label: L[0], names: gr.names };
  }).sort(function (a, b) { return (a.k === '-') - (b.k === '-') || a.label.localeCompare(b.label, 'ar'); });
  return mornArrange_(base, cfg);
}
// ترتيب الإدارة: كل مجموعة بأسمائها وترتيبها، ومن استبعدتها الإدارة (x) لا تظهر. المعلمة غير المذكورة فيه (جديدة مثلًا) تذهب إلى مجموعة تخصصها،
// أو إلى المجموعة التي دُمج فيها تخصصها (al)، وإلا تُضاف مجموعة تخصصها في الآخر
function mornArrange_(base, cfg) {
  if (!cfg || !((cfg.g || []).length || (cfg.x || []).length)) return base;
  var pool = {}, used = {}, al = cfg.al || {}, G = (cfg.g || []).map(function (g) { return { k: g.k, label: g.l, names: [] }; });
  base.forEach(function (b) { b.names.forEach(function (n) { pool[n] = 1; }); });
  (cfg.x || []).forEach(function (n) { used[n] = 1; }); // مستبعدات من متابعة الطابور
  (cfg.g || []).forEach(function (g, i) { (g.n || []).forEach(function (n) { if (pool[n] && !used[n]) { used[n] = 1; G[i].names.push(n); } }); });
  var find = function (k) { for (var i = 0; i < G.length; i++) if (G[i].k === k) return G[i]; return null; };
  base.forEach(function (b) {
    b.names.forEach(function (n) {
      if (used[n]) return; used[n] = 1;
      var g = find(b.k) || (al[b.k] ? find(al[b.k]) : null);
      if (!g) { g = { k: b.k, label: b.label, names: [] }; G.push(g); }
      g.names.push(n);
    });
  });
  return G.filter(function (g) { return g.names.length; });
}
function setupMornForm_() {
  var props = PropertiesService.getScriptProperties(), form = null, id = props.getProperty('MORN_FORM_ID');
  if (id) { try { form = FormApp.openById(id); if (DriveApp.getFileById(id).isTrashed()) form = null; } catch (e) { form = null; } }
  if (!form) {
    form = FormApp.create('متابعة الطابور الصباحي');
    try { var fo = dataFolder_(); if (fo) DriveApp.getFileById(form.getId()).moveTo(fo); } catch (e) {}
    props.deleteProperty('MORN_FORM_MAP');
  }
  var map = {}; try { map = JSON.parse(props.getProperty('MORN_FORM_MAP') || '{}'); } catch (e) {}
  if (!map.choice) map.choice = form.addMultipleChoiceItem().setTitle('مجموعتك (التخصص)').setHelpText('اختاري التخصص الذي تتابعين معلماته، فتظهر أسماؤهن.').setRequired(true).getId();
  map.g = map.g || {}; map.rows = map.rows || {}; map.lab = map.lab || {};
  props.setProperty('MORN_FORM_ID', form.getId());
  props.setProperty('MORN_FORM_MAP', JSON.stringify(map));
  form.setTitle('متابعة الطابور الصباحي · ' + getSettings_().school)
    .setDescription('للمعلمة الأولى: اختاري مجموعتك، ثم حدّدي حضور كل معلمة في طابور اليوم. تصل المتابعة إلى إدارة المدرسة في منصة مدار مباشرة بتاريخ اليوم.')
    .setConfirmationMessage('وصلت متابعة الطابور إلى إدارة المدرسة. شكرًا لك.')
    .setAllowResponseEdits(false).setShowLinkToRespondAgain(true).setAcceptingResponses(true);
  try { form.setCollectEmail(false); } catch (e) {}
  try { form.setPublishingSummary(false); } catch (e) {}
  try { if (form.setPublished) form.setPublished(true); } catch (e) {}
  refreshMornForm_(form);
  formTrigger_('onMornSubmit', form);
  props.setProperty('MORN_FORM_URL', form.getPublishedUrl());
  return form;
}
// يحدّث أقسام النموذج وأسماءها من «القاعدة المهنية» (يُستدعى عند تعديل بيانات المعلمات)
function refreshMornForm_(form) {
  var props = PropertiesService.getScriptProperties();
  form = form || FormApp.openById(props.getProperty('MORN_FORM_ID'));
  var map = JSON.parse(props.getProperty('MORN_FORM_MAP')), G = mornGroups_(), keep = {};
  map.g = map.g || {}; map.rows = map.rows || {}; map.lab = map.lab || {};
  G.forEach(function (gr) {
    var e = map.g[gr.k], ok = false;
    if (e) { try { ok = !!form.getItemById(e.page) && !!form.getItemById(e.grid) && !!form.getItemById(e.part) && !!form.getItemById(e.note); } catch (x) { ok = false; } }
    if (!ok) {
      var pg = form.addPageBreakItem(), gi = form.addGridItem().setTitle('حضور الطابور اليوم').setColumns(MORN_COLS).setRequired(true),
        pt = form.addGridItem().setTitle('المشاركة في الطابور (اختياري)').setColumns(['فاعلة', 'غير فاعلة']).setRequired(false),
        nt = form.addParagraphTextItem().setTitle('ملاحظات (اختياري)').setRequired(false);
      e = map.g[gr.k] = { page: pg.getId(), grid: gi.getId(), part: pt.getId(), note: nt.getId() };
    }
    var shorts = gr.names.map(mornShort_);
    form.getItemById(e.page).asPageBreakItem().setTitle(/^مجموعة/.test(gr.label) ? gr.label : 'مجموعة ' + gr.label).setGoToPage(FormApp.PageNavigationType.SUBMIT);
    form.getItemById(e.grid).asGridItem().setRows(shorts);
    form.getItemById(e.part).asGridItem().setRows(shorts);
    map.rows[gr.k] = gr.names; map.lab[gr.k] = gr.label; keep[gr.k] = 1;
  });
  Object.keys(map.g).forEach(function (k) {
    if (keep[k]) return;
    ['note', 'part', 'grid', 'page'].forEach(function (f) { try { var it = form.getItemById(map.g[k][f]); if (it) form.deleteItem(it); } catch (x) {} });
    delete map.g[k]; delete map.rows[k]; delete map.lab[k];
  });
  var ch = form.getItemById(map.choice).asMultipleChoiceItem();
  try { ch.setTitle('مجموعتك').setHelpText('اختاري المجموعة التي تتابعين معلماتها، فتظهر أسماؤهن.'); } catch (e) {}
  if (G.length) ch.setChoices(G.map(function (gr) { return ch.createChoice(gr.label, form.getItemById(map.g[gr.k].page).asPageBreakItem()); }));
  else ch.setChoiceValues(['(لم تُضف أسماء الهيئة التدريسية في مدار بعد)']);
  props.setProperty('MORN_FORM_MAP', JSON.stringify(map));
  return G.length;
}
function api_mornForm_() { editor_(); setupMornForm_(); return JSON.stringify(PropertiesService.getScriptProperties().getProperty('MORN_FORM_URL') || ''); }
// يعمل تلقائيًا عند إرسال المعلمة الأولى متابعة مجموعتها: تُدمج في سجل الطابور لهذا اليوم دون مسح متابعة المجموعات الأخرى
function onMornSubmit(e) {
  var props = PropertiesService.getScriptProperties(), map = JSON.parse(props.getProperty('MORN_FORM_MAP') || '{}'), byId = {}, got = {};
  Object.keys(map.g || {}).forEach(function (k) { var x = map.g[k]; byId[x.grid] = [k, 'grid']; byId[x.part] = [k, 'part']; byId[x.note] = [k, 'note']; });
  e.response.getItemResponses().forEach(function (ir) { var w = byId[ir.getItem().getId()]; if (!w) return; (got[w[0]] = got[w[0]] || {})[w[1]] = ir.getResponse(); });
  var dt = today_(), tm = Utilities.formatDate(new Date(), TZ, 'HH:mm'), labs = [], any = false;
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var cur = null;
    readAll_().forEach(function (r) { if (r.type === 'morn' && r.d.date === dt) cur = r; });
    var d = cur ? JSON.parse(JSON.stringify(cur.d)) : { date: dt, att: {} };
    d.att = d.att || {};
    Object.keys(got).forEach(function (k) {
      var rows = (map.rows || {})[k] || [], gk = got[k], gr = gk.grid || [], pt = gk.part || [], lab = (map.lab || {})[k] || k, n0 = 0;
      rows.forEach(function (n, i) {
        var s = MORN_S[gr[i]]; if (!s) return;
        var o = { s: s }, a = pt[i] === 'فاعلة' ? 'y' : pt[i] === 'غير فاعلة' ? 'n' : '';
        if (a && (s === 'p' || s === 'l')) o.a = a;
        if (d.att[n] && d.att[n].n) o.n = d.att[n].n;
        d.att[n] = o; n0++;
      });
      if (!n0) return;
      any = true; labs.push(lab);
      var nt = String(gk.note == null ? '' : gk.note).trim();
      if (nt) d.note = ((d.note ? d.note + '\n' : '') + lab + ': ' + nt).slice(-2900);
      d.grp = ((d.grp ? d.grp + '\n' : '') + lab + ' · ' + tm).slice(-2900);
    });
    if (!any) return;
    d = clean_('morn', d);
    var sh = ss_().getSheetByName('records'), t = now_(), id = cur ? cur.id : '';
    if (cur) {
      var n = sh.getLastRow(), ids = sh.getRange(2, 1, n - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { sh.getRange(i + 2, 3, 1, 1).setValue(JSON.stringify(d)); sh.getRange(i + 2, 6, 1, 2).setValues([[t, 'نموذج الطابور']]); break; }
    } else {
      id = Utilities.getUuid().slice(0, 12);
      sh.appendRow([id, 'morn', JSON.stringify(d), t, 'نموذج الطابور', t, 'نموذج الطابور', '']);
    }
    log_('نموذج الطابور', 'متابعة الطابور', 'morn', id, labs.join('، ') + ' · ' + dt);
  } finally { lock.releaseLock(); }
}

// اعتماد الطلب أو رفضه. الاعتماد يسجل الاستئذان في «الغياب والاستئذان» تلقائيًا.
function api_decide_(id, decision) {
  var email = editor_();
  if (['معتمد', 'مرفوض'].indexOf(decision) < 0) throw new Error('قرار غير معروف.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ss_().getSheetByName('records'), n = sh.getLastRow(), rows = n > 1 ? sh.getRange(2, 1, n - 1, 8).getValues() : [], at = -1;
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === id && !rows[i][7] && rows[i][1] === 'preq') at = i;
    if (at < 0) throw new Error('الطلب غير موجود.');
    var d = JSON.parse(rows[at][2]);
    if (d.decision !== 'بانتظار الاعتماد') throw new Error('اتُّخذ قرار في هذا الطلب من قبل.');
    d.decision = decision;
    var t = now_();
    sh.getRange(at + 2, 3).setValue(JSON.stringify(d));
    sh.getRange(at + 2, 6, 1, 2).setValues([[t, email]]);
    log_(email, decision === 'معتمد' ? 'اعتماد استئذان' : 'رفض استئذان', 'preq', id, d.staff + ' · ' + d.date);
    var out = { preq: { id: id, type: 'preq', d: d, ca: tsStr_(rows[at][3]), cb: String(rows[at][4]), ua: t, ub: email }, attend: null, note: '' };
    if (decision === 'معتمد') {
      var days = 1, noteTxt = 'من ' + (d.from || '—') + ' إلى ' + (d.to || '—') + ' (طلب إلكتروني)';
      if (d.toDate) {
        days = Math.round((new Date(d.toDate) - new Date(d.date)) / 86400000) + 1;
        noteTxt = 'من ' + d.date + ' إلى ' + d.toDate + ' (' + days + ' يومًا، طلب إلكتروني)';
      }
      var a = d.leaveType
        ? { staff: d.staff, kind: 'غياب', date: d.date, days: days, leave: d.leaveType, note: noteTxt }
        : { staff: d.staff, kind: 'استئذان', date: d.date, days: days, reason: d.reason, note: noteTxt };
      a = clean_('attend', a);
      var key = keyOf_('attend', a), dup = rows.some(function (r) { if (!r[0] || r[7] || r[1] !== 'attend') return false; try { return keyOf_('attend', JSON.parse(r[2])) === key; } catch (e) { return false; } });
      if (dup) out.note = 'يوجد استئذان مسجل لها في التاريخ نفسه، فلم يُكرر.';
      else {
        var aid = Utilities.getUuid().slice(0, 12);
        sh.appendRow([aid, 'attend', JSON.stringify(a), t, email, t, email, '']);
        log_(email, 'إضافة', 'attend', aid, summary_('attend', a));
        out.attend = { id: aid, type: 'attend', d: a, ca: t, cb: email, ua: t, ub: email };
      }
    }
    return JSON.stringify(out);
  } finally { lock.releaseLock(); }
}

/* ===================== صور مشاهد الجولات ===================== */
// تُحفظ الصور في مجلد «مدار - صور الجولات» داخل مجلد المنصة في Drive، ويحفظ السجل معرّفاتها فقط.
function subFolder_(prop, name) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty(prop), f = null;
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) {
    var root = null; try { root = DriveApp.getFolderById(props.getProperty('FOLDER_ID')); } catch (e2) { root = null; }
    f = root ? root.createFolder(name) : DriveApp.createFolder(name);
    props.setProperty(prop, f.getId());
  }
  return f;
}
function inSub_(file, prop) {
  var id = PropertiesService.getScriptProperties().getProperty(prop); if (!id) return false;
  var it = file.getParents(); while (it.hasNext()) { if (it.next().getId() === id) return true; }
  return false;
}
function phFolder_() { return subFolder_('PH_FOLDER', 'مدار - صور الجولات'); }
function inPh_(file) { return inSub_(file, 'PH_FOLDER'); }
// ملف إنجاز المالكة: صوره وملفات PDF في مجلد مستقل، ولا تُرفع أو تُقرأ إلا من حسابها
function ptFolder_() { return subFolder_('PORT_FOLDER', 'مدار - ملف الإنجاز'); }
function inPt_(file) { return inSub_(file, 'PORT_FOLDER'); }
function api_photoUp_(b64, mime, kind, name) {
  var port = kind === 'port', email = port ? owner_() : editor_();
  if (!b64) throw new Error('لم يصل الملف.');
  mime = String(mime || 'image/jpeg');
  var pdf = port && mime === 'application/pdf';
  if (!pdf && !/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('نوع الصورة غير مدعوم. استخدمي JPG أو PNG.');
  var bytes = Utilities.base64Decode(String(b64).replace(/^data:[^,]+,/, ''));
  if (pdf) {
    if (bytes.length > 15 * 1024 * 1024) throw new Error('ملف PDF كبير (الحد ١٥ ميغابايت).');
    if (bytes[0] !== 37 || bytes[1] !== 80 || bytes[2] !== 68 || bytes[3] !== 70) throw new Error('الملف ليس بصيغة PDF.');
  } else if (bytes.length > 5 * 1024 * 1024) throw new Error('الصورة كبيرة جدًا (الحد ٥ ميغابايت).');
  var nm = port ? String(name || '').replace(/[\\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 100) : '';
  var fn = pdf ? (nm.replace(/\.pdf$/i, '') || 'ملف') + '.pdf' : (port ? 'إنجاز ' : 'جولة ') + now_().replace(/[:T ]/g, '-') + (mime === 'image/png' ? '.png' : '.jpg');
  var f = (port ? ptFolder_() : phFolder_()).createFile(Utilities.newBlob(bytes, mime, fn));
  try { f.setDescription('رفعتها: ' + email); } catch (e) {}
  return JSON.stringify({ id: f.getId() });
}
function api_photo_(id) {
  auth_();
  id = String(id || '');
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(id)) throw new Error('معرّف الصورة غير صحيح.');
  var f; try { f = DriveApp.getFileById(id); } catch (e) { f = null; }
  if (!f || f.isTrashed() || !(inPh_(f) || (CUR.role === 'owner' && inPt_(f)))) throw new Error('الصورة غير موجودة.');
  var b = f.getBlob();
  return JSON.stringify({ src: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) });
}
// عند تعديل إنجاز: ما حُذف منه من صور أو ملفات يُنقل إلى سلة المهملات في Drive
function ptIds_(d) {
  var L = Array.isArray(d && d.ph) ? d.ph.slice() : [];
  (Array.isArray(d && d.pdf) ? d.pdf : []).forEach(function (x) { if (x && x.id) L.push(x.id); if (x && x.t) L.push(x.t); });
  return L;
}
function ptTrash_(oldJson, now) {
  var od = {}; try { od = JSON.parse(oldJson); } catch (e) { return; }
  var keep = ptIds_(now);
  ptIds_(od).forEach(function (id) {
    if (keep.indexOf(id) >= 0) return;
    try { var f = DriveApp.getFileById(id); if (inPt_(f)) f.setTrashed(true); } catch (e2) {}
  });
}
// عند تعديل الجولة: الصور التي حُذفت منها تُنقل إلى سلة المهملات في Drive
function phTrash_(oldJson, now) {
  var od = {}; try { od = JSON.parse(oldJson); } catch (e) { return; }
  var keep = Array.isArray(now) ? now : [];
  (Array.isArray(od.ph) ? od.ph : []).forEach(function (id) {
    if (keep.indexOf(id) >= 0) return;
    try { var f = DriveApp.getFileById(id); if (inPh_(f)) f.setTrashed(true); } catch (e2) {}
  });
}

/* ===================== عمليات الإدارة المتاحة عبر rpc ===================== */
// استيراد من صورة أو ملف Word: تفريغ النص عبر خدمة Drive المتقدمة (التعرف الضوئي للصور، والتحويل لملفات Word). لا يغادر حساب Google الخاص بالمدرسة.
function api_ocrImport_(b64, mime) {
  editor_();
  if (!b64) throw new Error('لم يتم استلام الملف.');
  var bytes = Utilities.base64Decode(String(b64).replace(/^data:[^,]+,/, ''));
  var isDoc = /msword|wordprocessingml|rtf|opendocument\.text/.test(String(mime || ''));
  var blob = Utilities.newBlob(bytes, mime || 'image/jpeg', isDoc ? 'madar-doc' : 'madar-ocr');
  if (typeof Drive === 'undefined') throw new Error('خدمة Drive API غير مضافة. من محرر المشروع: الخدمات ← + ← Drive API ← إضافة، ثم انشري نسخة جديدة.');
  var file, fid;
  try {
    // Drive API v2: يُرفع الملف بنوعه الأصلي ويُطلب التعرف الضوئي (أو التحويل لملفات Word)، فيصير مستند Google
    if (Drive.Files.insert) file = Drive.Files.insert({ title: 'مدار - تفريغ مؤقت', mimeType: blob.getContentType() }, blob, isDoc ? { convert: true } : { ocr: true, ocrLanguage: 'ar' });
    // Drive API v3: يكفي طلب نوع مستند Google، ويجري التعرف الضوئي تلقائيًا للصور
    else file = Drive.Files.create({ name: 'مدار - تفريغ مؤقت', mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'ar' });
    fid = file.id || (typeof file.getId === 'function' ? file.getId() : '');
    if (!fid) throw new Error('لم يُنشأ الملف المؤقت.');
  } catch (e) {
    throw new Error('تعذّر قراءة الملف عبر Drive API. تأكدي أن خدمة Drive API مضافة في المشروع (الخدمات ← + ← Drive API)، وأن الملف صورة JPG أو PNG أو ملف Word، ثم حاولي مرة أخرى. (' + e.message + ')');
  }
  // النص المقروء: (١) عبر DocumentApp إن كانت صلاحية «المستندات» ممنوحة، وإلا (٢) تصدير المستند Markdown، وإلا (٣) تصديره PDF
  // ويقرأ المتصفح النص منه. الطريقتان الأخيرتان تكفيهما صلاحية Drive الموجودة، فلا حاجة لتغيير الصلاحيات أو إعادة التفويض.
  var text = '', pdf = '', why = '';
  try {
    try { text = ocrDocText_(fid); } catch (e1) { why = e1.message; }
    if (!text.replace(/\s+/g, '')) {
      try { text = mdText_(DriveApp.getFileById(fid).getAs('text/markdown').getDataAsString('UTF-8')); } catch (e2) { why = why || e2.message; }
    }
    if (!text.replace(/\s+/g, '')) {
      try { pdf = Utilities.base64Encode(DriveApp.getFileById(fid).getAs('application/pdf').getBytes()); } catch (e3) { why = why || e3.message; }
    }
  } finally { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e4) {} }
  if (pdf) return JSON.stringify({ pdf: pdf });
  if (!text.replace(/\s+/g, '')) throw new Error('لم أتمكن من قراءة أي نص من الملف. إن كان صورة فجرّبي صورة أوضح ومستقيمة للجدول المطبوع.' + (why ? ' (' + why + ')' : ''));
  return JSON.stringify(text);
}
function ocrDocText_(fid) {
  var body = DocumentApp.openById(fid).getBody();
  var tables = body.getTables();
  if (!tables || !tables.length) return body.getText();
  var lines = [];
  tables.forEach(function (t) {
    var nr = t.getNumRows();
    for (var r = 0; r < nr; r++) {
      var row = t.getRow(r), nc = row.getNumCells(), cells = [];
      for (var c = 0; c < nc; c++) cells.push(row.getCell(c).getText().replace(/\s*\n\s*/g, ' ').trim());
      lines.push(cells.join('\t'));
    }
  });
  return lines.join('\n');
}
// نص Markdown (كما يصدّره مستند Google) إلى أسطر: خلايا الجداول تفصلها علامة جدولة، وتُزال علامات التنسيق
function mdText_(md) {
  var un = function (s) { return String(s).replace(/<br\s*\/?>/gi, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\*\*|__/g, '').replace(/\\([\\`*_{}\[\]()#+\-.!|<>~=])/g, '$1').trim(); };
  return String(md || '').split(/\r?\n/).map(function (l) {
    var t = l.trim();
    if (!t) return '';
    if (/^\|?(\s*:?-{2,}:?\s*\|)+\s*(:?-{2,}:?)?\s*\|?$/.test(t)) return null;
    if (/^\|.*\|$/.test(t)) return t.slice(1, -1).replace(/\\\|/g, '\u0001').split('|').map(function (x) { return un(x.replace(/\u0001/g, '|')); }).join('\t');
    return un(t.replace(/^#{1,6}\s+/, '').replace(/^[*+]\s+/, ''));
  }).filter(function (x) { return x !== null; }).join('\n');
}

// طلبات الاستئذان بانتظار الاعتماد، لاستطلاع التنبيهات الفورية من المتصفح.
function api_pendingPreq_() {
  editor_();
  return JSON.stringify(readAll_().filter(function (r) { return r.type === 'preq' && r.d.decision === 'بانتظار الاعتماد'; })
    .map(function (r) { return { id: r.id, staff: r.d.staff, date: r.d.date, from: r.d.from, to: r.d.to, reason: r.d.reason }; }));
}

// بريد تلقائي لكل حساب مديرة/تعديل عند وصول طلب استئذان جديد (قناة احتياطية تعمل ولو لم تكن الصفحة مفتوحة).
function notifyNewPermit_(d) {
  try {
    var us = users_(), to = [];
    Object.keys(us).forEach(function (e) { var u = us[e]; if (u.active && (u.role === 'owner' || u.role === 'edit')) to.push(e); });
    if (!to.length) return;
    var url = '';
    try { url = ScriptApp.getService().getUrl(); } catch (e3) {}
    var body = 'طلب استئذان جديد ينتظر اعتمادك في منصة مدار.\n\nالمعلمة: ' + d.staff + '\nالتاريخ: ' + d.date + '\nمن ' + d.from + ' إلى ' + d.to + '\nالسبب: ' + d.reason + (url ? '\n\nافتحي المنصة للاعتماد أو الرفض:\n' + url : '');
    MailApp.sendEmail({ to: to.join(','), subject: 'مدار: طلب استئذان جديد من ' + d.staff, body: body });
  } catch (e) {}
}

var API = {
  api_boot: api_boot_, api_saveSettings: api_saveSettings_, api_save: api_save_, api_bulk: api_bulk_, api_assign: api_assign_, api_import: api_import_, api_del: api_del_, api_delRes: api_delRes_,
  api_log: api_log_, api_backup: api_backup_, api_decide: api_decide_, api_refreshPermit: api_refreshPermit_, api_chalForm: api_chalForm_, api_permitForm: api_permitForm_, api_mornForm: api_mornForm_,
  api_users: api_users_, api_saveUser: api_saveUser_, api_delUser: api_delUser_, api_changePassword: api_changePassword_,
  api_ocrImport: api_ocrImport_, api_pendingPreq: api_pendingPreq_, api_photoUp: api_photoUp_, api_photo: api_photo_
};

  return {
    doGet_: doGet, uiCheck_: uiCheck, login_: login, activateOwner_: activateOwner, logout_: logout,
    pub_boot_: pub_boot, rpc_: rpc, setup_: setup, resetOwnerPassword_: resetOwnerPassword,
    dailyBackup_: dailyBackup, onPermitSubmit_: onPermitSubmit, onChalSubmit_: onChalSubmit, onMornSubmit_: onMornSubmit
  };
})();

/* ===================== نقاط الدخول الوحيدة التي يستدعيها Google (المتصفح أو المشغّلات) ===================== */
function doGet() { return MADAR_.doGet_(); }
// تُشغَّل مرة واحدة من المحرر بعد اللصق: توافقين فيها على صلاحية جلب الواجهة من GitHub، وتعرض النتيجة في السجل
// تُشغَّل من المحرر مرة واحدة. مع «الموافقة الجزئية» في Google قد يبقى إذن الاتصال بخدمة خارجية غير ممنوح دون أن يُطلب،
// فهذا السطر يوقف التشغيل ويعرض طلب الإذن إن كان ناقصًا (اختاري «تحديد الكل» أو فعّلي خانة الاتصال بخدمة خارجية).
function authorizeAutoUpdate() {
  if (typeof ScriptApp.requireScopes === 'function') ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, ['https://www.googleapis.com/auth/script.external_request']);
  var m = MADAR_.uiCheck_(); Logger.log(m); return m;
}
function login(email, pw) { return MADAR_.login_(email, pw); }
function activateOwner(email, code, pw) { return MADAR_.activateOwner_(email, code, pw); }
function logout(token) { return MADAR_.logout_(token); }
function pub_boot() { return MADAR_.pub_boot_(); }
function rpc(token, fn, args) { return MADAR_.rpc_(token, fn, args); }
function setup() { return MADAR_.setup_(); }
function resetOwnerPassword() { return MADAR_.resetOwnerPassword_(); }
function dailyBackup() { return MADAR_.dailyBackup_(); }
function onPermitSubmit(e) { return MADAR_.onPermitSubmit_(e); }
function onChalSubmit(e) { return MADAR_.onChalSubmit_(e); }
function onMornSubmit(e) { return MADAR_.onMornSubmit_(e); }
