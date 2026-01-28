/**
 * Type definitions for NearBlocks API responses
 * API Documentation: https://api.nearblocks.io/api-docs
 */

/**
 * Individual NFT holder from NearBlocks API
 */
export interface NearBlocksHolder {
  account: string;
  quantity: string;
}

/**
 * Response from NearBlocks holders endpoint
 * GET /v1/nfts/{contract}/holders
 */
export interface NearBlocksHoldersResponse {
  holders: NearBlocksHolder[];
}

/**
 * Individual count record from NearBlocks API
 */
export interface NearBlocksCountRecord {
  count: string;
}

/**
 * Response from NearBlocks holders count endpoint
 * GET /v1/nfts/{contract}/holders/count
 */
export interface NearBlocksCountResponse {
  holders: NearBlocksCountRecord[];
}
