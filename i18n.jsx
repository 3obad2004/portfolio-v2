import { useEffect, useState } from 'react';

// English / Arabic. English text is the key; AR holds the Arabic for the
// interface and for the default content. Anything added later in admin mode
// can carry its own Arabic in "<field>_ar" (see Admin.jsx); otherwise it shows
// in English. The CV and the terminal always stay in English.

const AR = {
  // navigation and shared UI
  Projects: 'المشاريع', Experience: 'الخبرات', Skills: 'المهارات', Contact: 'تواصل', Education: 'التعليم', Languages: 'اللغات',
  '← Back': '→ رجوع', 'Skip to content': 'تخطَّ إلى المحتوى', Close: 'إغلاق', Home: 'الرئيسية',
  'Switch to Arabic': 'التبديل إلى العربية', 'Switch to English': 'التبديل إلى الإنجليزية',
  // hero
  'See my work': 'شاهد أعمالي', 'Get in touch': 'تواصل معي', 'CV · ATS-ready': 'السيرة الذاتية · ATS', Terminal: 'الطرفية',
  'key projects': 'مشاريع رئيسية', 'industry roles': 'خبرات عملية', 'B.Sc. expected': 'سنة التخرج',
  'Automation loop': 'حلقة الأتمتة',
  // sections
  'Key projects': 'أبرز المشاريع', 'All projects': 'كل المشاريع', All: 'الكل', 'Search projects or tech...': 'ابحث في المشاريع أو التقنيات...',
  'No projects match that filter.': 'لا توجد مشاريع تطابق هذا الفلتر.', 'View project': 'عرض المشروع', 'Open page': 'افتح الصفحة',
  'Experience and training': 'الخبرات والتدريب', 'Technical skills': 'المهارات التقنية',
  "Let's build something that moves": 'لنبنِ معًا شيئًا يتحرك', 'Copy email': 'نسخ الإيميل', 'Email copied': 'تم نسخ الإيميل',
  'Share portfolio': 'مشاركة البورتفوليو', 'AI page': 'صفحة الذكاء الاصطناعي', 'or send a message': 'أو أرسل رسالة', CV: 'السيرة الذاتية',
  // contact form
  Name: 'الاسم', Email: 'البريد الإلكتروني', Message: 'الرسالة', 'Tell me about the role or the project...': 'احكِ لي عن الوظيفة أو المشروع...',
  'Send message': 'إرسال الرسالة', 'Sending...': 'جارٍ الإرسال...', 'Message received': 'وصلت رسالتك', 'Send another': 'إرسال رسالة أخرى',
  "Thanks! I'll get back to you at": 'شكرًا! سأرد عليك على',
  // diagnostics
  Diagnostics: 'التشخيص', 'System status': 'حالة النظام', Status: 'الحالة', ONLINE: 'يعمل', 'Session uptime': 'مدة الجلسة',
  'Most-used tech': 'أكثر التقنيات استخدامًا', 'Sensor feed': 'قراءة الحساسات', LIVE: 'مباشر', Roles: 'الخبرات',
  'Skill groups': 'مجموعات المهارات', Technologies: 'التقنيات',
  // project details
  'Built with': 'التقنيات المستخدمة', Share: 'مشاركة', 'Copy link': 'نسخ الرابط', 'Link copied': 'تم نسخ الرابط', swipe: 'اسحب',
  Start: 'البداية', End: 'النهاية', 'Project not found': 'المشروع غير موجود', 'It may have been renamed or removed.': 'ربما تغيّر اسمه أو تم حذفه.',
  // 404
  'Error 404': 'خطأ 404', 'Signal lost': 'انقطعت الإشارة', 'Back to home': 'العودة للرئيسية',
  "This page doesn't exist. It may have moved, or the link has a typo.": 'هذه الصفحة غير موجودة. ربما نُقلت أو في الرابط خطأ.',

  // default content (data.js)
  'Abdelhamied Mohamed': 'عبدالحميد محمد',
  'System online · Open to opportunities': 'النظام يعمل · متاح لفرص جديدة',
  'Robotics Engineer': 'مهندس روبوتات', 'Automation Builder': 'مطوّر أنظمة أتمتة', 'AI Developer': 'مطوّر ذكاء اصطناعي', 'Computer Vision': 'رؤية حاسوبية',
  'Final-year Computer Science student at Helwan National University, majoring in Robotics and AI. I build AI systems, embedded robotics and full-stack software, from LLM chatbots and vision pipelines to control loops.':
    'طالب في السنة النهائية بكلية علوم الحاسب في جامعة حلوان الأهلية، تخصص الروبوتات والذكاء الاصطناعي. أبني أنظمة ذكاء اصطناعي وروبوتات مدمجة وبرمجيات متكاملة، من روبوتات المحادثة بالنماذج اللغوية وأنظمة الرؤية الحاسوبية إلى حلقات التحكم.',
  'Arabic (native), English (fluent).': 'العربية (اللغة الأم)، الإنجليزية (بطلاقة).',
  'From signal to action': 'من الإشارة إلى الفعل',
  'The pattern behind most of my work: sense the world, run it through a model, then act on the result.': 'النمط وراء معظم أعمالي: أستشعر العالم، أمرّره عبر نموذج، ثم أتصرف بناءً على النتيجة.',
  Sense: 'استشعار', Detect: 'رصد', Reason: 'استنتاج', Decide: 'قرار', Act: 'تنفيذ',
  'Generative AI': 'الذكاء الاصطناعي التوليدي', Automation: 'الأتمتة', 'Backend + QA': 'باك إند + اختبار', 'Robotics Vision': 'رؤية الروبوتات', Robotics: 'الروبوتات',
  'Conversational AI for the internal knowledge base at Aman. Multi-step reasoning with LangGraph, vector-store RAG retrieval and a Streamlit front-end for business users.':
    'مساعد محادثة ذكي لقاعدة المعرفة الداخلية في أمان. استدلال متعدد الخطوات باستخدام LangGraph، واسترجاع RAG من قاعدة بيانات متجهات، وواجهة Streamlit لمستخدمي الأعمال.',
  'Backend logic for a production middleware platform. Integrates microservices and keeps data consistent across fintech payment flows.':
    'منطق الباك إند لمنصة وسيطة تعمل في بيئة الإنتاج. تربط الخدمات المصغّرة وتحافظ على اتساق البيانات عبر عمليات الدفع في التكنولوجيا المالية.',
  'Backend features and test suites that validate business-critical payment operations for the Ahly Pay mobile product.':
    'ميزات باك إند ومجموعات اختبارات تتحقق من عمليات الدفع الحيوية في تطبيق Ahly Pay للموبايل.',
  'Real-time object detection and classification with CNNs and transfer learning, tuned for embedded-constrained hardware.':
    'كشف وتصنيف الأجسام في الوقت الفعلي باستخدام الشبكات العصبية الالتفافية ونقل التعلّم، مع ضبطها لتعمل على عتاد مدمج محدود الموارد.',
  'Sensor processing on Arduino with MATLAB simulation and signal analysis to validate a real-time control loop before deployment.':
    'معالجة قراءات الحساسات على Arduino مع محاكاة وتحليل إشارات في MATLAB للتحقق من حلقة تحكم في الوقت الفعلي قبل التشغيل الفعلي.',
  'Software Engineering Intern': 'متدرب هندسة برمجيات', 'Front-End Developer': 'مطوّر واجهات أمامية', 'Telecom and AI Trainee': 'متدرب اتصالات وذكاء اصطناعي',
  'Aman (fintech)': 'أمان (تكنولوجيا مالية)', Freelance: 'عمل حر', '2024 to 2025': '2024 إلى 2025', '1 month': 'شهر واحد',
  '3 months. Generative AI, backend development and software testing. Built the Aman chatbot with LangGraph and LangChain, applied RAG and prompt engineering, and ran API regression tests with Postman and automated Python scripts.':
    '3 أشهر. ذكاء اصطناعي توليدي وتطوير باك إند واختبار برمجيات. بنيت روبوت المحادثة الخاص بأمان باستخدام LangGraph وLangChain، وطبّقت RAG وهندسة الأوامر، وأجريت اختبارات انحدار للـ API باستخدام Postman وسكربتات Python آلية.',
  'Responsive, accessible web UIs with React, Bootstrap and Tailwind CSS. REST API integration, JavaScript and TypeScript, Git and Agile sprints.':
    'واجهات ويب متجاوبة وسهلة الاستخدام باستخدام React وBootstrap وTailwind CSS. ربط REST APIs، وJavaScript وTypeScript، وGit والعمل بمنهجية Agile.',
  'Wired and wireless communication training with workshops hosted by Vodafone, Orange, WE and Etisalat e&. NTRA track in AI and software development, plus IoT, AI and automation concepts.':
    'تدريب على الاتصالات السلكية واللاسلكية مع ورش عمل من فودافون وأورنج وWE واتصالات e&. مسار NTRA في الذكاء الاصطناعي وتطوير البرمجيات، بالإضافة إلى مفاهيم إنترنت الأشياء والذكاء الاصطناعي والأتمتة.',
  'AI and ML': 'الذكاء الاصطناعي وتعلّم الآلة', 'AI frameworks': 'أطر الذكاء الاصطناعي', Backend: 'الباك إند', Frontend: 'الواجهات الأمامية',
  'Helwan National University': 'جامعة حلوان الأهلية',
  'B.Sc. Computer Science and IT, major Robotics and AI. 2023 to 2027 (expected).': 'بكالوريوس علوم الحاسب وتكنولوجيا المعلومات، تخصص الروبوتات والذكاء الاصطناعي. 2023 إلى 2027 (متوقع).',
  'Omar Ibn Abdulaziz Experimental Language School': 'مدرسة عمر بن عبد العزيز التجريبية للغات', 'Graduated 2023.': 'تخرجت عام 2023.',
  'Elobour, Egypt': 'العبور، مصر',
};

