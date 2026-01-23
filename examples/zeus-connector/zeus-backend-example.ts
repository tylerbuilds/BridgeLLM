/**
 * Zeus Backend Reference Implementation
 *
 * This is a minimal Express + WebSocket server that implements the Zeus connector
 * API contract expected by the Plug-In Assistant app.
 *
 * Dependencies:
 *   npm install express ws @types/express @types/ws
 *
 * Usage:
 *   ts-node zeus-backend-example.ts
 *   or
 *   node zeus-backend-example.js (after compiling)
 */

import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import { URL } from 'url';

// Configuration
const PORT = process.env.PORT || 3000;
const BEARER_TOKEN = process.env.ZEUS_BEARER_TOKEN || 'your-secret-token-here';

// Initialize Express app
const app = express();
const server = createServer(app);

// Initialize WebSocket server
const wss = new WebSocketServer({ noServer: true });

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'zeus-backend', timestamp: Date.now() });
});

// Authenticate connection
function authenticateConnection(request: any): boolean {
  try {
    // Try to get token from query parameter
    const url = new URL(request.url, `http://${request.headers.host}`);
    const tokenFromQuery = url.searchParams.get('token');

    if (tokenFromQuery === BEARER_TOKEN) {
      return true;
    }

    // Try to get token from Authorization header
    const authHeader = request.headers.authorization;
    if (authHeader) {
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (match && match[1] === BEARER_TOKEN) {
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('Authentication error:', error);
    return false;
  }
}

// Handle WebSocket upgrade
server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  // Only handle /ws endpoint
  if (url.pathname !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }

  // Authenticate the connection
  if (!authenticateConnection(request)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }

  // Accept the WebSocket connection
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

// Message type definitions
interface ClientMessage {
  type: 'message';
  content: string;
  timestamp: number;
}

interface ResponseChunk {
  type: 'chunk';
  content: string;
  done: boolean;
}

interface ErrorMessage {
  type: 'error';
  message: string;
}

type ServerMessage = ResponseChunk | ErrorMessage;

// Simulate AI processing (replace with actual AI integration)
async function processMessage(content: string): Promise<AsyncGenerator<string>> {
  // This is a mock implementation. In production, this would:
  // 1. Forward the message to your AI backend (Claude, GPT, local LLM, etc.)
  // 2. Stream the response chunks back
  // 3. Handle errors appropriately

  return (async function* () {
    // Simulate streaming response
    const response = `Echo: ${content}. This is a mock response from Zeus backend. In production, this would be replaced with actual AI processing.`;
    const words = response.split(' ');

    for (const word of words) {
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 50));
      yield word + ' ';
    }
  })();
}

// Handle WebSocket connections
wss.on('connection', (ws: WebSocket) => {
  console.log('Client connected');

  // Send welcome message
  const welcomeMessage: ResponseChunk = {
    type: 'chunk',
    content: 'Connected to Zeus backend',
    done: true
  };
  ws.send(JSON.stringify(welcomeMessage));

  // Handle incoming messages
  ws.on('message', async (data: Buffer) => {
    try {
      const message: ClientMessage = JSON.parse(data.toString());

      // Validate message format
      if (message.type !== 'message' || typeof message.content !== 'string') {
        const errorMsg: ErrorMessage = {
          type: 'error',
          message: 'Invalid message format'
        };
        ws.send(JSON.stringify(errorMsg));
        return;
      }

      console.log('Received message:', message.content);

      // Process the message and stream response
      try {
        const responseGenerator = await processMessage(message.content);

        for await (const chunk of responseGenerator) {
          if (ws.readyState === WebSocket.OPEN) {
            const responseChunk: ResponseChunk = {
              type: 'chunk',
              content: chunk,
              done: false
            };
            ws.send(JSON.stringify(responseChunk));
          } else {
            console.log('WebSocket closed during streaming');
            break;
          }
        }

        // Send final chunk with done: true
        if (ws.readyState === WebSocket.OPEN) {
          const finalChunk: ResponseChunk = {
            type: 'chunk',
            content: '',
            done: true
          };
          ws.send(JSON.stringify(finalChunk));
        }
      } catch (error) {
        console.error('Error processing message:', error);
        const errorMsg: ErrorMessage = {
          type: 'error',
          message: 'Error processing your message'
        };
        ws.send(JSON.stringify(errorMsg));
      }
    } catch (error) {
      console.error('Error parsing message:', error);
      const errorMsg: ErrorMessage = {
        type: 'error',
        message: 'Failed to parse message'
      };
      ws.send(JSON.stringify(errorMsg));
    }
  });

  // Handle client disconnect
  ws.on('close', () => {
    console.log('Client disconnected');
  });

  // Handle errors
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  // Implement heartbeat to detect broken connections
  const heartbeatInterval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    } else {
      clearInterval(heartbeatInterval);
    }
  }, 30000); // Ping every 30 seconds

  ws.on('pong', () => {
    console.log('Received pong from client');
  });
});

// Start the server
server.listen(PORT, () => {
  console.log(`Zeus backend listening on port ${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Bearer token: ${BEARER_TOKEN}`);
  console.log('\nTest connection with:');
  console.log(`  wscat -c "ws://localhost:${PORT}/ws?token=${BEARER_TOKEN}"`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

/**
 * PRODUCTION ENHANCEMENTS
 *
 * For production deployment, consider adding:
 *
 * 1. AI Integration:
 *    - Replace processMessage() with actual AI backend integration
 *    - Support multiple AI providers (Claude, GPT-4, local models)
 *    - Implement streaming from AI provider to client
 *
 * 2. Error Handling:
 *    - Implement retry logic for transient failures
 *    - Add structured error codes
 *    - Log errors to monitoring service
 *
 * 3. Rate Limiting:
 *    - Implement per-client rate limits
 *    - Add token bucket or sliding window algorithm
 *    - Return 429 errors when rate limit exceeded
 *
 * 4. Monitoring:
 *    - Add metrics collection (Prometheus, DataDog, etc.)
 *    - Track connection count, message rate, error rate
 *    - Set up alerts for anomalies
 *
 * 5. Security:
 *    - Use environment variables for secrets
 *    - Implement token rotation mechanism
 *    - Add input sanitization and validation
 *    - Consider client IP whitelisting
 *
 * 6. Scaling:
 *    - Use Redis for session state if multiple instances
 *    - Implement horizontal scaling with load balancer
 *    - Add connection pooling for backend services
 *
 * 7. Testing:
 *    - Add unit tests for message handling
 *    - Add integration tests for WebSocket flow
 *    - Add load tests to determine capacity
 */
