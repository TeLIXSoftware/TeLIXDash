#!/bin/bash

echo "🧪 Setting up testing environment for iRacing Dashboard..."

# Install testing dependencies
echo "📦 Installing testing dependencies..."
npm install --save-dev \
  jest@^29.7.0 \
  @types/jest@^29.5.8 \
  @testing-library/react@^14.1.2 \
  @testing-library/jest-dom@^6.1.5 \
  @testing-library/user-event@^14.5.1 \
  jest-environment-jsdom@^29.7.0

# Install additional testing utilities
echo "📦 Installing additional testing utilities..."
npm install --save-dev \
  msw@^2.0.0 \
  msw-trpc@^1.0.0 \
  better-npm-audit@^3.7.3

echo "✅ Testing dependencies installed!"

# Initialize database for tests
echo "🗄️ Initializing test database..."
npm run db:init

echo "🧪 Running initial test to verify setup..."
npm test -- --passWithNoTests

echo "✅ Testing environment setup complete!"
echo ""
echo "📋 Available test commands:"
echo "  npm test           - Run tests once"
echo "  npm run test:watch - Run tests in watch mode"
echo "  npm run test:coverage - Run tests with coverage"
echo "  npm run test:ci    - Run tests for CI/CD"
echo ""
echo "🚀 Happy testing!"