#!/bin/bash

echo "🚀 Starting StudyNest Development Environment"
echo "============================================"

# Function to kill existing processes
cleanup() {
    echo "🧹 Cleaning up existing processes..."
    pkill -f "node.*server.js" 2>/dev/null || true
    pkill -f "vite" 2>/dev/null || true
    sleep 2
}

# Function to check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "⚠️  Port $port is in use. Cleaning up..."
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
        sleep 1
    fi
}

# Cleanup existing processes
cleanup

# Check and clean ports
check_port 3001
check_port 5173
check_port 5175
check_port 5176

# Start backend
echo "🔧 Starting Backend Server..."
cd backend
if [ ! -f .env ]; then
    echo "📄 Copying environment file..."
    cp .env.local .env
fi

# Start backend in background
npm start &
BACKEND_PID=$!

# Wait a moment for backend to start
sleep 3

# Check if backend started successfully
if kill -0 $BACKEND_PID 2>/dev/null; then
    echo "✅ Backend server started successfully on port 3001"
else
    echo "❌ Backend server failed to start"
    exit 1
fi

# Start frontend
echo "🎨 Starting Frontend Server..."
cd ..
npm run dev &
FRONTEND_PID=$!

# Wait a moment for frontend to start
sleep 3

echo "🎉 Development environment is ready!"
echo "   Frontend: http://localhost:5175 (or next available port)"
echo "   Backend:  http://localhost:3001"
echo ""
echo "To stop all servers, run: ./stop-dev.sh"

# Keep script running and handle Ctrl+C
trap 'echo "🛑 Stopping servers..."; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0' INT

# Wait for both processes
wait
