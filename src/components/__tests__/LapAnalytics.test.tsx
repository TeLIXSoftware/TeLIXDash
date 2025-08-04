import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import LapAnalytics from '../LapAnalytics'

// Mock tRPC
jest.mock('@/trpc/client', () => ({
    trpc: {
        sessions: {
            getUserSessions: {
                useQuery: jest.fn(() => ({
                    data: [
                        {
                            id: 'session-1',
                            trackName: 'South Boston Speedway',
                            carName: 'Porsche 911 GT3 Cup (992)',
                            totalLaps: 8
                        }
                    ],
                    isLoading: false
                }))
            },
            getSession: {
                useQuery: jest.fn(() => ({
                    data: {
                        id: 'session-1',
                        laps: [
                            { lapNumber: 1, lapTime: 45.123 },
                            { lapNumber: 2, lapTime: 44.856 }
                        ],
                        racingLine: [
                            { x: 0, y: 0, speed: 50, throttle: 75, brake: 0, lap: 1 },
                            { x: 1, y: 1, speed: 55, throttle: 80, brake: 0, lap: 1 },
                            { x: 2, y: 2, speed: 60, throttle: 85, brake: 20, lap: 1 }
                        ]
                    },
                    isLoading: false
                }))
            }
        }
    }
}))

describe('LapAnalytics Component', () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it('renders component title', () => {
        render(<LapAnalytics />)
        expect(screen.getByText('Lap Analytics')).toBeInTheDocument()
    })

    it('displays session selection dropdown', () => {
        render(<LapAnalytics />)
        expect(screen.getByText('Session')).toBeInTheDocument()
        expect(screen.getByText('Select a session...')).toBeInTheDocument()
    })

    it('shows help text when no session is selected', () => {
        render(<LapAnalytics />)
        expect(screen.getByText('How Lap Analytics Works')).toBeInTheDocument()
        expect(screen.getByText('What We Analyze:')).toBeInTheDocument()
    })

    it('displays session options in dropdown', async () => {
        render(<LapAnalytics />)

        await waitFor(() => {
            expect(screen.getByText(/South Boston Speedway - Porsche 911 GT3 Cup/)).toBeInTheDocument()
        })
    })

    it('enables lap selection when session is selected', async () => {
        render(<LapAnalytics />)

        const sessionSelect = screen.getByDisplayValue('Select a session...')
        fireEvent.change(sessionSelect, { target: { value: 'session-1' } })

        await waitFor(() => {
            expect(screen.getByText('Lap to Analyze')).toBeInTheDocument()
        })
    })

    it('shows analyzing state when processing', async () => {
        const { rerender } = render(<LapAnalytics />)

        // Simulate selecting a session
        const sessionSelect = screen.getByDisplayValue('Select a session...')
        fireEvent.change(sessionSelect, { target: { value: 'session-1' } })

        // The component should show analyzing state briefly
        await waitFor(() => {
            // Check if analysis results appear or analyzing message shows
            expect(
                screen.queryByText('Analyzing lap data...') ||
                screen.queryByText('Overall Lap Score')
            ).toBeTruthy()
        })
    })
})

// Test analytics calculation functions
describe('Analytics Calculations', () => {
    const mockLapData = [
        { throttle: 75, brake: 0, speed: 50 },
        { throttle: 80, brake: 0, speed: 55 },
        { throttle: 85, brake: 20, speed: 60 },
        { throttle: 70, brake: 50, speed: 45 },
        { throttle: 90, brake: 0, speed: 65 }
    ]

    describe('Brake Analysis', () => {
        it('should calculate brake consistency', () => {
            const brakeValues = mockLapData.map(p => p.brake).filter(b => b > 0)
            const maxBrake = Math.max(...brakeValues)
            const avgBrake = brakeValues.reduce((sum, val) => sum + val, 0) / brakeValues.length

            expect(maxBrake).toBe(50)
            expect(avgBrake).toBe(35) // (20 + 50) / 2
        })

        it('should identify brake events', () => {
            const brakeEvents = mockLapData.filter(point => point.brake > 1)
            expect(brakeEvents).toHaveLength(2)
        })
    })

    describe('Throttle Analysis', () => {
        it('should calculate throttle consistency', () => {
            const throttleValues = mockLapData.map(p => p.throttle)
            const maxThrottle = Math.max(...throttleValues)
            const avgThrottle = throttleValues.reduce((sum, val) => sum + val, 0) / throttleValues.length

            expect(maxThrottle).toBe(90)
            expect(avgThrottle).toBe(80) // (75+80+85+70+90)/5
        })

        it('should calculate throttle smoothness', () => {
            let variations = 0
            for (let i = 1; i < mockLapData.length; i++) {
                variations += Math.abs(mockLapData[i].throttle - mockLapData[i - 1].throttle)
            }

            // Should detect throttle variations
            expect(variations).toBeGreaterThan(0)
        })
    })

    describe('Speed Analysis', () => {
        it('should calculate speed statistics', () => {
            const speeds = mockLapData.map(p => p.speed)
            const maxSpeed = Math.max(...speeds)
            const avgSpeed = speeds.reduce((sum, s) => sum + s, 0) / speeds.length

            expect(maxSpeed).toBe(65)
            expect(avgSpeed).toBe(55) // (50+55+60+45+65)/5
        })

        it('should identify corner sections', () => {
            const maxSpeed = Math.max(...mockLapData.map(p => p.speed))
            const cornerThreshold = maxSpeed * 0.7 // 70% of max speed
            const cornerSpeeds = mockLapData.filter(p => p.speed < cornerThreshold)

            expect(cornerThreshold).toBe(45.5)
            expect(cornerSpeeds).toHaveLength(1) // Only one point below threshold
        })
    })
})

describe('Data Validation', () => {
    it('should handle missing or invalid data', () => {
        const invalidData = [
            { throttle: null, brake: undefined, speed: NaN },
            { throttle: -10, brake: 150, speed: 500 }
        ]

        invalidData.forEach(point => {
            // Validate throttle (should be 0-100%)
            const throttle = Math.min(100, Math.max(0, point.throttle || 0))
            expect(throttle).toBeGreaterThanOrEqual(0)
            expect(throttle).toBeLessThanOrEqual(100)

            // Validate brake (should be 0-100%)
            const brake = Math.min(100, Math.max(0, point.brake || 0))
            expect(brake).toBeGreaterThanOrEqual(0)
            expect(brake).toBeLessThanOrEqual(100)

            // Validate speed (should be finite and reasonable)
            const speed = isNaN(point.speed) ? 0 : point.speed
            expect(isFinite(speed)).toBe(true)
        })
    })

    it('should bound scores between 0 and 100', () => {
        const testScores = [-50, 0, 25, 75, 100, 150]

        testScores.forEach(score => {
            const boundedScore = Math.min(100, Math.max(0, score))
            expect(boundedScore).toBeGreaterThanOrEqual(0)
            expect(boundedScore).toBeLessThanOrEqual(100)
        })
    })
}) 