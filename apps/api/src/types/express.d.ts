import "reflect-metadata";

import type { AuthContext } from "../common/auth/auth-context";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthContext;
    }
  }
}

export {};
