# DELVA AI

DELVA AI is FlowvaMarket's creative AI studio. The frontend is React + Vite and communicates only with the DELVA backend.

## FlowvaMarket integration

The browser app is not an independent account or billing system. It is launched from a signed-in FlowvaMarket session using a short-lived, single-use `flowva_ticket` carried in the URL fragment so it is not sent to the static host or referrer logs. The app exchanges that ticket with FlowvaMarket's backend for a 10-minute DELVA-scoped session. It then calls only FlowvaMarket's authenticated `/api/delva/*` proxy; the private DELVA service token and ComfyUI endpoint are never sent to the browser.

Set `VITE_FLOWVA_API_URL` to the FlowvaMarket API base (the default is the current Flowva backend URL). Direct visits without a valid Flowva ticket show a Flowva sign-in prompt.

FlowvaMarket is the system of record for users, authentication, database, payments, credits and job ownership. DELVA is a private generation/creative-assistance service; FlowvaCanvas is the actual canvas, timeline, layer editor and owner of the editable `.flowva` project format. DELVA hands generated video to FlowvaCanvas as a Blob, where it becomes a native video layer and its prompt/settings metadata is stored with that layer.\n\nThe current studio's saved ideas are browser-local creative drafts, not cloud projects. The canonical editable project is saved from FlowvaCanvas as `.flowva`.\n\nGeneration remains disabled on the Flowva backend until credit reservation, charging, failure refunds and usage limits are implemented. A successful frontend build does not mean a GPU engine is deployed.

## Phase 1
- Text-to-Video and Image-to-Video
- Wan 2.2 running on our rented GPU
- ComfyUI as the private inference runtime
- Workflow/API testing, generation timing, quality and cost measurements

## Local development
```bash
npm install
cp .env.example .env
npm run dev
```
