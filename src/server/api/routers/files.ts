import { z } from 'zod';
import { createTRPCRouter, publicProcedure } from '../../trpc';
import { parseIBTFile } from '../../../lib/ibt-parser';

export const filesRouter = createTRPCRouter({
    parseIBT: publicProcedure
        .input(
            z.object({
                filename: z.string(),
                fileData: z.string(), // Base64 encoded file data
            })
        )
        .mutation(async ({ input }) => {
            try {
                // Convert base64 to buffer
                const buffer = Buffer.from(input.fileData, 'base64');

                // Validate buffer size
                if (buffer.length === 0) {
                    throw new Error('File is empty');
                }

                if (buffer.length > 100 * 1024 * 1024) { // 100MB limit
                    throw new Error('File is too large (max 100MB)');
                }

                console.log(`Parsing IBT file: ${input.filename} (${buffer.length} bytes)`);

                // Parse the IBT file using our custom parser
                const parsedData = parseIBTFile(buffer);

                // Validate parsed data
                if (!parsedData.laps || parsedData.laps.length === 0) {
                    throw new Error('No lap data found in file. Make sure this is a valid IBT telemetry file.');
                }

                console.log(`Successfully parsed ${parsedData.laps.length} laps with ${parsedData.allPoints.length} total data points from ${input.filename}`);

                return {
                    success: true,
                    filename: input.filename,
                    laps: parsedData.laps,
                    racingLine: parsedData.allPoints, // For backward compatibility
                    totalFrames: parsedData.allPoints.length,
                    totalLaps: parsedData.laps.length,
                };
            } catch (error) {
                console.error('Error parsing IBT file:', error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error occurred while parsing IBT file',
                    filename: input.filename,
                    racingLine: [],
                    totalFrames: 0,
                    racingLinePoints: 0,
                };
            }
        }),
}); 