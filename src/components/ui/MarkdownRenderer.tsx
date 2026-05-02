import React from 'react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  // Simple markdown parser for basic formatting
  const parseMarkdown = (rawText: string): JSX.Element => {
    const text = typeof rawText === 'string' ? rawText : '';
    // Split by lines to handle list items and paragraphs
    const lines = String(text ?? '').split('\n');
    const elements: JSX.Element[] = [];
    let currentParagraph: string[] = [];
    let inList = false;
    let listItems: string[] = [];

    const flushParagraph = () => {
      if (currentParagraph.length > 0) {
        const paragraphText = currentParagraph.join(' ').trim();
        if (paragraphText) {
          elements.push(
            <p key={elements.length} className="mb-3 leading-relaxed">
              {parseInlineMarkdown(paragraphText)}
            </p>
          );
        }
        currentParagraph = [];
      }
    };

    const flushList = () => {
      if (listItems.length > 0) {
        elements.push(
          <ul key={elements.length} className="mb-3 ml-4 space-y-1">
            {listItems.map((item, index) => (
              <li key={index} className="list-disc leading-relaxed">
                {parseInlineMarkdown(item)}
              </li>
            ))}
          </ul>
        );
        listItems = [];
        inList = false;
      }
    };

    lines.forEach((line) => {
      const trimmedLine = line.trim();

      // Handle empty lines
      if (!trimmedLine) {
        if (inList) {
          flushList();
        } else {
          flushParagraph();
        }
        return;
      }

      // Handle list items (*, -, +)
      const listMatch = trimmedLine.match(/^[*\-+]\s+(.+)/);
      if (listMatch) {
        if (!inList) {
          flushParagraph();
          inList = true;
        }
        listItems.push(listMatch[1]);
        return;
      }

      // Handle headers
      const headerMatch = trimmedLine.match(/^(#{1,6})\s+(.+)/);
      if (headerMatch) {
        flushParagraph();
        flushList();
        const level = headerMatch[1].length;
        const HeaderTag = `h${Math.min(level + 2, 6)}` as keyof JSX.IntrinsicElements;
        const headerClasses = {
          1: 'text-lg font-bold mb-3 text-brown-800 dark:text-brown-200',
          2: 'text-base font-bold mb-2 text-brown-800 dark:text-brown-200',
          3: 'text-sm font-semibold mb-2 text-brown-700 dark:text-brown-300',
        }[level] || 'text-sm font-medium mb-1 text-brown-700 dark:text-brown-300';

        elements.push(
          <HeaderTag key={elements.length} className={headerClasses}>
            {parseInlineMarkdown(headerMatch[2])}
          </HeaderTag>
        );
        return;
      }

      // Regular text
      if (inList) {
        flushList();
      }
      currentParagraph.push(line);
    });

    // Flush any remaining content
    flushParagraph();
    flushList();

    return <>{elements}</>;
  };

  const parseInlineMarkdown = (rawText: string): (string | JSX.Element)[] => {
    const text = typeof rawText === 'string' ? rawText : '';
    const parts: (string | JSX.Element)[] = [];
    let currentText = text;
    let keyCounter = 0;

    // Handle **bold** text
    currentText = currentText.replace(/\*\*(.*?)\*\*/g, (_, content) => {
      const placeholder = `__BOLD_${keyCounter}__`;
      parts.push(
        <strong key={`bold-${keyCounter}`} className="font-semibold text-brown-900 dark:text-brown-100">
          {content}
        </strong>
      );
      keyCounter++;
      return placeholder;
    });

    // Handle *italic* text
    currentText = currentText.replace(/\*(.*?)\*/g, (_, content) => {
      const placeholder = `__ITALIC_${keyCounter}__`;
      parts.push(
        <em key={`italic-${keyCounter}`} className="italic text-brown-800 dark:text-brown-200">
          {content}
        </em>
      );
      keyCounter++;
      return placeholder;
    });

    // Handle `code` text
    currentText = currentText.replace(/`(.*?)`/g, (_, content) => {
      const placeholder = `__CODE_${keyCounter}__`;
      parts.push(
        <code key={`code-${keyCounter}`} className="px-1.5 py-0.5 bg-brown-100 dark:bg-brown-700 text-brown-800 dark:text-brown-200 rounded text-xs font-mono">
          {content}
        </code>
      );
      keyCounter++;
      return placeholder;
    });

    // Split by placeholders and rebuild
    const segments = String(currentText ?? '').split(/(__(?:BOLD|ITALIC|CODE)_\d+__)/);
    const result: (string | JSX.Element)[] = [];

    segments.forEach((segment) => {
      const placeholderMatch = segment.match(/__(?:BOLD|ITALIC|CODE)_(\d+)__/);
      if (placeholderMatch) {
        const elementIndex = parseInt(placeholderMatch[1]);
        const element = parts.find((part) =>
          React.isValidElement(part) &&
          (part.key as string)?.includes(`-${elementIndex}`)
        );
        if (element) {
          result.push(element);
        }
      } else if (segment) {
        result.push(segment);
      }
    });

    return result.length > 0 ? result : [text];
  };

  return (
    <div className={`prose prose-sm max-w-none ${className}`}>
      {parseMarkdown(content)}
    </div>
  );
};

export default MarkdownRenderer;
