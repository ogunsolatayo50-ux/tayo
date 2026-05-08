import {
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { getAllowedOrigins } from '../../../config/cors.config';

type CallUserPayload = {
  toUserId: string;
  fromUserId: string;
  chatId: string;
};

type SignalPayload = {
  toUserId: string;
  data: any;
};

@WebSocketGateway({
  cors: {
    origin: getAllowedOrigins(),
    credentials: true,
  },
})
export class CallsGateway {
  @WebSocketServer()
  server!: Server;

  private userSocketMap = new Map<string, string>();

  handleConnection(client: Socket) {
    const userId = client.handshake.query.userId as string;

    if (userId) {
      this.userSocketMap.set(userId, client.id);
    }
  }

  handleDisconnect(client: Socket) {
    for (const [userId, socketId] of this.userSocketMap.entries()) {
      if (socketId === client.id) {
        this.userSocketMap.delete(userId);
        break;
      }
    }
  }

  private getSocketId(userId: string) {
    return this.userSocketMap.get(userId);
  }

  @SubscribeMessage('callUser')
  handleCallUser(@MessageBody() payload: CallUserPayload) {
    const socketId = this.getSocketId(payload.toUserId);

    if (socketId) {
      this.server.to(socketId).emit('incomingCall', payload);
    }
  }

  @SubscribeMessage('acceptCall')
  handleAcceptCall(@MessageBody() payload: CallUserPayload) {
    const socketId = this.getSocketId(payload.toUserId);

    if (socketId) {
      this.server.to(socketId).emit('callAccepted', payload);
    }
  }

  @SubscribeMessage('rejectCall')
  handleRejectCall(@MessageBody() payload: CallUserPayload) {
    const socketId = this.getSocketId(payload.toUserId);

    if (socketId) {
      this.server.to(socketId).emit('callRejected', payload);
    }
  }

  @SubscribeMessage('webrtcSignal')
  handleSignal(@MessageBody() payload: SignalPayload) {
    const socketId = this.getSocketId(payload.toUserId);

    if (socketId) {
      this.server.to(socketId).emit('webrtcSignal', payload.data);
    }
  }

  @SubscribeMessage('endCall')
  handleEndCall(@MessageBody() payload: CallUserPayload) {
    const socketId = this.getSocketId(payload.toUserId);

    if (socketId) {
      this.server.to(socketId).emit('callEnded');
    }
  }
}
