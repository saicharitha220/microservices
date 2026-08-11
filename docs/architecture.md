# Architecture

This system implements a secure event-driven microservices architecture using NATS and JetStream.

## Components

- **API Gateway**
  - Exposes HTTP endpoints to browser clients and API consumers.
  - Enforces API key authorization via `x-api-key`.
  - Submits create-user commands to NATS on `users.create` and waits for a reply.
  - Subscribes to the `user.created` event stream and exposes recent events at `GET /events`.

- **User Service**
  - Consumes request messages from `users.create`.
  - Validates incoming payloads with `zod`.
  - Generates a user object with `id` and `createdAt`.
  - Publishes a durable event to `user.created` through JetStream.
  - Replies to the API Gateway with the created user payload.

- **Notification Service**
  - Subscribes to `user.created` events using a durable JetStream consumer named `notification-service`.
  - Processes notifications asynchronously and acknowledges each message explicitly.

- **NATS + JetStream**
  - Routes command requests and event messages.
  - Stores `user.created` events in the `USER_EVENTS` stream.
  - Provides durable delivery and replay support for the notification service.

## Deployment topology

```mermaid
flowchart LR
  Client[Client / Browser]
  API[API Gateway\nHTTP 8081]
  NATS[NATS + JetStream\n4222 / 8222]
  UserService[User Service]
  Notification[Notification Service]
  Monitor[NATS Monitor\n8222]

  Client -->|POST /users| API
  Client -->|GET /| API
  Client -->|GET /events| API
  API -->|users.create request/reply| NATS
  NATS -->|users.create| UserService
  UserService -->|publish user.created| NATS
  NATS -->|user.created| Notification
  API -->|subscribe user.created| NATS
  Monitor --> NATS
```

## Message flow

1. Client sends `POST /users` to the API Gateway.
2. API Gateway validates the request and forwards it to NATS on subject `users.create`.
3. User Service receives the request, validates the payload, creates the user, and publishes `user.created`.
4. User Service replies to the API Gateway with the created user data.
5. API Gateway returns the created user to the client.
6. The API Gateway and Notification Service both receive the `user.created` event from JetStream.
7. Notification Service processes the event asynchronously and acknowledges it.

## NATS / JetStream details

- Stream name: `USER_EVENTS`
- Event subject: `user.created`
- Request subject: `users.create`
- Notification consumer: durable `notification-service`
- API Gateway also subscribes to `user.created` for browser event display.

## Security

- `x-api-key` is mandatory for `POST /users`.
- NATS credentials are sourced from environment variables: `NATS_USER`, `NATS_PASSWORD`, and `NATS_URL`.
- The gateway prevents unauthenticated access before message dispatch.

## Local setup

- Start the stack with `docker compose up --build`.
- Access the API Gateway at `http://localhost:8081`.
- Access NATS monitoring at `http://localhost:8222`.

## Notes

- The services communicate asynchronously through NATS rather than direct HTTP calls.
- The gateway provides a simple browser UI and a recent-events feed for live observation.
