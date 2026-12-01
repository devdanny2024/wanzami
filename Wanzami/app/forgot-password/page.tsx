'use client';
import { Suspense } from 'react';
import { AccountRecovery, RecoveryFallback } from '@/components/auth/AccountRecovery';
export default function Page() { return <Suspense fallback={<RecoveryFallback />}><AccountRecovery mode="forgot" /></Suspense>; }
