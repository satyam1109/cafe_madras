# Café Madras counter

A local React counter for dine-in table service. The menu contains the 144 entries transcribed from the café’s menu photos. The app starts with twelve available tables and empty sales records.

## Run the counter

Use Node.js 24 or later. From this directory run `npm ci`, `npm run build`, then `npm start`. Open [the counter](http://localhost:4173) in a desktop browser with microphone access. For development, `npm run dev` serves the frontend and backend together.

## Take a voice order

1. Open a table manually and select **Speak order**. Allow microphone access when the browser asks.
2. After “Listening” appears, say **ek coffee, chaar masala dosa**. The sidebar displays draft lines as the transcript arrives. Continue speaking to add more items in the same entry.
3. Select **Finish**. Check the quantities and resolve any highlighted lines. **Undo last voice entry** removes that take while keeping earlier items.
4. Select **Save to Table**. Return to that table for later rounds. **Generate bill** includes the current draft and saved rounds. Print the receipt and record payment to release the table.

“Coffee” initially means Hot coffee. The owner can change the shortcut in **Menu & prices**. Duplicate shortcuts require a selection. Idli and vada portions can be spoken explicitly, for example “do single idli”. Water and cold drinks require the printed MRP. Saved rounds retain their unit prices.

## Speech engines

**Browser voice** uses the browser’s Speech Recognition API when available. Try desktop Chrome. In Voice settings, select English (India) or Hindi (India). Support depends on the browser, installed services and microphone permissions. The browser may send audio to its speech service.

**Live speech** streams microphone audio through the local Node server to OpenAI. To enable it, copy `.env.example` to `.env`, set a server-side `OPENAI_API_KEY` with access to `gpt-live-transcribe`, then restart the server. This engine becomes the default and supplies English and Hindi hints together. The server sends current menu names and spoken shortcuts with the session. The application does not store microphone audio. The permanent API key stays on the server.

The parser runs locally on every interim transcript. Only confirmed transcripts become editable draft lines. An interrupted or cancelled take leaves the existing draft intact. Menu IDs, quantities, availability, prices, visit identity and round number are checked on save.

## Storage and verification

The counter binds to the loopback interface for use on one machine. Menu changes, rounds, receipts and payments persist in `data/counter.sqlite`. Unsaved drafts live in this browser, keyed by the active table visit. Use the same browser and address to resume them. Sales periods use the café’s Asia/Kolkata date.

Run `npm test` for menu parsing, Hindi quantities, interim revisions, cancellation, table isolation, billing and streaming protocol tests. The tests use synthetic transcripts and a simulated speech provider. To evaluate recognition in the café, compare the spoken items and quantities against the sidebar using the receptionist’s microphone during a busy shift. End-to-end latency and accuracy depend on the speech service, microphone and background noise.
