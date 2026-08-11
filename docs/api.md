# API Documentation

## POST /users
Create a new user through the API Gateway and dispatch a secure event to the User Service.

Headers:
- `Content-Type: application/json`
- `x-api-key: <API_KEY>`

Request body:
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com"
}
```

Response examples:

### 201 Created
```json
{
  "id": "...",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "createdAt": "2026-08-11T12:34:56.789Z"
}
```

### 400 Bad Request
```json
{
  "error": [
    {
      "path": ["email"],
      "message": "Invalid email",
      "validation": "email"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "error": "Unauthorized"
}
```

### 502 Bad Gateway
```json
{
  "error": "User service unavailable"
}
```

---

## GET /health
Checks that the API Gateway is running.

Response:
- `200 OK` - `{ "status": "ok" }`
