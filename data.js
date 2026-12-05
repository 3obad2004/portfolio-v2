export const links = {
  email: 'abdelhamied935@gmail.com',
  github: 'https://github.com/3obad2004',
  linkedin: 'https://linkedin.com/in/abdelhamied-mohamed-239627311',
  phone: '+20 103 286 4266', // also used for the WhatsApp button
  facebook: 'https://www.facebook.com/abdelhamied.mohamed.244705',
  aiPage: 'https://www.facebook.com/profile.php?id=61595123214430',
};

export const projects = [
  { n: '01', name: 'Aman AI Chatbot', tag: 'Generative AI', stack: ['LangGraph', 'LangChain', 'RAG', 'Streamlit'], detail: 'Conversational AI for the internal knowledge base at Aman. Multi-step reasoning with LangGraph, vector-store RAG retrieval and a Streamlit front-end for business users.' },
  { n: '02', name: 'Aman Middleware', tag: 'Automation', stack: ['Flask', 'REST', 'SQL'], detail: 'Backend logic for a production middleware platform. Integrates microservices and keeps data consistent across fintech payment flows.' },
  { n: '03', name: 'Ahly Pay Mobile', tag: 'Backend + QA', stack: ['Python', 'REST', 'Testing'], detail: 'Backend features and test suites that validate business-critical payment operations for the Ahly Pay mobile product.' },
  { n: '04', name: 'Computer Vision Pipeline', tag: 'Robotics Vision', stack: ['OpenCV', 'TensorFlow', 'CNN'], detail: 'Real-time object detection and classification with CNNs and transfer learning, tuned for embedded-constrained hardware.' },
  { n: '05', name: 'Embedded Real-Time Control', tag: 'Robotics', stack: ['C/C++', 'Arduino', 'MATLAB'], detail: 'Sensor processing on Arduino with MATLAB simulation and signal analysis to validate a real-time control loop before deployment.' },
];

export const experience = [
  { when: '2024', role: 'Software Engineering Intern', org: 'Aman (fintech)', detail: '3 months. Generative AI, backend development and software testing. Built the Aman chatbot with LangGraph and LangChain, applied RAG and prompt engineering, and ran API regression tests with Postman and automated Python scripts.' },
  { when: '2024 to 2025', role: 'Front-End Developer', org: 'Freelance', detail: 'Responsive, accessible web UIs with React, Bootstrap and Tailwind CSS. REST API integration, JavaScript and TypeScript, Git and Agile sprints.' },
  { when: '1 month', role: 'Telecom and AI Trainee', org: 'NTRA', detail: 'Wired and wireless communication training with workshops hosted by Vodafone, Orange, WE and Etisalat e&. NTRA track in AI and software development, plus IoT, AI and automation concepts.' },
];

export const skills = [
  { group: 'AI and ML', items: ['Machine Learning', 'Deep Learning', 'Computer Vision', 'Generative AI'] },
  { group: 'AI frameworks', items: ['LangChain', 'LangGraph', 'Streamlit', 'OpenCV'] },
  { group: 'Languages', items: ['Python', 'C++', 'C', 'Java', 'JavaScript', 'TypeScript', 'MATLAB'] },
  { group: 'Backend', items: ['Flask', 'REST APIs', 'SQL', 'Testing'] },
  { group: 'Frontend', items: ['React', 'Tailwind', 'Bootstrap', 'HTML', 'CSS'] },
  { group: 'Robotics', items: ['Embedded', 'Real-time systems', 'Arduino', 'IoT'] },
];

export const education = [
  { name: 'Helwan National University', detail: 'B.Sc. Computer Science and IT, major Robotics and AI. 2023 to 2027 (expected).' },
  { name: 'Omar Ibn Abdulaziz Experimental Language School', detail: 'Graduated 2023.' },
];

export const profile = {
  name: 'Abdelhamied Mohamed',
  status: 'System online · Open to opportunities',
  roles: ['Robotics Engineer', 'Automation Builder', 'AI Developer', 'Computer Vision'],
  bio: 'Final-year Computer Science student at Helwan National University, majoring in Robotics and AI. I build AI systems, embedded robotics and full-stack software, from LLM chatbots and vision pipelines to control loops.',
  gradYear: '2027',
  languages: 'Arabic (native), English (fluent).',
};

export const pipeline = {
  title: 'From signal to action',
  subtitle: 'The pattern behind most of my work: sense the world, run it through a model, then act on the result.',
  steps: ['Sense', 'Detect', 'Reason', 'Decide', 'Act'],
};
