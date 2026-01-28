import "./App.css";
import { ConnectButton } from "./components/ConnectButton";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { MemberDirectory } from "./components/MemberDirectory";
import { WalletProvider } from "./providers/WalletProvider";

const App = () => {
  return (
    <ErrorBoundary>
      <WalletProvider>
        <div className="min-h-screen bg-gray-50">
          {/* Header */}
          <header className="bg-white shadow-sm border-b border-gray-200">
            <div className="max-w-6xl mx-auto px-4 py-6">
              <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold text-gray-900">
                  NEAR Legionary
                </h1>
                <ConnectButton />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="max-w-6xl mx-auto px-4 py-8">
            <MemberDirectory />
          </main>

          {/* Footer */}
          <footer className="border-t border-gray-200 bg-white mt-12">
            <div className="max-w-6xl mx-auto px-4 py-6 text-center text-gray-600 text-sm">
              <p>
                Powered by{" "}
                <a
                  href="https://nearblocks.io"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  NearBlocks.io
                </a>
              </p>
            </div>
          </footer>
        </div>
      </WalletProvider>
    </ErrorBoundary>
  );
};

export default App;
