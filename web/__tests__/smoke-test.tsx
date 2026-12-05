import { screen } from '@testing-library/react';
import { renderApp } from './support/app';

test('the app opens on Home for a signed-in user', async () => {
  await renderApp('/');
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
});
