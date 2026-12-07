import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  "Plumbing",
  "Electrical",
  "AC Repair",
  "Carpentry",
  "Painting",
  "Cleaning",
  "Appliance Repair",
  "Masonry",
  "Landscaping",
];

try {
  await prisma.$transaction(
    categories.map((name) =>
      prisma.serviceCategory.upsert({
        where: { slug: name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-") },
        update: { name, isActive: true },
        create: {
          name,
          slug: name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
        },
      }),
    ),
  );
} finally {
  await prisma.$disconnect();
}
