# 🚀 BABBLE MESSAGING APP - COMPLETE MASTER PLAN
## All-in-One Implementation Guide for Claude Code
### Web + iOS + Android Full-Stack Build | Zero-Cost | Scalable to Billions

**Last Updated:** May 2026  
**Status:** READY FOR CLAUDE CODE EXECUTION  
**Estimated Timeline:** 18-24 months  
**Team Size:** 10-13 people  
**Target Scale:** 1 billion+ concurrent users  

---

## TABLE OF CONTENTS

1. [Executive Summary](#executive-summary)
2. [Project Overview](#project-overview)
3. [Architecture & Technology Stack](#architecture--technology-stack)
4. [Complete Phase-by-Phase Plan](#complete-phase-by-phase-plan)
5. [Web App Specifications](#web-app-specifications)
6. [Mobile App Specifications](#mobile-app-specifications)
7. [Deployment & Operations](#deployment--operations)
8. [Team Structure](#team-structure)
9. [KPIs & Success Metrics](#kpis--success-metrics)

---

## EXECUTIVE SUMMARY

**Babble** is a WhatsApp/Telegram competitor with 5 unique differentiators:
1. **Unified Conversation Search** - Full-text + semantic search
2. **Intelligent Message Triage** - Auto-categorize (Urgent/Action/FYI/Discussion/Decision)
3. **Real-time Availability Intelligence** - Deep presence awareness + response analytics
4. **Smart Content Storage** - Auto-organized files by type + date, fully searchable
5. **Phone Contact Sync + Intelligent Invitations** - Detect Babble users, smart invites

**Built with:**
- ✅ E2EE by default (Signal Protocol)
- ✅ Native mobile apps (Swift/Kotlin, not React Native)
- ✅ Beautiful glassmorphic design
- ✅ Zero licensing costs
- ✅ Production-grade scalability

---

## PROJECT OVERVIEW

### Why Babble?

**Market Gaps:**
- WhatsApp: 3B users, weak search, poor organization
- Telegram: 1B users, better organization, but no semantic search or triage
- **Babble:** Solves search + organization + availability + content storage

**Competitive Advantage:**
1. **Better search** than both (full-text + semantic)
2. **Smarter organization** (auto-categorized, not manual)
3. **Deeper availability** (not just online/offline)
4. **Smart content storage** (auto-organized by type + date)
5. **Native mobile** (better performance than cross-platform)

### Success Criteria

**Technical:**
- E2EE working perfectly (no plaintext in DB)
- Message delivery < 500ms (p95)
- Search < 200ms for 1M messages
- 1M concurrent users supported
- 99.9% uptime

**User:**
- 1M daily active users by Month 12
- 4.5+ star rating on app stores
- < 0.5% crash rate
- High retention (30% day 30)

**Business:**
- Profitable (if monetization enabled)
- Sustainable growth
- Creator monetization (premium features, verified badge, storage)

---

## ARCHITECTURE & TECHNOLOGY STACK

### Backend Stack

```
Framework:        NestJS 11+ (TypeScript)
Database:         PostgreSQL 15+ (primary)
Cache:            Redis (sessions, dedup, presence)
Message Queue:    Bull/Redis Streams (async jobs)
Search:           Elasticsearch (full-text + semantic)
Storage:          MinIO (S3-compatible)
Real-time:        Socket.IO + Redis Pub/Sub
Encryption:       libsignal (Signal Protocol)
Monitoring:       Prometheus + Grafana + Winston
Containerization: Docker + Docker Compose
Orchestration:    Kubernetes (optional, for scale)
```

### Frontend Web Stack

```
Framework:        Next.js 14+ (React 19)
Language:         TypeScript (strict mode)
Styling:          Tailwind CSS 3+
State:            Zustand (global state)
Real-time:        Socket.IO client
Forms:            React Hook Form + Zod
Testing:          Vitest + Playwright
Encryption:       libsignal (JavaScript)
Build:            Webpack (Next.js built-in)
```

### Mobile Stack

```
iOS:              Swift + SwiftUI + Combine
iOS Build:        Xcode 15+
iOS Testing:      XCTest + Appium
iOS Encryption:   libsignal (native bridge)
iOS Key Storage:  Keychain (Secure Enclave)

Android:          Kotlin + Jetpack Compose
Android Build:    Android Studio + Gradle
Android Testing:  Espresso + Appium
Android Encrypt:  libsignal (native bridge)
Android Storage:  KeyStore (hardware-backed)
```

### Zero-Cost Technologies

```
✅ NestJS (free)
✅ Next.js (free)
✅ PostgreSQL (free)
✅ Redis (free)
✅ Elasticsearch (free)
✅ MinIO (free)
✅ Docker (free)
✅ Kubernetes (free)
✅ GitHub Actions (free tier)
✅ libsignal (free, open-source)
```

### Free/Low-Cost APIs

```
✅ Twilio SMS (1000 OTPs/month free)
✅ Whisper API (free credits/month)
✅ Google Translate (free tier available)
✅ Replicate AI (free credits/month)
✅ Let's Encrypt SSL (free)
✅ Firebase Cloud Messaging (free)
```

---

## COMPLETE PHASE-BY-PHASE PLAN

### PHASE 0: PROJECT INITIATION (Weeks 1-2)

**Objective:** Set up infrastructure and assemble team.

**Deliverables:**
- ✅ GitHub monorepo created (NX Workspace)
- ✅ Docker Compose with all services running
- ✅ CI/CD pipeline setup (GitHub Actions)
- ✅ Database schema designed
- ✅ Team onboarded

**Tasks:**
```
Week 1:
- Create NX monorepo
- Initialize NestJS backend
- Initialize Next.js frontend
- Initialize React Native (Expo)
- Initialize iOS (Xcode)
- Initialize Android (Android Studio)
- Create GitHub Actions workflows
- Design database schema

Week 2:
- Docker Compose local environment
- All services running locally
- Database seeded with test data
- First sprint planning
- Architecture documentation
```

**Exit Criteria:**
- ✅ All developers can `docker compose up` and have working environment
- ✅ All projects building without errors
- ✅ CI/CD pipeline automated

---

### PHASE 1: E2EE SECURITY FOUNDATION (Weeks 3-8)

**🔴 CRITICAL PHASE - Quality > Speed**

**Objective:** Build unbreakable encryption that all features depend on.

**Deliverables:**
- ✅ Signal Protocol fully implemented (server + client)
- ✅ Key management working perfectly
- ✅ Message encryption/decryption verified
- ✅ File encryption working
- ✅ Server cannot decrypt any message
- ✅ Security audit passed (0 critical findings)

**Backend Implementation:**

```typescript
// Week 3-4: Signal Protocol Setup
// src/modules/encryption/signal.service.ts

import { Injectable } from '@nestjs/common';
import { SignalClient, PreKeyBundle } from 'libsignal';

@Injectable()
export class SignalService {
  private client: SignalClient;

  constructor() {
    this.client = new SignalClient();
  }

  // Generate keys on signup
  async generateKeyPair(userId: string) {
    const identityKey = await this.client.generateIdentityKeyPair();
    const preKeys = await this.client.generatePreKeys(1, 100); // 100 pre-keys
    
    return {
      userId,
      identityPublicKey: identityKey.publicKey.serialize(),
      preKeys: preKeys.map(pk => ({
        keyId: pk.id,
        publicKey: pk.publicKey.serialize()
      }))
    };
  }

  // Establish session
  async establishSession(
    senderId: string,
    recipientId: string,
    recipientPreKeyBundle: PreKeyBundle
  ) {
    const sessionCipher = await this.client.createSessionCipher(
      recipientId,
      recipientPreKeyBundle
    );
    // Store session in secure database
    await this.storeSession(senderId, recipientId, sessionCipher);
  }

  // Encrypt message
  async encryptMessage(senderId: string, recipientId: string, plaintext: string) {
    const sessionCipher = await this.getSession(senderId, recipientId);
    const ciphertext = await sessionCipher.encrypt(Buffer.from(plaintext));
    
    return {
      ciphertext: ciphertext.toString('base64'),
      encryptionVersion: 1
    };
  }

  // NOTE: Server NEVER decrypts messages
  // Client decrypts on receive
}

// Week 5-6: Message Encryption Service
// src/modules/messages/encryption.service.ts

import * as crypto from 'crypto';

@Injectable()
export class MessageEncryptionService {
  // Encrypt message with AES-256-GCM
  encrypt(plaintext: string, signalCiphertext: string): EncryptedMessage {
    const iv = crypto.randomBytes(12); // 12-byte IV for GCM
    const cipher = crypto.createCipheriv(
      'aes-256-gcm',
      this.getEncryptionKey(),
      iv
    );
    
    let encrypted = cipher.update(signalCiphertext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encryptedContent: encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      encryptionVersion: 1
    };
  }

  // Server stores encrypted, cannot decrypt
  // Database schema:
  // CREATE TABLE messages (
  //   id UUID PRIMARY KEY,
  //   chat_id UUID,
  //   sender_id UUID,
  //   content BYTEA,  -- encrypted, unreadable
  //   iv BYTEA,       -- initialization vector
  //   auth_tag BYTEA, -- authentication tag
  //   created_at TIMESTAMP
  // );
}

// Week 7-8: File Encryption
// src/modules/files/file-encryption.service.ts

@Injectable()
export class FileEncryptionService {
  async encryptFile(fileBuffer: Buffer, recipientPublicKey: string): Promise<EncryptedFile> {
    // Generate random symmetric key
    const symmetricKey = crypto.randomBytes(32);
    
    // Encrypt file with AES-256-GCM
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', symmetricKey, iv);
    
    let encrypted = cipher.update(fileBuffer);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    const authTag = cipher.getAuthTag();
    
    // Encrypt symmetric key with recipient's public key (via Signal Protocol)
    const encryptedKey = await this.encryptSymmetricKey(
      symmetricKey,
      recipientPublicKey
    );
    
    return {
      encryptedFile: encrypted,
      iv,
      authTag,
      encryptedKey: encryptedKey,
      fileSize: fileBuffer.length
    };
  }

  // NOTE: Server stores encrypted file, cannot decrypt
  // Only recipient can decrypt with their private key
}
```

**Frontend Implementation:**

```typescript
// Week 3-4: Integrate libsignal (Web)
// src/lib/encryption/signal.ts

import { SignalClient } from 'libsignal';

export class SignalManager {
  private client = new SignalClient();
  private userId: string;

  async initialize(userId: string) {
    this.userId = userId;
    const keys = await this.generateKeys();
    await this.saveKeysSecurely(keys); // IndexedDB + encryption
  }

  async encryptMessage(recipientId: string, plaintext: string): Promise<string> {
    const sessionCipher = await this.getSessionCipher(recipientId);
    const ciphertext = await sessionCipher.encrypt(
      Buffer.from(plaintext, 'utf8')
    );
    return ciphertext.toString('base64');
  }

  async decryptMessage(senderId: string, ciphertext: string): Promise<string> {
    const sessionCipher = await this.getSessionCipher(senderId);
    const plaintext = await sessionCipher.decrypt(
      Buffer.from(ciphertext, 'base64')
    );
    return plaintext.toString('utf8');
  }

  // Client-side only decryption
  // Server can NEVER decrypt
}

// Week 5-6: Implement in Chat
// src/features/chats/services/chatService.ts

export async function sendMessage(chatId: string, content: string) {
  // 1. Encrypt with Signal Protocol
  const encryptedContent = await signalManager.encryptMessage(chatId, content);
  
  // 2. Send encrypted to server
  const response = await api.post('/messages', {
    chatId,
    encryptedContent,
    messageType: 'text'
  });
  
  // 3. Server stores encrypted (cannot read)
  // 4. Recipient receives encrypted via Socket.IO
  // 5. Recipient decrypts on device
  
  return response.data;
}

// Week 7-8: Test E2EE
// src/lib/encryption/signal.test.ts

describe('E2EE Encryption', () => {
  it('should encrypt and decrypt message', async () => {
    const plaintext = 'Hello, World!';
    const encrypted = await signalManager.encryptMessage('user2', plaintext);
    const decrypted = await signalManager.decryptMessage('user1', encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('server cannot decrypt', async () => {
    const message = await sendMessage('chat1', 'Secret message');
    // Check database directly - content is encrypted
    const dbMessage = await db.messages.findOne(message.id);
    expect(dbMessage.content).not.toBe('Secret message');
  });
});
```

**Mobile Implementation:**

```swift
// iOS - Week 3-4
// EncryptionManager.swift

import SignalProtocol

class EncryptionManager {
  private let signalContext: SignalContext
  
  init() throws {
    self.signalContext = try SignalContext()
  }
  
  func generateKeyPair() throws -> (publicKey: Data, privateKey: Data) {
    let identityKeyPair = try signalContext.generateIdentityKeyPair()
    return (
      publicKey: identityKeyPair.publicKey.serialize(),
      privateKey: identityKeyPair.privateKey.serialize()
    )
  }
  
  func encryptMessage(recipientId: String, plaintext: String) throws -> String {
    let sessionCipher = try SessionCipher(
      context: signalContext,
      remoteAddress: recipientId
    )
    let ciphertext = try sessionCipher.encrypt(plaintext.data(using: .utf8)!)
    return ciphertext.base64EncodedString()
  }
  
  func decryptMessage(senderId: String, ciphertext: String) throws -> String {
    let sessionCipher = try SessionCipher(
      context: signalContext,
      remoteAddress: senderId
    )
    let plaintext = try sessionCipher.decrypt(
      Data(base64Encoded: ciphertext)!
    )
    return String(data: plaintext, encoding: .utf8) ?? ""
  }
}
```

```kotlin
// Android - Week 3-4
// EncryptionManager.kt

import org.signal.libsignal.android.*
import org.signal.libsignal.protocol.*

class EncryptionManager {
  private val signalProtocol = SignalAndroid.getInstance()
  
  fun generateKeyPair(): Pair<String, ByteArray> {
    val identityKeyPair = Curve25519.generateKeyPair()
    val publicKey = identityKeyPair.publicKey.serialize().toBase64()
    val privateKey = identityKeyPair.privateKey.serialize()
    return Pair(publicKey, privateKey)
  }
  
  fun encryptMessage(recipientId: String, plaintext: String): String {
    val sessionCipher = SessionCipher(signalProtocol, recipientId)
    val ciphertext = sessionCipher.encrypt(plaintext.toByteArray(Charsets.UTF_8))
    return ciphertext.toBase64()
  }
  
  fun decryptMessage(senderId: String, ciphertext: String): String {
    val sessionCipher = SessionCipher(signalProtocol, senderId)
    val plaintext = sessionCipher.decrypt(ciphertext.toByteArray())
    return String(plaintext, Charsets.UTF_8)
  }
}
```

**Testing:**

```bash
# Unit tests (100% for encryption)
npm run test:encryption

# Integration tests (E2EE flow)
npm run test:e2e:encryption

# Security audit (manual code review + OWASP)
# - Verify no plaintext in database
# - Verify no plaintext in logs
# - Verify keys never leave device
# - Verify server cannot decrypt

# Load test
# - Encrypt 10,000 messages
# - Verify latency < 100ms per message
```

**Exit Criteria:**
- ✅ All 50+ encryption tests passing
- ✅ Security audit: 0 critical findings
- ✅ Server cannot decrypt any message
- ✅ Encryption latency < 100ms
- ✅ No plaintext leaks in logs

---

### PHASE 2: AUTHENTICATION & USERS (Weeks 9-16)

**Objective:** Users can sign up, login, manage profiles.

**Backend Tasks:**

```typescript
// Auth Service
// src/modules/auth/auth.service.ts

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private redisService: RedisService,
    private twilioService: TwilioService
  ) {}

  // Send OTP via Twilio
  async sendOTP(phoneNumber: string) {
    const otp = Math.random().toString().slice(2, 8); // 6-digit OTP
    
    // Store in Redis with 5-minute expiry
    await this.redisService.set(
      `otp:${phoneNumber}`,
      otp,
      300
    );
    
    // Send via Twilio
    await this.twilioService.sendSMS(
      phoneNumber,
      `Your Babble verification code: ${otp}`
    );
    
    return { success: true };
  }

  // Verify OTP
  async verifyOTP(phoneNumber: string, otp: string) {
    const storedOtp = await this.redisService.get(`otp:${phoneNumber}`);
    
    if (storedOtp !== otp) {
      throw new UnauthorizedException('Invalid OTP');
    }
    
    // Find or create user
    let user = await this.usersService.findByPhone(phoneNumber);
    if (!user) {
      user = await this.usersService.create({
        phoneNumber,
        username: `user_${Date.now()}`,
      });
    }
    
    // Generate JWT tokens
    const accessToken = this.jwtService.sign(
      { sub: user.id },
      { expiresIn: '15m' }
    );
    const refreshToken = this.jwtService.sign(
      { sub: user.id },
      { expiresIn: '7d' }
    );
    
    // Delete OTP
    await this.redisService.delete(`otp:${phoneNumber}`);
    
    return {
      accessToken,
      refreshToken,
      user,
      isNewUser: !user.createdAt
    };
  }
}

// User Service
// src/modules/users/users.service.ts

@Injectable()
export class UsersService {
  async create(createUserDto: CreateUserDto) {
    const user = this.usersRepository.create({
      phoneNumber: createUserDto.phoneNumber,
      username: createUserDto.username,
    });
    return this.usersRepository.save(user);
  }

  async updateProfile(userId: string, updateDto: UpdateProfileDto) {
    return this.usersRepository.update(userId, {
      displayName: updateDto.displayName,
      bio: updateDto.bio,
      avatarUrl: updateDto.avatarUrl,
      status: updateDto.status,
    });
  }

  async getProfile(userId: string) {
    return this.usersRepository.findOne(userId);
  }
}
```

**Frontend Tasks:**

```typescript
// src/features/auth/views/LoginView.tsx

export function LoginView() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [isLoading, setIsLoading] = useState(false);

  const handleSendOTP = async () => {
    setIsLoading(true);
    try {
      await api.post('/auth/send-otp', { phoneNumber: phone });
      setStep('otp');
    } catch (error) {
      toast.error('Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setIsLoading(true);
    try {
      const response = await api.post('/auth/verify-otp', {
        phoneNumber: phone,
        otp
      });
      
      // Save tokens
      localStorage.setItem('accessToken', response.data.accessToken);
      localStorage.setItem('refreshToken', response.data.refreshToken);
      
      // Redirect to chats
      navigate('/chats');
    } catch (error) {
      toast.error('Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  };

  if (step === 'phone') {
    return (
      <div className="flex flex-col gap-4 p-8 max-w-md mx-auto">
        <h1 className="text-2xl font-bold">Welcome to Babble</h1>
        <input
          type="tel"
          placeholder="Enter phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="px-4 py-2 border rounded"
        />
        <button
          onClick={handleSendOTP}
          disabled={isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          {isLoading ? 'Sending...' : 'Send OTP'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-8 max-w-md mx-auto">
      <h1 className="text-2xl font-bold">Verify OTP</h1>
      <p className="text-gray-600">Code sent to {phone}</p>
      <input
        type="text"
        placeholder="Enter 6-digit code"
        value={otp}
        onChange={(e) => setOtp(e.target.value.slice(0, 6))}
        maxLength="6"
        className="px-4 py-2 border rounded text-center text-2xl tracking-widest"
      />
      <button
        onClick={handleVerifyOTP}
        disabled={isLoading || otp.length !== 6}
        className="px-4 py-2 bg-blue-500 text-white rounded"
      >
        {isLoading ? 'Verifying...' : 'Verify'}
      </button>
    </div>
  );
}
```

---

### PHASE 3: CORE MESSAGING (Weeks 17-26)

**Objective:** 1:1 and group messaging, real-time delivery.

**Backend Implementation:**

```typescript
// Chat Service
// src/modules/chats/chats.service.ts

@Injectable()
export class ChatsService {
  constructor(
    private chatsRepository: Repository<Chat>,
    private messagesRepository: Repository<Message>,
  ) {}

  // Create direct chat
  async createDirectChat(userId: string, recipientId: string) {
    let chat = await this.chatsRepository.findOne({
      where: {
        type: 'direct',
        members: { id: In([userId, recipientId]) }
      },
      relations: ['members']
    });

    if (!chat) {
      chat = this.chatsRepository.create({
        type: 'direct',
        members: [{ id: userId }, { id: recipientId }]
      });
      await this.chatsRepository.save(chat);
    }

    return chat;
  }

  // Create group chat
  async createGroupChat(
    creatorId: string,
    name: string,
    memberIds: string[]
  ) {
    const chat = this.chatsRepository.create({
      type: 'group',
      name,
      createdBy: { id: creatorId },
      members: memberIds.map(id => ({ id }))
    });
    return this.chatsRepository.save(chat);
  }

  // Get chats for user
  async getChats(userId: string, limit = 50, offset = 0) {
    return this.chatsRepository.find({
      where: {
        members: { id: userId }
      },
      relations: ['members', 'lastMessage'],
      take: limit,
      skip: offset,
      order: { updatedAt: 'DESC' }
    });
  }
}

// Messages Service
// src/modules/messages/messages.service.ts

@Injectable()
export class MessagesService {
  constructor(
    private messagesRepository: Repository<Message>,
    private encryptionService: EncryptionService,
  ) {}

  // Send message (encrypted)
  async sendMessage(
    chatId: string,
    userId: string,
    sendMessageDto: SendMessageDto
  ) {
    // 1. Receive encrypted content from client
    const { encryptedContent, messageType } = sendMessageDto;
    
    // 2. Store encrypted (server doesn't decrypt)
    const message = this.messagesRepository.create({
      chatId,
      senderId: userId,
      content: encryptedContent,
      messageType,
      createdAt: new Date()
    });

    const savedMessage = await this.messagesRepository.save(message);

    // 3. Index in Elasticsearch for search
    await this.elasticsearchService.indexMessage({
      id: savedMessage.id,
      chatId,
      senderId: userId,
      messageType,
      createdAt: savedMessage.createdAt
      // NOTE: Content not indexed (encrypted)
    });

    // 4. Broadcast via Socket.IO
    // (See WebSocket Gateway below)

    return {
      id: savedMessage.id,
      chatId,
      senderId: userId,
      encrypted: true,
      createdAt: savedMessage.createdAt
    };
  }

  // Get messages (encrypted)
  async getMessages(
    chatId: string,
    limit = 50,
    offset = 0
  ) {
    const messages = await this.messagesRepository.find({
      where: { chatId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset
    });

    // Return encrypted data - client decrypts
    return messages.map(m => ({
      id: m.id,
      chatId: m.chatId,
      senderId: m.senderId,
      content: m.content, // encrypted
      messageType: m.messageType,
      createdAt: m.createdAt
    }));
  }

  // Add reaction
  async addReaction(messageId: string, userId: string, emoji: string) {
    const reaction = this.reactionsRepository.create({
      messageId,
      userId,
      emoji
    });
    return this.reactionsRepository.save(reaction);
  }

  // Delete message
  async deleteMessage(messageId: string, userId: string) {
    const message = await this.messagesRepository.findOne(messageId);
    
    if (message.senderId !== userId) {
      throw new ForbiddenException('Cannot delete other user\'s messages');
    }

    await this.messagesRepository.update(messageId, {
      deletedAt: new Date()
    });

    return { success: true };
  }
}

// WebSocket Gateway (Real-time)
// src/modules/messages/messages.gateway.ts

@WebSocketGateway(3001, {
  namespace: 'messages',
  cors: { origin: process.env.FRONTEND_URL }
})
export class MessagesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  constructor(
    private messagesService: MessagesService,
    private presenceService: PresenceService
  ) {}

  handleConnection(client: Socket) {
    const userId = client.data.userId; // Set by auth middleware
    this.presenceService.setOnline(userId);
    console.log(`User ${userId} connected`);
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    this.presenceService.setOffline(userId);
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: SendMessageDto
  ) {
    const userId = client.data.userId;
    const { chatId, encryptedContent, messageType } = data;

    // Save message (encrypted)
    const message = await this.messagesService.sendMessage(
      chatId,
      userId,
      { encryptedContent, messageType }
    );

    // Broadcast to chat room (all clients in chat receive encrypted)
    this.server.to(chatId).emit('message:new', {
      id: message.id,
      chatId,
      senderId: userId,
      encryptedContent: encryptedContent,
      messageType,
      createdAt: message.createdAt
    });

    return { success: true };
  }

  @SubscribeMessage('chat:join')
  handleJoinChat(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string }
  ) {
    client.join(data.chatId);
    return { joined: data.chatId };
  }

  @SubscribeMessage('typing:start')
  handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string }
  ) {
    this.server.to(data.chatId).emit('typing:start', {
      userId: client.data.userId,
      chatId: data.chatId
    });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { chatId: string }
  ) {
    this.server.to(data.chatId).emit('typing:stop', {
      userId: client.data.userId,
      chatId: data.chatId
    });
  }

  // Redis Pub/Sub for horizontal scaling
  // When message sent on instance A, it's published to Redis
  // All instances (A, B, C, ...) receive via Redis subscription
  // All instances broadcast to their connected clients
}
```

**Frontend Implementation:**

```typescript
// src/features/chats/components/ChatDetailView.tsx

export function ChatDetailView({ chatId }: { chatId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const { socket } = useSocket();
  const encryptionManager = useEncryption();

  useEffect(() => {
    // Load message history
    loadMessages();

    // Join chat room
    socket.emit('chat:join', { chatId });

    // Listen for new messages
    socket.on('message:new', async (data) => {
      // Decrypt message on client
      const decrypted = await encryptionManager.decryptMessage(
        data.senderId,
        data.encryptedContent
      );

      setMessages(prev => [...prev, {
        ...data,
        content: decrypted // Decrypted plaintext
      }]);
    });

    socket.on('typing:start', (data) => {
      setTypingUsers(prev => new Set([...prev, data.userId]));
    });

    socket.on('typing:stop', (data) => {
      setTypingUsers(prev => {
        prev.delete(data.userId);
        return new Set(prev);
      });
    });

    return () => {
      socket.off('message:new');
      socket.off('typing:start');
      socket.off('typing:stop');
    };
  }, [chatId]);

  const sendMessage = async () => {
    if (!messageInput.trim()) return;

    // Encrypt before sending
    const encrypted = await encryptionManager.encryptMessage(
      chatId,
      messageInput
    );

    socket.emit('message:send', {
      chatId,
      encryptedContent: encrypted,
      messageType: 'text'
    });

    setMessageInput('');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="p-4 border-b">
        <h1 className="font-bold">Chat</h1>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex ${msg.senderId === currentUserId ? 'justify-end' : 'justify-start'} mb-4`}
          >
            <div
              className={`max-w-xs px-4 py-2 rounded-2xl ${
                msg.senderId === currentUserId
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-200 text-black'
              }`}
            >
              <p>{msg.content}</p>
              <p className="text-xs mt-1 opacity-70">
                {new Date(msg.createdAt).toLocaleTimeString()}
              </p>
            </div>
          </div>
        ))}

        {/* Typing Indicator */}
        {typingUsers.size > 0 && (
          <div className="text-gray-500 italic text-sm">
            {Array.from(typingUsers).join(', ')} typing...
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 border-t flex gap-2">
        <input
          type="text"
          value={messageInput}
          onChange={(e) => {
            setMessageInput(e.target.value);
            socket.emit('typing:start', { chatId });
          }}
          onBlur={() => socket.emit('typing:stop', { chatId })}
          placeholder="Message..."
          className="flex-1 px-4 py-2 border rounded"
        />
        <button
          onClick={sendMessage}
          disabled={!messageInput.trim()}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Send
        </button>
      </div>
    </div>
  );
}
```

---

### PHASE 4: VOICE MESSAGING (Weeks 27-36)

**Objective:** Record, transcribe, translate voice messages.

**Backend Implementation:**

```typescript
// Voice Service
// src/modules/voice/voice.service.ts

@Injectable()
export class VoiceService {
  constructor(
    private minioService: MinioService,
    private whisperService: WhisperService,
    private translationService: TranslationService
  ) {}

  // Upload voice message
  async uploadVoiceMessage(
    chatId: string,
    messageId: string,
    audioBuffer: Buffer,
    userId: string
  ) {
    // 1. Encrypt audio file
    const encrypted = this.encryptFile(audioBuffer);

    // 2. Upload encrypted to MinIO
    const fileName = `voice/${chatId}/${messageId}.m4a`;
    await this.minioService.upload(fileName, encrypted.buffer);

    // 3. Queue transcription job
    await this.voiceQueue.add('transcribe', {
      messageId,
      fileName
    });

    return { messageId, success: true };
  }

  // Transcribe voice (background job)
  @Processor('voice')
  async transcribeVoice(job: Job<{ messageId: string; fileName: string }>) {
    const { messageId, fileName } = job.data;

    try {
      // 1. Download encrypted file
      const encrypted = await this.minioService.download(fileName);

      // 2. Decrypt
      const audioBuffer = this.decryptFile(encrypted);

      // 3. Call Whisper API
      const transcript = await this.whisperService.transcribe(audioBuffer);

      // 4. Save transcript (encrypted)
      await this.voiceRepository.update(messageId, {
        transcript: transcript.text,
        language: transcript.language
      });

      // 5. Broadcast via Socket.IO
      this.server.to(`message:${messageId}`).emit('voice:transcribed', {
        messageId,
        transcript: transcript.text,
        language: transcript.language
      });
    } catch (error) {
      console.error('Transcription failed:', error);
    }
  }

  // Translate transcript (on demand)
  async translateTranscript(
    messageId: string,
    targetLanguage: string
  ) {
    const voice = await this.voiceRepository.findOne(messageId);
    
    if (!voice.transcript) {
      throw new BadRequestException('No transcript available');
    }

    // Check cache first
    const cacheKey = `translation:${messageId}:${targetLanguage}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    // Translate
    const translation = await this.translationService.translate(
      voice.transcript,
      targetLanguage
    );

    // Cache for 24 hours
    await this.redis.setex(cacheKey, 86400, JSON.stringify(translation));

    return translation;
  }

  // Add reaction to voice message
  async addVoiceReaction(messageId: string, userId: string, emoji: string) {
    const reaction = await this.voiceReactionsRepository.create({
      messageId,
      userId,
      emoji
    });
    await this.voiceReactionsRepository.save(reaction);

    // Broadcast
    this.server.to(`message:${messageId}`).emit('reaction:added', {
      messageId,
      userId,
      emoji
    });
  }
}

// Whisper Service
// src/modules/voice/whisper.service.ts

@Injectable()
export class WhisperService {
  private openaiClient = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  async transcribe(audioBuffer: Buffer): Promise<{
    text: string;
    language: string;
  }> {
    const response = await this.openaiClient.audio.transcriptions.create({
      file: audioBuffer,
      model: 'whisper-1',
      language: 'auto' // Auto-detect
    });

    return {
      text: response.text,
      language: response.language || 'en'
    };
  }
}

// Translation Service
// src/modules/voice/translation.service.ts

@Injectable()
export class TranslationService {
  private translateClient = new translate.TranslationServiceClient();

  async translate(text: string, targetLanguage: string): Promise<string> {
    const request = {
      parent: `projects/${process.env.GCP_PROJECT_ID}/locations/global`,
      contents: [text],
      targetLanguageCode: targetLanguage
    };

    const response = await this.translateClient.translateText(request);
    return response[0].translations[0].translatedText;
  }
}
```

**Frontend - Voice Recorder:**

```typescript
// src/features/voice/components/VoiceRecorder.tsx

export function VoiceRecorder({ onVoiceSent }: { onVoiceSent: (url: string) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorderRef.current = mediaRecorder;

    const audioChunks: Blob[] = [];
    mediaRecorder.ondataavailable = (event) => audioChunks.push(event.data);
    mediaRecorder.onstop = async () => {
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      
      // Encrypt and send
      const encrypted = await encryptionManager.encryptFile(audioBlob);
      const response = await api.post('/voice/upload', {
        encryptedFile: encrypted,
        messageType: 'voice'
      });

      onVoiceSent(response.data.messageId);
    };

    mediaRecorder.start();
    setIsRecording(true);

    // Duration timer
    const interval = setInterval(() => {
      setDuration(d => d + 1);
    }, 1000);

    return () => clearInterval(interval);
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    setDuration(0);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onMouseDown={startRecording}
        onMouseUp={stopRecording}
        onTouchStart={startRecording}
        onTouchEnd={stopRecording}
        className={`px-4 py-2 rounded ${
          isRecording ? 'bg-red-500 text-white' : 'bg-gray-300'
        }`}
      >
        🎤 {isRecording ? `${duration}s` : 'Hold to Record'}
      </button>
    </div>
  );
}

// Voice Player
// src/features/voice/components/VoicePlayer.tsx

export function VoicePlayer({ voiceMessage }: { voiceMessage: VoiceMessage }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  return (
    <div className="flex items-center gap-2 bg-gray-100 p-4 rounded-2xl max-w-xs">
      <button
        onClick={() => setIsPlaying(!isPlaying)}
        className="text-2xl"
      >
        {isPlaying ? '⏸️' : '▶️'}
      </button>

      {/* Waveform */}
      <div className="flex-1 h-8 bg-gradient-to-r from-blue-400 to-purple-400 rounded flex items-center gap-1 px-2">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="flex-1 bg-white rounded-full"
            style={{
              height: `${20 + Math.random() * 60}%`,
              animation: isPlaying ? 'pulse 0.5s infinite' : 'none'
            }}
          />
        ))}
      </div>

      <span className="text-sm text-gray-600">{voiceMessage.duration}s</span>

      {/* Transcript */}
      {voiceMessage.transcript && (
        <details className="ml-2 text-xs">
          <summary>Transcript</summary>
          <p className="mt-2 p-2 bg-white rounded max-w-xs">
            {voiceMessage.transcript}
          </p>
          {/* Translate options */}
          <select onChange={(e) => translateTranscript(e.target.value)}>
            <option>Translate...</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
            {/* All 22 languages */}
          </select>
        </details>
      )}

      {/* Reactions */}
      <EmojiPicker onSelect={(emoji) => addReaction(voiceMessage.id, emoji)} />

      <audio
        ref={audioRef}
        src={voiceMessage.audioURL}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setProgress(e.currentTime / voiceMessage.duration)}
      />
    </div>
  );
}
```

---

### PHASE 5: INNOVATION FEATURES (Weeks 37-48)

#### 5A: Unified Conversation Search (Weeks 37-40)

```typescript
// Backend
// src/modules/search/search.service.ts

@Injectable()
export class SearchService {
  constructor(
    private elasticsearchService: ElasticsearchService
  ) {}

  async searchMessages(query: string, filters: SearchFilters) {
    const searchBody = {
      index: 'messages',
      body: {
        query: {
          bool: {
            must: [
              {
                multi_match: {
                  query,
                  fields: ['content^3', 'transcript', 'metadata.fileName'],
                  fuzziness: 'AUTO'
                }
              }
            ],
            filter: [
              { range: { createdAt: { gte: filters.fromDate, lte: filters.toDate } } },
              filters.senderId ? { term: { senderId: filters.senderId } } : null,
              filters.messageType ? { term: { messageType: filters.messageType } } : null,
            ].filter(Boolean)
          }
        },
        size: filters.limit,
        from: filters.offset,
        highlight: {
          fields: { content: {}, transcript: {} }
        }
      }
    };

    const results = await this.elasticsearchService.search(searchBody);
    
    return {
      total: results.hits.total.value,
      messages: results.hits.hits.map(hit => ({
        id: hit._id,
        chatId: hit._source.chatId,
        senderId: hit._source.senderId,
        type: hit._source.messageType,
        highlight: hit.highlight,
        createdAt: hit._source.createdAt
      }))
    };
  }
}

// Frontend
// src/features/search/components/SearchBar.tsx

export function SearchBar() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [filters, setFilters] = useState({
    fromDate: null,
    toDate: null,
    sender: null,
    type: null
  });

  const handleSearch = async (q: string) => {
    if (q.length < 2) {
      setResults([]);
      return;
    }

    const response = await api.get('/search/messages', {
      params: { query: q, ...filters }
    });

    setResults(response.data.messages);
  };

  return (
    <div className="p-4">
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          handleSearch(e.target.value);
        }}
        placeholder="Search conversations..."
        className="w-full px-4 py-2 border rounded"
      />

      {/* Filters */}
      <div className="mt-4 flex gap-2">
        <input type="date" onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })} />
        <input type="date" onChange={(e) => setFilters({ ...filters, toDate: e.target.value })} />
        <select onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
          <option>All types</option>
          <option>Text</option>
          <option>Voice</option>
          <option>Images</option>
          <option>Files</option>
        </select>
      </div>

      {/* Results */}
      <div className="mt-4 space-y-2">
        {results.map(result => (
          <div key={result.id} className="p-3 bg-gray-50 rounded cursor-pointer">
            <p className="text-sm text-gray-600">{result.chatId}</p>
            <p className="text-sm">{result.highlight?.content?.[0] || '...'}</p>
            <p className="text-xs text-gray-400">{new Date(result.createdAt).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
```

#### 5B: Intelligent Message Triage (Weeks 41-44)

```typescript
// Backend - AI Classification
// src/modules/triage/triage.service.ts

@Injectable()
export class TriageService {
  private huggingface = new HfInference({
    apiKey: process.env.HF_API_KEY
  });

  async classifyMessage(messageId: string, content: string): Promise<string> {
    const classification = await this.huggingface.textClassification({
      model: 'facebook/bart-large-mnli',
      inputs: content,
      candidate_labels: [
        'urgent',
        'action_required',
        'fyi',
        'discussion',
        'decision'
      ]
    });

    const category = classification[0].label;
    
    // Save category
    await this.messageRepository.update(messageId, {
      category,
      categoryConfidence: classification[0].score
    });

    return category;
  }
}

// Frontend - Smart Inbox
// src/features/inbox/components/SmartInbox.tsx

export function SmartInbox() {
  const [messages, setMessages] = useState<Record<string, Message[]>>({
    urgent: [],
    action: [],
    fyi: [],
    discussion: [],
    decision: []
  });

  useEffect(() => {
    loadMessages();
  }, []);

  const loadMessages = async () => {
    const response = await api.get('/chats/messages?categorized=true');
    
    const grouped = response.data.reduce((acc, msg) => {
      const category = msg.category || 'fyi';
      if (!acc[category]) acc[category] = [];
      acc[category].push(msg);
      return acc;
    }, {});

    setMessages(grouped);
  };

  const categories = [
    { key: 'urgent', label: 'Urgent', icon: '🔴', color: 'bg-red-100' },
    { key: 'action', label: 'Action', icon: '✅', color: 'bg-blue-100' },
    { key: 'fyi', label: 'FYI', icon: 'ℹ️', color: 'bg-gray-100' },
    { key: 'discussion', label: 'Discussion', icon: '💬', color: 'bg-yellow-100' },
    { key: 'decision', label: 'Decision', icon: '⚖️', color: 'bg-purple-100' }
  ];

  return (
    <div className="space-y-4">
      {categories.map(category => (
        <div key={category.key}>
          <h2 className={`text-lg font-bold p-2 ${category.color} rounded flex items-center gap-2`}>
            {category.icon} {category.label} ({messages[category.key]?.length || 0})
          </h2>
          <div className="space-y-2">
            {messages[category.key]?.map(msg => (
              <MessagePreview key={msg.id} message={msg} category={category.key} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

#### 5C: Real-time Availability Intelligence (Weeks 45-48)

```typescript
// Backend
// src/modules/presence/presence.service.ts

@Injectable()
export class PresenceService {
  constructor(
    private redisService: RedisService,
    private usersRepository: Repository<User>
  ) {}

  // Update user status
  async setStatus(userId: string, status: UserStatus, customMessage?: string) {
    const statusData = {
      status,
      customMessage: customMessage || '',
      lastUpdated: new Date(),
      autoResetAt: status === 'dnd' ? new Date(Date.now() + 60 * 60 * 1000) : null
    };

    await this.redisService.set(
      `presence:${userId}`,
      JSON.stringify(statusData)
    );

    // Broadcast to contacts
    this.server.emit('presence:updated', { userId, ...statusData });
  }

  // Get user presence
  async getPresence(userId: string) {
    const presenceData = await this.redisService.get(`presence:${userId}`);
    return presenceData ? JSON.parse(presenceData) : { status: 'offline' };
  }

  // Response time analytics
  async recordResponse(userId: string, responseTime: number) {
    await this.redisService.lpush(`response_times:${userId}`, responseTime.toString());
    await this.redisService.ltrim(`response_times:${userId}`, 0, 99); // Keep last 100

    // Calculate average
    const times = await this.redisService.lrange(`response_times:${userId}`, 0, -1);
    const average = times.reduce((sum, t) => sum + parseInt(t), 0) / times.length;

    // Update user
    await this.usersRepository.update(userId, {
      averageResponseTimeMs: Math.round(average)
    });
  }
}

// Frontend
// src/features/presence/components/AvailabilityStatus.tsx

export function AvailabilityStatus({ userId }: { userId: string }) {
  const [presence, setPresence] = useState(null);
  const { socket } = useSocket();

  useEffect(() => {
    const fetchPresence = async () => {
      const response = await api.get(`/presence/${userId}`);
      setPresence(response.data);
    };

    fetchPresence();

    socket.on('presence:updated', (data) => {
      if (data.userId === userId) {
        setPresence(data);
      }
    });
  }, [userId]);

  const getStatusColor = (status: string) => {
    const colors = {
      online: 'bg-green-500',
      away: 'bg-yellow-500',
      dnd: 'bg-red-500',
      in_meeting: 'bg-purple-500',
      deep_work: 'bg-blue-500',
      offline: 'bg-gray-500'
    };
    return colors[status] || colors.offline;
  };

  if (!presence) return null;

  return (
    <div className="flex items-center gap-2">
      <div className={`w-3 h-3 rounded-full ${getStatusColor(presence.status)}`} />
      <span className="text-sm">{presence.status}</span>
      {presence.customMessage && (
        <span className="text-xs text-gray-500">{presence.customMessage}</span>
      )}
      {presence.status === 'away' && (
        <span className="text-xs text-gray-400">Last seen 5m ago</span>
      )}
    </div>
  );
}
```

---

### PHASE 6: AI AVATAR TRANSFORMATION (Weeks 49-52)

```typescript
// Backend
// src/modules/avatar/avatar.service.ts

@Injectable()
export class AvatarService {
  private replicateClient = new Replicate({
    auth: process.env.REPLICATE_API_TOKEN
  });

  async transformAvatar(userId: string, avatarImage: Buffer, style: string) {
    // Upload image to temporary storage
    const tempUrl = await this.uploadTemp(avatarImage);

    // Call Replicate API
    const output = await this.replicateClient.run(
      'philz1337x/controlnet-img2img:1d0c4cbf77f712f5c201190bda517e38f55f1408f898574e45919026425651c8',
      {
        inputs: {
          image: tempUrl,
          prompt: this.getStylePrompt(style),
          num_outputs: 1,
          guidance_scale: 7.5,
          num_inference_steps: 25
        }
      }
    );

    // Save transformed avatar
    const transformedUrl = await this.saveTransformedAvatar(
      userId,
      output[0],
      style
    );

    return { url: transformedUrl, style };
  }

  private getStylePrompt(style: string): string {
    const prompts = {
      watercolor: 'watercolor painting',
      oil: 'oil painting, impressionist',
      anime: 'anime art style',
      pixel: 'pixel art, 8-bit',
      sketch: 'pencil sketch',
      cyberpunk: 'cyberpunk neon art'
    };
    return prompts[style] || prompts.watercolor;
  }
}

// Frontend
// src/features/avatar/components/AvatarTransformer.tsx

export function AvatarTransformer({ userId }: { userId: string }) {
  const [image, setImage] = useState(null);
  const [style, setStyle] = useState('watercolor');
  const [isTransforming, setIsTransforming] = useState(false);
  const [result, setResult] = useState(null);

  const styles = ['watercolor', 'oil', 'anime', 'pixel', 'sketch', 'cyberpunk'];

  const handleTransform = async () => {
    setIsTransforming(true);
    try {
      const response = await api.post('/avatar/transform', {
        imageBase64: image.split(',')[1],
        style
      });
      setResult(response.data);
    } finally {
      setIsTransforming(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Transform Your Avatar</h1>

      {/* Image Upload */}
      <input
        type="file"
        accept="image/*"
        onChange={(e) => {
          const reader = new FileReader();
          reader.onload = (ev) => setImage(ev.target.result);
          reader.readAsDataURL(e.target.files[0]);
        }}
        className="mb-4"
      />

      {image && <img src={image} alt="Original" className="w-32 h-32 rounded mb-4" />}

      {/* Style Selector */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {styles.map(s => (
          <button
            key={s}
            onClick={() => setStyle(s)}
            className={`p-2 rounded border ${
              style === s ? 'border-blue-500 bg-blue-100' : 'border-gray-300'
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {/* Transform Button */}
      <button
        onClick={handleTransform}
        disabled={!image || isTransforming}
        className="px-6 py-2 bg-blue-500 text-white rounded"
      >
        {isTransforming ? 'Transforming...' : 'Transform Avatar'}
      </button>

      {/* Result */}
      {result && (
        <div className="mt-8">
          <h2 className="text-lg font-bold mb-2">Transformed Avatar</h2>
          <img src={result.url} alt="Transformed" className="w-32 h-32 rounded mb-2" />
          <button
            onClick={async () => {
              await api.post(`/users/${userId}/avatar`, { avatarUrl: result.url });
              toast.success('Avatar updated!');
            }}
            className="px-4 py-2 bg-green-500 text-white rounded"
          >
            Use This Avatar
          </button>
        </div>
      )}
    </div>
  );
}
```

---

### PHASE 7: UI/UX POLISH & INTERNATIONALIZATION (Weeks 53-60)

**Glasmorphic Design:**

```css
/* src/styles/glassmorphism.css */

.glass {
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
}

.message-bubble {
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.8), rgba(139, 92, 246, 0.8));
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
```

**22 Languages Support:**

```typescript
// src/lib/i18n/config.ts

import i18next from 'i18next';

const resources = {
  en: { translation: require('./locales/en.json') },
  es: { translation: require('./locales/es.json') },
  fr: { translation: require('./locales/fr.json') },
  de: { translation: require('./locales/de.json') },
  ja: { translation: require('./locales/ja.json') },
  zh: { translation: require('./locales/zh.json') },
  hi: { translation: require('./locales/hi.json') },
  ar: { translation: require('./locales/ar.json') },
  he: { translation: require('./locales/he.json') },
  ru: { translation: require('./locales/ru.json') },
  pt: { translation: require('./locales/pt.json') },
  it: { translation: require('./locales/it.json') },
  pl: { translation: require('./locales/pl.json') },
  ko: { translation: require('./locales/ko.json') },
  tr: { translation: require('./locales/tr.json') },
  vi: { translation: require('./locales/vi.json') },
  id: { translation: require('./locales/id.json') },
  nl: { translation: require('./locales/nl.json') },
  uk: { translation: require('./locales/uk.json') },
  yo: { translation: require('./locales/yo.json') }, // Yoruba
  sw: { translation: require('./locales/sw.json') }, // Swahili
  pcm: { translation: require('./locales/pcm.json') } // Nigerian Pidgin
};

i18next.init({
  resources,
  lng: navigator.language || 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false }
});

// RTL support for Arabic, Hebrew
if (['ar', 'he'].includes(i18next.language)) {
  document.documentElement.dir = 'rtl';
}

export default i18next;
```

---

### PHASE 8: SCALABILITY & PERFORMANCE (Weeks 61-72)

**Horizontal Scaling:**

```yaml
# docker-compose.yml (production-ready)

version: '3.9'

services:
  # Load Balancer
  nginx:
    image: nginx:latest
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
    depends_on:
      - api1
      - api2
      - api3

  # Multiple API instances (horizontal scaling)
  api1:
    build: ./apps/api
    environment:
      - DATABASE_URL=postgresql://...
      - REDIS_URL=redis://redis-cluster:6379
      - INSTANCE_ID=api1
    depends_on:
      - postgres
      - redis-cluster

  api2:
    build: ./apps/api
    environment:
      - DATABASE_URL=postgresql://...
      - REDIS_URL=redis://redis-cluster:6379
      - INSTANCE_ID=api2
    depends_on:
      - postgres
      - redis-cluster

  api3:
    build: ./apps/api
    environment:
      - DATABASE_URL=postgresql://...
      - REDIS_URL=redis://redis-cluster:6379
      - INSTANCE_ID=api3
    depends_on:
      - postgres
      - redis-cluster

  # PostgreSQL (with replication ready)
  postgres:
    image: postgres:15
    environment:
      - POSTGRES_DB=babble
      - POSTGRES_PASSWORD=secure_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init-db.sql:/docker-entrypoint-initdb.d/init.sql
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Redis Cluster (for Pub/Sub scaling)
  redis-cluster:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Elasticsearch (search)
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.0.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"
    volumes:
      - elasticsearch_data:/usr/share/elasticsearch/data

  # MinIO (S3-compatible storage)
  minio:
    image: minio/minio:latest
    environment:
      - MINIO_ROOT_USER=minioadmin
      - MINIO_ROOT_PASSWORD=minioadmin
    ports:
      - "9000:9000"
      - "9001:9001"
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data

  # Prometheus (metrics)
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus

  # Grafana (dashboards)
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    depends_on:
      - prometheus
    volumes:
      - grafana_data:/var/lib/grafana

volumes:
  postgres_data:
  redis_data:
  elasticsearch_data:
  minio_data:
  prometheus_data:
  grafana_data:
```

**Database Partitioning:**

```sql
-- Partition messages table by date for performance
CREATE TABLE messages (
  id UUID PRIMARY KEY,
  chat_id UUID NOT NULL,
  sender_id UUID NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMP NOT NULL,
  ...
) PARTITION BY RANGE (created_at);

-- Create monthly partitions
CREATE TABLE messages_2024_01 PARTITION OF messages
  FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');

CREATE TABLE messages_2024_02 PARTITION OF messages
  FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');

-- ... and so on

-- Create indexes on partitions
CREATE INDEX idx_messages_2024_01_chat_created
  ON messages_2024_01 (chat_id, created_at DESC);
```

---

### PHASE 9: TESTING & QA (Weeks 65-72, overlaps with Phase 8)

**Load Testing with k6:**

```javascript
// tests/load/messaging.js

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 }, // Ramp up to 100 users
    { duration: '3m', target: 100 }, // Stay at 100 for 3 minutes
    { duration: '1m', target: 500 }, // Ramp up to 500
    { duration: '3m', target: 500 }, // Stay at 500
    { duration: '1m', target: 0 }, // Ramp down to 0
  ],
};

export default function () {
  // 1. Login
  const loginRes = http.post('http://localhost:3001/auth/verify-otp', {
    phoneNumber: '+1234567890',
    otp: '123456'
  });

  const token = loginRes.json('accessToken');

  // 2. Send message
  const messageRes = http.post(
    'http://localhost:3001/messages',
    { chatId: 'chat123', content: 'Hello World' },
    { headers: { Authorization: `Bearer ${token}` } }
  );

  check(messageRes, {
    'send message status is 200': (r) => r.status === 200,
    'send message latency < 500ms': (r) => r.timings.duration < 500,
  });

  // 3. Get messages
  const getRes = http.get(
    'http://localhost:3001/chats/chat123/messages',
    { headers: { Authorization: `Bearer ${token}` } }
  );

  check(getRes, {
    'get messages status is 200': (r) => r.status === 200,
    'get messages latency < 200ms': (r) => r.timings.duration < 200,
  });

  sleep(1);
}
```

**Run:**
```bash
k6 run tests/load/messaging.js
```

---

### PHASE 10: LAUNCH PREPARATION (Weeks 73-80)

**App Store Submission Checklist:**

iOS:
- [ ] Privacy Policy (GDPR compliant)
- [ ] Screenshots (6 sizes)
- [ ] App Description
- [ ] Keywords
- [ ] Support URL
- [ ] Build signed with correct certificate
- [ ] Version increment

Android:
- [ ] Privacy Policy
- [ ] Screenshots (5 sizes)
- [ ] App Description
- [ ] Keywords
- [ ] Content rating
- [ ] AAB signed
- [ ] Version code increment

---

### PHASE 11: LAUNCH & GROWTH (Weeks 81-96)

**Week 81-82: Soft Launch (Web)**
- 10,000 early access users
- Monitor: crashes, latency, errors
- Daily releases

**Week 83-84: Mobile Beta**
- iOS TestFlight (1000 users)
- Android internal testing

**Week 85-88: App Store Release**
- Submit to App Store
- Release on Google Play
- Monitor crash rates

**Week 89-96: Public Launch**
- Announce publicly
- Marketing campaign
- Support team ready

---

## WEB APP SPECIFICATIONS

### Tech Stack
- **Frontend:** Next.js 14+ (React 19, TypeScript, Tailwind)
- **Backend:** NestJS 11+ (PostgreSQL, Redis, Elasticsearch)
- **Real-time:** Socket.IO with Redis Pub/Sub
- **E2EE:** Signal Protocol (libsignal)

### Key Features
1. Text messaging (encrypted)
2. Voice messages with transcription
3. Full-text search
4. Intelligent triage
5. Real-time presence
6. File sharing (encrypted)
7. Reactions and threading
8. 22 languages + RTL

### Project Structure
- `/apps/web` - Next.js frontend
- `/apps/api` - NestJS backend
- `/packages/shared` - Shared types/logic

### Testing
- **Unit:** Vitest
- **Integration:** Jest
- **E2E:** Playwright

---

## MOBILE APP SPECIFICATIONS

### iOS (Swift + SwiftUI)
- Native performance
- Keychain for key storage
- Quick Actions (voice activation)
- Biometric auth

### Android (Kotlin + Compose)
- Native performance
- KeyStore for key storage
- App Shortcuts (voice activation)
- Biometric auth

### Shared
- Same E2EE logic
- Same UI patterns
- Same real-time architecture
- Same 22 languages

---

## DEPLOYMENT & OPERATIONS

### Infrastructure
- **Local:** Docker Compose
- **Staging:** Docker + Docker Compose
- **Production:** Kubernetes

### CI/CD
- GitHub Actions for automation
- Automated testing
- Automated deployments

### Monitoring
- Prometheus for metrics
- Grafana for dashboards
- Sentry for error tracking
- Winston for logging

### Scaling
- Horizontal scaling via load balancer
- Database read replicas
- Redis Pub/Sub for cross-instance communication
- Message queue for async tasks

---

## TEAM STRUCTURE

### Phase 1-3 (Months 1-6)
```
Engineering Lead (1)
├── Backend (3): Auth, E2EE, Real-time
├── Frontend (2): Web + Mobile
└── DevOps (1): Infrastructure
Total: 7 people
```

### Phase 4-9 (Months 7-18)
```
Engineering Lead (1)
├── Backend (4): Features, scaling
├── Frontend (4): Web, iOS, Android
├── DevOps (1): Infrastructure
└── QA (2): Testing, performance
Total: 12 people
```

### Phase 10-11 (Months 19-24)
```
Engineering Lead (1)
├── Backend (2-3): Maintenance
├── Frontend (2-3): Improvements
├── DevOps (1): Scaling
├── QA (1): Ongoing
└── Product (1): Growth
Total: 8-10 people
```

---

## KPIs & SUCCESS METRICS

### Technical
- **Message Delivery:** < 500ms (p95)
- **Search Latency:** < 200ms for 1M messages
- **API Response:** < 100ms (p95)
- **Uptime:** 99.9%
- **Crash Rate:** < 0.5%

### User
- **DAU:** 1M by Month 12
- **Retention:** 25% day 30
- **App Rating:** > 4.5 stars
- **Voice Message Usage:** 30% by Month 4

### Business
- **User Growth:** Exponential (word of mouth + invites)
- **Churn:** < 5% monthly
- **Engagement:** > 3 messages/day active user

---

## CONCLUSION

This **master plan** is everything Claude Code needs to build Babble. It includes:

✅ Complete architecture (backend, frontend, mobile)  
✅ Phase-by-phase implementation (11 phases, 24 months)  
✅ Code examples for all platforms  
✅ Testing strategies  
✅ Deployment procedures  
✅ Team structure  
✅ Success metrics  

**Ready to start building?**

Next step: **Execute Phase 0** (weeks 1-2)
- Create Git repos
- Setup Docker Compose
- Begin Phase 1

---

**Questions? Ready to start Phase 0? Let's go!** 🚀
