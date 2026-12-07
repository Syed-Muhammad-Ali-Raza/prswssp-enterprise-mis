import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { AppModule } from "./app.module";
import { buildOpenApiDocument, configureApp } from "./setup-app";

const outputPath = join(process.cwd(), "openapi.json");
const checkOnly = process.argv.includes("--check");

function normalize(document: string): string {
  return document.replace(/\r\n/g, "\n");
}

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });

  try {
    const config = configureApp(app);
    const document = buildOpenApiDocument(app, config);
    const artifact = `${JSON.stringify(document, null, 2)}\n`;

    if (checkOnly) {
      const committed = await readFile(outputPath, "utf8").catch(() => "");
      if (normalize(committed) !== normalize(artifact)) {
        throw new Error(
          "openapi.json is out of date. Run pnpm --filter @prswssp/api openapi:generate and commit the result.",
        );
      }
      console.log("openapi.json is up to date.");
      return;
    }

    await writeFile(outputPath, artifact, "utf8");
    console.log(`Wrote ${outputPath}.`);
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
