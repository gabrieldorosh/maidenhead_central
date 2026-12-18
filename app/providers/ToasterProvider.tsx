'use client';

import { Toaster } from 'react-hot-toast';

// Short notices for small things (saved, signed in). Big moments, like a
// booking request being sent, get their own confirmation dialog instead.
const ToasterProvider = () => {
    return (
        <Toaster
            position="top-center"
            containerStyle={{ top: 88 }}
            toastOptions={{
                duration: 5000,
                style: {
                    background: '#ffffff',
                    color: '#0d1b3a',
                    border: '1px solid #e3e8f1',
                    borderRadius: '14px',
                    padding: '12px 16px',
                    fontSize: '15px',
                    fontWeight: 600,
                    maxWidth: '440px',
                    boxShadow: '0 24px 48px -24px rgba(0, 40, 110, 0.45)',
                },
                success: { iconTheme: { primary: '#0047ab', secondary: '#ffffff' } },
                error: { duration: 7000, iconTheme: { primary: '#b91c1c', secondary: '#ffffff' } },
            }}
        />
    );
}

export default ToasterProvider;
