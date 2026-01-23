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
      <div className="h-full flex items-center justify-center text-neutral-500 p-4">
        <p className="text-center text-sm">
          Say "Hey Assistant" or press Ctrl+Space to start
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto overflow-x-hidden p-4 space-y-3 scroll-smooth"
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
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex justify-start"
          >
            <div className="bg-surface rounded-2xl rounded-bl-sm px-4 py-3 max-w-[85%]">
              <ThinkingDots />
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
      layout
      initial={{ opacity: 0, y: 20, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{
        duration: 0.3,
        ease: [0.4, 0, 0.2, 1],
        layout: { duration: 0.2 },
      }}
      className={clsx('flex', isUser ? 'justify-end' : 'justify-start')}
    >
      <motion.div
        initial={isLatest && !isUser ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className={clsx(
          'rounded-2xl px-4 py-2.5 max-w-[85%] break-words shadow-sm',
          isUser
            ? 'bg-primary text-white rounded-br-sm'
            : 'bg-surface text-neutral-100 rounded-bl-sm border border-neutral-700/50'
        )}
      >
        {isLatest && !isUser ? (
          <TypewriterText text={message.content} />
        ) : (
          <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
        )}
        <p className="text-[10px] opacity-40 mt-1.5">
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      </motion.div>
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
    const chunkSize = 3; // Characters per tick for faster animation
    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText(text.slice(0, index + chunkSize));
        index += chunkSize;
      } else {
        setDisplayedText(text);
        setIsComplete(true);
        clearInterval(interval);
      }
    }, 10); // 10ms per chunk = fast but visible

    return () => clearInterval(interval);
  }, [text, isComplete]);

  return (
    <p className="text-sm whitespace-pre-wrap leading-relaxed">
      {displayedText}
      {!isComplete && (
        <motion.span
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.5, repeat: Infinity }}
          className="inline-block w-0.5 h-4 bg-primary ml-0.5 align-middle"
        />
      )}
    </p>
  );
}

function ThinkingDots() {
  return (
    <div className="flex space-x-1.5 py-1">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-2 h-2 bg-neutral-400 rounded-full"
          animate={{
            y: [0, -6, 0],
            opacity: [0.5, 1, 0.5],
          }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            delay: i * 0.15,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}
