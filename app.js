// Core application state
let state = {
    notes: [],
    categories: [
        { id: 'cat-all', name: 'All Magic', color: '#6d6594' },
        { id: 'cat-spells', name: 'Grimoire Spells', color: '#ff7597' },
        { id: 'cat-quests', name: 'Active Quests', color: '#38bdf8' },
        { id: 'cat-doodles', name: 'Doodles', color: '#34d399' }
    ],
    selectedCategory: 'cat-all',
    currentFilter: 'all', // all, todo, completed
    searchQuery: '',
    player: {
        level: 1,
        xp: 0,
        xpNeeded: 100,
        title: 'Novice Scribe'
    },
    companion: {
        voiceEnabled: false,
        isTalking: false
    },
    editor: {
        currentId: null,
        activeTab: 'text', // text, canvas
        brushColor: '#ff7597',
        brushSize: 5,
        canvasSkin: 'dark'
    }
};

// DOM References
const bgCanvas = document.getElementById('bg-canvas');
const visualizerCanvas = document.getElementById('audio-visualizer');
const notesGrid = document.getElementById('notes-grid');
const noNotesState = document.getElementById('no-notes-state');
const companionEyes = document.getElementById('companion-eyes');
const companionMouth = document.getElementById('companion-mouth');
const companionBubble = document.getElementById('companion-bubble');
const voiceToggleBtn = document.getElementById('voice-toggle-btn');
const voiceIcon = document.getElementById('voice-icon');
const categoriesContainer = document.getElementById('categories-container');
const modalCategorySelect = document.getElementById('modal-category-select');
const synthPlayBtn = document.getElementById('synth-play-btn');
const synthStatus = document.getElementById('synth-status');
const synthVolume = document.getElementById('synth-volume');
const xpProgressBar = document.getElementById('xp-progress-bar');
const xpProgressCircle = document.getElementById('xp-progress-circle');
const playerLevel = document.getElementById('player-level');
const playerTitle = document.getElementById('player-title');
const xpNumbers = document.getElementById('xp-numbers');

// Modal references
const noteModal = document.getElementById('note-modal');
const modalTitleInput = document.getElementById('modal-title-input');
const modalContentTextarea = document.getElementById('modal-content-textarea');
const sketchpadCanvas = document.getElementById('sketchpad-canvas');
const modalTodoCheckbox = document.getElementById('modal-todo-checkbox');
const modalSaveBtn = document.getElementById('modal-save-btn');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalDeleteBtn = document.getElementById('modal-delete-note-btn');
const modalSpeakBtn = document.getElementById('modal-speak-content-btn');
const tabTextBtn = document.getElementById('editor-tab-text');
const tabCanvasBtn = document.getElementById('editor-tab-canvas');
const editorTextWrapper = document.getElementById('modal-editor-text-wrapper');
const editorCanvasWrapper = document.getElementById('modal-editor-canvas-wrapper');

// Custom Sound Synth System (Web Audio API)
let audioCtx = null;
let synthInterval = null;
let isSynthPlaying = false;
let visualizerCtx = null;
let visualizerAnalyser = null;
let audioDataArray = [];

function initAudio() {
    if (audioCtx) return;
    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        visualizerAnalyser = audioCtx.createAnalyser();
        visualizerAnalyser.fftSize = 64;
        const bufferLength = visualizerAnalyser.frequencyBinCount;
        audioDataArray = new Uint8Array(bufferLength);
        visualizerAnalyser.connect(audioCtx.destination);
        updateSynthVolume();
    } catch (e) {
        console.warn('Audio system failed to initialize', e);
    }
}

function playSfx(type) {
    initAudio();
    if (!audioCtx) return;

    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(visualizerAnalyser);

    const now = audioCtx.currentTime;
    
    if (type === 'create' || type === 'save') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        gain.gain.setValueAtTime(0.15 * synthVolume.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
    } else if (type === 'delete') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.3);
        gain.gain.setValueAtTime(0.1 * synthVolume.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.35);
    } else if (type === 'level') {
        const frequencies = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
        frequencies.forEach((freq, idx) => {
            const subOsc = audioCtx.createOscillator();
            const subGain = audioCtx.createGain();
            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(freq, now + idx * 0.08);
            subGain.gain.setValueAtTime(0.08 * synthVolume.value, now + idx * 0.08);
            subGain.gain.linearRampToValueAtTime(0, now + idx * 0.08 + 0.25);
            subOsc.connect(subGain);
            subGain.connect(visualizerAnalyser);
            subOsc.start(now + idx * 0.08);
            subOsc.stop(now + idx * 0.08 + 0.25);
        });
    } else if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.setValueAtTime(1200, now + 0.02);
        gain.gain.setValueAtTime(0.1 * synthVolume.value, now);
        gain.gain.linearRampToValueAtTime(0, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.07);
    }
}

function updateSynthVolume() {
    // Volume changes logic
}

