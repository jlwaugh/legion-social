import { useCallback, useEffect, useRef, useState } from 'react';
import {
  API_PAGE_SIZE,
  INITIATE_CONTRACT,
  LEGION_CONTRACT,
  MAX_RETRIES,
  NEARBLOCKS_API,
  RETRY_DELAY_MS,
} from '../constants';
import type { LegionMember } from '../types/near';
import type {
  NearBlocksCountResponse,
  NearBlocksHolder,
  NearBlocksHoldersResponse,
} from '../types/nearblocks';

// Helper function to delay execution
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const DEBUG_LOGS = import.meta.env.DEV;

interface FetchPageResult {
  holders: string[];
  hasMore: boolean;
  error?: string;
}

interface FetchCountResult {
  count: number;
  error?: string;
}

// Fetch total holder count from NearBlocks API
async function fetchCount(contractId: string): Promise<FetchCountResult> {
  try {
    const url = `${NEARBLOCKS_API}${contractId}/holders/count`;
    const response = await fetch(url);

    if (!response.ok) {
      console.warn(`Failed to fetch count for ${contractId}`);
      return { count: 0, error: `Failed to fetch count for ${contractId}` };
    }

    const data: NearBlocksCountResponse = await response.json();
    const count = parseInt(data.holders?.[0]?.count || '0', 10);
    if (DEBUG_LOGS) {
      console.log(`${contractId} total count: ${count}`);
    }
    return { count };
  } catch (error) {
    console.warn(`Error fetching count for ${contractId}:`, error);
    return { count: 0, error: `Error fetching count for ${contractId}` };
  }
}

// Fetch a specific page of holders from NearBlocks API
async function fetchHoldersPage(
  contractId: string,
  page: number,
): Promise<FetchPageResult> {
  let retryCount = 0;

  while (retryCount < MAX_RETRIES) {
    const url = `${NEARBLOCKS_API}${contractId}/holders&per_page=${API_PAGE_SIZE}&page=${page}`;
    if (DEBUG_LOGS) {
      console.log(`Fetching: ${url}`);
    }

    try {
      const response = await fetch(url);

      if (response.status === 429) {
        retryCount++;
        if (retryCount >= MAX_RETRIES) {
          console.warn(`Rate limited on ${contractId} page ${page}, stopping`);
          return { holders: [], hasMore: false };
        }
        console.warn(
          `Rate limited, waiting ${RETRY_DELAY_MS}ms... (retry ${retryCount}/${MAX_RETRIES})`,
        );
        await delay(RETRY_DELAY_MS);
        continue;
      }

      if (!response.ok) {
        console.error(`API error: ${response.status}`);
        return {
          holders: [],
          hasMore: false,
          error: `API error: ${response.status}`,
        };
      }

      const data: NearBlocksHoldersResponse = await response.json();
      const holdersList = data.holders || [];

      // Check if we got valid data
      if (holdersList.length === 0) {
        return { holders: [], hasMore: false };
      }

      const holders = holdersList
        .filter((h: NearBlocksHolder) => h.account)
        .map((h: NearBlocksHolder) => h.account);

      const hasMore = holdersList.length === API_PAGE_SIZE;

      if (DEBUG_LOGS) {
        console.log(
          `${contractId} page ${page}: ${holders.length} holders (hasMore: ${hasMore})`,
        );
      }

      return { holders, hasMore };
    } catch (error) {
      console.warn(`Network/CORS error on ${contractId} page ${page}:`, error);
      return {
        holders: [],
        hasMore: false,
        error: 'Network error while fetching holders',
      };
    }
  }

  return { holders: [], hasMore: false };
}

