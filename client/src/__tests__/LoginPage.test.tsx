import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { renderWithProviders } from '@/test/render';

function setup() {
  return renderWithProviders(
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>Signed in home</p>} />
      </Routes>
    </AuthProvider>,
    { route: '/login' },
  );
}

describe('LoginPage', () => {
  it('shows accessible validation errors', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the server error for wrong credentials', async () => {
    setup();
    await userEvent.type(screen.getByLabelText('Email'), 'demo@taskmaster.dev');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText('Invalid email or password', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it('signs in with the one-click demo account', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /try the demo account/i }));
    await waitFor(() => expect(screen.getByText('Signed in home')).toBeInTheDocument(), {
      timeout: 3000,
    });
  });
});
