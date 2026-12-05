import type { AppConfig } from "./env";

export const APP_CONFIG_KEY = "app" as const;

export interface ConfigShape {
  [APP_CONFIG_KEY]: AppConfig;
}