function toggleFocusSynth() {
    initAudio();
    if (!audioCtx) return;

    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    if (isSynthPlaying) {
        clearInterval(synthInterval);
        synthInterval = null;
        isSynthPlaying = false;
        synthStatus.innerText = 'Offline';
        synthStatus.classList.remove('text-rose-400');
        synthStatus.classList.add('text-slate-500');
        synthPlayBtn.innerHTML = '<i class="fa-solid fa-circle-play text-xl"></i>';
        showToast('Ambient offline', 'Focus ambient synthesiser stopped.', 'off');
    } else {
        isSynthPlaying = true;
        synthStatus.innerText = 'Active Focus';
        synthStatus.classList.remove('text-slate-500');
        synthStatus.classList.add('text-rose-400');
        synthPlayBtn.innerHTML = '<i class="fa-solid fa-circle-pause text-xl text-rose-400 animate-pulse"></i>';
        showToast('Focus Synthesiser On', 'Synthesizing cosmic lofi anime background sequences.', 'music');

        const chords = [
            [261.63, 329.63, 392.00, 493.88],
            [293.66, 349.23, 440.00, 587.33],
            [329.63, 392.00, 493.88, 587.33],
            [349.23, 440.00, 523.25, 659.25],
        ];
        let currentChordIdx = 0;

        const playChordNode = () => {
            const now = audioCtx.currentTime;
            const chord = chords[currentChordIdx];
            
            chord.forEach((freq, idx) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.05);
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.04 * synthVolume.value, now + 0.6);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
                osc.connect(gain);
                gain.connect(visualizerAnalyser);
                osc.start(now);
                osc.stop(now + 4);
            });

            currentChordIdx = (currentChordIdx + 1) % chords.length;
        };

        playChordNode();
        synthInterval = setInterval(playChordNode, 4000);
    }
}

const petals = [];
let mouseX = 0, mouseY = 0;

function resizeCanvases() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    visualizerCanvas.width = window.innerWidth;
    visualizerCanvas.height = 120;
}

function createPetals() {
    const count = Math.min(60, Math.floor(window.innerWidth / 20));
    petals.length = 0;
    for (let i = 0; i < count; i++) {
        petals.push({
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            size: Math.random() * 8 + 4,
            speedY: Math.random() * 0.8 + 0.4,
            speedX: Math.random() * 1.5 - 0.5,
            rotation: Math.random() * 360,
            rotationSpeed: Math.random() * 1 - 0.5,
            opacity: Math.random() * 0.6 + 0.2
        });
    }
}

function drawBackground() {
    const ctx = bgCanvas.getContext('2d');
    ctx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

    const gradient = ctx.createRadialGradient(
        bgCanvas.width / 2, bgCanvas.height / 2, 100,
        bgCanvas.width / 2, bgCanvas.height / 2, bgCanvas.width
    );
    gradient.addColorStop(0, '#0c1220');
    gradient.addColorStop(1, '#05070a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

    petals.forEach(p => {
        p.y += p.speedY;
        p.x += p.speedX;
        p.rotation += p.rotationSpeed;

        const dx = mouseX - p.x;
        const dy = mouseY - p.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 150) {
            const force = (150 - dist) / 150;
            p.x -= (dx / dist) * force * 3;
            p.y -= (dy / dist) * force * 1.5;
        }

        if (p.y > bgCanvas.height) {
            p.y = -10;
            p.x = Math.random() * bgCanvas.width;
        }
        if (p.x > bgCanvas.width) p.x = 0;
        if (p.x < 0) p.x = bgCanvas.width;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation * Math.PI / 180);
        ctx.fillStyle = `rgba(255, 117, 151, ${p.opacity})`;
        ctx.shadowColor = 'rgba(255, 117, 151, 0.4)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(p.size, -p.size/2, p.size, p.size, 0, p.size*1.5);
        ctx.bezierCurveTo(-p.size, p.size, -p.size, -p.size/2, 0, 0);
        ctx.fill();
        ctx.restore();
    });

    drawVisualizer();
    requestAnimationFrame(drawBackground);
}

function drawVisualizer() {
    if (!visualizerCtx) {
        visualizerCtx = visualizerCanvas.getContext('2d');
    }
    const ctx = visualizerCtx;
    ctx.clearRect(0, 0, visualizerCanvas.width, visualizerCanvas.height);

    if (isSynthPlaying && visualizerAnalyser) {
        visualizerAnalyser.getByteFrequencyData(audioDataArray);
        const barWidth = (visualizerCanvas.width / audioDataArray.length) * 1.5;
        let x = 0;

        for (let i = 0; i < audioDataArray.length; i++) {
            const barHeight = (audioDataArray[i] / 255) * visualizerCanvas.height * 0.8;
            const grad = ctx.createLinearGradient(0, visualizerCanvas.height - barHeight, 0, visualizerCanvas.height);
            grad.addColorStop(0, 'rgba(255, 117, 151, 0.45)');
            grad.addColorStop(0.5, 'rgba(189, 147, 249, 0.25)');
            grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(x, visualizerCanvas.height - barHeight, barWidth - 4, barHeight);
            x += barWidth;
        }
    }
}

function applyCardTilting(card, e) {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const halfWidth = rect.width / 2;
    const halfHeight = rect.height / 2;
    const rotateX = -((y - halfHeight) / halfHeight) * 8;
    const rotateY = ((x - halfWidth) / halfWidth) * 8;
    card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
}

function resetCardTilting(card) {
    card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
}

let isDrawing = false;
let lastDrawX = 0, lastDrawY = 0;
let sketchpadCtx = null;

