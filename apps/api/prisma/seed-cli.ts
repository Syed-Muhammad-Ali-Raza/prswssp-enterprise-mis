import { PrismaClient } from "@prisma/client";

import { seed } from "./seed";

async function main(): Promise<void> {
  const prisma = new PrismaClient();

  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
});
