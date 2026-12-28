import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), create: vi.fn() }));
vi.mock('resend', () => ({ Resend: class { emails = { send: mocks.send }; } }));
vi.mock('./prismadb', () => ({ default: { demoEmail: { create: mocks.create } } }));

import { createMailer } from './mailer';

const payload = { from: 'MC <hi@example.test>', to: 'guest@example.test', replyTo: 'host@example.test', subject: 'Hello', html: '<p>Hi</p>' };

describe('createMailer', () => {
    beforeEach(() => {
        mocks.send.mockReset().mockResolvedValue({ data: { id: 'resend-1' }, error: null });
        mocks.create.mockReset().mockResolvedValue({ id: 'demo-1' });
    });
    afterEach(() => vi.unstubAllEnvs());

    it('sends with Resend on the live site', async () => {
        vi.stubEnv('DEMO_MODE', '');
        const result = await createMailer().emails.send(payload);
        expect(mocks.send).toHaveBeenCalledWith(payload);
        expect(mocks.create).not.toHaveBeenCalled();
        expect(result.data?.id).toBe('resend-1');
    });

    it('never sends in the demo: saves the email to the demo inbox', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        const result = await createMailer().emails.send(payload);
        expect(mocks.send).not.toHaveBeenCalled();
        expect(mocks.create).toHaveBeenCalledWith({
            data: {
                from: 'MC <hi@example.test>',
                to: ['guest@example.test'],
                cc: [],
                bcc: [],
                replyTo: ['host@example.test'],
                subject: 'Hello',
                html: '<p>Hi</p>',
                text: null,
            },
        });
        expect(result).toMatchObject({ data: { id: 'demo-1' }, error: null });
    });

    it('names a sender in the demo when none is set', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        await createMailer().emails.send({ ...payload, from: 'Maidenhead Central <undefined>' });
        expect(mocks.create.mock.calls[0][0].data.from).toBe('Maidenhead Central (demo) <demo@demo.maidenhead.test>');
    });

    it('reports an error instead of sending when the demo inbox fails', async () => {
        vi.stubEnv('DEMO_MODE', 'true');
        mocks.create.mockRejectedValue(new Error('db down'));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const result = await createMailer().emails.send(payload);
        expect(mocks.send).not.toHaveBeenCalled();
        expect(result.error).toBeTruthy();
    });
});
