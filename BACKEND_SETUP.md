# NEARBUY backend functions

This backend is designed to sit alongside the supplied static HTML/JavaScript frontend and uses Netlify Functions + Firebase Admin SDK + Paystack.

## Included routes
- POST `/api/paystack-initialize`
- GET `/api/paystack-verify?reference=...`
- POST `/api/paystack-webhook`
- POST `/api/auth-login-notification` (records a sign-in event and emails the user)
- GET `/api/wallet-admin-list-payments` (admin token required; lists payment emails)
- POST `/api/wallet-summary`
- POST `/api/wallet-bank-save`
- POST `/api/wallet-withdrawal-request`
- POST `/api/wallet-admin-release` (admin token required)
- GET `/api/wallet-admin-list-withdrawals` (admin token required)
- POST `/api/wallet-admin-process-withdrawal` (admin token required)

## Setup
1. Copy the `netlify` directory into the same project directory as `index.html` and `netlify.toml`.
2. Install dependencies in that directory: `npm install`.
3. In Netlify environment variables, set `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, a long random `NEARBUY_WALLET_ADMIN_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`, and `ADMIN_NOTIFICATION_EMAIL`. The Paystack secret key and email provider key must stay server-side in Netlify environment variables; never paste them into HTML or commit them to GitHub.
4. Start with Paystack test keys. Configure the Paystack webhook to `https://YOUR-SITE.netlify.app/api/paystack-webhook`.
5. Test end-to-end in a test Firebase project before enabling real funds.

## Important compatibility notes
- Functions expect product documents at `products/{productId}`, seller documents in `sellers`, and wallet/order collections named `orders`, `walletBalances`, `walletTransactions`, `withdrawalRequests`, and `vendorBankAccounts`.
- Check your actual Firestore collection/document structure and seller PIN storage before using this in production. The seller PIN helper supports SHA-256 hex or plain 4-digit PIN for legacy compatibility; plain PIN storage is not recommended. Prefer Firebase Authentication or a server-side salted password hash.
- The order creation / Firestore order-write flow is not automatically replaced by these functions. Review and test how your frontend creates orders and maps payment references before going live.
- Never expose `PAYSTACK_SECRET_KEY`, Firebase service-account credentials, or `NEARBUY_WALLET_ADMIN_TOKEN` in frontend code.
- Add Firestore Security Rules that block browser clients from writing trusted payment status, wallet ledger entries, bank-account records, withdrawal requests, and earnings-release flags. Review all rules before real-money use.

## Email configuration
- Create a Resend account and verify the sender domain/address used for `EMAIL_FROM`.
- Add the Resend API key as `RESEND_API_KEY` in Netlify. Set `ADMIN_NOTIFICATION_EMAIL` to the inbox where admin payment/sign-in alerts should arrive.
- The checkout already requires an email; the backend stores it with the payment attempt and sends a confirmation after Paystack confirms success. The admin payment list shows emails from payment attempts.
- The sign-in screen in this supplied frontend is a demo PIN flow (`1234`), not real account authentication. Its email notice is a notification only, not proof of identity. Replace the demo flow with Firebase Authentication before production.
- Configure `PAYSTACK_SECRET_KEY` with your Paystack **test secret key** first. Do not put any secret key in frontend JavaScript. `PAYSTACK_PUBLIC_KEY` is not used by the backend transaction initializer; the secret key is what authorizes server-side initialization.
