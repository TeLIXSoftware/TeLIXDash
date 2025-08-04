import { initTRPC } from '@trpc/server';
import { z } from 'zod';
import superjson from 'superjson';

// Create context for tRPC
export const createTRPCContext = async (opts: { headers: Headers }) => {
    return {
        headers: opts.headers,
    };
};

// Initialize tRPC
const t = initTRPC.context<typeof createTRPCContext>().create({
    transformer: superjson,
    errorFormatter({ shape, error }) {
        return {
            ...shape,
            data: {
                ...shape.data,
                zodError:
                    error.cause instanceof z.ZodError ? error.cause.flatten() : null,
            },
        };
    },
});

// Export tRPC helpers
export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure; 