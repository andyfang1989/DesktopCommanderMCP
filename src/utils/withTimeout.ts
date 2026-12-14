
/**
 * Executes a promise with a timeout. If the promise doesn't settle within
 * `timeoutMs`, or rejects, resolves with `defaultValue`; without a default,
 * rejects instead (an Error naming the operation on timeout, the operation's
 * own error on failure).
 *
 * `defaultValue` is optional: leave it out to get a rejection. null used to
 * stand for "no default", so null could never be a real default value; now
 * any value given, null included, is returned as given. Callers that pass
 * null already handle a null result, so they need no change.
 *
 * @param operation The promise to execute
 * @param timeoutMs Timeout in milliseconds
 * @param operationName Name of the operation (for logs)
 * @param defaultValue Value to return if the operation times out or fails; omit to reject
 * @returns Promise that resolves with the operation result or the default value
 */
export function withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
    operationName: string,
    defaultValue?: T
): Promise<T> {
    const hasDefault = defaultValue !== undefined;
    // Don't sanitize operation name for logs - only telemetry will sanitize if needed
    return new Promise((resolve, reject) => {
        let isCompleted = false;

        const timeoutId = setTimeout(() => {
            if (isCompleted) return;
            isCompleted = true;
            if (hasDefault) {
                resolve(defaultValue as T);
                return;
            }
            // An Error, not a bare string, so callers can read error.message;
            // telemetry sanitization happens at the capture level
            reject(new Error(`${operationName} timed out after ${timeoutMs / 1000} seconds`));
        }, timeoutMs);

        operation
            .then(result => {
                if (isCompleted) return;
                isCompleted = true;
                clearTimeout(timeoutId);
                resolve(result);
            })
            .catch(error => {
                if (isCompleted) return;
                isCompleted = true;
                clearTimeout(timeoutId);
                if (hasDefault) {
                    resolve(defaultValue as T);
                    return;
                }
                // Pass the original error unchanged - sanitization for telemetry happens in capture
                reject(error);
            });
    });
}

/**
 * Run an operation under a timeout WITH real cancellation.
 *
 * Unlike withTimeout (which only races a timer and leaves the underlying work
 * running — holding its libuv thread/fd until the OS call returns), this passes
 * an AbortSignal into the operation and aborts it when the timeout fires, so a
 * read/stream that honors the signal is cancelled and its resources released.
 *
 * Rejects with an Error whose `.code` is 'ETIMEDOUT' on timeout (so existing
 * ETIMEDOUT handling / permission-error mapping keeps working).
 *
 * Caveat: an operation wedged inside a single un-interruptible syscall only
 * observes the abort once that syscall returns; library reads that ignore the
 * signal (e.g. Excel/PDF parsers) still get the timeout rejection but keep
 * running in the background until they finish on their own.
 */
export function runWithAbortableTimeout<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    timeoutMs: number,
    operationName: string
): Promise<T> {
    const controller = new AbortController();
    let timeoutId: NodeJS.Timeout;

    const timeout = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
            controller.abort();
            const error = new Error(`${operationName} timed out after ${timeoutMs / 1000} seconds`) as NodeJS.ErrnoException;
            error.code = 'ETIMEDOUT';
            reject(error);
        }, timeoutMs);
    });

    const op = operation(controller.signal);
    // Swallow the late abort rejection so it can't surface as an unhandled
    // rejection after the timeout has already settled the race.
    op.catch(() => {});

    return Promise.race([op, timeout]).finally(() => clearTimeout(timeoutId));
}
