# Legion Directory - Claude Skills

## Quick Reference

### `/contract-query` - Query NEAR Contracts

```bash
/contract-query legion nft_total_supply
/contract-query initiate nft_total_supply
/contract-query legion nft_tokens_for_owner '{"account_id":"user.near"}'
```

Uses: `near-cli-rs` for direct blockchain queries

---

### `/api-debug` - Test NearBlocks API

```bash
/api-debug health
/api-debug holders
/api-debug all
```

Uses: `curl` to test API proxy endpoints

---

## Installation

Both skills require command-line tools:

**near-cli-rs** (for /contract-query):
```bash
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/near/near-cli-rs/releases/latest/download/near-cli-rs-installer.sh | sh
```

**curl** (for /api-debug):
- Already installed on macOS/Linux
- Windows: Install via Git Bash or WSL

---

## Troubleshooting

**"near: command not found"**
- Install near-cli-rs (see above)
- Add to PATH: `export PATH="$HOME/.cargo/bin:$PATH"`

**API returns 000 or connection error**
- Start dev server: `bun run dev`
- API proxy only works when app is running

**Contract query returns "Method not found"**
- Check method name spelling
- View available methods: `/contract-query legion nft_metadata`
