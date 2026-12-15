# Demo video script (60–90 seconds)

Record from the release APK on an emulator (standalone, no Metro needed for
screens 1–7) with the backend running locally or deployed for the wallet
segment. Follow `demo-checklist.md` for setup. Timings are targets.

| Time | Screen / action | Say (approx.) |
|---|---|---|
| 0:00–0:08 | Onboarding step 1 | "Your portfolio app shows $50,000. Ripcord asks: what would you actually *get* if you sold today? Usually less — and by how much depends on pool depth." |
| 0:08–0:16 | Tap through onboarding → demo overview | "This is the demo portfolio — illustrative data, labelled everywhere. $24,850 on paper; $22,410 estimated exit. That gap is the product." |
| 0:16–0:28 | Portfolio → BONK token | "BONK is elevated risk: at full size, 17.7% price impact. Market value, model estimate, and a live quote are three different numbers — we never mix them." |
| 0:28–0:40 | Exit Reality → Get live exit quote sheet | "In demo this quote is a model, clearly marked not signable. In live mode this button fetches a real Jupiter quote with exact minimums and a 30-second expiry — after expiry, review locks until refresh." |
| 0:40–0:52 | Emergency Exit (demo) | "Emergency exit: choose your size, slippage protection, final review, hold to approve. In demo, approval is simulated — no transaction is signed. In live, your wallet signs; we never custody keys." |
| 0:52–1:02 | Whale Watch / Liquidity (demo), then flip Demo mode off | "Intelligence separates observed facts from inference. And in live mode, unsampled data shows honest empty states — demo data is never dressed up as live." |
| 1:02–1:22 | Wallet: Connect (Fake Wallet) → Sign in with Solana → authorize | "Connect via Mobile Wallet Adapter, then Sign-In-with-Solana: server nonce, wallet signature, server verification. Session shows SIWS verified. Keys stay in the wallet; API keys stay on our backend." |
| 1:22–1:30 | Close on overview/wallet | "Ripcord: paper value, model estimate, executable quote — three honest numbers. Code, screenshots and limitations are in the repo." |

## If the wallet segment fails on camera

Fall back to Wallet tools (QA) → Sign In (same Fake Wallet approval), and
say: "The server-verified SIWS segment needs the backend reachable from the
device; the wallet signing flow itself is what you're seeing here."
Never claim a mainnet transaction happened — none is signed in this demo.
