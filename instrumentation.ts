import type { Instrumentation } from 'next';

// Next.js calls this when a page or API route crashes while answering a visitor
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const message = error instanceof Error ? error.message : '';
    // Robots asking for things that were never there, and visitors who left before the answer
    if (/Failed to find Server Action|^aborted$|ECONNRESET|ResponseAborted/.test(message)) return;

    const { deviceName, reportError, safeMessage } = await import('./app/libs/errorReports');
    const { cleanPath } = await import('./app/libs/cleanPath');
    const agent = request.headers['user-agent'];
    await reportError({
        what: context.routeType === 'render' ? "a page didn't load" : "the site couldn't do what they asked",
        page: `${request.method} ${cleanPath(request.path)}`.replace(/^GET /, ''),
        message: safeMessage(error),
        device: deviceName(Array.isArray(agent) ? agent[0] : agent),
    });
};
