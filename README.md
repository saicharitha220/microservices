# Microservices Assignment

This repository implements a small event-driven microservices system with:
- `api-gateway`
- `user-service`
- `notification-service`
- `docs` for architecture and API documentation

The services communicate asynchronously through NATS and JetStream.

## Architecture

- `api-gateway` exposes HTTP endpoints and serves a browser test page.
- `user-service` validates requests, creates users, and publishes `user.created` events.
- `notification-service` consumes `user.created` events via a durable JetStream consumer.

See `docs/architecture.md` for a diagram and end-to-end service flow.

## Local setup

1. Install Docker.
2. Run `docker compose up --build`.
3. Open the browser at `http://localhost:8081`.
4. NATS monitoring is available at `http://localhost:8222`.

## Gateway test page

The gateway serves a browser-powered test page at `http://localhost:8081` that lets you:
- submit a create-user request through the API Gateway
- provide the required API key
- view recent `user.created` events in the browser

## Run the app

### API documentation
See `docs/api.md` for endpoint details, request/response examples, and curl commands.

### Create a user

Send a request to:

- `POST http://localhost:8081/users`

Required header:

- `x-api-key: supersecretapikey`

Example payload:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com"
}
```

### Event list

The gateway exposes:

- `GET /events` to read recent `user.created` events collected by the gateway

### Health

- `GET /health` returns service health

## Security

- `POST /users` is protected by an API key.
- NATS credentials are configured through environment variables.
- Service-to-service communication is asynchronous and brokered by NATS.

## Notes

- The test page provides browser-facing UI and live event feedback.
- In production, use secure environment management for API keys and NATS secrets.

See `docs/architecture.md` and `docs/api.md` for full details.
