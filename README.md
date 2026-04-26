# Gemma Edge: Resistance Terminal

The **Gemma Edge: Resistance Terminal** is a hybrid conversational AI web application featuring seamlessly dynamic Cloud and Offline (Local) processing. This project was specifically designed to utilize the aesthetics and CSS scheme of [GetsToken](https://getstoken.org/) while serving as an educational environment for 10 unique AI cyber-modules.

## The Objective

This project provides a single, floating **"Agent Button"** interface within an otherwise normal React Single Page App. Clicking the Agent Button invokes a fully-featured chat UI.

Depending on the module selected, the application routes the user's prompt either to a low-latency Cloud interface or switches to a completely air-gapped, browser-based Local Execution model.

- **Cloud Mode (Modules 1-4, 6-10):** Uses `@google/generative-ai` for lightning-fast inference on Gemini/Gemma endpoints.
- **Local/Offline Mode (Module 5: The Neon Ninja):** Leverages `@mediapipe/tasks-genai` and `LlmInference` via WebGPU. When selected, the UI downloads a lightweight `.litertlm` or `.bin` Gemma model into the browser's IndexedDB. The app can then process natural language completely offline.

## Example Interaction & Workflow

Here is the standard workflow demonstrated in our test environment:
1. **Launch the Node environment** via `npm run dev`.
2. **Access the Web App** at `http://localhost:5173`.
3. **Open the Terminal** by clicking the pulsing green Resistance agent icon on the bottom right.
4. **Select Module 1:** "The Tech Shaman" from the drop-down selector.
5. **Issue a Prompt:** Enter the command: *"Generate my unique Resistance Call-Sign"*.
6. **Interaction:** The AI dynamically responds using the context of Module 1, formatted in our gets-token standard style with green highlights and a dark, radial backdrop.
7. **Offline Transition (Module 5):** When selecting "The Neon Ninja" from the list, the UI badge physically transitions to `[WifiOff] Air-Gapped / Caching Model...` visually confirming the true edge-transition has occurred.

## Setup Instructions

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Set API Keys:**
   Create a `.env` file in the root directory (one is already populated locally):
   ```env
   VITE_GEMINI_API_KEY=YOUR_AI_STUDIO_KEY_HERE
   ```

3. **Start Development Server:**
   ```bash
   npm run dev
   ```

4. **Change Offline Model (Optional):**
   Within `src/services/LocalAgent.ts`, define your custom model bucket mapping on line 6 (`MODEL_URL`) if you wish to serve a different `.litertlm` weights file.

## Tech Stack
- React + TypeScript
- Vite
- Google Generative AI (Cloud SDK)
- Google MediaPipe Tasks GenAI (Edge SDK)
- Standard CSS variables utilizing GetsToken branding (Inter fonts, `#16A34A` and `#0A120A`).
