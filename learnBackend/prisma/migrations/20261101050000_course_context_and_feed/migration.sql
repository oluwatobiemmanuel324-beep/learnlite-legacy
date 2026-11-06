CREATE TABLE "Course" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CourseEnrollment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CourseEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Course_name_key" ON "Course"("name");
CREATE UNIQUE INDEX "Course_category_key" ON "Course"("category");
CREATE UNIQUE INDEX "CourseEnrollment_userId_courseId_key" ON "CourseEnrollment"("userId", "courseId");
CREATE INDEX "CourseEnrollment_userId_isActive_idx" ON "CourseEnrollment"("userId", "isActive");
ALTER TABLE "CourseEnrollment" ADD CONSTRAINT "CourseEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CourseEnrollment" ADD CONSTRAINT "CourseEnrollment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Roadmap" ADD COLUMN "specialization" TEXT;
ALTER TABLE "Roadmap" ADD COLUMN "parentRoadmapId" TEXT;
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_parentRoadmapId_fkey" FOREIGN KEY ("parentRoadmapId") REFERENCES "Roadmap"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Post" ADD COLUMN "category" TEXT;
ALTER TABLE "Post" ADD COLUMN "stageNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Post" ADD COLUMN "sourceUrl" TEXT;
ALTER TABLE "Post" ADD COLUMN "isSystemAi" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Post_category_createdAt_idx" ON "Post"("category", "createdAt");