function initSketchpad() {
    sketchpadCtx = sketchpadCanvas.getContext('2d');
    resizeSketchpad();
    sketchpadCanvas.addEventListener('mousedown', startDrawing);
    sketchpadCanvas.addEventListener('mousemove', drawLines);
    sketchpadCanvas.addEventListener('mouseup', stopDrawing);
    sketchpadCanvas.addEventListener('mouseout', stopDrawing);
    sketchpadCanvas.addEventListener('touchstart', (e) => {
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousedown', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        sketchpadCanvas.dispatchEvent(mouseEvent);
    }, { passive: true });
    sketchpadCanvas.addEventListener('touchmove', (e) => {
        const touch = e.touches[0];
        const mouseEvent = new MouseEvent('mousemove', {
            clientX: touch.clientX,
            clientY: touch.clientY
        });
        sketchpadCanvas.dispatchEvent(mouseEvent);
    }, { passive: true });
    sketchpadCanvas.addEventListener('touchend', () => {
        const mouseEvent = new MouseEvent('mouseup', {});
        sketchpadCanvas.dispatchEvent(mouseEvent);
    }, { passive: true });
}

function resizeSketchpad() {
    if (!sketchpadCanvas || !sketchpadCtx) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sketchpadCanvas.width;
    tempCanvas.height = sketchpadCanvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.drawImage(sketchpadCanvas, 0, 0);
    sketchpadCanvas.width = sketchpadCanvas.parentElement.clientWidth;
    sketchpadCanvas.height = Math.max(280, sketchpadCanvas.parentElement.clientHeight);
    sketchpadCtx.fillStyle = '#090d16';
    sketchpadCtx.fillRect(0, 0, sketchpadCanvas.width, sketchpadCanvas.height);
    sketchpadCtx.drawImage(tempCanvas, 0, 0, sketchpadCanvas.width, sketchpadCanvas.height);
    sketchpadCtx.strokeStyle = state.editor.brushColor;
    sketchpadCtx.lineWidth = state.editor.brushSize;
    sketchpadCtx.lineCap = 'round';
    sketchpadCtx.lineJoin = 'round';
}

function startDrawing(e) {
    isDrawing = true;
    const rect = sketchpadCanvas.getBoundingClientRect();
    lastDrawX = e.clientX - rect.left;
    lastDrawY = e.clientY - rect.top;
    sketchpadCtx.beginPath();
    sketchpadCtx.arc(lastDrawX, lastDrawY, state.editor.brushSize / 2, 0, Math.PI * 2);
    sketchpadCtx.fillStyle = state.editor.brushColor;
    sketchpadCtx.fill();
    sketchpadCtx.beginPath();
    playSfx('click');
}

function drawLines(e) {
    if (!isDrawing) return;
    const rect = sketchpadCanvas.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    sketchpadCtx.beginPath();
    sketchpadCtx.moveTo(lastDrawX, lastDrawY);
    sketchpadCtx.lineTo(currentX, currentY);
    sketchpadCtx.strokeStyle = state.editor.brushColor;
    sketchpadCtx.lineWidth = state.editor.brushSize;
    sketchpadCtx.stroke();
    lastDrawX = currentX;
    lastDrawY = currentY;
}

function stopDrawing() {
    isDrawing = false;
}

const aikoTalkQuotes = {
    create: [
        'Awesome, a new idea is born! Gambare!',
        'Incredible scroll created, Master! Let\'s get tasks done!',
        'Wow, your mind is so creative! Writing makes us stronger!'
    ],
    delete: [
        'Discarding scroll... Letting go makes room for cleaner magic!',
        'Dust into memory, another task returns to the stars.',
        'Scribble removed. Onwards to cleaner notebooks!'
    ],
    level: [
        'SUGOI! Level UP! You\'re becoming a high grand-sage scribe!',
        'Incredible growth, Master! Keep creating beautiful incantations!',
        'Aura Expansion achieved! Leveling up feels magical!'
    ],
    idle: [
        'Got cute doodles planned today? Draw them out in the canvas!',
        'Need focus music? Activate the procedural Synth in the header panel!',
        'Scribbling down tasks keeps our spirit clean and productive!',
        'You look stunning today. Let\'s make today magical together!'
    ]
};

function aikoAnimateTalk(text) {
    if (state.companion.isTalking) return;
    state.companion.isTalking = true;
    companionBubble.innerText = text;
    if (state.companion.voiceEnabled && ('speechSynthesis' in window)) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = 1.3;
        utterance.rate = 1.05;
        const voices = window.speechSynthesis.getVoices();
        const femaleVoice = voices.find(v => v.name.includes('Google US English') || v.name.includes('Zira') || v.name.includes('Samantha'));
        if (femaleVoice) utterance.voice = femaleVoice;
        const mouthInterval = setInterval(() => {
            if (companionMouth.getAttribute('d') === 'M47 49 Q50 51 53 49') {
                companionMouth.setAttribute('d', 'M47 49 Q50 53 53 49');
            } else {
                companionMouth.setAttribute('d', 'M47 49 Q50 51 53 49');
            }
        }, 120);
        utterance.onend = () => {
            clearInterval(mouthInterval);
            companionMouth.setAttribute('d', 'M47 49 Q50 51 53 49');
            state.companion.isTalking = false;
        };
        window.speechSynthesis.speak(utterance);
    } else {
        setTimeout(() => {
            companionMouth.setAttribute('d', 'M47 49 Q50 51 53 49');
            state.companion.isTalking = false;
        }, 3000);
    }
}

setInterval(() => {
    companionEyes.style.transform = 'scaleY(0.1)';
    setTimeout(() => {
        companionEyes.style.transform = 'scaleY(1)';
    }, 150);
}, 4000);

document.getElementById('talk-btn').addEventListener('click', () => {
    const quote = aikoTalkQuotes.idle[Math.floor(Math.random() * aikoTalkQuotes.idle.length)];
    aikoAnimateTalk(quote);
    playSfx('click');
    createParticleBurst(100, 100);
});

