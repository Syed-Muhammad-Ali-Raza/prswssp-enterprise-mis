import "reflect-metadata";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";
import { configureApp } from "./setup-app";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = configureApp(app);

  app.enableShutdownHooks();

  await app.listen(config.port, "0.0.0.0");

  Logger.log(
    `PRSWSSP API listening on ${config.apiPublicUrl} (env: ${config.nodeEnv})`,
    "Bootstrap",
  );
}

void bootstrap();
