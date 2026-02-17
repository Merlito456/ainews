# AI News Anchor Live - System Specifications

## 1. System Overview
**AI News Anchor Live** is a real-time, autonomous broadcast application. It leverages Google Gemini's multimodal capabilities to generate verified news scripts, synthesize professional voiceovers, create photorealistic anchor avatars, and verify facts via Google Search grounding. The system mimics a professional TV news broadcast with visual overlays, a teleprompter, and procedural background soundscapes.

## 2. Technical Stack
*   **Frontend Framework**: React 19 (Client-Side Rendering)
*   **Styling**: Tailwind CSS
*   **Icons**: Lucide React
*   **AI Engine**: Google Gemini API via `@google/genai` SDK
*   **Audio Engine**: Web Audio API (Native Browser Implementation)
*   **Build Tool**: Vite / ES Modules

## 3. Core AI Models
The system utilizes specific Gemini models for distinct tasks to optimize latency and cost (Free API tier prioritization):
1.  **Script & Logic**: `gemini-2.5-flash`
    *   Used for: News script writing, headline generation, topic selection.
    *   **Optimization**: Uses single-shot JSON prompting to generate Script + Headline in one request to conserve Rate Limits (RPM).
    *   Tools: `googleSearch` (Grounding) for real-time verification.
2.  **Text-to-Speech (TTS)**: `gemini-2.5-flash-preview-tts`
    *   Voice Profile: 'Fenrir' (Deep, professional male tone).
    *   Format: Raw PCM (Int16), 24kHz sample rate.
3.  **Image Generation**: `gemini-2.5-flash-image`
    *   Used for: Generating the news anchor avatar based on the selected country.
    *   Specs: 16:9 Aspect Ratio, Photorealistic 8K render.

## 4. Workflows & Architecture

### 4.1. The Broadcast Loop (Orchestrator)
The `App.tsx` component acts as the central orchestrator, managing the state machine defined in `AppState`.

**States:**
*   `IDLE`: Waiting for user input.
*   `FETCHING_NEWS`: API calls in progress.
*   `PLAYING`: Audio is streaming, teleprompter is active.
*   `BUFFERING`: Queue is empty in continuous mode, waiting for next segment.
*   `ERROR`: Handling API failures or network issues.

### 4.2. Content Pipeline (`geminiService.ts`)
When a broadcast starts:
1.  **Script & Headline Generation (Combined)**:
    *   A single API call to `gemini-2.5-flash` requests a JSON object containing `script` and `headline`.
    *   *Constraint*: Long-form narrative (200-300 words) focusing on a single, deep story.
    *   *Grounding*: The model uses Google Search to find real events from the last 24 hours.
2.  **Visual Generation**:
    *   If an anchor image for the specific country does not exist in `anchorImageRef` cache, a new one is generated.
3.  **Audio Synthesis**:
    *   The script is sent to the TTS model.
    *   Returns raw Base64 encoded audio data.

### 4.3. Audio Architecture (`audioUtils.ts`)
The system employs a dual-layer audio architecture:

**A. Voice Playback (Foreground)**
*   Decodes Base64 string to Uint8Array.
*   Converts Int16 PCM data to Float32 AudioBuffer.
*   Plays via `AudioBufferSourceNode` connected to `audioContext.destination`.

**B. Procedural Background Engine (Background)**
*   A custom class `NewsAudioEngine` generates sound procedurally (no MP3 files).
*   **Drone Layer**: Low-frequency Sawtooth (60Hz) + Triangle (110Hz) oscillators with LFO-modulated Lowpass filters creates tension.
*   **Data Layer**: Randomized Square wave "blips" (800Hz-1400Hz) simulate teletype/computer processing noises.
*   **Lifecycle**: Auto-fades in on broadcast start, persists during buffering, and auto-fades out on stop.

### 4.4. Continuous Mode (24/7)
1.  **Queue System**: `newsQueueRef` holds upcoming `NewsData` objects.
2.  **Background Fetching**: While the current story plays, `queueNextStory()` triggers.
3.  **Topic Rotation**: It cycles through `TOPICS_ROTATION` (Local, Crime, Politics, Economy, etc.) to ensure variety.
4.  **Seamless Transition**: `onPlaybackEnded` checks the queue. If data exists, it plays immediately. If not, it enters `BUFFERING` state without stopping the background music.

## 5. UI/UX Specifications

### 5.1. Main Layout
*   **Header**: "LIVE" badge, Status indicator (On Air/Standby), Sidebar toggle.
*   **Sidebar (Controls)**:
    *   Collapsible (Width transition).
    *   Region Selector (Philippines, US, UK, etc.).
    *   Mode Toggle (Single vs. Continuous Loop).
    *   Verification Panel: Lists source URLs from Gemini Grounding.
*   **Main Stage (Studio)**:
    *   Full-screen capability when sidebar is hidden.
    *   **CRT Overlay**: CSS-based scanlines and vignette for TV aesthetic.

### 5.2. Teleprompter
*   **Style**: "Karaoke/Lyrics" display.
*   **Behavior**:
    *   Splits script into sentences.
    *   Highlights the active sentence based on audio time progression (`currentTime / duration`).
    *   Auto-scrolls to keep the active sentence centered.
*   **Visuals**: Active text is yellow, scaled up, and glowing. Inactive text is blurred and dimmed.

### 5.3. Ticker Tape (Lower Third)
*   **Design**: Red horizontal bar at the bottom of the feed.
*   **Label**: A static **Blue Box** with "BREAKING NEWS" text sits on top (z-index) of the scrolling text.
*   **Content**: Scrolls the generated Headline, Topic, and Date/Time.
*   **Animation**: CSS Keyframe marquee (infinite loop).

## 6. Data Structures

### NewsData
```typescript
interface NewsData {
  headline: string;
  script: string;
  groundingChunks: GroundingChunk[]; // Source URLs
  anchorImage?: string; // Base64 image data
  audioBase64?: string; // Base64 raw PCM
  topic?: string;
}
```

### Topic Rotation List
The continuous mode cycles through:
`"Local News", "Crime & Safety", "Politics", "Global Economy", "Technology", "Sports", "Lifestyle", "Health", "Education", "Environment", "Traffic & Commute", "World Events"`

## 7. Configuration
*   **Permissions**: None required (Browser AudioContext is initialized on first user interaction).
*   **Environment Variables**: `API_KEY` (Google GenAI API Key).