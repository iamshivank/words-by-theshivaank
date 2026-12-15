import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

function openLogin(path = '/login', status = 204) {
  const post = vi.fn();
  vi.stubGlobal('fetch', (url: string, options: RequestInit) => {
    if (options.method === 'POST') {
      post(url, options.body);
      return Promise.resolve(new Response(null, { status }));
    }
    return Promise.resolve(
      Response.json(url.endsWith('/auth/me') ? { authenticated: false } : null),
    );
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { post, user: userEvent.setup() };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('password recovery', () => {
  it('reuses the email, sends only that address and clears the login password', async () => {
    const { user, post } = openLogin();
    await user.type(screen.getByLabelText('Email'), 'owner@example.com');
    await user.type(screen.getByLabelText('Password'), 'something');
    await user.click(screen.getByText('Forgot password?'));
    await user.click(screen.getByText('Send link'));
    expect(await screen.findByRole('status')).toHaveTextContent('15 minutes');
    expect(post).toHaveBeenCalledWith(
      '/api/v1/auth/forgot-password',
      JSON.stringify({ email: 'owner@example.com' }),
    );
    await user.click(screen.getByText('Back to sign in'));
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });
  it('requires matching passwords and returns to sign in', async () => {
    const token = 'x'.repeat(43);
    const { user, post } = openLogin('/login#reset=' + token);
    const value = 'my new passphrase';
    await user.type(screen.getByLabelText('New password'), value);
    await user.type(screen.getByLabelText('Confirm password'), value + '!');
    await user.click(screen.getByText('Update password'));
    expect(await screen.findByRole('alert')).toHaveTextContent('do not match');
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Confirm password'), '{Backspace}');
    await user.click(screen.getByText('Update password'));
    expect(await screen.findByRole('status')).toHaveTextContent('Password updated');
    expect(post).toHaveBeenCalledWith(
      '/api/v1/auth/reset-password',
      JSON.stringify({ token, newPassword: value }),
    );
  });
  it('offers a fresh link after an expired one', async () => {
    const { user } = openLogin('/login#reset=expired', 400);
    for (const label of ['New password', 'Confirm password'])
      await user.type(screen.getByLabelText(label), 'my new passphrase');
    await user.click(screen.getByText('Update password'));
    expect(await screen.findByRole('alert')).toHaveTextContent('expired');
    await user.click(screen.getByText('Request a new link'));
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });
});
