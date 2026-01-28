import { useWallet } from '../providers/WalletProvider';

export function ConnectButton() {
  const { accountId, connect, disconnect, isConnecting } = useWallet();

  if (accountId) {
    return (
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium text-gray-700">{accountId}</span>
        <button
          type="button"
          onClick={disconnect}
          className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={connect}
      disabled={isConnecting}
      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {isConnecting ? 'Connecting...' : 'Connect Wallet'}
    </button>
  );
}
