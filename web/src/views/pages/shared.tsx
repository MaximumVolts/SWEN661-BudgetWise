import type { TransactionItem } from '../../../../src/models/transaction';
import { Amount } from '../../ui/money';
import { ListRow } from '../../ui/page';

/** A transaction in a list: merchant, what it was, and the amount (money in is signed +). */
export function TransactionRow({ t, onOpen }: { t: TransactionItem; onOpen(id: string): void }) {
  return (
    <ListRow
      iconKey={t.iconKey}
      highlight={t.highlight}
      title={t.title}
      subtitle={t.subtitle}
      trailing={<Amount value={t.amount} signed />}
      onClick={() => onOpen(t.id)}
      label={`${t.title}, ${t.subtitle}, ${t.amount < 0 ? 'spent' : 'received'} ${Math.abs(t.amount).toFixed(2)} dollars`}
    />
  );
}