voiceToggleBtn.addEventListener('click', () => {
    state.companion.voiceEnabled = !state.companion.voiceEnabled;
    if (state.companion.voiceEnabled) {
        initAudio();
        voiceToggleBtn.innerHTML = '<i class="fa-solid fa-volume-high text-rose-400" id="voice-icon"></i> Voice: On';
        voiceToggleBtn.classList.remove('hover:text-sky-400');
        voiceToggleBtn.classList.add('text-rose-400');
        aikoAnimateTalk('Yay! Voice feedback active, Master!');
    } else {
        voiceToggleBtn.innerHTML = '<i class="fa-solid fa-volume-xmark text-slate-500" id="voice-icon"></i> Voice: Off';
        voiceToggleBtn.classList.add('hover:text-sky-400');
        voiceToggleBtn.classList.remove('text-rose-400');
        window.speechSynthesis.cancel();
    }
    playSfx('click');
});

const levelsInfo = [
    { level: 1, title: 'Novice Scribe' },
    { level: 2, title: 'Aura Sketcher' },
    { level: 3, title: 'Mana Weaver' },
    { level: 4, title: 'Grand Scrollmaster' },
    { level: 5, title: 'Arcane Spellweaver' },
    { level: 6, title: 'Eternal Cosmos Creator' }
];

function loadPlayerState() {
    const saved = localStorage.getItem('zennotes_player');
    if (saved) {
        state.player = JSON.parse(saved);
    }
    updatePlayerUI();
}

function savePlayerState() {
    localStorage.setItem('zennotes_player', JSON.stringify(state.player));
}

function earnXP(amount) {
    state.player.xp += amount;
    if (state.player.xp >= state.player.xpNeeded) {
        state.player.xp -= state.player.xpNeeded;
        state.player.level += 1;
        state.player.xpNeeded = Math.floor(state.player.xpNeeded * 1.5);
        const info = levelsInfo.find(l => l.level === state.player.level) || { title: 'Cosmic Infinite Sage' };
        state.player.title = info.title;
        savePlayerState();
        updatePlayerUI();
        playSfx('level');
        aikoAnimateTalk(aikoTalkQuotes.level[Math.floor(Math.random() * aikoTalkQuotes.level.length)]);
        showToast('LEVEL UP!', `You have ascended to level ${state.player.level} - ${state.player.title}!`, 'level');
        triggerLevelBeam();
    } else {
        savePlayerState();
        updatePlayerUI();
    }
}

function updatePlayerUI() {
    playerLevel.innerText = state.player.level;
    playerTitle.innerText = state.player.title;
    xpNumbers.innerText = `${state.player.xp} / ${state.player.xpNeeded} XP`;
    const ratio = (state.player.xp / state.player.xpNeeded) * 100;
    xpProgressBar.style.width = `${ratio}%`;
    const dashOffset = 125.6 - (125.6 * ratio) / 100;
    xpProgressCircle.style.strokeDashoffset = dashOffset;
}

function triggerLevelBeam() {
    for (let i = 0; i < 50; i++) {
        createSparkle(Math.random() * window.innerWidth, window.innerHeight - 50, 'level');
    }
}

function createParticleBurst(x, y) {
    for (let i = 0; i < 15; i++) {
        createSparkle(x, y, 'burst');
    }
}

function createSparkle(x, y, type) {
    const container = document.getElementById('particle-burst-container');
    const particle = document.createElement('div');
    particle.className = 'absolute pointer-events-none rounded-full';
    const size = Math.random() * 8 + 4;
    particle.style.width = `${size}px`;
    particle.style.height = `${size}px`;
    const colors = ['#ff7597', '#38bdf8', '#c084fc', '#facc15', '#34d399'];
    const chosenColor = colors[Math.floor(Math.random() * colors.length)];
    particle.style.backgroundColor = chosenColor;
    particle.style.boxShadow = `0 0 10px ${chosenColor}`;
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    container.appendChild(particle);
    const angle = Math.random() * Math.PI * 2;
    const speed = type === 'level' ? Math.random() * 8 + 4 : Math.random() * 5 + 1;
    const velocityX = Math.cos(angle) * speed;
    const velocityY = type === 'level' ? -Math.random() * 12 - 3 : Math.sin(angle) * speed;
    let opacity = 1.0;
    let currentX = x;
    let currentY = y;
    const move = () => {
        currentX += velocityX;
        currentY += velocityY;
        opacity -= 0.03;
        particle.style.left = `${currentX}px`;
        particle.style.top = `${currentY}px`;
        particle.style.opacity = opacity;
        if (opacity > 0) {
            requestAnimationFrame(move);
        } else {
            particle.remove();
        }
    };
    requestAnimationFrame(move);
}

function loadNotes() {
    const saved = localStorage.getItem('zennotes_memories');
    if (saved) {
        state.notes = JSON.parse(saved);
    } else {
        state.notes = [
            {
                id: 'note-intro-1',
                title: '✨ Scribing Incantations 101',
                content: 'Welcome to ZenNotes 6.0D, Master!\n\nThis application is designed to inspire your inner productivity. Here, every note is treated as a magical crystal shard of knowledge.\n\n- Hover over any note card to feel the interactive 3D Tilt depth effect.\n- Check the box inside to mark it as an active "Quest" task.\n- Start the Focus Lo-Fi Synthesizer to help you concentrate on writing.',
                category: 'cat-spells',
                completed: false,
                color: 'dark',
                type: 'text',
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            },
            {
                id: 'note-intro-2',
                title: '🎨 Scribbling on Magic pad',
                content: 'Empty canvases are perfect templates for wild doodles! Toggle the "Sketchpad" tab inside any note editor to switch into raw painting mode. Clear, draw, pick neon brush shades, and save drawings inside cards directly.',
                category: 'cat-doodles',
                completed: false,
                color: 'emerald',
                type: 'canvas',
                canvasData: '',
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            }
        ];
        saveNotes();
    }
    renderNotes();
}

