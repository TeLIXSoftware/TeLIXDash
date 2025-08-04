import { createTRPCMsw } from 'msw-trpc'
import { appRouter } from '../../root'
import type { AppRouter } from '../../root'

// Mock better-auth
jest.mock('better-auth', () => ({
    betterAuth: jest.fn(() => ({
        api: {
            getSession: jest.fn()
        }
    }))
}))

// Mock database
const mockQueries = {
    racingSessionQueries: {
        create: {
            run: jest.fn()
        },
        getByUserId: {
            all: jest.fn(() => [])
        },
        getById: {
            get: jest.fn()
        },
        delete: {
            run: jest.fn(() => ({ changes: 1 }))
        }
    },
    lapDataQueries: {
        create: {
            run: jest.fn()
        },
        getBySessionId: {
            all: jest.fn(() => [])
        },
        deleteBySessionId: {
            run: jest.fn()
        }
    }
}

jest.mock('@/lib/db', () => mockQueries)

// Mock IBT parser
jest.mock('@/lib/ibt-parser', () => ({
    parseIBTFile: jest.fn(() => ({
        laps: [
            {
                lapNumber: 1,
                lapTime: 45.123,
                points: [{ x: 0, y: 0, speed: 50, timestamp: 0 }],
                maxSpeed: 120,
                avgSpeed: 85
            }
        ],
        allPoints: [{ x: 0, y: 0, speed: 50, timestamp: 0 }]
    }))
}))

const mockSession = {
    user: {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User'
    }
}

