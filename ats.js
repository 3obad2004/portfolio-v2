// ATS (applicant tracking system) helpers, no React:
// - cvModel(content): the CV as plain, ATS-friendly sections (used by the /cv page and the PDF)
// - analyzeJob(jobText, content): how well the CV matches a job description

// Known skills / keywords. The first spelling is shown; the rest are aliases.
// Single words match whole words only ("C" never matches inside "React").
const TERMS = [
  ['Python'], ['C++', 'cpp'], ['C', 'C language', 'C/C++'], ['Java'], ['JavaScript', 'JS', 'ES6'], ['TypeScript', 'TS'],
  ['MATLAB'], ['Simulink'], ['SQL', 'MySQL', 'PostgreSQL', 'Postgres', 'SQLite'], ['NoSQL', 'MongoDB'], ['Rust'], ['Golang', 'Go language'], ['Bash', 'Shell scripting'],
  ['Machine Learning', 'ML'], ['Deep Learning', 'DL', 'Neural Networks'], ['Computer Vision', 'Image Processing'],
  ['Generative AI', 'GenAI', 'Gen AI'], ['LLM', 'LLMs', 'Large Language Models'], ['NLP', 'Natural Language Processing'],
  ['RAG', 'Retrieval Augmented Generation', 'Retrieval-Augmented Generation'], ['Prompt Engineering'],
  ['LangChain'], ['LangGraph'], ['OpenAI', 'GPT'], ['Hugging Face', 'HuggingFace', 'Transformers'],
  ['TensorFlow', 'Keras'], ['PyTorch'], ['scikit-learn', 'sklearn'], ['OpenCV'], ['YOLO'], ['CNN', 'CNNs', 'Convolutional Neural Networks'],
  ['Transfer Learning'], ['Object Detection'], ['Pandas'], ['NumPy'], ['Streamlit'], ['Jupyter'],
  ['Robotics', 'Robot', 'Robots'], ['ROS', 'ROS2', 'ROS 2', 'Robot Operating System'], ['Embedded', 'Embedded Systems', 'Firmware'],
  ['Real-time systems', 'Real-time', 'RTOS'], ['Arduino'], ['Raspberry Pi'], ['STM32', 'Microcontrollers', 'Microcontroller'],
  ['IoT', 'Internet of Things'], ['Sensors', 'Sensor fusion'], ['Control systems', 'Control loop', 'Control loops', 'PID'],
  ['Kinematics', 'Inverse kinematics'], ['SLAM'], ['Gazebo'], ['PLC'], ['Automation', 'Industrial automation'],
  ['Flask'], ['Django'], ['FastAPI'], ['Node.js', 'NodeJS', 'Express.js'], ['REST APIs', 'REST', 'RESTful', 'API', 'APIs'], ['Microservices'], ['GraphQL'],
  ['React', 'React.js', 'ReactJS'], ['Next.js', 'NextJS'], ['HTML'], ['CSS'], ['Tailwind', 'Tailwind CSS'], ['Bootstrap'],
  ['Testing', 'Unit testing', 'Software testing', 'QA', 'Test automation'], ['Pytest'], ['Postman'], ['Regression testing'],
  ['Git', 'GitHub', 'GitLab'], ['Docker', 'Containers'], ['Kubernetes', 'K8s'], ['CI/CD', 'CI', 'Continuous Integration'],
  ['Linux', 'Ubuntu'], ['AWS', 'Amazon Web Services'], ['Azure'], ['GCP', 'Google Cloud'], ['Cloud'],
  ['Agile', 'Scrum', 'Sprints'], ['Fintech', 'Payments'],
  ['Communication'], ['Teamwork', 'Team player', 'Collaboration'], ['Problem solving', 'Problem-solving'],
  ['English'], ['Arabic'],
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Word-ish boundaries that also work for terms like "C++", "Node.js", "CI/CD".
const termRe = (alias) => new RegExp(`(^|[^a-z0-9+#])${esc(alias.toLowerCase())}(?=$|[^a-z0-9+#])`, 'i');
const COMPILED = TERMS.map((names) => ({ name: names[0], res: names.map(termRe) }));

const has = (text, t) => t.res.some((re) => re.test(text));

// Everything on the CV as one lowercase string.
export function cvText(content) {
  const { profile = {}, projects = [], experience = [], skills = [], education = [] } = content;
  return [
    profile.name, (profile.roles || []).join(' '), profile.bio, profile.languages,
    ...projects.flatMap((p) => [p.name, p.tag, p.detail, (p.stack || []).join(', ')]),
    ...experience.flatMap((e) => [e.role, e.org, e.detail]),
    ...skills.flatMap((g) => [g.group, (g.items || []).join(', ')]),
    ...education.flatMap((e) => [e.name, e.detail]),
  ].filter(Boolean).join('\n').toLowerCase();
}

// The CV as structured, plain sections with standard headings (what ATS parsers expect).
export function cvModel(content) {
  const { profile = {}, links = {}, projects = [], experience = [], skills = [], education = [] } = content;
  const roles = profile.roles || [];
  return {
    name: profile.name || '',
    headline: roles.slice(0, 3).join(' | '),
    contact: [links.email, links.phone, links.location, links.linkedin, links.github].filter(Boolean),
    summary: profile.bio || '',
    skills: skills.map((g) => ({ group: g.group, items: g.items || [] })).filter((g) => g.items.length),
    experience: experience.map((e) => ({ title: e.role, org: e.org, when: e.when, bullets: sentences(e.detail) })),
    projects: projects.map((p) => ({ title: p.name, sub: [p.tag, (p.stack || []).join(', ')].filter(Boolean).join(' | '), bullets: sentences(p.detail), url: p.url })),
    education: education.map((e) => ({ title: e.name, detail: e.detail })),
    languages: profile.languages || '',
  };
}

// "A. B. C." -> ["A.", "B.", "C."] for bullet points.
export function sentences(text) {
  return String(text || '').split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((s) => s.trim()).filter(Boolean);
}

// Frequent capitalised / technical words in the job ad that aren't in TERMS,
// so unusual requirements (e.g. "SolidWorks") still show up.
function extraKeywords(job, known) {
  const STOP = new Set('the and for with you our are will this that from your have has who all can job role team work years year experience strong knowledge skills ability good plus etc using within across including such about into must should nice what we us an a of in on to or as be is it at by'.split(' '));
  const counts = new Map();
  for (const w of job.match(/\b[A-Z][A-Za-z0-9+#.-]{2,}\b|\b[a-z]+[A-Z][A-Za-z0-9]*\b/g) || []) {
    const k = w.replace(/\.$/, '');
    if (STOP.has(k.toLowerCase()) || known.has(k.toLowerCase())) continue;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
}

export function analyzeJob(job, content) {
  const jd = String(job || '');
  const cv = cvText(content);
  const wanted = COMPILED.filter((t) => has(jd, t));
  const matched = wanted.filter((t) => has(cv, t)).map((t) => t.name);
  const missing = wanted.filter((t) => !has(cv, t)).map((t) => t.name);

  const known = new Set(TERMS.flat().map((t) => t.toLowerCase()));
  const extras = extraKeywords(jd, known);
  const extraMatched = extras.filter((w) => cv.includes(w.toLowerCase()));
  const extraMissing = extras.filter((w) => !cv.includes(w.toLowerCase()));

  const total = wanted.length + extras.length * 0.5;
  const got = matched.length + extraMatched.length * 0.5;
  const score = total ? Math.round((got / total) * 100) : 0;

  const years = [...jd.matchAll(/(\d{1,2})\s*\+?\s*(?:-\s*\d{1,2}\s*)?years?/gi)].map((m) => Number(m[1]));
  const notes = [];
  if (years.length) notes.push(`Asks for ${Math.max(...years)}+ years of experience: highlight internships, freelance work and projects.`);
  if (/\b(bachelor|b\.?sc|degree|graduate)\b/i.test(jd)) notes.push('Asks for a degree: the CV lists the B.Sc. and the expected graduation year.');
  if (missing.length) notes.push(`Add the missing keywords you really have (in Skills or a project) to raise the match: ${missing.slice(0, 5).join(', ')}.`);

  return { score, matched, missing, extraMatched, extraMissing, notes, words: jd.trim() ? jd.trim().split(/\s+/).length : 0 };
}

// ATS formatting checks for the CV itself (no job ad needed).
export function cvChecks(content) {
  const m = cvModel(content);
  const email = m.contact.find((c) => /@/.test(c));
  return [
    { ok: !!m.name, label: 'Name at the top' },
    { ok: !!email, label: 'Email address' },
    { ok: !!content.links?.phone, label: 'Phone number', tip: 'Add one in admin mode: Edit contact info' },
    { ok: m.summary.length >= 80, label: 'Professional summary' },
    { ok: m.skills.reduce((n, g) => n + g.items.length, 0) >= 10, label: 'Skills section with 10+ keywords' },
    { ok: m.experience.length > 0, label: 'Experience with dates' },
    { ok: m.education.length > 0, label: 'Education' },
    { ok: true, label: 'Single column, standard headings, real text (no images or tables)' },
  ];
}
