import type { ReactNode } from 'react';
import type { AsyncState } from '../../../src/utils/asyncState';
import { Button } from './Button';
import { Icon } from './Icon';

/**
 * A page's data from its controller: a loading placeholder, the error with "Try again", or the
 * content. While loading, the region is marked busy so screen readers wait for it.
 */
export function AsyncContent<T>({ state, onRetry, children, skeleton = 'list' }: { state: AsyncState<T>; onRetry?: () => void; children: (data: T) => ReactNode; skeleton?: 'list' | 'cards' | 'none' }) {
  if (state.status === 'loading') {
    return (
      <div className="loading" aria-busy="true" role="status">
        <span className="visually-hidden">Loading…</span>
        {skeleton !== 'none' && <Skeleton kind={skeleton} />}
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="error-state" role="alert">
        <Icon name="cloud-off" size={36} />
        <p>{state.error}</p>
        {onRetry && (
          <Button variant="secondary" icon="refresh" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }
  return <>{children(state.data)}</>;
}

function Skeleton({ kind }: { kind: 'list' | 'cards' }) {
  const rows = kind === 'cards' ? 3 : 6;
  return (
    <div className={`skeleton skeleton--${kind}`} aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton__item" />
      ))}
    </div>
  );
}