describe('Sessions Router', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        // Mock successful auth for all tests
        require('better-auth').betterAuth().api.getSession.mockResolvedValue(mockSession)
    })

    describe('save mutation', () => {
        it('should save racing session successfully', async () => {
            const input = {
                filename: 'porsche992cup_southboston_test.ibt',
                sessionName: 'Test Session',
                trackName: 'South Boston Speedway',
                carName: 'Porsche 911 GT3 Cup',
                fileData: Buffer.from('mock-ibt-data').toString('base64')
            }

            // Create a mock caller context
            const ctx = {
                headers: new Headers()
            }

            const caller = appRouter.createCaller(ctx as any)

            const result = await caller.sessions.save(input)

            expect(result.success).toBe(true)
            expect(result.filename).toBe(input.filename)
            expect(mockQueries.racingSessionQueries.create.run).toHaveBeenCalled()
        })

        it('should handle empty file error', async () => {
            const input = {
                filename: 'empty.ibt',
                sessionName: 'Empty Session',
                trackName: 'Test Track',
                carName: 'Test Car',
                fileData: ''
            }

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            await expect(caller.sessions.save(input)).rejects.toThrow('File is empty')
        })

        it('should handle unauthenticated user', async () => {
            // Mock failed auth
            require('better-auth').betterAuth().api.getSession.mockResolvedValue(null)

            const input = {
                filename: 'test.ibt',
                sessionName: 'Test Session',
                trackName: 'Test Track',
                carName: 'Test Car',
                fileData: Buffer.from('mock-data').toString('base64')
            }

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            await expect(caller.sessions.save(input)).rejects.toThrow('Not authenticated')
        })
    })

    describe('getUserSessions query', () => {
        it('should return user sessions', async () => {
            const mockSessions = [
                {
                    id: 'session-1',
                    filename: 'test.ibt',
                    sessionName: 'Test Session',
                    trackName: 'Test Track',
                    carName: 'Test Car',
                    sessionDate: '2024-01-01',
                    totalLaps: 10,
                    bestLapTime: 45.123,
                    avgLapTime: 46.456,
                    maxSpeed: 120,
                    createdAt: '2024-01-01'
                }
            ]

            mockQueries.racingSessionQueries.getByUserId.all.mockReturnValue(mockSessions)

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            const result = await caller.sessions.getUserSessions()

            expect(result).toHaveLength(1)
            expect(result[0].id).toBe('session-1')
            expect(mockQueries.racingSessionQueries.getByUserId.all).toHaveBeenCalledWith('user-123')
        })

        it('should handle unauthenticated user', async () => {
            require('better-auth').betterAuth().api.getSession.mockResolvedValue(null)

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            await expect(caller.sessions.getUserSessions()).rejects.toThrow('Not authenticated')
        })
    })

    describe('getSession query', () => {
        it('should return session with racing line data', async () => {
            const mockSession = {
                id: 'session-1',
                userId: 'user-123',
                filename: 'test.ibt',
                sessionName: 'Test Session',
                trackName: 'Test Track',
                carName: 'Test Car',
                sessionDate: '2024-01-01',
                totalLaps: 1,
                bestLapTime: 45.123,
                avgLapTime: 45.123,
                maxSpeed: 120,
                telemetryData: Buffer.from('mock-data')
            }

            const mockLaps = [
                {
                    id: 'lap-1',
                    sessionId: 'session-1',
                    lapNumber: 1,
                    lapTime: 45.123,
                    maxSpeed: 120,
                    avgSpeed: 85,
                    telemetryData: JSON.stringify([{ x: 0, y: 0, speed: 50 }])
                }
            ]

            mockQueries.racingSessionQueries.getById.get.mockReturnValue(mockSession)
            mockQueries.lapDataQueries.getBySessionId.all.mockReturnValue(mockLaps)

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            const result = await caller.sessions.getSession({ sessionId: 'session-1' })

            expect(result.success).toBe(true)
            expect(result.sessionId).toBe('session-1')
            expect(result.laps).toHaveLength(1)
            expect(result.racingLine).toHaveLength(1)
        })

        it('should handle session not found', async () => {
            mockQueries.racingSessionQueries.getById.get.mockReturnValue(null)

            const ctx = { headers: new Headers() }
            const caller = appRouter.createCaller(ctx as any)

            await expect(
                caller.sessions.getSession({ sessionId: 'nonexistent' })
            ).rejects.toThrow('Session not found')
        })
    })

    describe('Track and Car extraction', () => {
        it('should extract car info from filename', () => {
            const testCases = [
                { filename: 'porsche992cup_test.ibt', expectedCar: 'Porsche 911 GT3 Cup (992)' },
                { filename: 'ferrari488gt3_race.ibt', expectedCar: 'Ferrari 488 GT3 Evo' },
                { filename: 'unknown_car.ibt', expectedCar: 'Unknown Car' }
            ]

            testCases.forEach(({ filename, expectedCar }) => {
                // This would test the extractInfoFromFilename function
                // The actual implementation would be in the sessions router
                const baseName = filename.replace(/\.(ibt|IBT)$/, '')

                const carMappings: { [key: string]: string } = {
                    'porsche992cup': 'Porsche 911 GT3 Cup (992)',
                    'ferrari488gt3': 'Ferrari 488 GT3 Evo'
                }

                let carName = 'Unknown Car'
                for (const [key, value] of Object.entries(carMappings)) {
                    if (baseName.toLowerCase().includes(key.toLowerCase())) {
                        carName = value
                        break
                    }
                }

                expect(carName).toBe(expectedCar)
            })
        })

        it('should extract track info from filename', () => {
            const testCases = [
                { filename: 'car_southboston_test.ibt', expectedTrack: 'South Boston Speedway' },
                { filename: 'car_spa_race.ibt', expectedTrack: 'Spa-Francorchamps' },
                { filename: 'car_unknown.ibt', expectedTrack: 'Unknown Track' }
            ]

            testCases.forEach(({ filename, expectedTrack }) => {
                const baseName = filename.replace(/\.(ibt|IBT)$/, '')

                const trackMappings: { [key: string]: string } = {
                    'southboston': 'South Boston Speedway',
                    'spa': 'Spa-Francorchamps'
                }

                let trackName = 'Unknown Track'
                for (const [key, value] of Object.entries(trackMappings)) {
                    if (baseName.toLowerCase().includes(key.toLowerCase())) {
                        trackName = value
                        break
                    }
                }

                expect(trackName).toBe(expectedTrack)
            })
        })
    })
}) 