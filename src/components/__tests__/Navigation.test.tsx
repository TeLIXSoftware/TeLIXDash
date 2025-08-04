import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import Navigation from '../Navigation'

// Mock useSession
const mockUseSession = jest.fn()
const mockSignOut = jest.fn()

jest.mock('@/lib/auth-client', () => ({
    useSession: () => mockUseSession(),
    signOut: mockSignOut
}))

describe('Navigation Component', () => {
    const mockProps = {
        currentView: 'dashboard' as const,
        onViewChange: jest.fn()
    }

    beforeEach(() => {
        jest.clearAllMocks()
        mockUseSession.mockReturnValue({
            data: {
                user: {
                    id: 'user-123',
                    name: 'Test User',
                    email: 'test@example.com'
                }
            }
        })
    })

    it('renders navigation items', () => {
        render(<Navigation {...mockProps} />)

        expect(screen.getByText('Dashboard')).toBeInTheDocument()
        expect(screen.getByText('Sessions')).toBeInTheDocument()
        expect(screen.getByText('Analytics')).toBeInTheDocument()
        expect(screen.getByText('Upload')).toBeInTheDocument()
    })

    it('shows active state for current view', () => {
        render(<Navigation {...mockProps} currentView="analytics" />)

        const analyticsButton = screen.getByText('Analytics').closest('button')
        expect(analyticsButton).toHaveClass('bg-blue-600')
    })

    it('calls onViewChange when navigation item is clicked', () => {
        render(<Navigation {...mockProps} />)

        const sessionsButton = screen.getByText('Sessions')
        fireEvent.click(sessionsButton)

        expect(mockProps.onViewChange).toHaveBeenCalledWith('sessions')
    })

    it('displays user information when logged in', () => {
        render(<Navigation {...mockProps} />)

        expect(screen.getByText('Test User')).toBeInTheDocument()
    })

    it('calls signOut when logout button is clicked', () => {
        render(<Navigation {...mockProps} />)

        const logoutButton = screen.getByText('Logout')
        fireEvent.click(logoutButton)

        expect(mockSignOut).toHaveBeenCalled()
    })

    it('handles user without name', () => {
        mockUseSession.mockReturnValue({
            data: {
                user: {
                    id: 'user-123',
                    email: 'test@example.com'
                }
            }
        })

        render(<Navigation {...mockProps} />)

        expect(screen.getByText('test@example.com')).toBeInTheDocument()
    })

    it('renders tool items in sidebar', () => {
        render(<Navigation {...mockProps} />)

        expect(screen.getByText('API Access')).toBeInTheDocument()
        expect(screen.getByText('Settings')).toBeInTheDocument()
    })

    it('applies hover effects and animations', () => {
        render(<Navigation {...mockProps} />)

        const navigationContainer = screen.getByText('Dashboard').closest('div')?.parentElement
        expect(navigationContainer).toHaveClass('animate-slide-left')
    })

    it('handles view changes for tool items', () => {
        render(<Navigation {...mockProps} />)

        const settingsButton = screen.getByText('Settings')
        fireEvent.click(settingsButton)

        expect(mockProps.onViewChange).toHaveBeenCalledWith('settings')
    })
}) 