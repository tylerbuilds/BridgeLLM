import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import type { Message } from '../stores/assistant';

interface MessageListProps {
  messages: Message[];
  isThinking?: boolean;
  onRegenerate?: (messageId: string) => void;
}

export function MessageList({ messages, isThinking, onRegenerate }: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Smooth scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, isThinking]);

  if (messages.length === 0 && !isThinking) {
    return (
      <div className="h-full flex items-center justify-center text-[var(--color-text-secondary)] p-4 font-[family-name:var(--font-main)]">
        <p className="text-center text-base crt-text">
          READY.
          <br />
          WAITING FOR INPUT...
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto overflow-x-hidden p-2 space-y-2 scroll-smooth font-[family-name:var(--font-main)]"
      style={{ scrollBehavior: 'smooth' }}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {messages.map((message, index) => (
          <MessageBubble
            key={message.id}
            message={message}
            isLatest={index === messages.length - 1}
            onRegenerate={onRegenerate}
          />
        ))}

        {isThinking && <ThinkingIndicator />}
      </AnimatePresence>
    </div>
  );
}

// Animated typing indicator
function ThinkingIndicator() {
  return (
    <motion.div
      key="thinking"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.15 }}
      className="flex justify-start"
    >
      <div className="bg-[var(--color-bg-inset)] border border-[var(--color-accent)] px-3 py-2 max-w-[85%] text-[var(--color-text-main)] text-sm flex items-center gap-2">
        <span className="opacity-70">CPU</span>
        <div className="flex gap-1">
          <motion.span
            className="w-2 h-2 bg-[var(--color-accent)] rounded-full"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: 0 }}
          />
          <motion.span
            className="w-2 h-2 bg-[var(--color-accent)] rounded-full"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
          />
          <motion.span
            className="w-2 h-2 bg-[var(--color-accent)] rounded-full"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
          />
        </div>
      </div>
    </motion.div>
  );
}

interface MessageBubbleProps {
  message: Message;
  isLatest: boolean;
  onRegenerate?: (messageId: string) => void;
}

function MessageBubble({ message, isLatest, onRegenerate }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API not available or permission denied
      console.warn('Clipboard write failed');
    }
  }, [message.content]);

  const handleRegenerate = useCallback(() => {
    onRegenerate?.(message.id);
  }, [message.id, onRegenerate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className={clsx('flex group', isUser ? 'justify-end' : 'justify-start')}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      <div
        className={clsx(
          'px-3 py-2 max-w-[85%] break-words text-sm shadow-none relative',
          isUser
            ? 'bg-[var(--color-accent-dim)] border border-[var(--color-accent)] text-[var(--color-bg-base)]'
            : 'bg-[var(--color-bg-base)] border border-[var(--color-border-light)] text-[var(--color-text-main)]'
        )}
      >
        <div className="text-xs mb-0.5 opacity-70 uppercase tracking-widest border-b border-dashed border-[currentColor] pb-1 mb-2 flex justify-between items-center">
          <span>{isUser ? 'USER' : 'CPU'} :: {new Date(message.timestamp).toLocaleTimeString([], { hour12: false })}</span>

          {/* Message Actions */}
          <AnimatePresence>
            {showActions && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="flex gap-2 ml-2"
              >
                <button
                  onClick={handleCopy}
                  className="text-[10px] hover:text-[var(--color-accent)] transition-colors"
                  title="Copy message"
                >
                  {copied ? '[OK]' : '[CPY]'}
                </button>
                {!isUser && onRegenerate && (
                  <button
                    onClick={handleRegenerate}
                    className="text-[10px] hover:text-[var(--color-accent)] transition-colors"
                    title="Regenerate response"
                  >
                    [RGN]
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isLatest && !isUser ? (
          <TypewriterText text={message.content} />
        ) : (
          <MarkdownText text={message.content} />
        )}
      </div>
    </motion.div>
  );
}

// Simple markdown renderer (no external deps)
function MarkdownText({ text }: { text: string }) {
  const rendered = renderMarkdown(text);
  return (
    <div
      className="whitespace-pre-wrap leading-relaxed markdown-content"
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  );
}

// Validate URL to prevent XSS via dangerous URL schemes
function isSafeUrl(url: string): boolean {
  const trimmed = url.trim().toLowerCase();

  // Explicitly block dangerous schemes
  const dangerousSchemes = [
    'javascript:', 'vbscript:', 'data:', 'blob:',
    'file:', 'ftp:', 'jar:', 'about:'
  ];
  if (dangerousSchemes.some(scheme => trimmed.startsWith(scheme))) {
    return false;
  }

  // Only allow http, https, mailto, and relative URLs
  return trimmed.startsWith('http://') ||
         trimmed.startsWith('https://') ||
         trimmed.startsWith('mailto:') ||
         trimmed.startsWith('/') ||
         trimmed.startsWith('#') ||
         (!trimmed.includes(':') && !trimmed.startsWith('//'));
}

function renderMarkdown(text: string): string {
  let html = text
    // Escape HTML first
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Code blocks (```)
    .replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre class="code-block"><code>$2</code></pre>')
    // Inline code (`)
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    // Bold (**)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    // Italic (*)
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // Links [text](url) - with XSS protection
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, linkText, url) => {
      if (isSafeUrl(url)) {
        // Escape url to prevent attribute injection
        const safeUrl = url.replace(/"/g, '&quot;');
        return `<a href="${safeUrl}" class="text-[var(--color-accent)] underline" target="_blank" rel="noopener noreferrer">${linkText}</a>`;
      }
      // Unsafe URL - just show the text
      return linkText;
    })
    // Line breaks
    .replace(/\n/g, '<br />');

  return html;
}

function TypewriterText({ text }: { text: string }) {
  const [displayedText, setDisplayedText] = useState('');
  const [isComplete, setIsComplete] = useState(false);
  const prevTextRef = useRef(text);

  // Reset when text changes
  useEffect(() => {
    if (text !== prevTextRef.current) {
      setDisplayedText('');
      setIsComplete(false);
      prevTextRef.current = text;
    }
  }, [text]);

  useEffect(() => {
    if (isComplete) return;

    // If text is short, show it all at once
    if (text.length < 50) {
      setDisplayedText(text);
      setIsComplete(true);
      return;
    }

    let index = 0;
    const chunkSize = 5;
    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText(text.slice(0, index + chunkSize));
        index += chunkSize;
      } else {
        setDisplayedText(text);
        setIsComplete(true);
        clearInterval(interval);
      }
    }, 5);

    return () => clearInterval(interval);
  }, [text, isComplete]);

  return (
    <div className="whitespace-pre-wrap leading-relaxed">
      {isComplete ? (
        <MarkdownText text={displayedText} />
      ) : (
        <>
          {displayedText}
          <span className="inline-block w-2 h-3 bg-[var(--color-accent)] ml-0.5 align-middle animate-pulse" />
        </>
      )}
    </div>
  );
}
