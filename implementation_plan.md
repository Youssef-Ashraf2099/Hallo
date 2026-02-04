# implementation_plan.md

# German AI Tutor with LM Studio

The goal is to build a local web application that acts as a German language tutor with a **Voice-First** interface, similar to ChatGPT's voice mode.
**Key Features**:
- **Voice Mode**: Main interface is a dynamic audio visualizer (waves/circle) that reacts to user speech and AI speech.
- **AI Speech (TTS)**: The AI speaks back instructions and corrections using the browser's best available German voice.
- **Adaptive Level**: Tuned specifically for A2/B1 beginners.
- **Custom Configuration**: User sets LM Studio Config and selects their preferred AI Voice.

## User Review Required

> [!NOTE]
> **Voice Quality**: We will use the browser's built-in `speechSynthesis`. The quality depends on your OS (Windows usually has "Microsoft Hedda" or similar high-quality German voices). For "less robotic" voices, ensure you have German Language Packs installed in Windows Settings.

## Proposed Changes

### Backend (Python/FastAPI)

#### [NEW] [main.py](file:///e:/Hallo/main.py)
- **FastAPI Application**:
    - Proxies requests to LM Studio.
    - Serves static files.
- **`/chat` Endpoint**:
    - Streaming support (optional but good for speed) or standard response.
    - System prompt strictly enforces A2/B1 German appropriate for conversation.

### Frontend (HTML/JS/CSS)

#### [NEW] [index.html](file:///e:/Hallo/index.html)
- **Central Element**: A large, animated "Orb" or "Waveform" container.
    - **Idle State**: Gentle pulsing.
    - **Listening State**: Reacts to microphone volume (Web Audio API).
    - **Speaking State**: Reacts to AI voice amplitude.
- **Controls**:
    - "Start/Stop" Mic button.
    - Settings Gear (Top Right).
    - "Show Transcript" toggle (slides up the text chat).

#### [NEW] [static/script.js](file:///e:/Hallo/static/script.js)
- **Audio Manager**:
    - `SpeechRecognition` (STT) for User Input.
    - `speechSynthesis` (TTS) for AI Output.
    - `AudioContext` & `AnalyserNode` to drive the visuals.
- **Voice Logic**:
    - When user stops speaking -> Send text to Backend.
    - Receive AI Text -> Start TTS -> Animate Orb.
- **Settings**:
    - Dropdown to select specific German Voice (e.g., "Microsoft Hedda Desktop - German").

#### [NEW] [static/style.css](file:///e:/Hallo/static/style.css)
- **Theme**: Dark, immersive, "Cyber/Modern" aesthetic to match the AI vibe.
- **Animations**: CSS/Canvas animations for the orb/waves.

## Verification Plan

### Manual Verification
1. **Voice Setup**:
    - Go to Windows Settings > Time & Language > Speech > Manage voices. Ensure German is installed.
2. **Visuals**:
    - Open App. Speak. Verify the center animation reacts to your voice volume.
3. **Conversation**:
    - Say "Hallo".
    - Verify AI responds with audio ("Hallo! Wie kann ich helfen?").
    - Verify the animation reacts to the AI's voice.
4. **Correction**:
    - Say something wrong: "Ich habe hunger" (lowercase noun).
    - Listen for correction.
