#!/bin/bash

echo "🛑 Stopping StudyNest Development Environment"
echo "============================================="

# Kill backend processes
echo "🔧 Stopping backend servers..."
pkill -f "node.*server.js" 2>/dev/null || true

# Kill frontend processes  
echo "🎨 Stopping frontend servers..."
pkill -f "vite" 2>/dev/null || true

# Kill any remaining node processes related to our project
pkill -f "StudyNest" 2>/dev/null || true

# Clean up specific ports
for port in 3001 3002 5173 5175 5176 5177 5178; do
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "🧹 Cleaning up port $port..."
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
    fi
done

sleep 2

echo "✅ All development servers stopped"
