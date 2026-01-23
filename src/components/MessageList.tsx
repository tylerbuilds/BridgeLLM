import { useRef, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import type { Message } from '../stores/assistant';

interface MessageListProps {
  messages: Message[];
  isThinking?: boolean;
}

export function MessageList({ messages, isThinking }: MessageListProps) {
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
          />
        ))}

        {isThinking && (
          <motion.div
            key="thinking"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.1 }}
            className="flex justify-start"
          >
            <div className="bg-[var(--color-bg-inset)] border border-[var(--color-accent)] px-3 py-2 max-w-[85%] text-[var(--color-text-main)] text-sm">
              [PROCESSING...]
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MessageBubble({ message, isLatest }: { message: Message; isLatest: boolean }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className={clsx('flex', isUser ? 'justify-end' : 'justify-start')}
    >
      <div
        className={clsx(
          'px-3 py-2 max-w-[85%] break-words text-sm shadow-none',
          isUser
            ? 'bg-[var(--color-accent-dim)] border border-[var(--color-accent)] text-[var(--color-bg-base)]' // Invert for user
            : 'bg-[var(--color-bg-base)] border border-[var(--color-border-light)] text-[var(--color-text-main)]'
        )}
      >
        <div className="text-xs mb-0.5 opacity-70 uppercase tracking-widest border-b border-dashed border-[currentColor] pb-1 mb-2">
          {isUser ? 'USER' : 'CPU'} :: {new Date(message.timestamp).toLocaleTimeString([], { hour12: false })}
        </div>
        {isLatest && !isUser ? (
          <TypewriterText text={message.content} />
        ) : (
          <p className="whitespace-pre-wrap leading-tight">{message.content}</p>
        )}
      </div>
    </motion.div>
  );
}

function TypewriterText({ text }: { text: string }) {
  const [displayedText, setDisplayedText] = useState('');
  const [isComplete, setIsComplete] = useState(false);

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
    <p className="whitespace-pre-wrap leading-tight">
      {displayedText}
      {!isComplete && (
        <span className="inline-block w-2 h-3 bg-[var(--color-accent)] ml-0.5 align-middle animate-pulse" />
      )}
    </p>
  );
}
