import React, { ReactElement } from 'react'
import { render, RenderOptions } from '@testing-library/react'

// Mock providers for testing
const TestProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <div data-testid="test-wrapper">
            {children}
        </div>
    )
}

const customRender = (
    ui: ReactElement,
    options?: Omit<RenderOptions, 'wrapper'>
) => render(ui, { wrapper: TestProviders, ...options })

// Mock tRPC client
export const createMockTRPCClient = () => ({
    sessions: {
        getUserSessions: {
            useQuery: jest.fn(() => ({
                data: [],
                isLoading: false,
                error: null
            }))
        },
        getSession: {
            useQuery: jest.fn(() => ({
                data: null,
                isLoading: false,
                error: null
            }))
        },
        save: {
            useMutation: jest.fn(() => ({
                mutate: jest.fn(),
                isLoading: false,
                error: null
            }))
        }
    }
})

// Mock session data
export const mockSession = {
    id: 'session-123',
    trackName: 'Test Track',
    carName: 'Test Car',
    totalLaps: 10,
    bestLapTime: 45.123,
    avgLapTime: 46.456,
    maxSpeed: 120,
    sessionDate: '2024-01-01',
    laps: [
        { lapNumber: 1, lapTime: 45.123 },
        { lapNumber: 2, lapTime: 44.856 }
    ],
    racingLine: [
        { x: 0, y: 0, speed: 50, throttle: 75, brake: 0, lap: 1 },
        { x: 1, y: 1, speed: 55, throttle: 80, brake: 0, lap: 1 }
    ]
}

// Mock lap data for analytics testing
export const mockLapData = [
    { throttle: 75, brake: 0, speed: 50, x: 0, y: 0, timestamp: 0, lap: 1 },
    { throttle: 80, brake: 0, speed: 55, x: 1, y: 1, timestamp: 1, lap: 1 },
    { throttle: 85, brake: 20, speed: 60, x: 2, y: 2, timestamp: 2, lap: 1 },
    { throttle: 70, brake: 50, speed: 45, x: 3, y: 3, timestamp: 3, lap: 1 },
    { throttle: 90, brake: 0, speed: 65, x: 4, y: 4, timestamp: 4, lap: 1 }
]

// Test data generators
export const generateMockIBTData = (lapCount: number = 5) => {
    const laps = []
    const allPoints = []

    for (let lap = 1; lap <= lapCount; lap++) {
        const lapTime = 45 + Math.random() * 5
        const points = []

        for (let i = 0; i < 100; i++) {
            const point = {
                x: i,
                y: Math.sin(i * 0.1) * 10,
                speed: 40 + Math.random() * 80,
                throttle: Math.random() * 100,
                brake: Math.random() < 0.3 ? Math.random() * 100 : 0,
                timestamp: (lap - 1) * 45 + (i * 0.45),
                lap,
                lapNumber: lap
            }
            points.push(point)
            allPoints.push(point)
        }

        laps.push({
            lapNumber: lap,
            lapTime,
            points,
            maxSpeed: Math.max(...points.map(p => p.speed)),
            avgSpeed: points.reduce((sum, p) => sum + p.speed, 0) / points.length
        })
    }

    return { laps, allPoints }
}

// Animation testing utilities
export const waitForAnimation = (duration: number = 500) => {
    return new Promise(resolve => setTimeout(resolve, duration))
}

// Re-export everything
export * from '@testing-library/react'
export { customRender as render } 