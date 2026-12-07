import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";

const profileInclude = {
  serviceCategories: {
    include: { serviceCategory: true },
    orderBy: [{ isPrimary: "desc" as const }, { serviceCategoryId: "asc" as const }],
  },
};

export const workerRepository = {
  findByUserId(userId: string) {
    return prisma.workerProfile.findUnique({ where: { userId }, include: profileInclude });
  },

  findById(workerId: number) {
    return prisma.workerProfile.findUnique({ where: { workerId }, include: profileInclude });
  },

  findPublicById(workerId: number) {
    return prisma.workerProfile.findFirst({
      where: { workerId, profileStatus: "ACTIVE" },
      include: profileInclude,
    });
  },

  async categoriesExist(ids: number[]) {
    const categories = await prisma.serviceCategory.findMany({
      where: { serviceCategoryId: { in: ids }, isActive: true },
      select: { serviceCategoryId: true },
    });
    return categories.length === ids.length;
  },

  create(data: Prisma.WorkerProfileCreateInput, categories: { id: number; primary: boolean }[]) {
    return prisma.workerProfile.create({
      data: {
        ...data,
        serviceCategories: {
          create: categories.map(({ id, primary }) => ({
            isPrimary: primary,
            serviceCategory: { connect: { serviceCategoryId: id } },
          })),
        },
      },
      include: profileInclude,
    });
  },

  update(workerId: number, data: Prisma.WorkerProfileUpdateInput, categories?: { id: number; primary: boolean }[]) {
    return prisma.workerProfile.update({
      where: { workerId },
      data: {
        ...data,
        ...(categories === undefined
          ? {}
          : {
              serviceCategories: {
                deleteMany: {},
                create: categories.map(({ id, primary }) => ({
                  isPrimary: primary,
                  serviceCategory: { connect: { serviceCategoryId: id } },
                })),
              },
            }),
      },
      include: profileInclude,
    });
  },
};
