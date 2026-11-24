/** One codebase, two sites. NEXT_PUBLIC_APP_MODE=manager makes the manager dashboard site; anything else is the student app. */
export const MANAGER_MODE = process.env.NEXT_PUBLIC_APP_MODE === 'manager';
