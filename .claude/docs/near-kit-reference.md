# near-kit Skill

## Overview

near-kit is a modern TypeScript SDK for NEAR blockchain. This skill documents how to use it in the Legion Directory project.

**Full docs:** `/mnt/project/NEAR_Kit_llms.txt`

## Quick Reference

### Initialization

```typescript
import { Near } from 'near-kit';

// Read-only (no signing needed)
const near = new Near({ network: 'mainnet' });

// With wallet (frontend)
import { fromWalletSelector } from 'near-kit';
const near = new Near({
  network: 'mainnet',
  wallet: fromWalletSelector(wallet),
});

// With private key (scripts/backend)
const near = new Near({
  network: 'mainnet',
  privateKey: 'ed25519:...',
  defaultSignerId: 'account.near',
});
```

### Reading Data (Free, No Signing)

```typescript
// View method on contract
const messages = await near.view<Message[]>(
  'contract.near',
  'get_messages',
  { limit: 10 }
);

// Account balance (human-readable string)
const balance = await near.getBalance('alice.near');  // "10.50 NEAR"

// Check if account exists
const exists = await near.accountExists('alice.near');

// Batch multiple reads
const [balance, messages, exists] = await near.batch(
  near.getBalance('alice.near'),
  near.view<Message[]>('guestbook.near', 'get_messages', {}),
  near.accountExists('bob.near')
);
```

### Writing Data (Transactions)

```typescript
// Simple transfer
await near.send('bob.near', '5 NEAR');

// Contract call
await near.call('counter.near', 'increment', {});

// Transaction builder (for complex operations)
await near
  .transaction('alice.near')
  .functionCall(
    'market.near',
    'buy',
    { item_id: '1' },
    { gas: '50 Tgas', attachedDeposit: '1 NEAR' }
  )
  .send();

// Batch multiple actions (atomic)
await near
  .transaction('alice.near')
  .createAccount('sub.alice.near')
  .transfer('sub.alice.near', '1 NEAR')
  .addKey(publicKey, { type: 'fullAccess' })
  .send();
```

### Human-Readable Units

Always use strings for amounts and gas:

```typescript
// ✅ Correct
'1 NEAR'
'0.5 NEAR'
'1000 yocto'
'30 Tgas'
'100 Tgas'

// ❌ Wrong - never use raw numbers
1000000000000000000000000  // What is this?
```

### Type-Safe Contracts

```typescript
import type { Contract } from 'near-kit';

type Guestbook = Contract<{
  view: {
    get_messages: (args: { limit: number }) => Promise<Message[]>;
    total_messages: () => Promise<number>;
  };
  call: {
    add_message: (args: { text: string }) => Promise<void>;
  };
}>;

const guestbook = near.contract<Guestbook>('guestbook.near');

// Now with autocomplete and type checking
const messages = await guestbook.view.get_messages({ limit: 5 });
await guestbook.call.add_message({ text: 'Hello!' });
```

### Error Handling

```typescript
import { FunctionCallError, AccountDoesNotExistError, NetworkError } from 'near-kit';

try {
  await near.call('contract.near', 'method', {});
} catch (e) {
  if (e instanceof FunctionCallError) {
    console.log('Contract panic:', e.panic);
    console.log('Logs:', e.logs);
  } else if (e instanceof AccountDoesNotExistError) {
    console.log(`Account ${e.accountId} not found`);
  } else if (e instanceof NetworkError) {
    if (e.retryable) {
      // Retry the request
    }
  }
}
```

### Wallet Integration (Frontend)

```typescript
import { setupWalletSelector } from '@near-wallet-selector/core';
import { Near, fromWalletSelector } from 'near-kit';

// Setup wallet selector
const selector = await setupWalletSelector({
  network: 'mainnet',
  modules: [/* wallet modules */],
});

// Create Near instance with wallet
const wallet = await selector.wallet();
const near = new Near({
  network: 'mainnet',
  wallet: fromWalletSelector(wallet),
});

// Transactions now trigger wallet popup
await near.send('bob.near', '1 NEAR');
```

### HOT Connector (Alternative Wallet)

```typescript
import { NearConnector } from '@hot-labs/near-connect';
import { Near, fromHotConnect } from 'near-kit';

const connector = new NearConnector({ network: 'mainnet' });

connector.on('wallet:signIn', async (data) => {
  const near = new Near({
    network: 'mainnet',
    wallet: fromHotConnect(connector),
  });
});

connector.connect();
```

## Project-Specific Patterns

### This Project Uses near-kit For:

1. **NOT used for API calls** - We use NearBlocks API directly via fetch
2. **Potential use** - Wallet connection for signed transactions
3. **Potential use** - Contract queries if we add on-chain features

### If Adding Wallet Features:

```typescript
// src/providers/WalletProvider.tsx
import { createContext, useContext, useState, useEffect } from 'react';
import { Near, fromWalletSelector } from 'near-kit';
import { NETWORK } from '../constants';

const WalletContext = createContext<{ near: Near | null }>({ near: null });

export function WalletProvider({ children }) {
  const [near, setNear] = useState<Near | null>(null);

  useEffect(() => {
    // Setup wallet selector...
    const wallet = await selector.wallet();
    if (wallet) {
      setNear(new Near({
        network: NETWORK,
        wallet: fromWalletSelector(wallet),
      }));
    }
  }, []);

  return (
    <WalletContext.Provider value={{ near }}>
      {children}
    </WalletContext.Provider>
  );
}

export const useWallet = () => useContext(WalletContext);
```

### Important Notes

1. **Use NETWORK constant** from `src/constants.ts`, not hardcoded strings
2. **near-kit is NOT near-api-js** - Different API, don't mix patterns
3. **Human-readable units only** - Never use BigInt or raw numbers for amounts
