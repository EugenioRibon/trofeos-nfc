"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "./index";

/** Cliente de Better Auth para componentes de cliente (inicio y cierre de sesión). */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
});
