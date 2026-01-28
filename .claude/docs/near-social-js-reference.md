# near-social-js Skill

## Overview

near-social-js is a library for interacting with NEAR Social (social.near contract). This skill documents how to use it in the Legion Directory project.

## Quick Reference

### Initialization

```typescript
import { Social } from 'near-social-js';

const social = new Social({ network: 'mainnet' });
// or
const social = new Social({ network: 'testnet' });
```

### Profile Methods

```typescript
// Get a user's profile
const profile = await social.getProfile('alice.near');
// Returns: { name, description, image, backgroundImage, linktree, ... }

// Set profile (requires wallet/signing)
await social.setProfile('alice.near', {
  name: 'Alice',
  description: 'Builder on NEAR',
  image: { ipfs_cid: 'Qm...' },
});
```

### Follow Methods

```typescript
// Get accounts following a user
const followers = await social.getFollowers('alice.near');
// Returns: { 'bob.near': '', 'charlie.near': '', ... }

// Get accounts a user follows
const following = await social.getFollowing('alice.near');
// Returns: { 'bob.near': '', 'charlie.near': '', ... }

// Follow an account (requires signing)
await social.follow('alice.near', 'bob.near');

// Unfollow an account (requires signing)
await social.unfollow('alice.near', 'bob.near');
```

### Post Methods

```typescript
// Get a post
const post = await social.getPost('alice.near', 12345678);

// Create a post (requires signing)
await social.createPost('alice.near', {
  text: 'Hello NEAR! #near @bob.near',
  type: 'md',
  image: { ipfs_cid: 'Qm...' },  // optional
});

// Get comments on a post
const comments = await social.getComments({
  type: 'social',
  path: 'alice.near/post/main',
  blockHeight: 12345678,
});
```

### Like/Repost Methods

```typescript
// Like an item
await social.like('alice.near', {
  type: 'social',
  path: 'bob.near/post/main',
  blockHeight: 12345678,
});

// Get likes for an item
const likes = await social.getLikes({
  type: 'social',
  path: 'bob.near/post/main',
  blockHeight: 12345678,
});

// Repost
await social.repost('alice.near', {
  type: 'social',
  path: 'bob.near/post/main',
  blockHeight: 12345678,
});
```

### Feed Methods

```typescript
// Get posts from a specific account
const posts = await social.getAccountFeed('alice.near', {
  limit: 20,
  order: 'desc',
});

// Get posts with a hashtag
const hashtagPosts = await social.getHashtagFeed('near', {
  limit: 20,
});

// Get all recent posts
const allPosts = await social.getActivityFeed({
  limit: 50,
});

// Get posts mentioning an account
const mentions = await social.getMentionedFeed('alice.near', {
  limit: 20,
});
```

### Notification Methods

```typescript
// Get notifications for an account
const notifications = await social.getNotifications('alice.near', {
  limit: 50,
});
// Returns array of: { accountId, blockHeight, value: { type, item?, accountId? } }
// Types: 'mention', 'like', 'comment', 'follow', 'repost', 'poke'

// Send a notification
await social.notify('alice.near', 'bob.near', item, 'custom');

// Poke someone
await social.poke('alice.near', 'bob.near');
```

### Utility Functions

```typescript
import { extractMentions, extractHashtags } from 'near-social-js';

// Extract @mentions from text
const mentions = extractMentions('Hello @alice.near and @bob.near!');
// ['alice.near', 'bob.near']

// Extract #hashtags from text
const hashtags = extractHashtags('Building on #near #blockchain');
// ['near', 'blockchain']
```

## Project-Specific Patterns

### Module-Level Singleton (REQUIRED)

Always use a module-level singleton to avoid creating multiple instances:

```typescript
// ✅ Correct - module level
import { Social } from 'near-social-js';
import { NETWORK } from '../constants';

const social = new Social({ network: NETWORK });

export function useProfile(accountId: string | null) {
  // Use 'social' directly
}
```

```typescript
// ❌ Wrong - creates new instance per component
export function useProfile(accountId: string | null) {
  const social = useMemo(() => new Social({ network: NETWORK }), []);
  // This creates separate instances, wastes memory
}
```

### Profile Hook Pattern (useProfile.ts)

