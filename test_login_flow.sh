#!/bin/bash
# Test Login Flow End-to-End

echo "================================"
echo "Test Login Flow - NavinMed"
echo "================================"

BASE_URL="http://127.0.0.1:8000/api/v1"
EMAIL="test.doc@example.com"
PASSWORD="password123"

echo ""
echo "1️⃣  Testing Login Endpoint"
echo "POST $BASE_URL/auth/login"
echo "Body: { username: $EMAIL, password: $PASSWORD }"
echo ""

AUTH_RESPONSE=$(curl -s -X POST "$BASE_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

echo "Response:"
echo "$AUTH_RESPONSE" | jq .

# Extract token
TOKEN=$(echo "$AUTH_RESPONSE" | jq -r '.access_token // empty')

if [ -z "$TOKEN" ]; then
  echo "❌ Failed to get token"
  exit 1
fi

echo ""
echo "✅ Token received: ${TOKEN:0:30}..."

echo ""
echo "2️⃣  Testing /auth/me Endpoint"
echo "GET $BASE_URL/auth/me"
echo "Headers: Authorization: Bearer $TOKEN"
echo ""

USER_RESPONSE=$(curl -s -X GET "$BASE_URL/auth/me" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json")

echo "Response:"
echo "$USER_RESPONSE" | jq .

# Extract user info
USER_ID=$(echo "$USER_RESPONSE" | jq -r '.user_id // empty')
ROLE=$(echo "$USER_RESPONSE" | jq -r '.role // empty')

if [ -z "$USER_ID" ]; then
  echo "❌ Failed to get user info"
  exit 1
fi

echo ""
echo "✅ User info received:"
echo "   user_id: $USER_ID"
echo "   role: $ROLE"

echo ""
echo "3️⃣  Simulating Frontend localStorage"
echo ""
echo "localStorage.auth_token = '$TOKEN'"
echo ""
echo "localStorage.user = {
  user_id: '$USER_ID',
  id: '$USER_ID',  // normalized
  role: '$ROLE',
  email: '$EMAIL'
}"

echo ""
echo "================================"
echo "✅ Login Flow Complete!"
echo "================================"
echo ""
echo "Summary:"
echo "✅ Backend /auth/login working"
echo "✅ Backend /auth/me working"
echo "✅ JWT token received"
echo "✅ User info retrieved"
echo ""
echo "Next: Try login at http://localhost:3000/sign-in"
echo "Use: $EMAIL / $PASSWORD"
