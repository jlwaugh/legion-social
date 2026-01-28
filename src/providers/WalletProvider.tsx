import { NearConnector } from '@hot-labs/near-connect';
import { NearProvider } from '@near-kit/react';
import { fromHotConnect, Near } from 'near-kit';
import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { NETWORK } from '../constants';
import type { WalletContextValue } from '../types/near';

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [connector, setConnector] = useState<NearConnector | null>(null);
  const [near, setNear] = useState<Near | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    const initConnector = async () => {
      try {
        const nearConnector = new NearConnector({ network: NETWORK });

        nearConnector.on('wallet:signIn', async (data) => {
          console.log('Wallet signed in:', data);
          const nearInstance = new Near({
            network: NETWORK,
            wallet: fromHotConnect(nearConnector),
          });
          setNear(nearInstance);
          setAccountId(data.accounts[0].accountId);
          setIsConnecting(false);
        });

        nearConnector.on('wallet:signOut', async () => {
          console.log('Wallet signed out');
          setNear(null);
          setAccountId(null);
          setIsConnecting(false);
        });

        setConnector(nearConnector);
      } catch (error) {
        console.error('Failed to initialize HOT Connector:', error);
      }
    };

    initConnector();
  }, []);

  const connect = useCallback(async () => {
    if (connector) {
      setIsConnecting(true);
      try {
        await connector.connect();
      } catch (error) {
        // User rejected connection or closed modal - this is expected, not an error
        if (error instanceof Error && error.message === 'User rejected') {
          console.log('Wallet connection cancelled by user');
        } else {
          console.error('Wallet connection error:', error);
        }
        setIsConnecting(false);
      }
    }
  }, [connector]);

  const disconnect = useCallback(async () => {
    if (connector) {
      try {
        await connector.disconnect();
      } catch (error) {
        console.error('Failed to disconnect wallet:', error);
      }
    }
  }, [connector]);

  const value: WalletContextValue = useMemo(
    () => ({
      connector,
      accountId,
      connect,
      disconnect,
      isConnecting,
    }),
    [connector, accountId, connect, disconnect, isConnecting],
  );

  // If we have a near instance, wrap children with NearProvider
  // Otherwise just provide wallet context for connection UI
  if (near) {
    return (
      <WalletContext.Provider value={value}>
        <NearProvider near={near}>{children}</NearProvider>
      </WalletContext.Provider>
    );
  }

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  );
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within WalletProvider');
  }
  return context;
}
