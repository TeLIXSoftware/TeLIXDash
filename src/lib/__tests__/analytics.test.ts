import { mockLapData } from '../../../components/__tests__/utils/test-utils'

// Analytics functions (extracted from LapAnalytics component for testing)
const analyzeBraking = (lapData: any[]) => {
    const brakeEvents = lapData.filter(point => (point.brake || 0) > 1)
    if (brakeEvents.length === 0) return null

    const brakeValues = brakeEvents.map(p => Math.min(100, Math.max(0, p.brake || 0)))
    const maxBrake = Math.max(...brakeValues) / 100
    const avgBrake = brakeValues.reduce((sum, val) => sum + val, 0) / brakeValues.length / 100
    const brakeConsistency = Math.max(0, 100 - (Math.abs(maxBrake - avgBrake) * 200))

    return {
        category: 'Braking Performance',
        score: Math.min(100, Math.max(0, brakeConsistency)),
        maxBrake,
        avgBrake,
        consistency: brakeConsistency
    }
}

const analyzeThrottle = (lapData: any[]) => {
    const throttleEvents = lapData.filter(point => (point.throttle || 0) > 1)
    if (throttleEvents.length === 0) return null

    const throttleValues = throttleEvents.map(p => Math.min(100, Math.max(0, p.throttle || 0)))
    const maxThrottle = Math.max(...throttleValues) / 100
    const avgThrottle = throttleValues.reduce((sum, val) => sum + val, 0) / throttleValues.length / 100

    let throttleVariations = 0
    for (let i = 1; i < lapData.length; i++) {
        const current = Math.min(100, Math.max(0, lapData[i].throttle || 0))
        const previous = Math.min(100, Math.max(0, lapData[i - 1].throttle || 0))
        throttleVariations += Math.abs(current - previous)
    }
    const smoothness = Math.max(0, 100 - (throttleVariations / lapData.length))

    return {
        category: 'Throttle Control',
        score: Math.min(100, Math.max(0, smoothness)),
        maxThrottle,
        avgThrottle,
        smoothness
    }
}

const analyzeSpeed = (lapData: any[]) => {
    const speeds = lapData.map(p => p.speed)
    const maxSpeed = Math.max(...speeds)
    const avgSpeed = speeds.reduce((sum, s) => sum + s, 0) / speeds.length

    const cornerSpeeds = speeds.filter(s => s < maxSpeed * 0.6)
    const speedConsistency = cornerSpeeds.length > 0 ?
        100 - (Math.max(...cornerSpeeds) - Math.min(...cornerSpeeds)) : 100

    return {
        category: 'Speed Management',
        score: Math.min(100, Math.max(0, speedConsistency)),
        maxSpeed,
        avgSpeed,
        consistency: speedConsistency
    }
}

