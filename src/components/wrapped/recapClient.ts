export class RecapRequestError extends Error {
    readonly status: number;
    constructor(status: number) {
        super('Ekki tókst að sækja ársuppgjörið.');
        this.status = status;
    }
}

export async function requestRecap<T>(body: object, signal?: AbortSignal, idToken?: string): Promise<T> {
    const response = await fetch('/api/annual-recap', {
        method: 'POST', signal, cache: 'no-store',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', ...(idToken ? { Authorization: 'Bearer ' + idToken } : {}) },
        body: JSON.stringify(body),
    });
    if (!response.ok) throw new RecapRequestError(response.status);
    return response.json() as Promise<T>;
}
