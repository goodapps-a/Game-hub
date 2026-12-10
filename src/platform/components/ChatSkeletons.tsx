import React from 'react';

interface ChatListSkeletonProps {
  count?: number;
}

/**
 * Telegram/WhatsApp-style shimmering shadow placeholder rows displayed
 * while friend conversations or group lists are hydrating from the server.
 */
export const ChatListSkeleton: React.FC<ChatListSkeletonProps> = ({
  count = 5,
}) => {
  const widths = [
    ['w-28', 'w-48'],
    ['w-24', 'w-40'],
    ['w-32', 'w-52'],
    ['w-20', 'w-36'],
    ['w-28', 'w-44'],
    ['w-24', 'w-40'],
  ];

  return (
    <div
      data-testid="friends-chat-skeleton-list"
      aria-label="در حال بارگذاری گفتگوها"
      aria-busy="true"
      className="divide-y divide-[var(--eyvan-line)]"
    >
      {Array.from({ length: count }).map((_, idx) => {
        const [nameW, previewW] = widths[idx % widths.length];
        return (
          <div
            key={idx}
            className="flex items-center gap-3 px-3.5 py-3"
          >
            {/* Avatar shadow circle */}
            <div className="w-11 h-11 rounded-full shrink-0 eyvan-skeleton-shimmer" />
            {/* Name + last message preview shadows */}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className={`h-3.5 rounded-md ${nameW} eyvan-skeleton-shimmer`} />
                <div className="h-2.5 w-10 rounded-md eyvan-skeleton-shimmer shrink-0" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className={`h-2.5 rounded-md ${previewW} max-w-[78%] eyvan-skeleton-shimmer opacity-80`} />
                {idx % 2 === 0 && (
                  <div className="w-5 h-5 rounded-full eyvan-skeleton-shimmer shrink-0 opacity-75" />
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Alternating incoming/outgoing shimmering message bubble placeholders shown
 * inside PrivateChatPanel and Group Chat while message history loads.
 */
export const ChatMessagesSkeleton: React.FC = () => {
  const rows: readonly { mine: boolean; w: string; h: string }[] = [
    { mine: false, w: 'w-48 sm:w-64', h: 'h-12' },
    { mine: true, w: 'w-36 sm:w-52', h: 'h-10' },
    { mine: false, w: 'w-56 sm:w-72', h: 'h-14' },
    { mine: true, w: 'w-44 sm:w-60', h: 'h-12' },
    { mine: false, w: 'w-32 sm:w-44', h: 'h-10' },
  ];

  return (
    <div
      data-testid="chat-messages-skeleton"
      aria-label="در حال دریافت پیام‌ها"
      aria-busy="true"
      className="py-4 px-1 space-y-3"
    >
      {rows.map((row, idx) => (
        <div
          key={idx}
          className={`flex ${row.mine ? 'justify-start' : 'justify-end'}`}
        >
          <div
            className={`${row.w} ${row.h} rounded-2xl eyvan-skeleton-shimmer ${
              row.mine ? 'rounded-tr-sm' : 'rounded-tl-sm'
            }`}
          />
        </div>
      ))}
    </div>
  );
};
