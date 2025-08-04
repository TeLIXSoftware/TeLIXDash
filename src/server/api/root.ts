import { createTRPCRouter } from '../trpc';
import { filesRouter } from './routers/files';
import { sessionsRouter } from './routers/sessions';

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
    files: filesRouter,
    sessions: sessionsRouter,
});

// Export type definition of API
export type AppRouter = typeof appRouter; 