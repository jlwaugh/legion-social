import { useEffect, useMemo, useState } from 'react';
import { MEMBERS_PER_PAGE } from '../constants';
import { useLegionMembers } from '../hooks/useLegionMembers';
import { MemberCard } from './MemberCard';

type FilterType = 'all' | 'legion' | 'initiate';
type SortOption = 'membership' | 'alpha-asc' | 'alpha-desc';

export function MemberDirectory() {
  const {
    members,
    totalCounts,
    isLoading,
    isLoadingMore,
    error,
    loadMoreError,
    hasMore,
    loadMore,
    clearLoadMoreError,
    loadedCount,
  } = useLegionMembers();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sortBy, setSortBy] = useState<SortOption>('membership');
  const [currentPage, setCurrentPage] = useState(1);
  const membersPerPage = MEMBERS_PER_PAGE;
  const normalizedSearch = useMemo(() => search.trim().toLowerCase(), [search]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handleFilterChange = (value: FilterType) => {
    setFilter(value);
    setCurrentPage(1);
  };

  const handleSortChange = (value: SortOption) => {
    setSortBy(value);
    setCurrentPage(1);
  };

  const filteredMembers = useMemo(() => {
    // Filter members
    const result = members.filter((member) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        member.accountId.toLowerCase().includes(normalizedSearch);

      const matchesFilter =
        filter === 'all' ||
        (filter === 'legion' && member.isLegion) ||
        (filter === 'initiate' && member.isInitiate);

      return matchesSearch && matchesFilter;
    });

    // Sort in-place (result is already a new array from filter)
    switch (sortBy) {
      case 'alpha-asc':
        result.sort((a, b) => a.accountId.localeCompare(b.accountId));
        break;
      case 'alpha-desc':
        result.sort((a, b) => b.accountId.localeCompare(a.accountId));
        break;
      case 'membership':
        result.sort((a, b) => {
          const scoreA = (a.isLegion ? 2 : 0) + (a.isInitiate ? 1 : 0);
          const scoreB = (b.isLegion ? 2 : 0) + (b.isInitiate ? 1 : 0);
          return scoreB - scoreA;
        });
        break;
    }

    return result;
  }, [members, normalizedSearch, filter, sortBy]);

  // Calculate exact total pages based on actual total count from API
  const totalPages = useMemo(() => {
    let totalForFilter = totalCounts.legion + totalCounts.initiate;
    if (filter === 'legion') {
      totalForFilter = totalCounts.legion;
    } else if (filter === 'initiate') {
      totalForFilter = totalCounts.initiate;
    }
    return Math.max(1, Math.ceil(totalForFilter / membersPerPage));
  }, [totalCounts, filter, membersPerPage]);

  const paginatedMembers = useMemo(() => {
    const start = (currentPage - 1) * membersPerPage;
    return filteredMembers.slice(start, start + membersPerPage);
  }, [filteredMembers, currentPage, membersPerPage]);

  // Load more members when near the end of loaded data or when filtered results need more
  useEffect(() => {
    if (isLoading || isLoadingMore || !hasMore) {
      return;
    }

    const loadedUiPages = Math.ceil(loadedCount / MEMBERS_PER_PAGE);
    const nearEnd = loadedUiPages > 0 && currentPage >= loadedUiPages - 1;

    // Also load more if current page needs more filtered data
    const neededCount = currentPage * membersPerPage;
    const needsMoreFiltered = filteredMembers.length < neededCount;

    if (nearEnd || needsMoreFiltered) {
      loadMore();
    }
  }, [currentPage, hasMore, isLoading, isLoadingMore, loadMore, loadedCount, filteredMembers.length, membersPerPage]);

  const stats = useMemo(() => {
    // Calculate total based on active filter
    let totalForFilter = totalCounts.legion + totalCounts.initiate;
    if (filter === 'legion') {
      totalForFilter = totalCounts.legion;
    } else if (filter === 'initiate') {
      totalForFilter = totalCounts.initiate;
    }

    return {
      legionCount: totalCounts.legion,
      initiateCount: totalCounts.initiate,
      loadedCount,
      totalForFilter,
    };
  }, [totalCounts, loadedCount, filter]);

  // Only show full error screen if no members loaded at all
  if (error && members.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Error loading members: {error.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 text-center">
          <div className="text-2xl font-bold text-blue-600">
            {stats.initiateCount.toLocaleString()}
          </div>
          <div className="text-sm text-gray-600">Initiates</div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 text-center">
          <div className="text-2xl font-bold text-purple-600">
            {stats.legionCount.toLocaleString()}
          </div>
          <div className="text-sm text-gray-600">Ascendants</div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <label htmlFor="member-search" className="sr-only">
            Search
          </label>
          <input
            id="member-search"
            type="text"
            placeholder={`Search ${stats.loadedCount.toLocaleString()} loaded members...`}
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          />
          <select
            value={sortBy}
            onChange={(e) => handleSortChange(e.target.value as SortOption)}
            className="px-4 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="membership">Sort by Rank</option>
            <option value="alpha-asc">Sort: A → Z</option>
            <option value="alpha-desc">Sort: Z → A</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleFilterChange('all')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'all'
                ? 'bg-gray-900 text-white'
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange('legion')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'legion'
                ? 'bg-purple-600 text-white'
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            Legion
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange('initiate')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filter === 'initiate'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            Initiate
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="mt-4 text-gray-600">Loading members...</p>
        </div>
      )}

      {/* Members Grid */}
      {!isLoading && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedMembers.map((member) => (
              <MemberCard
                key={member.accountId}
                accountId={member.accountId}
                isLegion={member.isLegion}
                isInitiate={member.isInitiate}
              />
            ))}
          </div>

          {filteredMembers.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-600">No members found</p>
            </div>
          )}

          {/* Loading More Indicator */}
          {isLoadingMore && (
            <div className="text-center py-4">
              <p className="text-gray-500 text-sm">Loading more members...</p>
            </div>
          )}

          {/* Load More Error Warning */}
          {loadMoreError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded-lg text-center mt-4 flex items-center justify-center gap-3">
              <span>Failed to load more members.</span>
              <button
                type="button"
                onClick={loadMore}
                className="underline hover:no-underline font-medium"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={clearLoadMoreError}
                className="underline hover:no-underline font-medium"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Pagination Controls */}
          {(totalPages > 1 || hasMore) && (
            <div className="flex items-center justify-center gap-4 mt-8 pb-8">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-purple-700 transition-colors"
              >
                ← Previous
              </button>

              <span className="text-gray-600">
                Page {currentPage} of {totalPages}
              </span>
              {isLoadingMore && (
                <span className="text-sm text-blue-500 animate-pulse ml-2">
                  Loading more...
                </span>
              )}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) =>
                    hasMore ? p + 1 : Math.min(totalPages, p + 1),
                  )
                }
                disabled={!hasMore && currentPage === totalPages}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-purple-700 transition-colors"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
