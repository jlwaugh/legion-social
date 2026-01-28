import { Social } from 'near-social-js';
import { useEffect, useState } from 'react';
import { NETWORK, PROFILE_CACHE_SIZE } from '../constants';
import type { Profile } from '../types/near';

// LRU Cache implementation to prevent unbounded memory growth
class LRUCache<K, V> {
  private cache = new Map<K, { value: V; storedAt: number }>();

  constructor(private maxSize: number) {}

  get(key: K, ttlMs?: number): V | undefined {
    if (!this.cache.has(key)) return undefined;
    const entry = this.cache.get(key);
    if (entry === undefined) return undefined;
    if (ttlMs !== undefined && Date.now() - entry.storedAt > ttlMs) {
      this.cache.delete(key);
      return undefined;
    }
    // Move to end (most recent)
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxSize) {
      // Remove oldest (first item)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, { value, storedAt: Date.now() });
  }

  has(key: K): boolean {
    return this.cache.has(key);
  }
}

// Module-level Social instance
const social = new Social({ network: NETWORK });

// Module-level profile cache to prevent unbounded growth
// Increased to 5000 for better performance with large member counts
const profileCache = new LRUCache<string, Profile | null>(PROFILE_CACHE_SIZE);
const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000;

// Track in-flight requests to prevent duplicate fetches
const pendingRequests = new Map<string, Promise<Profile | null>>();

export function useProfile(accountId: string | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      if (!accountId) {
        if (!cancelled) {
          setProfile(null);
          setIsLoading(false);
        }
        return;
      }

      // Check cache first
      const cached = profileCache.get(accountId, PROFILE_CACHE_TTL_MS);
      if (cached !== undefined) {
        if (!cancelled) {
          setProfile(cached ?? null);
          setIsLoading(false);
        }
        return;
      }

      // Check if request is already in flight
      const pending = pendingRequests.get(accountId);
      if (pending) {
        if (!cancelled) {
          setIsLoading(true);
        }
        try {
          const result = await pending;
          if (!cancelled) {
            setProfile(result);
          }
        } catch (err) {
          if (!cancelled) {
            setError(err as Error);
            setProfile(null);
          }
        } finally {
          if (!cancelled) {
            setIsLoading(false);
          }
        }
        return;
      }

      // Create new request
      if (!cancelled) {
        setIsLoading(true);
        setError(null);
      }

      const request = (async (): Promise<Profile | null> => {
        try {
          const profileData = await social.getProfile(accountId);
          profileCache.set(accountId, profileData);
          return profileData;
        } catch (err) {
          console.error('Failed to fetch profile:', err);
          profileCache.set(accountId, null);
          throw err;
        } finally {
          pendingRequests.delete(accountId);
        }
      })();

      pendingRequests.set(accountId, request);

      try {
        const result = await request;
        if (!cancelled) {
          setProfile(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err as Error);
          setProfile(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchProfile();

    return () => {
      cancelled = true;
    };
  }, [accountId]);

  return { profile, isLoading, error };
}
