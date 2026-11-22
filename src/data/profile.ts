export interface BilingualText {
  zh: string;
  en: string;
}

export const SITE_PROFILE = {
  brand: '松鹤猫院',
  handle: 'ZXJC',
  githubUsername: 'ZXJC-niusile',
  academicName: {
    en: 'Jiancuo Zhaxi',
    zh: '扎西建措 (Jiancuo Zhaxi)',
  },
  greetingTibetan: 'བཀྲ་ཤིས་བདེ་ལེགས',
  greetingNote: {
    zh: '扎西德勒 · 来自 GitHub 主页问候',
    en: 'Tashi Delek · Tibetan greeting',
  },
  motto: "I've got a long way to go",
  location: {
    zh: '中国 · 北京',
    en: 'Beijing, China',
  },
  affiliation: {
    institution: {
      zh: '北京信息科技大学 (BISTU)',
      en: 'Beijing Information Science & Technology University (BISTU)',
    },
    degree: {
      zh: '计算机科学学士在读',
      en: 'Undergraduate in Computer Science',
    },
    period: {
      zh: '在读',
      en: 'Current',
    },
  },
  contact: {
    academicEmail: 'JiancuoZhaxi@bistu.edu.cn',
    personalEmail: '2632590648@qq.com',
    githubUrl: 'https://github.com/ZXJC-niusile',
    websiteUrl: 'https://zxjc-niusile.github.io/',
  },
  avatar: '/img/avatar.jpg',
  heroHeadline: {
    zh: '在科研推理、工程系统与开源社区之间，构建有证据支撑的数字作品。',
    en: 'Building evidence-grounded systems across machine learning research, software engineering, and open source.',
  },
  heroIntro: {
    zh: '你好，这里是松鹤猫院（ZXJC）。目前在北京信息科技大学攻读计算机学士学位，长期关注多模态大模型、图生成与智能仿真优化，以及面向研究者与开发者的确定性工具链。屏幕之外，我关注足球、骑行与真实世界的节奏。',
    en: 'Welcome to 松鹤猫院 (ZXJC). I am a Computer Science undergraduate at Beijing Information Science & Technology University (BISTU), exploring Multimodal LLMs, graph generation & simulation optimization, and deterministic developer workflows. Away from the keyboard: football, cycling, and slow field notes.',
  },
  researchInterests: [
    {
      zh: '多模态大语言模型（MLLM）与跨模态表示对齐',
      en: 'Multimodal Large Language Models (MLLMs) & Cross-Modal Alignment',
    },
    {
      zh: '强化学习 / 奖励驱动决策优化与智能仿真',
      en: 'Reward-Driven Decision Optimization & Intelligent Simulation',
    },
    {
      zh: '图神经网络与离散流匹配图生成（Graph Diffusion / Flow Matching）',
      en: 'Graph Neural Networks & Discrete Flow Matching for Graph Generation',
    },
    {
      zh: 'LLM 辅助软件工程与确定性 Agent 工具链',
      en: 'LLM-Assisted Software Engineering & Deterministic Agent Toolchains',
    },
  ],
  technicalSkills: [
    {
      group: { zh: '编程语言', en: 'Languages' },
      items: ['Python', 'TypeScript', 'Java', 'JavaScript', 'SQL', 'Shell / PowerShell'],
    },
    {
      group: { zh: '机器学习与多模态', en: 'ML & Multimodal' },
      items: ['PyTorch', 'TensorLayerX / GammaGL', 'CLIP / VLM Pipelines', 'whisper.cpp', 'Co-DETR / ByteTrack / PARSeq'],
    },
    {
      group: { zh: '工程架构与后端', en: 'Engineering & Systems' },
      items: ['Astro / React / Electron', 'Spring Boot', 'Apache Lucene', 'Node.js / Git Bash Runtime', 'FFmpeg / Docker'],
    },
    {
      group: { zh: '科研与工程实践', en: 'Workflow & Tooling' },
      items: ['Git / GitHub Actions CI', 'LaTeX / Typst', 'Playwright / Vitest / Pytest', 'Evidence-Grounded Agent Skills'],
    },
  ],
  education: [
    {
      institution: {
        zh: '北京信息科技大学 (Beijing Information Science & Technology University)',
        en: 'Beijing Information Science & Technology University (BISTU)',
      },
      degree: {
        zh: '计算机专业本科在读',
        en: 'B.Eng. / Undergraduate in Computer Science (In Progress)',
      },
      location: {
        zh: '中国 · 北京',
        en: 'Beijing, China',
      },
      status: {
        zh: '在读',
        en: 'Ongoing',
      },
    },
  ],
  // Reserved optional CV modules: hidden automatically on Academic CV when empty
  // Add verified entries here when available; never fabricate placeholders.
  honors: [] as Array<{ year: string; title: BilingualText; issuer?: BilingualText }>,
  researchExperience: [] as Array<{
    period: string;
    role: BilingualText;
    org: BilingualText;
    summary: BilingualText;
  }>,
};