function saveNotes() {
    localStorage.setItem('zennotes_memories', JSON.stringify(state.notes));
    updateStats();
}

function updateStats() {
    const total = state.notes.length;
    document.getElementById('stat-total-notes').innerText = total;
    const completed = state.notes.filter(n => n.completed).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    document.getElementById('stat-completion').innerText = `${pct}%`;
}

function renderNotes() {
    notesGrid.innerHTML = '';
    const filtered = state.notes.filter(note => {
        const query = state.searchQuery.toLowerCase();
        const matchesSearch = note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query);
        const matchesCat = state.selectedCategory === 'cat-all' || note.category === state.selectedCategory;
        let matchesStatus = true;
        if (state.currentFilter === 'todo') matchesStatus = !note.completed;
        else if (state.currentFilter === 'completed') matchesStatus = note.completed;
        return matchesSearch && matchesCat && matchesStatus;
    });
    if (filtered.length === 0) {
        noNotesState.style.display = 'flex';
        notesGrid.style.display = 'none';
        return;
    }
    noNotesState.style.display = 'none';
    notesGrid.style.display = 'grid';
    filtered.forEach(note => {
        const card = document.createElement('div');
        card.className = `note-card glass-panel rounded-2xl p-5 border flex flex-col justify-between gap-4 cursor-pointer relative overflow-hidden transition-all duration-300 anime-border-glow`;
        let colorBorder = 'border-slate-800/80';
        let headerGlow = 'from-rose-500/10 to-transparent';
        if (note.color === 'emerald') {
            colorBorder = 'border-teal-900/40 hover:border-teal-500/50';
            headerGlow = 'from-teal-500/10 to-transparent';
        } else if (note.color === 'sky') {
            colorBorder = 'border-cyan-900/40 hover:border-cyan-500/50';
            headerGlow = 'from-cyan-500/10 to-transparent';
        } else if (note.color === 'fuchsia') {
            colorBorder = 'border-fuchsia-900/40 hover:border-fuchsia-500/50';
            headerGlow = 'from-fuchsia-500/10 to-transparent';
        } else {
            colorBorder = 'border-slate-800/80 hover:border-rose-500/30';
        }
        card.className += ` ${colorBorder}`;
        const categoryObj = state.categories.find(c => c.id === note.category) || { name: 'Untagged', color: '#64748b' };
        card.innerHTML = `
                    <div class="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${headerGlow} pointer-events-none border-b border-l border-white/5 rounded-bl-3xl"></div>
                    
                    <div class="flex flex-col gap-2 relative z-10">
                        <div class="flex items-center justify-between gap-2">
                            <span class="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded border" style="color: ${categoryObj.color}; border-color: ${categoryObj.color}40; background-color: ${categoryObj.color}15">
                                ${categoryObj.name}
                            </span>
                            <span class="text-[9px] text-slate-500 font-mono font-bold">${note.date}</span>
                        </div>
                        <h3 class="text-sm font-bold text-white tracking-wide mt-1.5 line-clamp-1 flex items-center gap-1.5">
                            ${note.completed ? '<i class="fa-solid fa-circle-check text-rose-500 text-xs"></i>' : ''}
                            <span class="${note.completed ? 'line-through text-slate-500' : ''}">${note.title || 'Untitled Note'}</span>
                        </h3>
                        ${note.type === 'canvas' && note.canvasData ? `
                            <div class="w-full h-24 bg-slate-950/70 rounded-xl border border-slate-900 overflow-hidden relative mt-1 select-none flex items-center justify-center">
                                <img src="${note.canvasData}" class="max-w-full max-h-full object-contain pointer-events-none opacity-80" alt="Drawing Note">
                                <div class="absolute inset-0 bg-slate-950/10 hover:bg-transparent transition-all pointer-events-none"></div>
                            </div>
                        ` : `
                            <p class="text-xs text-slate-400 line-clamp-3 leading-relaxed mt-1 whitespace-pre-line ${note.completed ? 'line-through text-slate-600' : ''}">${note.content || 'Empty scroll...'}</p>
                        `}
                    </div>
                    <div class="flex items-center justify-between relative z-10 mt-2 pt-3 border-t border-slate-800/50">
                        <button class="quest-checkbox-btn hover:text-rose-400 text-slate-500 text-xs flex items-center gap-1.5 transition-all duration-150" data-id="${note.id}">
                            ${note.completed ? '<i class="fa-regular fa-square-check text-rose-500 text-sm"></i> <span class="text-rose-400 font-bold">Quest Clear</span>' : '<i class="fa-regular fa-square text-sm"></i> <span class="text-slate-500">Quest Mode</span>'}
                        </button>
                        <div class="flex items-center gap-2">
                            <button class="edit-note-btn text-slate-400 hover:text-white hover:scale-110 active:scale-90 text-[11px] font-bold py-1 px-2.5 bg-slate-950/40 rounded-lg border border-slate-800 hover:border-slate-700 transition" data-id="${note.id}">
                                Scribe <i class="fa-solid fa-pen text-[9px] ml-0.5"></i>
                            </button>
                        </div>
                    </div>
                `;
        card.addEventListener('mousemove', (e) => applyCardTilting(card, e));
        card.addEventListener('mouseleave', () => resetCardTilting(card));
        card.addEventListener('click', (e) => {
            if (e.target.closest('.quest-checkbox-btn')) {
                toggleNoteCompleted(note.id);
            } else {
                openNoteEditor(note.id);
            }
        });
        notesGrid.appendChild(card);
    });
}

