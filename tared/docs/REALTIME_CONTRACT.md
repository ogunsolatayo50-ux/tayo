# Tared Realtime Contract

Transport: Socket.IO

Authentication:
- Client connects with a valid session token.
- Server binds socket to `userId`, `deviceId`, and session.
- Unauthorized sockets are disconnected.
- Room joins require server-side authorization.

## Naming Rules

- Client-to-server events use `client:*`.
- Server-to-client events use `server:*`.
- Payload IDs are opaque strings.
- Payloads mirror API contract shapes.

## Connection Events

Client emits `client:hello` after connect:
```json
{
  "deviceId": "dev_1",
  "clientVersion": "ios-alpha"
}
```

Server emits `server:ready`:
```json
{
  "userId": "usr_1",
  "deviceId": "dev_1",
  "connectedAt": "2026-05-11T00:00:00.000Z"
}
```

Server emits `server:error` for recoverable realtime errors:
```json
{
  "code": "ROOM_FORBIDDEN",
  "message": "Not a conversation participant",
  "requestId": "rt_1"
}
```

## Conversation Rooms

`client:conversation.join`
```json
{ "conversationId": "con_1" }
```

Server authorizes participant membership, then joins room `conversation:con_1`.

`client:conversation.leave`
```json
{ "conversationId": "con_1" }
```

## Messages

Server emits `server:message.created`:
```json
{
  "conversationId": "con_1",
  "message": {
    "id": "msg_1",
    "kind": "text",
    "senderUserId": "usr_1",
    "body": { "text": "hello" },
    "attachment": null,
    "createdAt": "2026-05-11T00:00:00.000Z",
    "reactions": []
  }
}
```

Server emits `server:message.reaction_added`:
```json
{
  "conversationId": "con_1",
  "messageId": "msg_1",
  "reaction": {
    "id": "rxn_1",
    "emoji": "heart",
    "userId": "usr_2",
    "createdAt": "2026-05-11T00:00:00.000Z"
  }
}
```

Server emits `server:message.reaction_removed`:
```json
{
  "conversationId": "con_1",
  "messageId": "msg_1",
  "reactionId": "rxn_1",
  "userId": "usr_2"
}
```

Optional alpha typing events:
- `client:typing.start`
- `client:typing.stop`
- `server:typing.updated`

Typing events are not required for Day 4 acceptance.

## Stories

Server emits `server:story.created`:
```json
{
  "story": {
    "id": "story_1",
    "userId": "usr_1",
    "mediaId": "med_1",
    "createdAt": "2026-05-11T00:00:00.000Z",
    "expiresAt": "2026-05-12T00:00:00.000Z"
  }
}
```

Server emits `server:story.deleted`:
```json
{
  "storyId": "story_1",
  "userId": "usr_1"
}
```

Story feed API remains source of truth for expiry filtering.

## Calls and WebRTC Signaling

Call authorization:
- Only direct conversation participants can create or receive a call.
- Only caller and callee can join call signaling.
- Signaling is rejected when call state is `rejected`, `ended`, `expired`, or unknown.
- `callId` must match an active call session and participant pair.
- Old call IDs cannot be replayed after terminal state or expiry.

Server emits `server:call.ringing` to callee:
```json
{
  "call": {
    "id": "call_1",
    "conversationId": "con_1",
    "callerUserId": "usr_1",
    "calleeUserId": "usr_2",
    "state": "ringing",
    "mediaMode": "video",
    "expiresAt": "2026-05-11T00:01:00.000Z"
  }
}
```

Client emits `client:call.accept`:
```json
{ "callId": "call_1" }
```

Server emits `server:call.accepted`:
```json
{
  "callId": "call_1",
  "acceptedByUserId": "usr_2",
  "state": "accepted"
}
```

Client emits `client:call.reject`:
```json
{ "callId": "call_1", "reason": "declined" }
```

Server emits `server:call.rejected`:
```json
{
  "callId": "call_1",
  "rejectedByUserId": "usr_2",
  "reason": "declined"
}
```

Client emits `client:call.end`:
```json
{ "callId": "call_1", "reason": "ended" }
```

Server emits `server:call.ended`:
```json
{
  "callId": "call_1",
  "endedByUserId": "usr_1",
  "reason": "ended"
}
```

WebRTC offer:
```json
{
  "callId": "call_1",
  "sdp": "v=0...",
  "type": "offer"
}
```

Events:
- `client:call.offer`
- `server:call.offer`
- `client:call.answer`
- `server:call.answer`
- `client:call.ice_candidate`
- `server:call.ice_candidate`

ICE candidate payload:
```json
{
  "callId": "call_1",
  "candidate": {
    "candidate": "candidate:...",
    "sdpMid": "0",
    "sdpMLineIndex": 0
  }
}
```

Call control events:
- `client:call.media_state`
- `server:call.media_state`

Payload:
```json
{
  "callId": "call_1",
  "userId": "usr_1",
  "audioMuted": false,
  "cameraEnabled": true
}
```

## Timeout Handling

- Ringing calls expire after 60 seconds unless accepted.
- Accepted calls may remain active until ended or stale heartbeat timeout.
- Server job marks stale calls `expired`.
- Any terminal state prevents future signaling.

