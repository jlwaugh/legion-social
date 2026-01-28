import { Social } from 'near-social-js';
import { useEffect, useState } from 'react';
import { NETWORK } from '../constants';

// Module-level singleton (like useProfile.ts)
const social = new Social({ network: NETWORK });

// Cache follower counts for sorting
const followerCountCache = new Map<string, number>();

export function getCachedFollowerCount(accountId: string): number | null {
  return followerCountCache.get(accountId) ?? null;
}

export function useConnections(accountId: string | null) {
  const [followerCount, setFollowerCount] = useState<number | null>(() =>
    accountId ? getCachedFollowerCount(accountId) : null,
  );
  const [followingCount, setFollowingCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!accountId) {
      setFollowerCount(null);
      setFollowingCount(null);
      return;
    }

    // Narrow type to string for use in async function
    const account = accountId;

    // Return cached value immediately
    const cached = getCachedFollowerCount(account);
    if (cached !== null) {
      setFollowerCount(cached);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    async function fetchConnections() {
      try {
        const [followers, following] = await Promise.all([
          social.getFollowers(account),
          social.getFollowing(account),
        ]);

        if (cancelled) return;

        const followerNum = Object.keys(followers || {}).length;
        const followingNum = Object.keys(following || {}).length;

        // Cache for sorting
        followerCountCache.set(account, followerNum);

        setFollowerCount(followerNum);
        setFollowingCount(followingNum);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err : new Error('Failed to fetch connections'),
        );
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchConnections();

    return () => {
      cancelled = true;
    };
  }, [accountId]);

  return { followerCount, followingCount, isLoading, error };
}