function toggleNoteCompleted(id) {
    const idx = state.notes.findIndex(n => n.id === id);
    if (idx !== -1) {
        state.notes[idx].completed = !state.notes[idx].completed;
        saveNotes();
        renderNotes();
        playSfx('click');
        if (state.notes[idx].completed) {
            earnXP(35);
            createParticleBurst(window.innerWidth / 2, window.innerHeight / 2);
            aikoAnimateTalk('Quest Cleared! Fantastic work, Master!');
        } else {
            earnXP(-15);
        }
    }
}

function openNoteEditor(id = null) {
    playSfx('click');
    modalCategorySelect.innerHTML = '';
    state.categories.filter(c => c.id !== 'cat-all').forEach(cat => {
        modalCategorySelect.innerHTML += `<option value="${cat.id}">${cat.name}</option>`;
    });
    if (id) {
        const note = state.notes.find(n => n.id === id);
        if (!note) return;
        state.editor.currentId = note.id;
        modalTitleInput.value = note.title;
        modalContentTextarea.value = note.content;
        modalTodoCheckbox.checked = note.completed;
        modalCategorySelect.value = note.category;
        state.editor.activeTab = note.type || 'text';
        state.editor.canvasSkin = note.color || 'dark';
        updateSkinColorUI(note.color || 'dark');
        if (note.type === 'canvas') {
            switchEditorTab('canvas');
            setTimeout(() => {
                const img = new Image();
                img.onload = () => {
                    sketchpadCtx.fillStyle = '#090d16';
                    sketchpadCtx.fillRect(0, 0, sketchpadCanvas.width, sketchpadCanvas.height);
                    sketchpadCtx.drawImage(img, 0, 0);
                };
                img.src = note.canvasData;
            }, 100);
        } else {
            switchEditorTab('text');
        }
        document.getElementById('modal-type-badge').innerHTML = '<i class="fa-solid fa-scroll"></i> Edit Scroll';
        document.getElementById('modal-date').innerText = `MODIFIED // ${note.date}`;
        modalDeleteBtn.style.display = 'flex';
    } else {
        state.editor.currentId = null;
        modalTitleInput.value = '';
        modalContentTextarea.value = '';
        modalTodoCheckbox.checked = false;
        modalCategorySelect.value = 'cat-spells';
        state.editor.activeTab = 'text';
        state.editor.canvasSkin = 'dark';
        updateSkinColorUI('dark');
        switchEditorTab('text');
        clearSketchpad();
        document.getElementById('modal-type-badge').innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> New Scroll';
        document.getElementById('modal-date').innerText = 'DRAFT MANUSCRIPT';
        modalDeleteBtn.style.display = 'none';
    }
    noteModal.classList.remove('pointer-events-none', 'opacity-0');
    noteModal.querySelector('.glass-panel').classList.remove('scale-95');
    noteModal.querySelector('.glass-panel').classList.add('scale-100');
}

function closeNoteEditor() {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    noteModal.classList.add('pointer-events-none', 'opacity-0');
    noteModal.querySelector('.glass-panel').classList.remove('scale-100');
    noteModal.querySelector('.glass-panel').classList.add('scale-95');
    playSfx('click');
}

function switchEditorTab(tab) {
    state.editor.activeTab = tab;
    playSfx('click');
    if (tab === 'text') {
        tabTextBtn.className = 'px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-white bg-slate-900 shadow';
        tabCanvasBtn.className = 'px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-slate-400 hover:text-slate-200';
        editorTextWrapper.classList.remove('hidden');
        editorTextWrapper.classList.add('flex');
        editorCanvasWrapper.classList.add('hidden');
        editorCanvasWrapper.classList.remove('flex');
    } else {
        tabCanvasBtn.className = 'px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-white bg-slate-900 shadow';
        tabTextBtn.className = 'px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 text-slate-400 hover:text-slate-200';
        editorCanvasWrapper.classList.remove('hidden');
        editorCanvasWrapper.classList.add('flex');
        editorTextWrapper.classList.add('hidden');
        editorTextWrapper.classList.remove('flex');
        setTimeout(() => {
            resizeSketchpad();
        }, 100);
    }
}

function clearSketchpad() {
    if (!sketchpadCtx) return;
    sketchpadCtx.fillStyle = '#090d16';
    sketchpadCtx.fillRect(0, 0, sketchpadCanvas.width, sketchpadCanvas.height);
}

function updateSkinColorUI(colorTheme) {
    state.editor.canvasSkin = colorTheme;
    document.querySelectorAll('.color-dot').forEach(dot => {
        if (dot.dataset.theme === colorTheme) {
            dot.classList.add('ring-rose-500', 'scale-110');
        } else {
            dot.classList.remove('ring-rose-500', 'scale-110');
        }
    });
}

