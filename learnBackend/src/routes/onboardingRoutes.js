import express from 'express';
import { protect as authenticateToken } from '../middlewares/authMiddleware.js';
import prisma from '../config/db.js';
import { getOrGenerateCourseRoadmap } from '../services/roadmapService.js';
const router = express.Router();
const MAX_ACTIVE_COURSES = 4;

const DEFAULT_SKILL_BRANCHES = {
  'Cybersecurity': [
    'Penetration Testing',
    'Cloud Security Architecture',
    'SOC & Threat Intelligence',
    'Incident Response & Forensics',
    'Malware Analysis & Reverse Engineering',
  ],
  'Tailoring & Sewing': [
    'Agbada Embroidery',
    'Suits & Formal Menswear',
    'Pattern Drafting & Grading',
    'Traditional Kaftan Cutting',
    'Bridal & Haute Couture',
  ],
  'Software Engineering': [
    'Backend Systems Architecture',
    'Distributed Computing & Microservices',
    'Embedded Systems & IoT',
    'Mobile Application Architecture',
    'High-Throughput API Engineering',
  ],
  'Data Science': [
    'Deep Learning & Neural Architectures',
    'NLP & LLM Fine-Tuning',
    'Data Engineering & MLOps Pipelines',
    'Quantitative Algorithmic Modeling',
  ],
  'UI/UX Design': [
    'Design Systems Engineering',
    'Mobile UI Micro-interactions',
    'SaaS Workflow & Product Architecture',
    'User Research & Usability Testing',
  ],
  'Fullstack Development': [
    'Next.js & Serverless Scale',
    'Realtime WebSockets & Streaming',
    'GraphQL & Distributed Schemas',
    'Database Performance & Indexing',
  ],
  'Cloud Infrastructure': [
    'Kubernetes Cluster Engineering',
    'Terraform & Multi-cloud IaC',
    'Site Reliability Engineering (SRE)',
    'Zero-Trust Cloud Network Security',
  ],
  'Digital Marketing': [
    'Performance Ad Scaling & ROAS',
    'Technical SEO & Growth Architecture',
    'Funnel Optimization & Email Automation',
  ],
  'Forex & Financial Trading': [
    'Price Action & Liquidity Pool Concepts',
    'Automated Algorithmic Trading (EAs)',
    'Macroeconomic Risk Management',
  ],
};

// GET /api/onboarding/branches — Fetch crowd-sourced & curated skill branches
router.get('/branches', async (req, res) => {
  try {
    const parentSkill = String(req.query.parentSkill || '').trim();
    if (!parentSkill) {
      return res.status(400).json({ success: false, message: 'parentSkill query parameter is required.' });
    }

    // Check if branches exist in DB
    let branches = await prisma.skillBranch.findMany({
      where: {
        parentSkill: {
          equals: parentSkill,
          mode: 'insensitive'
        }
      },
      orderBy: [
        { isVerified: 'desc' },
        { usageCount: 'desc' },
        { createdAt: 'asc' }
      ]
    });

    // If none exist, seed defaults if available
    if (branches.length === 0) {
      const matchedKey = Object.keys(DEFAULT_SKILL_BRANCHES).find(
        (key) => key.toLowerCase() === parentSkill.toLowerCase()
      );
      const defaults = matchedKey ? DEFAULT_SKILL_BRANCHES[matchedKey] : [
        'Advanced Practical Specialization',
        'Professional Industry Workflow',
        'Applied Techniques & Mastery'
      ];

      for (const branchName of defaults) {
        await prisma.skillBranch.upsert({
          where: { parentSkill_branchName: { parentSkill, branchName } },
          update: {},
          create: {
            parentSkill,
            branchName,
            createdBy: 'ADMIN',
            isVerified: true,
            usageCount: 5
          }
        }).catch(() => {});
      }

      branches = await prisma.skillBranch.findMany({
        where: { parentSkill: { equals: parentSkill, mode: 'insensitive' } },
        orderBy: [{ isVerified: 'desc' }, { usageCount: 'desc' }]
      });
    }

    return res.status(200).json({
      success: true,
      parentSkill,
      branches
    });
  } catch (error) {
    console.error('[Onboarding] Error fetching skill branches:', error);
    return res.status(500).json({ success: false, message: 'Failed to load skill branches.' });
  }
});

