import { Message } from '../types';

interface Page {
  messages: Message[];
  total: number;
}

export interface CacheData {
  pages: Page[];
  pageParams: unknown[];
}

interface UpdateResult {
  messages: Message[];
  total: number;
}

/**
 * Safely redistributes updated messages back into the React Query infinite scroll pages.
 * It ensures that the first page absorbs any count differences (new messages) 
 * while maintaining the original structure of subsequent pages.
 */
export const redistributeMessagesToPages = (
  oldData: CacheData | undefined,
  updateResult: UpdateResult
): CacheData | undefined => {
  if (!oldData || !oldData.pages || oldData.pages.length === 0) return oldData;

  const currentFlatMessages = oldData.pages.flatMap(p => p.messages);
  const newMessages = [...updateResult.messages];
  const diff = newMessages.length - currentFlatMessages.length;

  return {
    ...oldData,
    pages: oldData.pages.map((page, idx) => {
      // Calculate how many messages this page should hold.
      // The first page (idx 0) handles the difference in total count.
      const targetCount = page.messages.length + (idx === 0 ? diff : 0);
      
      // Extract the messages for this page from the sorted pool
      const pageMsgs = newMessages.splice(0, Math.max(0, targetCount));
      
      return {
        ...page,
        messages: pageMsgs,
        total: updateResult.total
      };
    })
  };
};
