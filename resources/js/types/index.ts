export type * from './auth';

export type SharedProps = {
    name: string;
    auth: {
        user: import('./auth').User | null;
    };
    flash?: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
};
