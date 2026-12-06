/**
 * Formats an ISO date/timestamp string as a human-readable relative time phrase
 * (e.g., "10 sec ago", "27 days ago", "1 month ago", "2 months ago", "1 year ago").
 */
export const getRelativeTime = (
    date?: string | null,
    emptyFallback: string = 'N/A'
): string => {
    if (!date) return emptyFallback;
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return 'Recently';

    const diffMs = Math.max(0, Date.now() - d.getTime());
    const seconds = Math.floor(diffMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return `${seconds} sec ago`;
    if (minutes < 60) return `${minutes} min ago`;
    if (hours < 24) return `${hours} hr ago`;
    if (days < 30) return `${days} day${days !== 1 ? 's' : ''} ago`;

    const months = Math.floor(days / 30);
    if (months < 12) return `${months} month${months !== 1 ? 's' : ''} ago`;

    const years = Math.max(1, Math.floor(days / 365));
    return `${years} year${years !== 1 ? 's' : ''} ago`;
};

