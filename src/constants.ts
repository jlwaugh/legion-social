/**
 * Application-wide configuration constants
 * Centralized configuration for easy maintenance and updates
 */

// ============================================================================
// API Configuration
// ============================================================================

/**
 * NearBlocks API base URL for NFT endpoints
 * Proxied through Edge Function to keep API key secure
 */
export const NEARBLOCKS_API = '/api/nearblocks?path=';

/**
 * Number of holders to fetch per API page from NearBlocks
 */
export const API_PAGE_SIZE = 250;

/**
 * Delay in milliseconds between API retry attempts
 */
export const RETRY_DELAY_MS = 3000;

/**
 * Maximum number of retry attempts for failed API calls
 */
export const MAX_RETRIES = 3;

// ============================================================================
// Contract Addresses
// ============================================================================

/**
 * Legion NFT contract address
 */
export const LEGION_CONTRACT = 'nearlegion.nfts.tg';

/**
 * Initiate NFT contract address
 */
export const INITIATE_CONTRACT = 'initiate.nearlegion.near';

// ============================================================================
// UI Configuration
// ============================================================================

/**
 * Number of members to display per page in the directory
 */
export const MEMBERS_PER_PAGE = 50;

/**
 * Maximum number of profiles to cache in memory
 * Increased from 1000 to 5000 for better performance with large member counts
 */
export const PROFILE_CACHE_SIZE = 5000;

/**
 * Root margin for Intersection Observer (loads profiles this far before visible)
 */
export const VISIBILITY_ROOT_MARGIN = '100px';

// ============================================================================
// Network Configuration
// ============================================================================

/**
 * NEAR network to connect to
 */
export const NETWORK = 'mainnet' as const;
