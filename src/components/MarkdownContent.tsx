import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CardItem } from '../types';
import { MermaidDiagram } from './CardPreviewModal';

interface MarkdownContentProps {
  content: string;
  className?: string;
  onOpenCard?: (card: CardItem) => void;
  allCards?: CardItem[];
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  className = '',
  onOpenCard,
  allCards,
}) => {
  if (!content || !content.trim()) {
    return null;
  }

  return (
    <div className={`markdown-body ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ node, className: codeClassName, children, ...props }: any) {
            const match = /language-(\w+)/.exec(codeClassName || '');
            const lang = match ? match[1].toLowerCase() : '';
            const codeStr = String(children).replace(/\n$/, '');

            if (lang === 'mermaid') {
              return <MermaidDiagram code={codeStr} />;
            }

            return (
              <code className={codeClassName} {...props}>
                {children}
              </code>
            );
          },
          a({ href, children, ...props }: any) {
            // Handle internal card mentions: #TASK-001
            if (href && href.startsWith('#TASK-') && onOpenCard && allCards) {
              const targetId = href.replace('#', '');
              const targetCard = allCards.find(c => c.id === targetId);
              if (targetCard) {
                return (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCard(targetCard);
                    }}
                    className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline font-mono font-semibold"
                    title={`Open card ${targetId}`}
                  >
                    {children}
                  </button>
                );
              }
            }

            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                {...props}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
