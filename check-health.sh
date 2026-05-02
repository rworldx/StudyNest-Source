#!/bin/bash

echo "🔍 StudyNest Health Check"
echo "========================"

# Check backend
echo "🔧 Checking Backend (port 3001)..."
if curl -s -f http://localhost:3001/health > /dev/null; then
    echo "✅ Backend is healthy"
    # Show brief health info
    curl -s http://localhost:3001/health | jq -r '.message, ("MongoDB: " + (.services.mongodb | tostring)), ("Redis: " + (.services.redis | tostring))' 2>/dev/null || echo "Backend running (jq not available for details)"
else
    echo "❌ Backend is not responding"
    echo "   Try: npm run stop:dev && npm run start:dev"
fi

echo ""

# Check frontend
echo "🎨 Checking Frontend..."
FRONTEND_PORT=$(lsof -ti:5175,5176,5177,5178 2>/dev/null | head -1)
if [ ! -z "$FRONTEND_PORT" ]; then
    ACTUAL_PORT=$(lsof -i :$FRONTEND_PORT -sTCP:LISTEN | grep -o ':\d\+' | head -1 | cut -d: -f2)
    echo "✅ Frontend is running on port $ACTUAL_PORT"
    echo "   URL: http://localhost:$ACTUAL_PORT"
else
    echo "❌ Frontend is not running"
    echo "   Try: npm run dev"
fi

echo ""

# Check processes
echo "🔍 Running processes:"
ps aux | grep -E "(node.*server\.js|vite)" | grep -v grep | awk '{print $2, $11, $12, $13}' || echo "No StudyNest processes found"

echo ""
echo "🎯 Quick fixes:"
echo "   Full restart: npm run stop:dev && npm run start:dev"
echo "   Backend only: cd backend && npm start"
echo "   Frontend only: npm run dev"