// POST /api/onboarding/branches — Crowd-source / add a new specialized skill branch
router.post('/branches', authenticateToken, async (req, res) => {
  try {
    const { parentSkill, branchName } = req.body;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!parentSkill || !String(parentSkill).trim()) {
      return res.status(400).json({ success: false, message: 'parentSkill is required.' });
    }
    if (!branchName || !String(branchName).trim()) {
      return res.status(400).json({ success: false, message: 'branchName is required.' });
    }

    const cleanParent = String(parentSkill).trim();
    const cleanBranch = String(branchName).trim();

    const branch = await prisma.skillBranch.upsert({
      where: {
        parentSkill_branchName: {
          parentSkill: cleanParent,
          branchName: cleanBranch
        }
      },
      update: {
        usageCount: { increment: 1 }
      },
      create: {
        parentSkill: cleanParent,
        branchName: cleanBranch,
        createdBy: userId || 'COMMUNITY',
        isVerified: false,
        usageCount: 1
      }
    });

    return res.status(201).json({
      success: true,
      message: 'Skill branch crowd-sourced successfully.',
      branch
    });
  } catch (error) {
    console.error('[Onboarding] Error creating skill branch:', error);
    return res.status(500).json({ success: false, message: 'Failed to create skill branch.' });
  }
});

// POST /api/onboarding/demo-honor — Claim/award Instructor Demo Certificate of Honor
router.post('/demo-honor', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.user?.sub;
    const { parentSkill, honorTitle } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const awardedTitle = honorTitle?.trim() || `Distinguished ${parentSkill?.trim() || 'Master'} Mentor`;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        honorCertStatus: 'DEMO',
        honorTitle: awardedTitle,
        honorAwardedAt: new Date()
      },
      select: {
        id: true,
        fullName: true,
        role: true,
        honorCertStatus: true,
        honorTitle: true,
        honorAwardedAt: true
      }
    });

    return res.status(200).json({
      success: true,
      message: 'Demo Certificate of Honor awarded successfully.',
      user: updatedUser
    });
  } catch (error) {
    console.error('[Onboarding] Error awarding demo honor:', error);
    return res.status(500).json({ success: false, message: 'Failed to award demo honor certificate.' });
  }
});

router.get('/status', authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'User is authenticated for onboarding',
    user: req.user
  });
});