```typescript
import { Social } from 'near-social-js';
import { useEffect, useState } from 'react';
import { NETWORK, PROFILE_CACHE_SIZE, PROFILE_CACHE_TTL } from '../constants';
import type { Profile } from '../types/near';

// Module-level singleton
const social = new Social({ network: NETWORK });

// Module-level LRU cache
const profileCache = new Map<string, { profile: Profile; timestamp: number }>();

export function useProfile(accountId: string | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!accountId) {
      setProfile(null);
      return;
    }

    // Check cache first
    const cached = profileCache.get(accountId);
    if (cached && Date.now() - cached.timestamp < PROFILE_CACHE_TTL) {
      setProfile(cached.profile);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    // IMPORTANT: Capture accountId for TypeScript narrowing
    const account = accountId;

    async function fetchProfile() {
      try {
        const data = await social.getProfile(account);

        if (cancelled) return;

        const profileData: Profile = {
          name: data?.name,
          description: data?.description,
          image: data?.image?.ipfs_cid
            ? `https://ipfs.near.social/ipfs/${data.image.ipfs_cid}`
            : data?.image?.url,
          backgroundImage: data?.backgroundImage?.ipfs_cid
            ? `https://ipfs.near.social/ipfs/${data.backgroundImage.ipfs_cid}`
            : data?.backgroundImage?.url,
        };

        // Update cache (LRU eviction)
        if (profileCache.size >= PROFILE_CACHE_SIZE) {
          const firstKey = profileCache.keys().next().value;
          if (firstKey) profileCache.delete(firstKey);
        }
        profileCache.set(account, { profile: profileData, timestamp: Date.now() });

        setProfile(profileData);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err : new Error('Failed to fetch profile'));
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
```

### Connections Hook Pattern (useConnections.ts)

```typescript
import { Social } from 'near-social-js';
import { useEffect, useState } from 'react';
import { NETWORK } from '../constants';

// Module-level singleton
const social = new Social({ network: NETWORK });

// Module-level cache for sorting
const followerCountCache = new Map<string, number>();

export function getCachedFollowerCount(accountId: string): number | null {
  return followerCountCache.get(accountId) ?? null;
}

export function useConnections(accountId: string | null) {
  const [followerCount, setFollowerCount] = useState<number | null>(() =>
    accountId ? getCachedFollowerCount(accountId) : null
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

    // Return cached value immediately
    const cached = getCachedFollowerCount(accountId);
    if (cached !== null) {
      setFollowerCount(cached);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    // IMPORTANT: Capture for TypeScript narrowing
    const account = accountId;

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
        setError(err instanceof Error ? err : new Error('Failed to fetch connections'));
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
```

### TypeScript Narrowing Fix

The async function inside useEffect loses TypeScript's type narrowing:

```typescript
// ❌ TypeScript error: accountId might be null inside async function
useEffect(() => {
  if (!accountId) return;

  async function fetch() {
    await social.getProfile(accountId);  // Error: might be null
  }
}, [accountId]);

// ✅ Fix: capture in local const
useEffect(() => {
  if (!accountId) return;

  const account = accountId;  // Captured as string

  async function fetch() {
    await social.getProfile(account);  // OK: account is string
  }
}, [accountId]);
```

### IPFS Image URLs

NEAR Social stores images as IPFS CIDs. Convert to URLs:

```typescript
const imageUrl = profile?.image?.ipfs_cid
  ? `https://ipfs.near.social/ipfs/${profile.image.ipfs_cid}`
  : profile?.image?.url || null;
```

### Response Structures

**getFollowers/getFollowing returns:**
```typescript
{
  'alice.near': '',
  'bob.near': '',
  // Keys are account IDs, values are empty strings
}

// Get count:
const count = Object.keys(followers || {}).length;
```

**getProfile returns:**
```typescript
{
  name?: string;
  description?: string;
  image?: { ipfs_cid?: string; url?: string };
  backgroundImage?: { ipfs_cid?: string; url?: string };
  linktree?: Record<string, string>;
  tags?: Record<string, string>;
}
```

## Common Mistakes

1. **Creating multiple Social instances** - Use module-level singleton
2. **Not handling null accountId** - Check before fetching
3. **Missing cancelled flag** - Always use for cleanup
4. **TypeScript narrowing in async** - Capture accountId in local const
5. **Not caching** - Add module-level cache for frequently accessed data
6. **Hardcoded network** - Use NETWORK constant from constants.ts
