import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '../../trpc';
import { racingSessionQueries, lapDataQueries } from '../../../lib/db';
import crypto from 'crypto';

export const sessionsRouter = createTRPCRouter({
    getUserSessions: publicProcedure.query(async () => {
        return await racingSessionQueries.getAll();
    }),

    getSession: publicProcedure
        .input(z.object({ sessionId: z.string() }))
        .query(async ({ input }) => {
            const session = await racingSessionQueries.getById(input.sessionId);
            if (!session) {
                throw new Error('Session not found');
            }

            const laps = await lapDataQueries.getBySessionId(input.sessionId);

            // Parse racing line data from the session
            let racingLine = [];
            try {
                if (session.metadata) {
                    const metadata = JSON.parse(session.metadata);
                    racingLine = metadata.racingLine || [];
                }
            } catch (error) {
                console.error('Error parsing session metadata:', error);
            }

            return {
                ...session,
                laps,
                racingLine
            };
        }),

    getUserStats: publicProcedure.query(async () => {
        return await racingSessionQueries.getUserStats();
    }),

    deleteSession: publicProcedure
        .input(z.object({ sessionId: z.string() }))
        .mutation(async ({ input }) => {
            // Delete associated lap data first
            await lapDataQueries.deleteBySessionId(input.sessionId);

            // Then delete the session
            await racingSessionQueries.delete(input.sessionId);

            return { success: true };
        }),

    createSession: publicProcedure
        .input(z.object({
            filename: z.string(),
            sessionName: z.string().optional(),
            trackName: z.string(),
            carName: z.string(),
            sessionDate: z.string(),
            totalLaps: z.number(),
            bestLapTime: z.number().optional(),
            avgLapTime: z.number().optional(),
            maxSpeed: z.number().optional(),
            fileData: z.string(), // Base64 encoded
            laps: z.array(z.object({
                lapNumber: z.number(),
                lapTime: z.number(),
                maxSpeed: z.number(),
                avgSpeed: z.number(),
                telemetryData: z.string()
            })),
            racingLine: z.array(z.any()).optional()
        }))
        .mutation(async ({ input }) => {
            const sessionId = crypto.randomUUID();

            // Create session
            const sessionData = {
                id: sessionId,
                filename: input.filename,
                sessionName: input.sessionName || input.filename,
                trackName: input.trackName,
                carName: input.carName,
                sessionDate: input.sessionDate,
                totalLaps: input.totalLaps,
                bestLapTime: input.bestLapTime,
                avgLapTime: input.avgLapTime,
                maxSpeed: input.maxSpeed,
                fileData: input.fileData,
                metadata: JSON.stringify({ racingLine: input.racingLine || [] })
            };

            await racingSessionQueries.create(sessionData);

            // Create lap data
            for (const lap of input.laps) {
                const lapData = {
                    id: crypto.randomUUID(),
                    sessionId,
                    lapNumber: lap.lapNumber,
                    lapTime: lap.lapTime,
                    maxSpeed: lap.maxSpeed,
                    avgSpeed: lap.avgSpeed,
                    telemetryData: lap.telemetryData
                };
                await lapDataQueries.create(lapData);
            }

            return { sessionId, success: true };
        })
}); 