"use client";

import { createAuthClient } from "better-auth/react";
import type { Session, User } from "./auth";

export const authClient = createAuthClient({
    baseURL: "http://localhost:3000",
});

export const {
    signIn,
    signUp,
    signOut,
    useSession,
    $Infer
} = authClient;

export type { Session, User }; 