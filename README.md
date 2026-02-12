# Chat App

Simple chat app with Spring Boot, WebSocket/STOMP, and H2. Users can join groups and exchange messages in real time.

## Features
- Real-time messaging with WebSocket/STOMP
- User management
- Group creation and membership
- Message history stored in H2 (in-memory)
- Built-in frontend in `src/main/resources/static`
- Only the group owner can add members

## Run

```powershell
./mvnw spring-boot:run
```

Open `http://localhost:8080` for the web UI.

## REST API (examples)

Create a user:

```powershell
curl -X POST http://localhost:8080/api/users -H "Content-Type: application/json" -d "{\"username\":\"alice\"}"
```

Create a group (owner is required):

```powershell
curl -X POST http://localhost:8080/api/groups -H "Content-Type: application/json" -d "{\"name\":\"General\",\"ownerUserId\":1}"
```

Add a member (only the owner can do this):

```powershell
curl -X POST http://localhost:8080/api/groups/1/members -H "Content-Type: application/json" -d "{\"userId\":2,\"requesterUserId\":1}"
```

List messages (member access only):

```powershell
curl http://localhost:8080/api/groups/1/messages?userId=1&limit=50
```

## WebSocket

- Connect endpoint: `/ws`
- Send messages: `/app/groups/{groupId}/send`
- Subscribe to: `/topic/groups/{groupId}`

Payload example:

```json
{
  "senderUsername": "alice",
  "content": "Hello everyone"
}
```
