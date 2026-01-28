import type { NearConnector } from '@hot-labs/near-connect';

export interface NftToken {
  token_id: string;
  owner_id: string;
  metadata?: {
    title?: string;
    description?: string;
    media?: string;
  };
}

export interface LegionMember {
  accountId: string;
  isLegion: boolean;
  isInitiate: boolean;
}

export interface WalletContextValue {
  connector: NearConnector | null;
  accountId: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  isConnecting: boolean;
}

export interface Profile {
  name?: string;
  description?: string;
  image?: {
    ipfs_cid?: string;
  };
  backgroundImage?: {
    ipfs_cid?: string;
  };
  linktree?: {
    twitter?: string;
    github?: string;
    telegram?: string;
    website?: string;
  };
}