export const getLang = () => (localStorage.getItem('lang') === 'ar' ? 'ar' : 'en');

export function applyLang(lang) {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function toggleLang() {
  const next = getLang() === 'ar' ? 'en' : 'ar';
  localStorage.setItem('lang', next);
  applyLang(next);
  window.dispatchEvent(new Event('langchange'));
}

// Translate a UI string or a content value (falls back to the English text).
export const translate = (lang, s) => (lang === 'ar' && s && AR[s]) || s;

export function useT() {
  const [lang, setLang] = useState(getLang);
  useEffect(() => {
    const on = () => setLang(getLang());
    window.addEventListener('langchange', on);
    return () => window.removeEventListener('langchange', on);
  }, []);
  const t = (s) => translate(lang, s);
  // A content field: its own Arabic version first, then the dictionary, then English.
  const tf = (item, key) => (lang === 'ar' && item?.[`${key}_ar`]) || t(item?.[key]);
  const tl = (item, key) => (lang === 'ar' && item?.[`${key}_ar`]?.length ? item[`${key}_ar`] : (item?.[key] || []).map(t));
  return { lang, t, tf, tl };
}

export function LangToggle() {
  const { lang, t } = useT();
  const label = lang === 'ar' ? t('Switch to English') : 'Switch to Arabic';
  return (
    <button className="icon-btn lang-btn" onClick={toggleLang} aria-label={label} title={label} lang={lang === 'ar' ? 'en' : 'ar'}>
      {lang === 'ar' ? 'EN' : 'ع'}
    </button>
  );
}
