// Globals
let recognition;
let synth = window.speechSynthesis;
let isListening = false;
let audioContext, analyser, microphone, dataArray;
let animationId;

// DOM Elements
const micBtn = document.getElementById('mic-btn');
const orb = document.getElementById('orb');
const statusText = document.getElementById('status-text');
const chatHistory = document.getElementById('chat-history');
const transcriptContainer = document.getElementById('transcript-container');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');

// Settings
const settingsModal = document.getElementById('settings-modal');
const settingsBtn = document.getElementById('settings-btn');
const saveSettingsBtn = document.getElementById('save-settings');
const settingLevel = document.getElementById('setting-level');
const settingVoice = document.getElementById('setting-voice');
const settingUrl = document.getElementById('setting-url');
const settingModel = document.getElementById('setting-model');
const voiceRateSlider = document.getElementById('voice-rate');
const voicePitchSlider = document.getElementById('voice-pitch');
const rateValueDisplay = document.getElementById('rate-value');
const pitchValueDisplay = document.getElementById('pitch-value');

// Load Settings
function loadSettings() {
    if(localStorage.getItem('level')) settingLevel.value = localStorage.getItem('level');
    if(localStorage.getItem('voiceURI')) {
        // Voice loading is async/tricky, handled in populateVoices
    }
    if(localStorage.getItem('lmUrl')) settingUrl.value = localStorage.getItem('lmUrl');
    if(localStorage.getItem('modelId')) {
        const savedModel = localStorage.getItem('modelId');
        // Load into manual input by default
        document.getElementById('manual-model-input').value = savedModel;
        console.log('Loaded saved model:', savedModel);
    }
    
    // Load voice settings
    if(localStorage.getItem('voiceRate')) {
        voiceRateSlider.value = localStorage.getItem('voiceRate');
        rateValueDisplay.textContent = localStorage.getItem('voiceRate');
    }
    if(localStorage.getItem('voicePitch')) {
        voicePitchSlider.value = localStorage.getItem('voicePitch');
        pitchValueDisplay.textContent = localStorage.getItem('voicePitch');
    }
}

// Update value displays
voiceRateSlider.addEventListener('input', (e) => {
    rateValueDisplay.textContent = e.target.value;
});

voicePitchSlider.addEventListener('input', (e) => {
    pitchValueDisplay.textContent = e.target.value;
});

// Populate Voices
function populateVoices() {
    const voices = synth.getVoices().filter(v => v.lang.startsWith('de'));
    settingVoice.innerHTML = '<option value="">Default German Voice</option>';
    voices.forEach(voice => {
        const option = document.createElement('option');
        option.textContent = `${voice.name} (${voice.lang})`;
        option.value = voice.voiceURI;
        settingVoice.appendChild(option);
    });

    // Select saved voice
    const savedVoice = localStorage.getItem('voiceURI');
    if(savedVoice) settingVoice.value = savedVoice;
}

populateVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = populateVoices;
}

// Refresh Models from Backend/LM Studio
const refreshModelsBtn = document.getElementById('refresh-models-btn');

