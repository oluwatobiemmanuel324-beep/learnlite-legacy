import prisma from '../../config/db.js';
import { createAuditLog } from '../../middlewares/adminAuth.js';

export const getTargetFields = async (req, res) => {
  try {
    const [postCategories, userFields, communities, courses] = await Promise.all([
      prisma.post.findMany({
        where: { category: { not: null } },
        select: { category: true },
        distinct: ['category'],
      }),
      prisma.user.findMany({
        where: { fieldOfStudy: { not: null } },
        select: { fieldOfStudy: true },
        distinct: ['fieldOfStudy'],
      }),
      prisma.community.findMany({ select: { name: true } }),
      prisma.course.findMany({ select: { category: true } }),
    ]);

    const defaultFields = [
      'ALL',
      'GENERAL',
      'CYBERSECURITY',
      'DATA SCIENCE',
      'SOFTWARE ENGINEERING',
      'WEB DEVELOPMENT',
      'CLOUD INFRASTRUCTURE',
      'UI/UX DESIGN',
      'TAILORING & SEWING',
      'CATERING',
      'FULLSTACK DEVELOPMENT',
      'QUANTUM PHYSICS',
    ];

    const extracted = new Set(defaultFields);
    postCategories.forEach((p) => p.category && extracted.add(p.category.trim().toUpperCase()));
    userFields.forEach((u) => u.fieldOfStudy && extracted.add(u.fieldOfStudy.trim().toUpperCase()));
    communities.forEach((c) => c.name && extracted.add(c.name.trim().toUpperCase()));
    courses.forEach((c) => c.category && extracted.add(c.category.trim().toUpperCase()));

    return res.status(200).json({
      success: true,
      data: Array.from(extracted).sort(),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listRoadmaps = async (req, res) => {
  try {
    const { search } = req.query;
    const where = {};
    if (search) {
      where.courseName = { contains: search, mode: 'insensitive' };
    }

    const roadmaps = await prisma.roadmap.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        stages: {
          select: { id: true, stageOrder: true, title: true }
        }
      }
    });

    return res.status(200).json({ success: true, data: roadmaps });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const listPosts = async (req, res) => {
  try {
    const { page = 1, limit = 20, field, category } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {};
    const targetFilter = (field || category || '').trim();
    if (targetFilter && targetFilter !== 'ALL') {
      where.category = { equals: targetFilter, mode: 'insensitive' };
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: Number(limit),
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: {
          user: {
            select: { id: true, fullName: true, email: true, avatarUrl: true, role: true }
          }
        }
      }),
      prisma.post.count({ where })
    ]);

    return res.status(200).json({
      success: true,
      data: posts,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit)),
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createAdminBroadcast = async (req, res) => {
  try {
    const { content, title, mediaUrl, mediaType = 'TEXT', isPinned = true, field, category, reason } = req.body;
    
    // 1. Content validation
    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Broadcast content is required.' });
    }

    // 2. Field / Category resolution & validation
    const targetField = String(field || category || 'ALL').trim().toUpperCase();
    if (!targetField) {
      return res.status(400).json({ success: false, message: 'Target field / category is required.' });
    }

    // 3. Match community if one exists for this target field
    const matchedCommunity = await prisma.community.findFirst({
      where: {
        OR: [
          { name: { equals: targetField, mode: 'insensitive' } },
          { slug: { equals: targetField.toLowerCase().replace(/[^a-z0-9]+/g, '-'), mode: 'insensitive' } }
        ]
      }
    });

    const post = await prisma.post.create({
      data: {
        userId: req.admin.id,
        content: content.trim(),
        title: title && title.trim() ? title.trim() : `Official Platform Broadcast [${targetField}]`,
        mediaUrl: mediaUrl || null,
        mediaType: mediaType || 'TEXT',
        isAdminPost: true,
        isPinned: typeof isPinned === 'boolean' ? isPinned : true,
        category: targetField,
        communityId: matchedCommunity?.id || null,
      }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'CREATE_ADMIN_BROADCAST',
      targetId: post.id,
      reason: reason || `Broadcasted admin post for target field "${targetField}": "${post.title.slice(0, 50)}"`,
    });

    return res.status(201).json({ success: true, data: post });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const togglePinPost = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const updated = await prisma.post.update({
      where: { id },
      data: { isPinned: !post.isPinned }
    });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'TOGGLE_PIN_POST',
      targetId: id,
      reason: reason || `Toggled pin state to ${updated.isPinned}`,
    });

    return res.status(200).json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deletePost = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const post = await prisma.post.delete({ where: { id } });

    await createAuditLog({
      adminId: req.admin.id,
      adminRole: req.admin.adminRole,
      actionType: 'DELETE_POST',
      targetId: id,
      reason: reason || 'Post deleted for platform policy violation',
    });

    return res.status(200).json({ success: true, message: 'Post deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
