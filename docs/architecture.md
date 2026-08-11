# Architecture

This system implements a secure event-driven microservices architecture using NATS and JetStream.

## Components

- **API Gateway**
  - Exposes HTTP endpoints to clients.
  - Authenticates incoming requests with an API key.
  - Sends create-user commands to the User Service through NATS request/reply.

- **User Service**
  - Receives create-user requests from the API Gateway.
  - Validates input and creates user payloads.
  - Publishes reliable `user.created` events to JetStream.

- **Notification Service**
  - Subscribes to `user.created` events with a durable JetStream consumer.
  - Processes notifications asynchronously and acknowledges messages.

## Message flow

```text
Client --> API Gateway --> NATS request: users.create
                --> User Service
                --> JetStream publish: user.created
                --> Notification Service
```

## Security and reliability

- NATS client authentication uses environment-provided `NATS_USER` and `NATS_PASSWORD`.
- API Gateway enforces `x-api-key` authorization.
- User-created events are published through JetStream for durable delivery.
- Notification Service uses an explicit durable consumer and message acknowledgements.

## Local setup

- `docker compose up --build`
- API Gateway: `http://localhost:8081`
- NATS monitoring: `http://localhost:8222`

## Notes

- Service credentials and API keys are kept in environment variables.
- The system is designed for asynchronous communication without REST or WebSockets between services.