describe('Analytics Functions', () => {
    describe('Braking Analysis', () => {
        it('should calculate brake consistency correctly', () => {
            const result = analyzeBraking(mockLapData)

            expect(result).toBeDefined()
            expect(result?.score).toBeGreaterThanOrEqual(0)
            expect(result?.score).toBeLessThanOrEqual(100)
            expect(result?.maxBrake).toBeGreaterThan(0)
            expect(result?.avgBrake).toBeGreaterThan(0)
        })

        it('should return null for data with no braking', () => {
            const noBrakeData = mockLapData.map(point => ({ ...point, brake: 0 }))
            const result = analyzeBraking(noBrakeData)

            expect(result).toBeNull()
        })

        it('should handle invalid brake values', () => {
            const invalidData = [
                { brake: -10, throttle: 50, speed: 50 },
                { brake: 150, throttle: 50, speed: 50 },
                { brake: null, throttle: 50, speed: 50 },
                { brake: undefined, throttle: 50, speed: 50 }
            ]

            const result = analyzeBraking(invalidData)
            expect(result?.score).toBeGreaterThanOrEqual(0)
            expect(result?.score).toBeLessThanOrEqual(100)
        })
    })

    describe('Throttle Analysis', () => {
        it('should calculate throttle smoothness correctly', () => {
            const result = analyzeThrottle(mockLapData)

            expect(result).toBeDefined()
            expect(result?.score).toBeGreaterThanOrEqual(0)
            expect(result?.score).toBeLessThanOrEqual(100)
            expect(result?.maxThrottle).toBeGreaterThan(0)
            expect(result?.avgThrottle).toBeGreaterThan(0)
        })

        it('should return null for data with no throttle', () => {
            const noThrottleData = mockLapData.map(point => ({ ...point, throttle: 0 }))
            const result = analyzeThrottle(noThrottleData)

            expect(result).toBeNull()
        })

        it('should prefer smoother throttle application', () => {
            const smoothData = [
                { throttle: 10, speed: 50 },
                { throttle: 20, speed: 55 },
                { throttle: 30, speed: 60 },
                { throttle: 40, speed: 65 },
                { throttle: 50, speed: 70 }
            ]

            const roughData = [
                { throttle: 10, speed: 50 },
                { throttle: 80, speed: 55 },
                { throttle: 20, speed: 60 },
                { throttle: 90, speed: 65 },
                { throttle: 30, speed: 70 }
            ]

            const smoothResult = analyzeThrottle(smoothData)
            const roughResult = analyzeThrottle(roughData)

            expect(smoothResult?.score).toBeGreaterThan(roughResult?.score || 0)
        })
    })

    describe('Speed Analysis', () => {
        it('should calculate speed consistency correctly', () => {
            const result = analyzeSpeed(mockLapData)

            expect(result).toBeDefined()
            expect(result?.score).toBeGreaterThanOrEqual(0)
            expect(result?.score).toBeLessThanOrEqual(100)
            expect(result?.maxSpeed).toBeGreaterThan(0)
            expect(result?.avgSpeed).toBeGreaterThan(0)
        })

        it('should identify corner speed consistency', () => {
            const consistentCornerData = [
                { speed: 100 }, // straight
                { speed: 45 },  // corner
                { speed: 45 },  // corner
                { speed: 45 },  // corner
                { speed: 100 }  // straight
            ]

            const inconsistentCornerData = [
                { speed: 100 }, // straight
                { speed: 20 },  // corner
                { speed: 50 },  // corner
                { speed: 30 },  // corner
                { speed: 100 }  // straight
            ]

            const consistentResult = analyzeSpeed(consistentCornerData)
            const inconsistentResult = analyzeSpeed(inconsistentCornerData)

            expect(consistentResult?.score).toBeGreaterThan(inconsistentResult?.score || 0)
        })
    })

    describe('Edge Cases and Error Handling', () => {
        it('should handle empty data arrays', () => {
            expect(analyzeBraking([])).toBeNull()
            expect(analyzeThrottle([])).toBeNull()

            // Speed analysis might handle empty arrays differently
            const speedResult = analyzeSpeed([])
            expect(speedResult?.score).toBeDefined()
        })

        it('should handle NaN and infinity values', () => {
            const problematicData = [
                { throttle: NaN, brake: Infinity, speed: -Infinity },
                { throttle: null, brake: undefined, speed: 'invalid' as any },
                { throttle: 50, brake: 25, speed: 60 } // One valid point
            ]

            const brakeResult = analyzeBraking(problematicData)
            const throttleResult = analyzeThrottle(problematicData)
            const speedResult = analyzeSpeed(problematicData)

            // Should handle gracefully and return valid scores
            if (brakeResult) {
                expect(isFinite(brakeResult.score)).toBe(true)
            }
            if (throttleResult) {
                expect(isFinite(throttleResult.score)).toBe(true)
            }
            if (speedResult) {
                expect(isFinite(speedResult.score)).toBe(true)
            }
        })

        it('should bound all scores between 0 and 100', () => {
            // Test with extreme data that might produce out-of-range scores
            const extremeData = Array(1000).fill(null).map((_, i) => ({
                throttle: i % 2 === 0 ? 0 : 100,
                brake: i % 3 === 0 ? 100 : 0,
                speed: Math.random() * 200
            }))

            const results = [
                analyzeBraking(extremeData),
                analyzeThrottle(extremeData),
                analyzeSpeed(extremeData)
            ].filter(Boolean)

            results.forEach(result => {
                expect(result!.score).toBeGreaterThanOrEqual(0)
                expect(result!.score).toBeLessThanOrEqual(100)
            })
        })
    })

    describe('Performance Benchmarks', () => {
        it('should process large datasets efficiently', () => {
            const largeDataset = Array(10000).fill(null).map((_, i) => ({
                throttle: 50 + Math.sin(i * 0.01) * 30,
                brake: i % 100 < 20 ? Math.random() * 100 : 0,
                speed: 60 + Math.cos(i * 0.02) * 40
            }))

            const startTime = performance.now()

            analyzeBraking(largeDataset)
            analyzeThrottle(largeDataset)
            analyzeSpeed(largeDataset)

            const endTime = performance.now()
            const processingTime = endTime - startTime

            // Should process 10k points in under 100ms
            expect(processingTime).toBeLessThan(100)
        })
    })
}) 