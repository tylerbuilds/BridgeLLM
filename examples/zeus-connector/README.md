# Zeus Connector Reference Implementation

## Overview

The Zeus Connector enables the Plug-In Assistant app to connect to a Zeus AI assistant instance running on a remote VPS. Zeus is a personal AI assistant that can be self-hosted and accessed through a WebSocket interface.

This reference implementation demonstrates how to build a Zeus backend that is compatible with the Plug-In Assistant's WebSocket connector.

## What is the Zeus Connector?

The Zeus Connector is a WebSocket-based integration that allows the Plug-In Assistant mobile app to communicate with a Zeus AI assistant backend. It enables:

- Real-time bidirectional communication between the app and Zeus
- Streaming responses for a responsive user experience
- Secure authentication using Bearer tokens
- Flexible deployment on any VPS or cloud platform

## API Contract

### WebSocket Endpoint

The Zeus backend must expose a WebSocket endpoint at:

```
ws://your-domain.com/ws
```

or for secure connections:

```
wss://your-domain.com/ws
```

### Authentication

Authentication is handled via Bearer token, which can be provided in two ways:

1. **Query Parameter** (recommended for WebSocket connections):
   ```
   wss://your-domain.com/ws?token=your-bearer-token
   ```

2. **HTTP Header** (during WebSocket handshake):
   ```
   Authorization: Bearer your-bearer-token
   ```

### Message Format

#### Client to Server (Request)

The Plug-In Assistant app sends messages in the following format:

```typescript
{
  type: "message",
  content: string,      // The user's message/prompt
  timestamp: number     // Unix timestamp in milliseconds
}
```

Example:
```json
{
  "type": "message",
  "content": "What's the weather like today?",
  "timestamp": 1706025600000
}
```

#### Server to Client (Response)

The Zeus backend responds with streaming chunks:

```typescript
{
  type: "chunk",
  content: string,      // Part of the AI response
  done: boolean         // true when the response is complete
}
```

Example streaming sequence:
```json
{"type": "chunk", "content": "The ", "done": false}
{"type": "chunk", "content": "weather ", "done": false}
{"type": "chunk", "content": "is sunny.", "done": false}
{"type": "chunk", "content": "", "done": true}
```

#### Error Messages

If an error occurs, the server should send:

```typescript
{
  type: "error",
  message: string       // Error description
}
```

Example:
```json
{
  "type": "error",
  "message": "Authentication failed"
}
```

## Configuration in Plug-In Assistant

### Step 1: Deploy Your Zeus Backend

Deploy the Zeus backend to your VPS using the example implementation provided in `zeus-backend-example.ts`.

Ensure your backend is:
- Accessible via a public domain or IP
- Secured with HTTPS/WSS (recommended for production)
- Running and accepting WebSocket connections

### Step 2: Configure the App

In the Plug-In Assistant app, configure the Zeus connector with:

1. **WebSocket URL**: Your Zeus backend WebSocket endpoint
   - Example: `wss://zeus.yourdomain.com/ws`

2. **Bearer Token**: Your authentication token
   - Generate a secure token for authentication
   - Store it securely in the app's configuration

3. **Connection Settings** (optional):
   - Reconnection attempts
   - Timeout values
   - Ping/pong intervals

### Step 3: Test the Connection

Use the app's built-in connection test feature to verify:
- WebSocket connection establishes successfully
- Authentication is accepted
- Messages can be sent and received
- Streaming responses work correctly

## Security Considerations

### Production Deployment

For production deployments, ensure:

1. **Use WSS (WebSocket Secure)**: Always use encrypted WebSocket connections
2. **Strong Bearer Tokens**: Generate cryptographically secure random tokens
3. **Token Rotation**: Implement periodic token rotation
4. **Rate Limiting**: Protect against abuse with rate limits
5. **Input Validation**: Validate all incoming messages
6. **CORS Configuration**: Configure appropriate CORS headers
7. **Firewall Rules**: Restrict access to known IP ranges if possible

### Example nginx Configuration

If deploying behind nginx:

```nginx
server {
    listen 443 ssl;
    server_name zeus.yourdomain.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location /ws {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket timeouts
        proxy_connect_timeout 7d;
        proxy_send_timeout 7d;
        proxy_read_timeout 7d;
    }
}
```

## Backend Implementation

See `zeus-backend-example.ts` for a complete reference implementation using Express and the `ws` library.

## Troubleshooting

### Connection Issues

- **Cannot connect**: Verify the WebSocket URL is correct and the server is running
- **Authentication fails**: Check that the Bearer token matches on both client and server
- **Connection drops**: Implement heartbeat/ping-pong mechanism to keep connection alive

### Message Issues

- **No response**: Verify the message format matches the expected contract
- **Incomplete responses**: Ensure the final chunk has `done: true`
- **Slow responses**: Check network latency and backend processing time

## Further Reading

- WebSocket Protocol: https://tools.ietf.org/html/rfc6455
- WebSocket Security: https://owasp.org/www-community/attacks/WebSocket_Security
- Zeus Documentation: [Link to Zeus docs if available]
