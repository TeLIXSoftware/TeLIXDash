import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '../../trpc';
import { racingSessionQueries, lapDataQueries } from '../../../lib/db';
import { parseIBTFile } from '../../../lib/ibt-parser';
import { auth } from '../../../lib/auth';
import { randomBytes } from 'crypto';

export const sessionsRouter = createTRPCRouter({
    // Save a new racing session
    save: publicProcedure
        .input(
            z.object({
                filename: z.string(),
                fileData: z.string(), // Base64 encoded
                sessionName: z.string().optional(),
                trackName: z.string().optional(),
                carName: z.string().optional(),
            })
        )
        .mutation(async ({ input, ctx }) => {
            // Get session from headers
            const session = await auth.api.getSession({
                headers: ctx.headers,
            });

            if (!session?.user) {
                throw new Error('Not authenticated');
            }

            try {
                const buffer = Buffer.from(input.fileData, 'base64');
                if (buffer.length === 0) {
                    throw new Error('File is empty');
                }

                console.log(`Parsing IBT file for user ${session.user.id}: ${input.filename}`);
                const parsedData = parseIBTFile(buffer);

                if (!parsedData.laps || parsedData.laps.length === 0) {
                    throw new Error('No lap data found in file');
                }

                const sessionId = randomBytes(16).toString('hex');

                // Calculate session statistics
                const lapTimes = parsedData.laps.map(lap => lap.lapTime).filter(time => time > 0);
                const bestLapTime = lapTimes.length > 0 ? Math.min(...lapTimes) : null;
                const avgLapTime = lapTimes.length > 0 ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : null;
                const maxSpeed = Math.max(...parsedData.allPoints.map(p => p.speed));

                // Extract track and car info from filename
                const extractInfoFromFilename = (filename: string) => {
                    // Remove file extension and clean filename
                    const baseName = filename.replace(/\.(ibt|IBT)$/, '');

                    // Common car mappings
                    const carMappings: { [key: string]: string } = {
                        'porsche992cup': 'Porsche 911 GT3 Cup (992)',
                        'ferrari488gt3': 'Ferrari 488 GT3 Evo',
                        'bmwm4gt3': 'BMW M4 GT3',
                        'mercedesamggt3': 'Mercedes-AMG GT3',
                        'audir8lms': 'Audi R8 LMS GT3',
                        'lamborghinihuracan': 'Lamborghini Huracan GT3 Evo',
                        'mclarenmp4': 'McLaren MP4-12C GT3',
                        'formula_vee': 'Formula Vee',
                        'f3': 'Formula 3',
                        'indycar': 'IndyCar',
                        'skipbarber': 'Skip Barber Formula 2000',
                    };

                    // Common track mappings
                    const trackMappings: { [key: string]: string } = {
                        'southboston': 'South Boston Speedway',
                        'spa': 'Spa-Francorchamps',
                        'nurburgring': 'Nürburgring',
                        'monza': 'Autodromo Nazionale Monza',
                        'silverstone': 'Silverstone Circuit',
                        'brands_hatch': 'Brands Hatch',
                        'watkins_glen': 'Watkins Glen International',
                        'road_america': 'Road America',
                        'laguna_seca': 'WeatherTech Raceway Laguna Seca',
                        'charlotte': 'Charlotte Motor Speedway',
                        'daytona': 'Daytona International Speedway',
                        'talladega': 'Talladega Superspeedway',
                        'phoenix': 'Phoenix Raceway',
                    };

                    let carName = 'Unknown Car';
                    let trackName = 'Unknown Track';

                    // Try to extract car info
                    for (const [key, value] of Object.entries(carMappings)) {
                        if (baseName.toLowerCase().includes(key.toLowerCase())) {
                            carName = value;
                            break;
                        }
                    }

                    // Try to extract track info
                    for (const [key, value] of Object.entries(trackMappings)) {
                        if (baseName.toLowerCase().includes(key.toLowerCase())) {
                            trackName = value;
                            break;
                        }
                    }

                    return { carName, trackName };
                };

                const { carName: extractedCar, trackName: extractedTrack } = extractInfoFromFilename(input.filename);

                // Extract session date from filename or use current date
                const sessionDate = new Date().toISOString();

                // Save racing session
                racingSessionQueries.create.run(
                    sessionId,
                    session.user.id,
                    input.filename,
                    input.sessionName || input.filename,
                    input.trackName || extractedTrack,
                    input.carName || extractedCar,
                    sessionDate,
                    parsedData.laps.length,
                    bestLapTime,
                    avgLapTime,
                    maxSpeed,
                    buffer,
                    JSON.stringify({
                        totalPoints: parsedData.allPoints.length,
                        originalFilename: input.filename,
                    })
                );

                // Save lap data
                for (const lap of parsedData.laps) {
                    const lapId = randomBytes(16).toString('hex');
                    lapDataQueries.create.run(
                        lapId,
                        sessionId,
                        lap.lapNumber,
                        lap.lapTime,
                        lap.maxSpeed,
                        lap.avgSpeed,
                        JSON.stringify(lap.points)
                    );
                }

                console.log(`Saved racing session ${sessionId} with ${parsedData.laps.length} laps`);

                return {
                    success: true,
                    sessionId,
                    filename: input.filename,
                    laps: parsedData.laps.length,
                    bestLapTime,
                    maxSpeed,
                };
            } catch (error) {
                console.error('Error saving racing session:', error);
                throw new Error(error instanceof Error ? error.message : 'Failed to save session');
            }
        }),

    // Get user's racing sessions
    getUserSessions: publicProcedure.query(async ({ ctx }) => {
        const session = await auth.api.getSession({
            headers: ctx.headers,
        });

        if (!session?.user) {
            throw new Error('Not authenticated');
        }

        try {
            const userSessions = racingSessionQueries.getByUserId.all(session.user.id);

            return userSessions.map((racingSession: any) => ({
                id: racingSession.id,
                filename: racingSession.filename,
                sessionName: racingSession.sessionName,
                trackName: racingSession.trackName,
                carName: racingSession.carName,
                sessionDate: racingSession.sessionDate,
                totalLaps: racingSession.totalLaps,
                bestLapTime: racingSession.bestLapTime,
                avgLapTime: racingSession.avgLapTime,
                maxSpeed: racingSession.maxSpeed,
                createdAt: racingSession.createdAt,
            }));
        } catch (error) {
            console.error('Error getting user sessions:', error);
            throw new Error('Failed to get sessions');
        }
    }),

    // Get specific session data
    getSession: publicProcedure
        .input(z.object({ sessionId: z.string() }))
        .query(async ({ input, ctx }) => {
            const session = await auth.api.getSession({
                headers: ctx.headers,
            });

            if (!session?.user) {
                throw new Error('Not authenticated');
            }

            try {
                const racingSession: any = racingSessionQueries.getById.get(input.sessionId, session.user.id);

                if (!racingSession) {
                    throw new Error('Session not found');
                }

                const lapData: any = lapDataQueries.getBySessionId.all(input.sessionId);

                // Parse the telemetry data
                const laps = lapData.map((lap: any) => ({
                    lapNumber: lap.lapNumber,
                    lapTime: lap.lapTime,
                    maxSpeed: lap.maxSpeed,
                    avgSpeed: lap.avgSpeed,
                    points: JSON.parse(lap.telemetryData),
                }));

                // Ensure each point has the correct lap number when flattening
                const allPoints = laps.flatMap((lap: any) =>
                    lap.points.map((point: any) => ({
                        ...point,
                        lap: lap.lapNumber, // Ensure lap number is preserved
                        lapNumber: lap.lapNumber // Add both fields for compatibility
                    }))
                );

                return {
                    success: true,
                    sessionId: racingSession.id,
                    filename: racingSession.filename,
                    sessionName: racingSession.sessionName,
                    trackName: racingSession.trackName,
                    carName: racingSession.carName,
                    sessionDate: racingSession.sessionDate,
                    laps,
                    racingLine: allPoints,
                    totalFrames: allPoints.length,
                    totalLaps: laps.length,
                };
            } catch (error) {
                console.error('Error getting session:', error);
                throw new Error('Failed to get session data');
            }
        }),

    // Delete session
    deleteSession: publicProcedure
        .input(z.object({ sessionId: z.string() }))
        .mutation(async ({ input, ctx }) => {
            const session = await auth.api.getSession({
                headers: ctx.headers,
            });

            if (!session?.user) {
                throw new Error('Not authenticated');
            }

            try {
                // Delete lap data first (foreign key constraint)
                lapDataQueries.deleteBySessionId.run(input.sessionId);

                // Delete racing session
                const result = racingSessionQueries.delete.run(input.sessionId, session.user.id);

                if (result.changes === 0) {
                    throw new Error('Session not found or not authorized');
                }

                return { success: true };
            } catch (error) {
                console.error('Error deleting session:', error);
                throw new Error('Failed to delete session');
            }
        }),

    // Get user stats
    getUserStats: publicProcedure.query(async ({ ctx }) => {
        const session = await auth.api.getSession({
            headers: ctx.headers,
        });

        if (!session?.user) {
            throw new Error('Not authenticated');
        }

        try {
            const stats: any = racingSessionQueries.getUserStats.get(session.user.id);

            return {
                totalSessions: stats?.totalSessions || 0,
                totalLaps: stats?.totalLaps || 0,
                bestOverallLap: stats?.bestOverallLap || null,
                avgLapTime: stats?.avgLapTime || null,
                topSpeed: stats?.topSpeed || null,
            };
        } catch (error) {
            console.error('Error getting user stats:', error);
            throw new Error('Failed to get user stats');
        }
    }),
}); 