function saveCurrentNote() {
    const title = modalTitleInput.value.trim() || 'Untitled Scroll';
    const content = modalContentTextarea.value.trim();
    const category = modalCategorySelect.value;
    const completed = modalTodoCheckbox.checked;
    const color = state.editor.canvasSkin;
    const type = state.editor.activeTab;
    let canvasData = '';
    if (type === 'canvas') {
        canvasData = sketchpadCanvas.toDataURL();
    }
    const noteDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    if (state.editor.currentId) {
        const idx = state.notes.findIndex(n => n.id === state.editor.currentId);
        if (idx !== -1) {
            state.notes[idx] = {
                ...state.notes[idx],
                title,
                content,
                category,
                completed,
                color,
                type,
                canvasData,
                date: noteDate
            };
        }
        showToast('Scroll Perfected', 'Incident content updated inside vault successfully.', 'save');
    } else {
        const newNote = {
            id: 'note-' + Date.now(),
            title,
            content,
            category,
            completed,
            color,
            type,
            canvasData,
            date: noteDate
        };
        state.notes.unshift(newNote);
        earnXP(20);
        showToast('Scroll Drafted', 'New magical knowledge shard saved. Earned 20 XP!', 'create');
        aikoAnimateTalk(aikoTalkQuotes.create[Math.floor(Math.random() * aikoTalkQuotes.create.length)]);
    }
    saveNotes();
    renderNotes();
    closeNoteEditor();
    playSfx('save');
}

function deleteCurrentNote() {
    if (!state.editor.currentId) return;
    const idx = state.notes.findIndex(n => n.id === state.editor.currentId);
    if (idx !== -1) {
        state.notes.splice(idx, 1);
        saveNotes();
        renderNotes();
        closeNoteEditor();
        playSfx('delete');
        showToast('Scroll Expelled', 'Mind clutter discarded back to oblivion!', 'delete');
        aikoAnimateTalk(aikoTalkQuotes.delete[Math.floor(Math.random() * aikoTalkQuotes.delete.length)]);
    }
}

function speakModalContent() {
    const content = modalContentTextarea.value.trim();
    if (!content) {
        aikoAnimateTalk('But Master, there are no words written on this scroll yet!');
        return;
    }
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(content);
        utterance.pitch = 1.0;
        utterance.rate = 1.0;
        const voices = window.speechSynthesis.getVoices();
        const standardVoice = voices.find(v => v.name.includes('Natural') || v.name.includes('Google') || v.lang.startsWith('en'));
        if (standardVoice) utterance.voice = standardVoice;
        showToast('Reading Scroll', 'Aiko is chanting the scroll contents.', 'volume-high');
        window.speechSynthesis.speak(utterance);
    } else {
        showToast('Chant Failed', 'Your browser does not support Speech Synthesis chants.', 'ban');
    }
}

const categoryModal = document.getElementById('category-modal');
const newCatNameInput = document.getElementById('new-category-name');
let selectedCatColor = '#ff7597';

function openCategoryModal() {
    playSfx('click');
    newCatNameInput.value = '';
    document.querySelectorAll('.cat-color-choice').forEach(btn => {
        if (btn.dataset.color === selectedCatColor) {
            btn.classList.add('border-white', 'scale-110');
        } else {
            btn.classList.remove('border-white', 'scale-110');
        }
    });
    categoryModal.classList.remove('pointer-events-none', 'opacity-0');
    categoryModal.querySelector('.glass-panel').classList.remove('scale-95');
    categoryModal.querySelector('.glass-panel').classList.add('scale-100');
}

function closeCategoryModal() {
    categoryModal.classList.add('pointer-events-none', 'opacity-0');
    categoryModal.querySelector('.glass-panel').classList.remove('scale-100');
    categoryModal.querySelector('.glass-panel').classList.add('scale-95');
    playSfx('click');
}

function addCustomCategory() {
    const name = newCatNameInput.value.trim();
    if (!name) return;
    const id = 'cat-' + Date.now();
    const newCat = {
        id,
        name,
        color: selectedCatColor
    };
    state.categories.push(newCat);
    localStorage.setItem('zennotes_categories', JSON.stringify(state.categories));
    renderCategories();
    closeCategoryModal();
    showToast('Tag Dimension Bound', `Category "${name}" is now part of your magical space.`, 'check');
    playSfx('save');
}

function renderCategories() {
    categoriesContainer.innerHTML = '';
    state.categories.forEach(cat => {
        const isActive = state.selectedCategory === cat.id;
        const button = document.createElement('button');
        button.className = `w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between group ${isActive ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 shadow' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'}`;
        button.innerHTML = `
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background-color: ${cat.color}"></span>
                        <span class="truncate pr-1">${cat.name}</span>
                    </div>
                    <span class="text-[10px] text-slate-600 font-mono font-medium group-hover:text-slate-400 transition">
                        ${state.notes.filter(n => cat.id === 'cat-all' ? true : n.category === cat.id).length}
                    </span>
                `;
        button.addEventListener('click', () => {
            state.selectedCategory = cat.id;
            renderCategories();
            renderNotes();
            playSfx('click');
        });
        categoriesContainer.appendChild(button);
    });
}