async function fetchModels() {
    const baseUrl = settingUrl.value.replace(/\/$/, ""); 
    // We cannot call LM Studio directly from browser due to CORS usually, 
    // but the user said they want to use their server IP. 
    // Ideally we proxy this too, but let's try direct or proxy via our backend if needed.
    // For simplicity, we'll try to fetch via our Python backend to avoid CORS issues if the user hasn't configured them.
    // We don't have a /models endpoint in main.py yet, but we can assume standard OpenAI format.
    
    // Let's add a proxy endpoint in main.py? 
    // Actually, let's try to just hit the URL. If it fails, we might need to proxy.
    // Given the previous instructions, let's proxy it to be safe.
    
    statusText.textContent = "Loading Models...";
    
    try {
        // Direct fetch attempts often fail CORS. Let's create a proxy in main.py.
        // For now, I'll implement a direct fetch assuming user might have CORS enabled or same localhost.
        // Wait, better UX: Update main.py to have a /models proxy.
        // Check if I can edit main.py in this turn? Yes.
        
        // I will assume I will add /models endpoint to main.py
        const response = await fetch(`/models?url=${encodeURIComponent(baseUrl)}`);
        const data = await response.json();
        
        console.log("Models response:", data); // DEBUG
        
        settingModel.innerHTML = '<option value="" disabled>Select a model...</option>';
        
        if (data.data && Array.isArray(data.data)) {
            console.log("Found models:", data.data.length); // DEBUG
            data.data.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.id;
                settingModel.appendChild(option);
            });
            
            // Restore saved model if exists in list
            const savedModel = localStorage.getItem('modelId');
            if (savedModel) {
                 // Check if saved model is in the new list
                 const exists = data.data.some(m => m.id === savedModel);
                 if(exists) settingModel.value = savedModel;
                 else if(data.data.length > 0) settingModel.value = data.data[0].id;
            } else if (data.data.length > 0) {
                settingModel.value = data.data[0].id;
            }
            
            if(data.data.length === 0) {
                alert("No models found. Please type the model name manually below.");
            }
        } else {
            console.error("Unexpected model format", data);
            alert("Could not find models in response. Please type the model name manually.");
        }
        statusText.textContent = "Models Loaded.";
    } catch (e) {
        console.error(e);
        statusText.textContent = "Error loading models.";
        alert("Failed to fetch models. Check URL and ensure Server is On.");
    }
}

refreshModelsBtn.addEventListener('click', fetchModels);

// Manual model input
const manualModelInput = document.getElementById('manual-model-input');

// Save Settings
saveSettingsBtn.addEventListener('click', () => {
    localStorage.setItem('level', settingLevel.value);
    localStorage.setItem('voiceURI', settingVoice.value);
    localStorage.setItem('lmUrl', settingUrl.value);
    localStorage.setItem('voiceRate', voiceRateSlider.value);
    localStorage.setItem('voicePitch', voicePitchSlider.value);
    
    // Use manual input if provided, otherwise use dropdown
    const modelId = manualModelInput.value.trim() || settingModel.value;
    localStorage.setItem('modelId', modelId);
    
    settingsModal.style.display = 'none';
});

settingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'flex';
    // Auto-fetch if list is empty
    if(settingModel.options.length <= 1) {
        fetchModels();
    }
});

// Initialize Speech Recognition
if ('webkitSpeechRecognition' in window) {
    recognition = new webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'de-DE';

    recognition.onstart = () => {
        isListening = true;
        micBtn.classList.add('listening');
        statusText.textContent = "Zuhören (Listening)...";
        initAudioVisualizer(); 
    };

    recognition.onend = () => {
        isListening = false;
        micBtn.classList.remove('listening');
        statusText.textContent = "Verarbeitung (Processing)...";
        stopAudioVisualizer(); 
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        addMessageToChat('user', transcript);
        sendToBackend(transcript);
    };

    recognition.onerror = (event) => {
        console.error("Speech Rec Error", event.error);
        statusText.textContent = "Error: " + event.error;
        isListening = false;
        micBtn.classList.remove('listening');
    };
} else {
    alert("Web Speech API not supported in this browser. Please use Chrome or Edge.");
}

micBtn.addEventListener('click', () => {
    if (isListening) {
        recognition.stop();
    } else {
        recognition.start();
    }
});

// Backend Communication
async function sendToBackend(message) {
    statusText.textContent = "Denken (Thinking)...";
    
    // Simulate thinking pulsing
    orb.style.animation = "pulse 0.5s infinite";
    
    const payload = {
        message: message,
        level: settingLevel.value,
        lm_studio_url: settingUrl.value,
        model_id: localStorage.getItem('modelId') || ''
    };
    
    console.log('Sending to backend:', payload);  // DEBUG

    try {
        const response = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        orb.style.animation = "none";
        
        console.log('Backend response:', data);  // DEBUG
        
        if (data.response) {
            addMessageToChat('ai', data.response);
            speakResponse(data.response);
        } else if (data.detail) {
            statusText.textContent = "Error: " + data.detail;
            addMessageToChat('ai', 'Error: ' + data.detail);
        } else {
            statusText.textContent = "Error: No response";
        }

    } catch (e) {
        console.error(e);
        statusText.textContent = "Error connecting to backend/AI";
        orb.style.animation = "none";
    }
}

