'use client';
import { SignInExperience } from './auth/SignInExperience';
export function AuthPage({ onAuth, onShowSignup }: { onAuth: () => void; onShowSignup: () => void }) {
  return <SignInExperience audience="viewer" onAuth={onAuth} onShowSignup={onShowSignup} />;
}
