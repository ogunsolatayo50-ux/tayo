# Tared API Contract

Base path: `/v2`

Format:
- JSON request/response unless uploading media.
- Authenticated endpoints use `Authorization: Bearer <sessionToken>`.
- IDs are opaque strings.
- Timestamps are ISO 8601 UTC strings.
- Errors use the standard error shape below.

## Standard Error

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required",
    "requestId": "req_123"
  }
}
```

## Health

`GET /health`

Returns:
```json
{
  "status": "ok",
  "version": "tared-alpha",
  "time": "2026-05-11T00:00:00.000Z"
}
```

## Auth

`POST /auth/signup`

Request:
```json
{
  "email": "tester@example.com",
  "password": "strong-password",
  "displayName": "Ari",
  "device": {
    "platform": "ios",
    "deviceName": "Ari iPhone",
    "pushToken": null
  }
}
```

Returns:
```json
{
  "user": { "id": "usr_1", "email": "tester@example.com", "displayName": "Ari" },
  "session": { "token": "session_token", "expiresAt": "2026-05-18T00:00:00.000Z" },
  "device": { "id": "dev_1", "platform": "ios" }
}
```

`POST /auth/login`

Same response as signup. Device may be created or updated.

`POST /auth/logout`

Revokes the current session.

`GET /me`

Returns current user, profile, settings, frame, and registered device summary.

## Users and Devices

`GET /users/search?query=ari`

Returns alpha-safe user search results for direct chat creation.

`POST /devices`

Registers or rotates a device record for the authenticated user.

`GET /devices/me`

Lists the authenticated user's devices.

## E2EE Key Foundation

`PUT /keys/device-bundle`

Publishes or rotates the current device key bundle.

Request:
```json
{
  "deviceId": "dev_1",
  "identityKeyPublic": "base64",
  "signedPrekey": {
    "keyId": 1,
    "publicKey": "base64",
    "signature": "base64"
  },
  "oneTimePrekeys": [
    { "keyId": 1001, "publicKey": "base64" }
  ]
}
```

`GET /keys/users/{userId}/prekey-bundle`

Returns a prekey bundle for starting an encrypted session later. Day-4 alpha stores and serves bundles but does not claim full Signal-grade E2EE.

## Conversations

`POST /conversations/direct`

Creates or returns a direct conversation.

Request:
```json
{ "participantUserId": "usr_2" }
```

Returns:
```json
{
  "conversation": {
    "id": "con_1",
    "type": "direct",
    "participants": [
      { "userId": "usr_1", "displayName": "Ari" },
      { "userId": "usr_2", "displayName": "Sam" }
    ],
    "createdAt": "2026-05-11T00:00:00.000Z"
  }
}
```

`GET /conversations`

Returns chat list with last message envelope summary.

`GET /conversations/{conversationId}`

Returns conversation details if authenticated user is a participant.

## Messages

`GET /conversations/{conversationId}/messages?before=&limit=50`

Lists message envelopes.

`POST /conversations/{conversationId}/messages`

Creates a message envelope.

Text request:
```json
{
  "clientMessageId": "uuid",
  "kind": "text",
  "body": {
    "text": "hello"
  },
  "encryption": {
    "mode": "alpha_plaintext",
    "version": 0
  }
}
```

Attachment request:
```json
{
  "clientMessageId": "uuid",
  "kind": "voice",
  "attachmentId": "med_1",
  "encryption": {
    "mode": "alpha_plaintext",
    "version": 0
  }
}
```

Returns a message envelope:
```json
{
  "message": {
    "id": "msg_1",
    "conversationId": "con_1",
    "senderUserId": "usr_1",
    "clientMessageId": "uuid",
    "kind": "text",
    "body": { "text": "hello" },
    "attachment": null,
    "createdAt": "2026-05-11T00:00:00.000Z",
    "reactions": []
  }
}
```

`POST /messages/{messageId}/reactions`

Request:
```json
{ "emoji": "heart" }
```

Uses a curated emoji key set, not arbitrary reaction spam.

`DELETE /messages/{messageId}/reactions/{reactionId}`

Removes the authenticated user's reaction.

## Media

`POST /media/uploads`

Creates an upload intent for `voice`, `gif`, `story_image`, or `avatar`.

Request:
```json
{
  "kind": "voice",
  "fileName": "voice.m4a",
  "mimeType": "audio/mp4",
  "byteSize": 240000,
  "conversationId": "con_1",
  "durationMs": 12000
}
```

Returns an upload URL or direct upload instructions depending on storage provider.

`POST /media/uploads/{uploadId}/complete`

Server validates the uploaded object before it becomes sendable.

GIF validation must check:
- MIME.
- Extension.
- GIF87a/GIF89a header.
- Size limit.

`GET /media/{mediaId}`

Returns authenticated playback/view access only if the user is allowed to access the media scope.

## Stories

`POST /stories`

Creates an image story using a completed `story_image` media object.

`GET /stories/feed`

Returns active stories from reachable alpha users, filtering out expired stories older than 24 hours.

`DELETE /stories/{storyId}`

Deletes a story owned by the authenticated user.

## Profile, Settings, and Frames

`PATCH /profile`

Updates display name, avatar media, theme preference, and basic settings.

`GET /frames`

Returns alpha frame options.

`PUT /profile/frame`

Sets current frame option.

## Calls

`POST /calls`

Creates a 1:1 call session for a direct conversation.

Request:
```json
{
  "conversationId": "con_1",
  "mediaMode": "video"
}
```

Returns:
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
  },
  "iceServers": [
    { "urls": ["stun:stun.l.google.com:19302"] }
  ]
}
```

`POST /calls/{callId}/accept`

Accepts a ringing call if the user is the callee.

`POST /calls/{callId}/reject`

Rejects a ringing call if the user is the callee.

`POST /calls/{callId}/end`

Ends a call if the user is a participant.

`GET /calls/{callId}`

Returns call session state if the user is a participant.

## Authorization Rules

- Conversation APIs require participant membership.
- Media APIs require ownership or conversation/story authorization.
- Message reaction APIs require conversation membership.
- Story delete requires owner.
- Call APIs require direct conversation membership.
- Only caller or callee can send signaling for a call.
- Expired, rejected, ended, or unknown call IDs reject signaling and mutation.

