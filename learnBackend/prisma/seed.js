import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Running LearnLite database seed...');

  // Seed initial roadmaps with proper structure (no mock user accounts)
  const roadmapsData = [
    {
      courseName: 'Cybersecurity',
      description: 'Master threat analysis, network defense, penetration testing, and secure system architectures.',
      stages: [
        { stageOrder: 1, title: 'Network & OS Fundamentals', description: 'Understand TCP/IP protocols, Linux administration, and core security principles.', keyTopics: 'TCP/IP, Linux, Security Triad (CIA), Firewalls' },
        { stageOrder: 2, title: 'Vulnerability Assessment & Defensive Tools', description: 'Learn Wireshark, Nmap, firewall configuration, and basic SIEM monitoring.', keyTopics: 'Nmap, Wireshark, Firewalls, SIEM, IDS/IPS' },
        { stageOrder: 3, title: 'Ethical Hacking & Incident Response', description: 'Simulate attacks, perform penetration testing, and execute incident containment.', keyTopics: 'Penetration Testing, Incident Response, Forensics, CTF' }
      ]
    },
    {
      courseName: 'Software Engineering',
      description: 'Build scalable software systems, design algorithms, and master system architecture principles.',
      stages: [
        { stageOrder: 1, title: 'Data Structures & Algorithms', description: 'Master arrays, trees, graphs, sorting algorithms, and complexity analysis.', keyTopics: 'Big O, Arrays, Trees, Graphs, Sorting, Searching' },
        { stageOrder: 2, title: 'System Design & APIs', description: 'Design RESTful and GraphQL APIs, caching layers, and microservices.', keyTopics: 'REST APIs, GraphQL, Microservices, Caching, Load Balancing' },
        { stageOrder: 3, title: 'DevOps & Scalability', description: 'Containerize applications with Docker, set up CI/CD pipelines, and deploy cloud clusters.', keyTopics: 'Docker, Kubernetes, CI/CD, Cloud Deployment, Observability' }
      ]
    },
    {
      courseName: 'Data Science',
      description: 'Extract insights from complex datasets using Python, machine learning, and statistical modeling.',
      stages: [
        { stageOrder: 1, title: 'Python & Data Wrangling', description: 'Learn Pandas, NumPy, and data cleaning techniques for structured datasets.', keyTopics: 'Pandas, NumPy, Data Cleaning, EDA, Matplotlib' },
        { stageOrder: 2, title: 'Statistical Modeling & Machine Learning', description: 'Build predictive models using Scikit-Learn, regression, and classification.', keyTopics: 'Scikit-Learn, Regression, Classification, Model Evaluation, Feature Engineering' },
        { stageOrder: 3, title: 'Deep Learning & Neural Networks', description: 'Explore PyTorch, TensorFlow, and advanced neural architectures.', keyTopics: 'TensorFlow, PyTorch, Neural Networks, NLP, Computer Vision' }
      ]
    },
    {
      courseName: 'UI/UX Design',
      description: 'Design user-centered digital experiences through research, wireframing, and high-fidelity prototyping.',
      stages: [
        { stageOrder: 1, title: 'Design Thinking & User Research', description: 'Learn user-centered design principles, interview techniques, and persona creation.', keyTopics: 'Design Thinking, User Research, Personas, Journey Maps' },
        { stageOrder: 2, title: 'Wireframing & Prototyping', description: 'Build lo-fi and hi-fi mockups using Figma, establish design systems.', keyTopics: 'Figma, Wireframes, Prototyping, Design Systems, Component Libraries' },
        { stageOrder: 3, title: 'Usability Testing & Accessibility', description: 'Run usability tests, apply WCAG standards, and iterate on feedback.', keyTopics: 'Usability Testing, WCAG Accessibility, A/B Testing, Heuristic Evaluation' }
      ]
    },
    {
      courseName: 'Cloud Infrastructure',
      description: 'Architect, deploy, and manage scalable cloud systems on AWS, GCP, and Azure.',
      stages: [
        { stageOrder: 1, title: 'Cloud Fundamentals & Compute', description: 'Understand cloud service models (IaaS, PaaS, SaaS) and core compute resources.', keyTopics: 'AWS EC2, GCP Compute, Azure VMs, IAM, VPC, Regions' },
        { stageOrder: 2, title: 'Storage, Databases & Networking', description: 'Configure cloud storage, managed databases, and virtual private networks.', keyTopics: 'S3, RDS, Cloud SQL, VPN, CDN, Load Balancers' },
        { stageOrder: 3, title: 'Infrastructure as Code & Serverless', description: 'Automate provisioning with Terraform, build serverless architectures with Lambda.', keyTopics: 'Terraform, CloudFormation, Lambda, Cloud Functions, Auto Scaling' }
      ]
    }
  ];

  for (const roadmapData of roadmapsData) {
    const existing = await prisma.roadmap.findUnique({
      where: { courseName: roadmapData.courseName }
    });

    if (!existing) {
      await prisma.roadmap.create({
        data: {
          courseName: roadmapData.courseName,
          description: roadmapData.description,
          stages: {
            create: roadmapData.stages
          }
        }
      });
      console.log(`✅ Seeded roadmap: ${roadmapData.courseName}`);
    } else {
      console.log(`⏭️  Skipped (already exists): ${roadmapData.courseName}`);
    }
  }

  console.log('✅ Seed complete.');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
