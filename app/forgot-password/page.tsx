import type { Metadata } from 'next';

import ForgotPasswordClient from './ForgotPasswordClient';

export const metadata: Metadata = { title: 'Forgot your password?', robots: { index: false } };

export default function ForgotPasswordPage() {
    return <ForgotPasswordClient />;
}
