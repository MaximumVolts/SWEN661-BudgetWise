import { useEffect } from 'react';

/** Names the browser tab (and the history entry) after the page on screen: "Budgets · Pace". */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Pace` : 'Pace';
  }, [title]);
}