router.post('/complete', authenticateToken, async (req, res) => {
  try {
    const { fieldOfStudy, focusAreas, selectedBranch, honorCertStatus, honorTitle } = req.body;
    const userId = req.user?.id || req.user?.userId || req.user?.sub;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication session invalid. Please log in again.'
      });
    }

    const rawInput = focusAreas || fieldOfStudy;
    if (!rawInput) {
      return res.status(400).json({ 
        success: false, 
        message: 'Field of study or focus areas are required.' 
      });
    }

    let primaryStudy = 'Cybersecurity';
    let coursesToSeed = [];

    if (Array.isArray(rawInput)) {
      primaryStudy = rawInput.length > 0 ? String(rawInput[0]) : 'Cybersecurity';
      coursesToSeed = rawInput;
    } else if (typeof rawInput === 'string') {
      try {
        const parsed = JSON.parse(rawInput);
        if (Array.isArray(parsed)) {
          primaryStudy = parsed[0] || 'Cybersecurity';
          coursesToSeed = parsed;
        } else {
          primaryStudy = rawInput;
          coursesToSeed = [rawInput];
        }
      } catch (e) {
        primaryStudy = rawInput;
        coursesToSeed = [rawInput];
      }
    }

    coursesToSeed = [...new Set(coursesToSeed.map((course) => String(course).trim()).filter(Boolean))];
    if (coursesToSeed.length === 0) {
      return res.status(400).json({ success: false, message: 'Select at least one course.' });
    }
    if (coursesToSeed.length > MAX_ACTIVE_COURSES) {
      return res.status(400).json({
        success: false,
        message: `You can have a maximum of ${MAX_ACTIVE_COURSES} active courses.`
      });
    }

    const activeEnrollments = await prisma.courseEnrollment.count({
      where: { userId, isActive: true }
    });
    const existingCourseNames = await prisma.courseEnrollment.findMany({
      where: { userId, isActive: true },
      include: { course: { select: { name: true } } }
    });
    const existingNames = new Set(existingCourseNames.map(({ course }) => course.name.toLowerCase()));
    const newCourseCount = coursesToSeed.filter((course) => !existingNames.has(course.toLowerCase())).length;
    if (activeEnrollments + newCourseCount > MAX_ACTIVE_COURSES) {
      return res.status(409).json({
        success: false,
        message: `You can have a maximum of ${MAX_ACTIVE_COURSES} active courses.`
      });
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const userData = { fieldOfStudy: String(primaryStudy) };
      if (selectedBranch && typeof selectedBranch === 'string' && selectedBranch.trim()) {
        userData.selectedBranch = selectedBranch.trim();
      }
      if (honorCertStatus && ['NONE', 'DEMO', 'REGISTERED'].includes(honorCertStatus)) {
        userData.honorCertStatus = honorCertStatus;
        if (honorCertStatus === 'DEMO') {
          userData.honorAwardedAt = new Date();
          userData.honorTitle = honorTitle?.trim() || `Distinguished ${primaryStudy} Mentor`;
        }
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: userData
      });

      // Upsert SkillBranch if specialized branch was chosen
      if (selectedBranch && typeof selectedBranch === 'string' && selectedBranch.trim()) {
        const cleanBranch = selectedBranch.trim();
        await tx.skillBranch.upsert({
          where: {
            parentSkill_branchName: {
              parentSkill: String(primaryStudy).trim(),
              branchName: cleanBranch
            }
          },
          update: { usageCount: { increment: 1 } },
          create: {
            parentSkill: String(primaryStudy).trim(),
            branchName: cleanBranch,
            createdBy: userId,
            usageCount: 1,
            isVerified: false
          }
        }).catch(() => {});
      }

      for (const courseName of coursesToSeed) {
        const normalizedName = String(courseName).trim();
        const course = await tx.course.upsert({
          where: { name: normalizedName },
          update: { category: normalizedName.toUpperCase() },
          create: { name: normalizedName, category: normalizedName.toUpperCase() }
        });
        await tx.courseEnrollment.upsert({
          where: { userId_courseId: { userId, courseId: course.id } },
          update: { isActive: true },
          create: { userId, courseId: course.id, isActive: true }
        });
      }

      return updated;
    });

    // Auto-create communities and join user to each selected focus field
    for (const courseName of coursesToSeed) {
      if (!courseName) continue;
      const trimmedCourse = String(courseName).trim();
      const slug = trimmedCourse.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'general';

      try {
        const community = await prisma.community.upsert({
          where: { name: trimmedCourse },
          update: { slug },
          create: {
            name: trimmedCourse,
            slug,
            description: `Official learning community and public feed for ${trimmedCourse}.`
          }
        });

        await prisma.user.update({
          where: { id: userId },
          data: {
            communities: {
              connect: { id: community.id }
            }
          }
        });
        console.log(`[Onboarding] User ${userId} joined community: ${trimmedCourse} (${community.id})`);
      } catch (commErr) {
        console.warn(`[Onboarding] Community join warning for "${trimmedCourse}":`, commErr.message);
      }
    }

    await Promise.all(coursesToSeed.map((courseName) => getOrGenerateCourseRoadmap(String(courseName).trim())));

    return res.status(200).json({
      success: true,
      message: 'Onboarding completed and roadmaps generated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('DETAILED ONBOARDING & ROADMAP ERROR:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Server error saving profile and roadmaps.' 
    });
  }
});

export default router;