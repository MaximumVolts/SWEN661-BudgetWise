import type { TransactionItem } from '../../../../src/models/transaction';
import { Amount } from '../../ui/money';
import { ListRow } from '../../ui/page';

/**
 * A transaction in a list: merchant, what it was, and the amount (money in is signed +). Its name
 * is its visible text (WCAG 2.5.3, so speech users can say what they see), with "Spent" or
 * "Received" before the amount for screen readers.
 */
export function TransactionRow({ t, onOpen }: { t: TransactionItem; onOpen(id: string): void }) {
  return (
    <ListRow
      iconKey={t.iconKey}
      highlight={t.highlight}
      title={t.title}
      subtitle={t.subtitle}
      trailing={
        <>
          <span className="visually-hidden">{t.amount < 0 ? 'Spent ' : 'Received '}</span>
          <Amount value={t.amount} signed />
        </>
      }
      onClick={() => onOpen(t.id)}
    />
  );
}
