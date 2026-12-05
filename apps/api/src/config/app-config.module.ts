import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { loadConfig } from "./env";

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: [".env.local", ".env"],
      load: [
        () => {
          const config = loadConfig();
          return {
            app: config,
          };
        },
      ],
    }),
  ],
})
export class AppConfigModule {}
