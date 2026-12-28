import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ send: vi.fn(), list: vi.fn() }));

vi.mock('./mailer', () => ({ createMailer: () => ({ emails: { send: mocks.send } }) }));
vi.mock('./notificationEmails.server', () => ({ getNotificationEmails: mocks.list }));

import { notifyHosts } from './notifyHosts';

beforeEach(() => {
    vi.clearAllMocks();
    mocks.send.mockResolvedValue({ data: { id: '1' }, error: null });
    mocks.list.mockResolvedValue(['ann@example.test', 'bob@example.test']);
});

describe('notifyHosts', () => {
    it('emails everyone on the list', async () => {
        expect(await notifyHosts('Hi', '<p>Hi</p>')).toBe(true);
        expect(mocks.send.mock.calls[0][0].to).toEqual(['ann@example.test', 'bob@example.test']);
    });

    it('leaves out the host who did it, however their address is typed', async () => {
        await notifyHosts('Hi', '<p>Hi</p>', null, 'Ann@Example.test');
        expect(mocks.send.mock.calls[0][0].to).toEqual(['bob@example.test']);
    });

    it('sends nothing when they are the only host', async () => {
        mocks.list.mockResolvedValue(['ann@example.test']);
        expect(await notifyHosts('Hi', '<p>Hi</p>', null, 'ann@example.test')).toBe(false);
        expect(mocks.send).not.toHaveBeenCalled();
    });
});
