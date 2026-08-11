# Architecture Diagram

```mermaid
flowchart LR
    Client[Client]
    APIGateway[API Gateway]
    NATS[NATS Broker / JetStream]
    UserService[User Service]
    NotificationService[Notification Service]

    Client -->|HTTP POST /users w/ x-api-key| APIGateway
    APIGateway -->|NATS request users.create| UserService
    UserService -->|JetStream publish user.created| NATS
    NATS -->|durable push subscription| NotificationService

    subgraph Broker
      NATS
    end

    classDef service fill:#eef,stroke:#333,stroke-width:1px;
    class APIGateway,UserService,NotificationService service;
```