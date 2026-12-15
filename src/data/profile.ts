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
    zh: '扎西尖措 (Jiancuo Zhaxi)',
  },
  greetingTibetan: 'བཀྲ་ཤིས་བདེ་ལེགས',
  greetingNote: {
    zh: '扎西德勒',
    en: 'Tashi Delek',
  },
  motto: "I've got a long way to go",
  location: {
    zh: '中国 · 北京昌平',
    en: 'Beijing, China',
  },
  affiliation: {
    institution: {
      zh: '北京信息科技大学 · 计算机学院',
      en: 'Beijing Information Science & Technology University (BISTU)',
    },
    degree: {
      zh: '网络工程 · 本科在读',
      en: 'B.Eng. in Network Engineering (Undergraduate)',
    },
    period: {
      zh: '2023.09 — 2027.06',
      en: '2023.09 — 2027.06',
    },
  },
  contact: {
    academicEmail: 'jiancuozhaxi@bistu.edu.cn',
    personalEmail: '2632590648@qq.com',
    githubUrl: 'https://github.com/ZXJC-niusile',
    scholarUrl: 'https://scholar.google.com/citations?user=W7rU0owAAAAJ&hl=en',
    websiteUrl: 'https://zxjc-niusile.github.io/',
  },
  avatar: '/img/avatar.jpg',
  heroHeadline: {
    zh: '在科研探索、算法工程与开源社区之间，把想法做成可运行的作品。',
    en: 'Building real systems across ML research, algorithm engineering, and open source.',
  },
  heroIntro: {
    zh: '你好，我是扎西尖措（松鹤猫院 / ZXJC），北京信息科技大学计算机学院在读。目前聚焦多模态大模型与记忆机制、图生成模型、智能仿真决策优化，以及开源工具链开发。屏幕之外，喜欢足球与骑行。',
    en: 'Hi, I am Jiancuo Zhaxi (松鹤猫院 / ZXJC), an undergraduate at BISTU School of Computer Science. I work on Multimodal LLMs & memory revision, discrete flow matching for graph generation, multi-agent decision optimization, and open-source developer tools. Off-screen: football and cycling.',
  },
  cvResearchStatement: {
    zh: '我对多模态人工智能与智能体系统的研究感兴趣，同时也在学习高效人工智能（Efficient AI）。',
    en: 'I am interested in research on Multimodal AI and Agentic Systems, and I am also exploring Efficient AI.',
  },
  researchInterests: [
    {
      zh: '多模态大语言模型（MLLM）与长期记忆修正机制',
      en: 'Multimodal Large Language Models (MLLMs) & Long-Term Memory Revision',
    },
    {
      zh: '图神经网络与离散流匹配图生成（Discrete Flow Matching）',
      en: 'Graph Neural Networks & Discrete Flow Matching for Graph Generation',
    },
    {
      zh: '多智能体辩论、离线偏好优化（DPO）与生物仿真决策',
      en: 'Multi-Agent Debate, Offline Preference Optimization (DPO) & Biological Simulation',
    },
    {
      zh: '视觉体育感知、多模态自动配音与 Agent 工具链工程',
      en: 'Sports Computer Vision, Multimodal Dubbing & Agent Toolchains',
    },
  ],
  technicalSkills: [
    {
      group: { zh: '编程语言', en: 'Languages' },
      items: ['Python', 'TypeScript', 'Java', 'JavaScript', 'SQL', 'Shell / PowerShell'],
    },
    {
      group: { zh: '模型与算法', en: 'ML & Multimodal' },
      items: [
        'PyTorch / DeepSpeed ZeRO-2',
        'GammaGL / TensorLayerX',
        'Qwen / VLM / DPO / MAD',
        'Co-DETR / ByteTrack / PARSeq',
        'whisper.cpp / CosyVoice / Demucs',
      ],
    },
    {
      group: { zh: '工程与后端', en: 'Engineering & Systems' },
      items: ['Astro / React / Electron', 'Spring Boot / Lucene / HanLP', 'Multi-GPU Scheduling', 'FFmpeg / Docker / GitHub Actions'],
    },
    {
      group: { zh: '科研与协作', en: 'Research & Tooling' },
      items: ['Git / Upstream PR Workflow', 'LaTeX / Typst', 'Playwright / Pytest', 'Agent Skills Architecture'],
    },
  ],
  education: [
    {
      institution: {
        zh: '北京信息科技大学 · 计算机学院',
        en: 'Beijing Information Science & Technology University (BISTU)',
      },
      degree: {
        zh: '网络工程 · 本科',
        en: 'B.Eng. in Network Engineering',
      },
      location: {
        zh: '中国 · 北京',
        en: 'Beijing, China',
      },
      status: {
        zh: '2023.09 — 2027.06',
        en: '2023.09 — 2027.06',
      },
    },
  ],
};