let toastTimeout = null;
function showToast(title, message, iconName) {
    const toast = document.getElementById('toast');
    const toastTitle = document.getElementById('toast-title');
    const toastMessage = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');
    toastTitle.innerText = title;
    toastMessage.innerText = message;
    toastIcon.className = `fa-solid fa-${iconName || 'circle-notch'}`;
    clearTimeout(toastTimeout);
    toast.classList.remove('translate-y-24', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
    toastTimeout = setTimeout(() => {
        toast.classList.remove('translate-y-0', 'opacity-100');
        toast.classList.add('translate-y-24', 'opacity-0');
    }, 3500);
}

function setupEventListeners() {
    document.getElementById('btn-new-note').addEventListener('click', () => openNoteEditor());
    document.getElementById('btn-new-canvas').addEventListener('click', () => {
        openNoteEditor();
        switchEditorTab('canvas');
    });
    document.getElementById('empty-state-btn').addEventListener('click', () => openNoteEditor());
    modalSaveBtn.addEventListener('click', saveCurrentNote);
    modalCloseBtn.addEventListener('click', closeNoteEditor);
    modalDeleteBtn.addEventListener('click', deleteCurrentNote);
    modalSpeakBtn.addEventListener('click', speakModalContent);
    tabTextBtn.addEventListener('click', () => switchEditorTab('text'));
    tabCanvasBtn.addEventListener('click', () => switchEditorTab('canvas'));
    synthPlayBtn.addEventListener('click', toggleFocusSynth);
    synthVolume.addEventListener('input', () => {
        if (visualizerAnalyser) {
            // Custom settings
        }
    });
    document.querySelectorAll('.color-dot').forEach(dot => {
        dot.addEventListener('click', (e) => {
            const theme = e.target.dataset.theme;
            updateSkinColorUI(theme);
            playSfx('click');
        });
    });
    document.querySelectorAll('.brush-color').forEach(dot => {
        dot.addEventListener('click', (e) => {
            const color = e.target.dataset.color;
            state.editor.brushColor = color;
            document.querySelectorAll('.brush-color').forEach(btn => {
                if (btn.dataset.color === color) {
                    btn.classList.add('border-white', 'scale-110');
                } else {
                    btn.classList.remove('border-white', 'scale-110');
                }
            });
            playSfx('click');
        });
    });
    document.getElementById('brush-size-dec').addEventListener('click', () => {
        state.editor.brushSize = Math.max(1, state.editor.brushSize - 2);
        document.getElementById('brush-size-display').innerText = `${state.editor.brushSize}px`;
        playSfx('click');
    });
    document.getElementById('brush-size-inc').addEventListener('click', () => {
        state.editor.brushSize = Math.min(30, state.editor.brushSize + 2);
        document.getElementById('brush-size-display').innerText = `${state.editor.brushSize}px`;
        playSfx('click');
    });
    document.getElementById('canvas-clear-btn').addEventListener('click', () => {
        clearSketchpad();
        playSfx('delete');
    });
    document.getElementById('add-tag-btn').addEventListener('click', openCategoryModal);
    document.getElementById('category-cancel-btn').addEventListener('click', closeCategoryModal);
    document.getElementById('category-confirm-btn').addEventListener('click', addCustomCategory);
    document.querySelectorAll('.cat-color-choice').forEach(btn => {
        btn.addEventListener('click', (e) => {
            selectedCatColor = e.target.dataset.color;
            document.querySelectorAll('.cat-color-choice').forEach(innerBtn => {
                if (innerBtn.dataset.color === selectedCatColor) {
                    innerBtn.classList.add('border-white', 'scale-110');
                } else {
                    innerBtn.classList.remove('border-white', 'scale-110');
                }
            });
            playSfx('click');
        });
    });
    const searchInput = document.getElementById('note-search');
    searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        renderNotes();
    });
    const filterAll = document.getElementById('btn-filter-all');
    const filterTodo = document.getElementById('btn-filter-todo');
    const filterCompleted = document.getElementById('btn-filter-completed');
    const resetFilterClasses = () => {
        [filterAll, filterTodo, filterCompleted].forEach(btn => {
            btn.className = 'badge-cut px-4 py-1.5 text-xs font-bold tracking-wider rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition';
        });
    };
    filterAll.addEventListener('click', () => {
        resetFilterClasses();
        filterAll.className = 'badge-cut px-4 py-1.5 text-xs font-bold tracking-wider rounded-md transition bg-rose-500 text-white shadow-md shadow-rose-500/20';
        state.currentFilter = 'all';
        renderNotes();
        playSfx('click');
    });
    filterTodo.addEventListener('click', () => {
        resetFilterClasses();
        filterTodo.className = 'badge-cut px-4 py-1.5 text-xs font-bold tracking-wider rounded-md transition bg-rose-500 text-white shadow-md shadow-rose-500/20';
        state.currentFilter = 'todo';
        renderNotes();
        playSfx('click');
    });
    filterCompleted.addEventListener('click', () => {
        resetFilterClasses();
        filterCompleted.className = 'badge-cut px-4 py-1.5 text-xs font-bold tracking-wider rounded-md transition bg-rose-500 text-white shadow-md shadow-rose-500/20';
        state.currentFilter = 'completed';
        renderNotes();
        playSfx('click');
    });
    window.addEventListener('resize', () => {
        resizeCanvases();
        createPetals();
    });
    window.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
    });
    window.addEventListener('touchmove', (e) => {
        mouseX = e.touches[0].clientX;
        mouseY = e.touches[0].clientY;
    }, { passive: true });
}

window.onload = function() {
    const savedCategories = localStorage.getItem('zennotes_categories');
    if (savedCategories) {
        state.categories = JSON.parse(savedCategories);
    }
    resizeCanvases();
    createPetals();
    loadPlayerState();
    loadNotes();
    renderCategories();
    setupEventListeners();
    drawBackground();
    setTimeout(() => {
        aikoAnimateTalk('Welcome back, Master! Ready to write down some awesome thoughts today?');
    }, 1000);
};
