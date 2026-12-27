# S7K Trading V2

Forex-first Next.js PWA starter with:
- Twelve Data REST market-data adapter for XAU/USD, EUR/USD, GBP/USD.
- S7K language parser/evaluator: variables, arithmetic/comparison/logical expressions, indicator/study, plot, SMA, EMA, RSI, ATR, highest/lowest, crossover/crossunder, BUY/SELL conditions.
- EMA 9/21 signal detector and ATR-based illustrative TP/SL planning.
- Supabase magic-link login and per-user indicator cloud save/load.
- Web Push service worker and VAPID test endpoint.
- Mobile responsive layout / PWA manifest.

## Run
```bash
cp .env.example .env.local
npm install
npm run dev
```
Open http://localhost:3000

## 1. Live market data
Create a Twelve Data account and add `TWELVE_DATA_API_KEY` to `.env.local`.
The API route keeps the provider key server-side. Provider plans, symbol availability, and request quotas apply. This starter polls the REST endpoint every 60 seconds; it is not tick-level streaming. Verify XAU/USD availability with your provider plan.

## 2. Supabase login + cloud save
- Create a Supabase project.
- Add project URL and anon key to `.env.local`.
- Run `supabase/schema.sql` in Supabase SQL Editor.
- Configure Auth → URL Configuration and enable Email OTP / magic links.
- Add your deployed URL to allowed redirect URLs.
Cloud save is per authenticated user with RLS. Guest indicator saves remain local in browser storage.

## 3. Push notifications
Generate keys:
```bash
npx web-push generate-vapid-keys
```
Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (same public key) in environment. For the client public key, expose it with a `NEXT_PUBLIC_` variable; add this variable to `.env.example` before deployment.
Deploy over HTTPS. On iPhone, add the site to Home Screen, open the installed app, then grant notification permission.
The included push subscribe route is a scaffold: it validates subscription shape but does not persist it. To send alerts after the test, implement authenticated subscription persistence and a server-side signal worker/cron. Never trust a client-provided subscription as belonging to a user.

## 4. Script language
Example:
```
// S7K Script
indicator("EMA + RSI")
fast = ema(close, 9)
slow = ema(close, 21)
momentum = rsi(close, 14)
plot(fast)
plot(slow)
BUY crossover(fast, slow) && momentum > 50
SELL crossunder(fast, slow) && momentum < 50
```
The parser is a defined MVP DSL, not a full TradingView Pine Script implementation. `study()` is an alias for `indicator()`. Unsupported syntax is reported with line diagnostics. The current runtime evaluates on loaded historical bars and reports signal conditions that are true on the latest bar.

## 5. Risk / trading safety
ATR-based stop and target levels are illustrative calculations, not broker orders. No order execution, broker connection, portfolio tracking, or position sizing is included. Test thoroughly with paper trading before considering live use.

## Deploy
Deploy to a Node-compatible host such as Vercel. Set all environment variables in the host dashboard. Add the deployed HTTPS origin to Supabase Auth settings. PWA installation and iOS Web Push require HTTPS and a supported iOS/iPadOS version.