// Text to Speech
function speakResponse(text) {
    statusText.textContent = "Sprechen (Speaking)...";
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    
    // Use saved voice settings or defaults
    utterance.rate = parseFloat(localStorage.getItem('voiceRate') || '0.9');
    utterance.pitch = parseFloat(localStorage.getItem('voicePitch') || '1.1');
    utterance.volume = 1.0;

    const savedVoiceURI = settingVoice.value;
    if (savedVoiceURI) {
        const voices = synth.getVoices();
        utterance.voice = voices.find(v => v.voiceURI === savedVoiceURI);
    }

    // Since we can't easily visualize synthesis audio, we fake it with CSS animation
    utterance.onstart = () => {
        orb.style.transform = "scale(1.2)";
        // Simple bobbing animation
        let grow = true;
        const fakeAnim = setInterval(() => {
            if(grow) orb.style.transform = "scale(1.3)";
            else orb.style.transform = "scale(1.1)";
            grow = !grow;
        }, 200);
        utterance.onend = () => {
             clearInterval(fakeAnim);
             orb.style.transform = "scale(1)";
             statusText.textContent = "Bereit (Ready)";
        };
    };

    synth.speak(utterance);
}

// Text Input Handlers
function handleSend() {
    const text = chatInput.value.trim();
    if (text) {
        addMessageToChat('user', text);
        chatInput.value = '';
        sendToBackend(text);
        
        // Auto-show transcript if text is used
        if(!transcriptContainer.classList.contains('visible')) {
            transcriptContainer.classList.add('visible');
        }
    }
}

sendBtn.addEventListener('click', handleSend);
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSend();
});

// Chat UI
function addMessageToChat(role, text) {
    const div = document.createElement('div');
    div.className = `message ${role}`;
    div.textContent = text;
    chatHistory.appendChild(div);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

// Transcript Toggle
const transcriptToggleBtn = document.getElementById('transcript-toggle-btn');
const closeTranscriptBtn = document.getElementById('close-transcript');

transcriptToggleBtn.addEventListener('click', () => {
    transcriptContainer.classList.toggle('visible');
});

closeTranscriptBtn.addEventListener('click', () => {
    transcriptContainer.classList.remove('visible');
});

// Audio Visualizer (Microphone only)
async function initAudioVisualizer() {
    if (!audioContext) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            microphone = audioContext.createMediaStreamSource(stream);
            microphone.connect(analyser);
            analyser.fftSize = 256;
            dataArray = new Uint8Array(analyser.frequencyBinCount);
            visualize();
        } catch (err) {
            console.error("Mic access denied or error:", err);
            statusText.textContent = "Mic Access Denied";
        }
    } else {
        if (audioContext.state === 'suspended') {
            await audioContext.resume();
        }
        visualize();
    }
}

function stopAudioVisualizer() {
    cancelAnimationFrame(animationId);
    orb.style.transform = "scale(1)";
    orb.style.boxShadow = "0 0 40px var(--orb-glow)";
}

function visualize() {
    if(!isListening) return;

    animationId = requestAnimationFrame(visualize);
    analyser.getByteFrequencyData(dataArray);

    // Calculate average volume
    let sum = 0;
    for(let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
    }
    let average = sum / dataArray.length;

    // Map volume to scale (1.0 to 1.5)
    const scale = 1 + (average / 128) * 0.6;
    
    // Map volume to brightness/glow
    // const glow = 40 + (average);

    orb.style.transform = `scale(${scale})`;
    // orb.style.boxShadow = `0 0 ${glow}px var(--orb-glow)`; 
}

// Init
loadSettings();
