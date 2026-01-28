/**
 * Neural Scroll – Hand Gesture Scrolling (STABLE BUILD)
 * Uses MediaPipe Hands (Index Finger Y movement)
 */

// ============================================
// CONFIGURATION
// ============================================
const CONFIG = {
    FRAME_SKIP: 1,          // Skip frames for performance
    DEAD_ZONE: 0.004,       // Sensitivity threshold (normalized coords)
    SCROLL_SPEED: 30,       // Scroll strength multiplier
    SMOOTHING: 0.25         // 0.15–0.3 recommended
};

// ============================================
// STATE
// ============================================
const state = {
    lastY: null,
    frame: 0,
    handDetected: false
};

// ============================================
// DOM
// ============================================
const video = document.querySelector(".input_video");
const canvas = document.querySelector(".output_canvas");
const ctx = canvas.getContext("2d");

const elStatus = document.getElementById("connection-status");
const elScroll = document.getElementById("scroll-state");
const elConfidence = document.getElementById("confidence-bar");

elStatus.innerText = "INITIALIZING…";

// ============================================
// HELPERS
// ============================================
function resizeCanvas() {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
}

function smooth(prev, curr) {
    return prev + (curr - prev) * CONFIG.SMOOTHING;
}

function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

function updateStatus(text, color) {
    elStatus.innerText = text;
    elStatus.style.color = color;
}

function updateConfidence(y) {
    const confidence = clamp((1 - Math.abs(0.5 - y)) * 100, 0, 100);
    elConfidence.style.width = `${confidence}%`;
}

// ============================================
// MEDIAPIPE CALLBACK
// ============================================
function onResults(results) {
    state.frame++;
    if (state.frame % (CONFIG.FRAME_SKIP + 1) !== 0) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    if (!results.multiHandLandmarks?.length) {
        state.handDetected = false;
        state.lastY = null;
        elScroll.innerText = "NO HAND";
        elScroll.style.color = "#999";
        updateConfidence(0);
        return;
    }

    // Hand detected
    state.handDetected = true;
    updateStatus("HAND DETECTED", "#00ff9d");

    const landmarks = results.multiHandLandmarks[0];

    drawConnectors(ctx, landmarks, HAND_CONNECTIONS, {
        color: "#00f3ff",
        lineWidth: 2
    });

    drawLandmarks(ctx, landmarks, {
        color: "#ff0055",
        lineWidth: 1
    });

    // Index finger tip (landmark 8)
    const currentY = landmarks[8].y;
    updateConfidence(currentY);

    if (state.lastY === null) {
        state.lastY = currentY;
        return;
    }

    const smoothY = smooth(state.lastY, currentY);
    const deltaY = smoothY - state.lastY;

    if (Math.abs(deltaY) > CONFIG.DEAD_ZONE) {
        let scrollAmount =
            deltaY * CONFIG.SCROLL_SPEED * window.innerHeight;

        scrollAmount = clamp(scrollAmount, -120, 120);

        window.scrollBy({
            top: scrollAmount,
            behavior: "smooth"
        });

        if (deltaY > 0) {
            elScroll.innerText = "SCROLL DOWN ▼";
            elScroll.style.color = "#00ff9d";
        } else {
            elScroll.innerText = "SCROLL UP ▲";
            elScroll.style.color = "#ff0055";
        }
    } else {
        elScroll.innerText = "STABLE";
        elScroll.style.color = "#00f3ff";
    }

    state.lastY = smoothY;
}

// ============================================
// MEDIAPIPE HANDS
// ============================================
const hands = new Hands({
    locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6
});

hands.onResults(onResults);

// ============================================
// CAMERA
// ============================================
const camera = new Camera(video, {
    onFrame: async () => {
        await hands.send({ image: video });
    },
    width: 640,
    height: 480
});

camera.start()
    .then(() => {
        resizeCanvas();
        updateStatus("SENSORS ACTIVE", "#00f3ff");
    })
    .catch(() => {
        updateStatus("CAMERA ERROR", "red");
        alert("Camera access denied.");
    });
