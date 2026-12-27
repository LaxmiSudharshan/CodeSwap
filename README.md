# CodeSwap 2.0

An independent student skill exchange. This package starts with a fresh database. It has no dependency on a ChatGPT account, proprietary hosting service, or external API keys.

## Run it now

Install Node.js 24 and extract the entire ZIP. Windows users can double-click Start-Windows.bat. Alternatively open a terminal in the extracted folder and run

    node server.js

Open http://localhost:3000 in your browser. Keep the terminal open. Press Ctrl+C to stop. The prebuilt frontend is in dist. Opening index.html alone will not run the API. The server listens on all interfaces by default. Set HOST=127.0.0.1 for local access only.

## Explore the platform

- The first run creates 100 fictional profiles, 100 different skills and 100 public practice challenges in SQLite. They cannot sign in. Their ratings, points and swap statistics are illustrative. Open View profile and choose Message or Swap to try a practice chat with an automated starter prompt. No human receives it. Practice sessions do not affect live rankings. Set DEMO_USERS=0 in your server environment or Compose .env before starting to hide all demos and their chats. This preserves stored records.
- To try real conversations use two accounts in separate browser profiles. Click the message bubble on a card or open Messages → New message. Read receipts reflect opening a live chat. Use the paperclip to select a file and confirm delivery. A private chat is separate from a specific swap request.
- Supported extensions include PDF, PNG, JPG, JPEG, WebP, TXT, CSV, DOCX, PPTX and XLSX. The upload limit is 5 MiB per file and 100 MiB per sender. Use simple filenames. Each upload is stored in SQLite. Only signed-in chat participants can download a file through the app. Blocking either way disables access until unblocked. A downloaded copy cannot be revoked. Set the proxy request limit to at least 8 MiB to allow encoded file uploads.
- Community supports public posts, replies, likes, author profiles and a Following feed. A profile lists its public contributions and available swaps. Participants can report or block via the profile or chat menu.
- Leaderboard offers Live, Following and Demo views. Compare swaps over rolling 7-day and 30-day windows or all time. Compare lifetime points or follower totals. Search by name, campus or skill and select individual profiles. A category filter limits students by their current listings while counting all their completed sessions.
- For recruitment, choose Student and opt into Talent when creating or editing a profile. Register a separate Company account and complete its profile. Account type is fixed on the first save. A company can search Talent, inspect public activity, privately shortlist and invite candidates. In Messages → Hiring the student can express interest or decline. The company can then send an offer. Accepting it sets the conversation status to Hired. The platform only records these decisions. Employers handle identity checks, contracts and onboarding separately. Company identity is self-declared. Do not send money or sensitive documents to unverified accounts.

## Try an exchange

1. Click Post a swap, register and create a profile. Use Profile → Recovery to generate a one-time code and store it privately. Email-based resets are not configured.
2. Post React as the skill you teach and Python as the skill you want. Choose Live only to hide practice listings.
3. Copy your referral link under Profile. Open it in a private window, create a second test account and post the reverse exchange.
4. Explore → Mutual matches shows pairs with identical reversed skill names, ignoring case and surrounding spaces. Swipe right or choose Interested to review a proposed message. Nothing is sent until you choose Swap & open chat.
5. Open Messages in the other account and accept the swap. Chat works immediately, including before acceptance. The inbox refreshes every 2.5 seconds and other visible screens refresh every 12 seconds. The latest 100 messages are displayed per conversation.
6. After the session both accounts confirm completion. Each receives 50 points and one leaderboard swap. The inviter earns 25 points once per referred active account that completes a swap. Rate your partner once per session. Badges unlock at 50, 200 and 500 points. Rewards are non-monetary. Rankings count sessions, including repeat sessions.

## Edit and test

Open the entire folder in VS Code. Run the following with Node.js 24 and npm.

    npm ci
    npm test
    npm run build
    npm start

Rebuild after frontend edits. Restart the server after backend edits. The test uses three temporary students and one company and an isolated database. It never needs your live data.

- src/main.jsx contains the screens, filters, referral links, badge thresholds and account forms.
- src/Social.jsx contains the inbox, community, hiring and rankings screens. src/social.css styles these features.
- social.js handles community, file access, hiring and database upgrades. seed.js defines 100 practice profiles and exercises.
- src/style.css controls both themes, cards and responsive layouts.
- public contains the artwork, favicon, local font and its license.
- server.js contains the HTTP API, SQLite schema, password hashing, sessions, point calculation and moderation. Adjust point values in snapshot and the corresponding UI text together.
- test.js covers registration, login, authorization, chat, completion, recovery, reporting and suspension.

## Publish under your own domain

Run one persistent Node.js 24 process behind a reverse proxy that serves HTTPS. Use a VM or container host with writable persistent storage. Static hosting alone cannot serve this app. The application serves both the frontend and /api at the root of one domain.

1. Set DATA_DIR to a private, durable directory outside dist. The default is ./data. Keep this directory across releases. Set PORT if your host requires it. Set ORIGIN to your exact HTTPS origin without a trailing slash, for example https://swap.example.org. This enables secure cookies and origin checks.
2. Build with npm ci && npm run build and start with npm start. With a local reverse proxy set HOST=127.0.0.1 and forward the public domain to port 3000. Keep the Node port closed to direct public traffic. The proxy should preserve the original Origin header. Enable TRUST_PROXY=1 only if that trusted proxy overwrites X-Real-IP with the real client IP. Otherwise clients behind one proxy share the authentication rate limit.
3. Alternatively use the included Dockerfile and compose.yaml. Put ORIGIN=https://swap.example.org in a local .env file, replace the example domain and run docker compose up -d --build. The container binds to the server's loopback port 3000 and uses a named volume for the database. Configure DNS and HTTPS on the host. Avoid deleting the volume during updates.
4. Register your owner account before opening access to students. Verify that you control the account, then grant it admin rights using the same DATA_DIR as the running server.

       node server.js admin your-email@example.org

   For Docker use docker compose exec codeswap node server.js admin your-email@example.org. Refresh Profile to see the report queue. You can dismiss reports or suspend reported non-admin accounts. No admin password is included.
5. Check the site from two browsers. Test login, a complete exchange and a restart before inviting students. Back up the whole private data directory with the server stopped and verify a restore on a separate machine.

## Launch considerations

The previous downloadable SQLite database can be upgraded by stopping the old process, backing up its data folder and pointing DATA_DIR at a copy when starting this version. Do not run both versions against the same file.

This version targets a small campus pilot. It uses one SQLite database and periodically loads all visible profiles, listings and the signed-in user's conversations. Introduce pagination and load testing before expanding. Keep the database, backups and .env out of public folders and Git. SQLite contains account emails, message text and uploaded files. Downloads use an extension allowlist and forced attachment handling. File contents are not scanned for malware. Add upload scanning and a file retention policy before broad public use. Chat is participant-restricted through the app, with no end-to-end encryption.

Display names, college, availability, profile text, badges and listings are public. Email addresses, student status and expertise are unverified. Blocking prevents signed-in interaction and hides the pair from one another, but visitors can still read public profiles. Reports need a human moderator. Publish your privacy notice, community rules, age policy, support and deletion process before public signup. Plan for abuse prevention, email verification and recovery support. A user who loses both their password and their saved recovery code cannot perform a self-service reset. No payment, SMS or email service is included.
