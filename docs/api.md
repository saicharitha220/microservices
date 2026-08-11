# API Documentation

This API is exposed by the API Gateway.

## GET /
Returns the browser-facing test page for creating users and viewing recent events.

Response:
- `200 OK` - HTML page

## POST /users
Create a new user through the API Gateway.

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

Success response:

### 201 Created
```json
{
  "id": "...",
  "name": "Jane Doe",
  "email": "jane@example.com",
  "createdAt": "2026-08-11T12:34:56.789Z"
}
```

Error responses:

### 400 Bad Request
Returned when the request payload is invalid.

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
Returned when the `x-api-key` header is missing or invalid.

```json
{
  "error": "Unauthorized"
}
```

### 502 Bad Gateway
Returned when the User Service cannot be reached or does not reply successfully.

```json
{
  "error": "User service unavailable"
}
```

## GET /events
Returns the list of recent `user.created` events received by the API Gateway.

Response:
- `200 OK`

Body:
```json
[
  {
    "timestamp": "2026-08-11T12:34:56.789Z",
    "name": "Jane Doe",
    "email": "jane@example.com"
  }
]
```

## GET /health
Checks that the API Gateway is running.

Response:
- `200 OK`
- Body: `{ "status": "ok" }`

## NATS subjects used by the system

- `users.create` — request subject used by the API Gateway to send create-user commands.
- `user.created` — event subject published by the User Service and consumed by the Notification Service and API Gateway.

## Example curl commands

Create a user:

```bash
curl -X POST http://localhost:8081/users \
  -H 'Content-Type: application/json' \
  -H 'x-api-key: supersecretapikey' \
  -d '{"name":"Jane Doe","email":"jane@example.com"}'
```

Fetch recent gateway events:

```bash
curl http://localhost:8081/events
```

Health check:

```bash
curl http://localhost:8081/health
```