export function useLegionMembers() {
  const [members, setMembers] = useState<LegionMember[]>([]);
  const [totalCounts, setTotalCounts] = useState({ legion: 0, initiate: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [countError, setCountError] = useState<string | null>(null);

  // Track which API pages we've loaded
  const [loadedPages, setLoadedPages] = useState({
    legion: [] as number[],
    initiate: [] as number[],
  });

  // Track if there are more pages to load
  const [hasMore, setHasMore] = useState({
    legion: true,
    initiate: true,
  });

  // Refs for stable loadMore callback
  const membersRef = useRef(members);
  const loadedPagesRef = useRef(loadedPages);
  const hasMoreRef = useRef(hasMore);

  // Keep refs in sync
  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  useEffect(() => {
    loadedPagesRef.current = loadedPages;
  }, [loadedPages]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  // Deduplicate and merge holders into members
  const mergeHolders = useCallback(
    (
      currentMembers: LegionMember[],
      newLegionHolders: string[],
      newInitiateHolders: string[],
    ): LegionMember[] => {
      const memberMap = new Map<string, LegionMember>();

      // Clone existing members to avoid mutation
      for (const member of currentMembers) {
        memberMap.set(member.accountId, { ...member });
      }

      // Add/update with Legion holders
      for (const accountId of newLegionHolders) {
        const existing = memberMap.get(accountId);
        if (existing) {
          memberMap.set(accountId, { ...existing, isLegion: true });
        } else {
          memberMap.set(accountId, {
            accountId,
            isLegion: true,
            isInitiate: false,
          });
        }
      }

      // Add/update with Initiate holders
      for (const accountId of newInitiateHolders) {
        const existing = memberMap.get(accountId);
        if (existing) {
          memberMap.set(accountId, { ...existing, isInitiate: true });
        } else {
          memberMap.set(accountId, {
            accountId,
            isLegion: false,
            isInitiate: true,
          });
        }
      }

      return Array.from(memberMap.values());
    },
    [],
  );

  // Load more holders from both contracts
  const loadMore = useCallback(async () => {
    const currentHasMore = hasMoreRef.current;

    if (isLoadingMore || (!currentHasMore.legion && !currentHasMore.initiate)) {
      return;
    }

    setIsLoadingMore(true);

    try {
      const currentLoadedPages = loadedPagesRef.current;
      const nextLegionPage = currentLoadedPages.legion.length + 1;
      const nextInitiatePage = currentLoadedPages.initiate.length + 1;

      const promises: Promise<{
        type: 'legion' | 'initiate';
        result: FetchPageResult;
      }>[] = [];

      // Fetch next Legion page if there's more
      if (currentHasMore.legion) {
        promises.push(
          fetchHoldersPage(LEGION_CONTRACT, nextLegionPage).then((result) => ({
            type: 'legion' as const,
            result,
          })),
        );
      }

      // Fetch next Initiate page if there's more
      if (currentHasMore.initiate) {
        promises.push(
          fetchHoldersPage(INITIATE_CONTRACT, nextInitiatePage).then(
            (result) => ({
              type: 'initiate' as const,
              result,
            }),
          ),
        );
      }

      const results = await Promise.all(promises);

      let legionHolders: string[] = [];
      let initiateHolders: string[] = [];
      let legionHasMore = currentHasMore.legion;
      let initiateHasMore = currentHasMore.initiate;
      const newLegionPages = currentLoadedPages.legion.slice();
      const newInitiatePages = currentLoadedPages.initiate.slice();

      let legionResult: FetchPageResult | null = null;
      let initiateResult: FetchPageResult | null = null;
      let hadError = false;
      for (const { type, result } of results) {
        if (result.error) {
          hadError = true;
        }
        if (type === 'legion') {
          legionResult = result;
          legionHolders = result.holders;
          if (
            result.holders.length > 0 &&
            !newLegionPages.includes(nextLegionPage)
          ) {
            newLegionPages.push(nextLegionPage);
          }
          legionHasMore = result.error ? false : result.hasMore;
        } else {
          initiateResult = result;
          initiateHolders = result.holders;
          if (
            result.holders.length > 0 &&
            !newInitiatePages.includes(nextInitiatePage)
          ) {
            newInitiatePages.push(nextInitiatePage);
          }
          initiateHasMore = result.error ? false : result.hasMore;
        }
      }

      if (legionResult?.error && initiateResult?.error) {
        setHasMore({ legion: false, initiate: false });
        setLoadMoreError('Failed to load more members');
        return;
      }

      const currentMembers = membersRef.current;
      const mergedMembers = mergeHolders(
        currentMembers,
        legionHolders,
        initiateHolders,
      );

      // React 19 automatically batches all state updates
      setLoadedPages({ legion: newLegionPages, initiate: newInitiatePages });
      setHasMore({ legion: legionHasMore, initiate: initiateHasMore });
      setMembers(mergedMembers);
      if (hadError) {
        setLoadMoreError('Failed to load more members');
      } else {
        setLoadMoreError(null);
      }
    } catch (err) {
      console.error('Failed to load more:', err);
      setLoadMoreError(
        err instanceof Error ? err.message : 'Failed to load more',
      );
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, mergeHolders]);

  // Initial load: fetch counts and first page from both contracts
  useEffect(() => {
    let cancelled = false;

    async function fetchInitial() {
      if (cancelled) return;

      try {
        setIsLoading(true);
        setError(null);

        // Fetch counts and first pages in parallel
        const [
          legionCountResult,
          initiateCountResult,
          legionResult,
          initiateResult,
        ] = await Promise.all([
          fetchCount(LEGION_CONTRACT),
          fetchCount(INITIATE_CONTRACT),
          fetchHoldersPage(LEGION_CONTRACT, 1),
          fetchHoldersPage(INITIATE_CONTRACT, 1),
        ]);

        if (cancelled) return;

        setTotalCounts({
          legion: legionCountResult.count,
          initiate: initiateCountResult.count,
        });
        if (legionCountResult.error || initiateCountResult.error) {
          setCountError('Failed to load total holder counts');
        } else {
          setCountError(null);
        }

        if (cancelled) return;

        if (legionResult.error || initiateResult.error) {
          const message =
            legionResult.error ||
            initiateResult.error ||
            'Failed to load members';
          setError(new Error(message));
        }

        // Update loaded pages
        if (legionResult.holders.length > 0) {
          setLoadedPages((prev) => {
            if (prev.legion.includes(1)) {
              return prev;
            }
            return { ...prev, legion: [...prev.legion, 1] };
          });
        }
        if (initiateResult.holders.length > 0) {
          setLoadedPages((prev) => {
            if (prev.initiate.includes(1)) {
              return prev;
            }
            return { ...prev, initiate: [...prev.initiate, 1] };
          });
        }

        // Update hasMore flags
        setHasMore({
          legion: legionResult.hasMore,
          initiate: initiateResult.hasMore,
        });

        // Merge initial holders
        const initialMembers = mergeHolders(
          [],
          legionResult.holders,
          initiateResult.holders,
        );

        setMembers(initialMembers);

        if (DEBUG_LOGS) {
          console.log(
            `Initial load: ${initialMembers.length} unique members (Legion page 1 + Initiate page 1)`,
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err as Error);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [mergeHolders]); // Empty deps - only run once on mount

  return {
    members,
    totalCounts,
    isLoading,
    isLoadingMore,
    error,
    loadMoreError,
    hasMore: hasMore.legion || hasMore.initiate,
    loadMore,
    clearLoadMoreError: () => setLoadMoreError(null),
    loadedCount: members.length,
    loadedPages: loadedPages.legion.length + loadedPages.initiate.length,
    pageSize: API_PAGE_SIZE,
    countError,
  };
}
