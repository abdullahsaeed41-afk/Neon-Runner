// --- Audio System Context ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

const SoundFX = {
    init: () => { if(audioCtx.state === 'suspended') audioCtx.resume(); },
    playTone: (freq, type, duration, vol=0.1, freqEnd=null) => {
        if (!STATE.soundEnabled) return;
        SoundFX.init();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        if(freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);
        gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    },
    jump: () => SoundFX.playTone(300, 'sine', 0.4, 0.1, 600),
    slide: () => SoundFX.playTone(400, 'triangle', 0.3, 0.1, 200),
    coin: () => {
        SoundFX.playTone(800, 'sine', 0.1, 0.05);
        setTimeout(() => SoundFX.playTone(1200, 'sine', 0.2, 0.05), 50);
    },
    powerup: () => {
        SoundFX.playTone(400, 'square', 0.1, 0.05);
        setTimeout(() => SoundFX.playTone(600, 'square', 0.1, 0.05), 100);
        setTimeout(() => SoundFX.playTone(800, 'square', 0.2, 0.05), 200);
    },
    crash: () => {
        SoundFX.playTone(150, 'sawtooth', 0.5, 0.2, 50);
    }
};

// --- Game State & Configuration ---
const CONFIG = {
    laneWidth: 2,
    playerXBounds: 2,
    gameSpeed: 20, 
    speedMultiplier: 1, 
    maxSpeedMultiplier: 2.2, 
    chunkLength: 50,
    spawnDistance: 150, 
    obstacleDensity: 0.25, 
    coinDensity: 0.35, 
    powerupDensity: 0.015,
};

const SKINS = [
    { id: 'default', name: 'Metallic Blue', color: 0x0088cc, price: 0, roughness: 0.5, metalness: 0.5, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'crimson', name: 'Crimson Surge', color: 0xcc0033, price: 50, roughness: 0.4, metalness: 0.6, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'toxic', name: 'Toxic Green', color: 0x00cc44, price: 150, roughness: 0.4, metalness: 0.5, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'cyber', name: 'Cyber Purple', color: 0x8a2be2, price: 250, roughness: 0.3, metalness: 0.7, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'gold', name: 'Pure Gold', color: 0xffaa00, price: 500, roughness: 0.2, metalness: 0.9, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'void', name: 'Void Black', color: 0x111111, price: 1000, roughness: 0.9, metalness: 0.1, emissive: 0x000000, emissiveIntensity: 0 },
    { id: 'holo', name: 'Hologram', color: 0x00f0ff, price: 1500, roughness: 0.1, metalness: 0.1, emissive: 0x00f0ff, emissiveIntensity: 1.0, wireframe: true },
    { id: 'radio', name: 'Radioactive', color: 0xccff00, price: 2500, roughness: 0.5, metalness: 0.5, emissive: 0xccff00, emissiveIntensity: 1.5 }
];

const savedSkins = JSON.parse(localStorage.getItem('neon_runner_unlocked_skins')) || ['default'];
const savedEquipped = localStorage.getItem('neon_runner_equipped_skin') || 'default';

const STATE = {
    isMenu: true,
    isPlaying: false,
    isPaused: false,
    isGameOver: false,
    score: 0,
    coins: 0,
    distance: 0,
    powerupsSpawned: 0,
    highScore: localStorage.getItem('neon_runner_high_score') || 0,
    totalCoins: parseInt(localStorage.getItem('neon_runner_total_coins')) || 0,
    unlockedSkins: savedSkins,
    equippedSkin: savedEquipped,
    isShop: false,
    isSettings: false,
    openedSettingsFrom: null,
    soundEnabled: localStorage.getItem('neon_runner_sound') !== 'false',
    focusedIndex: 0,
    focusableElements: []
};

// --- DOM Elements ---
const UIElems = {
    mainMenu: document.getElementById('main-menu'),
    gameOver: document.getElementById('game-over'),
    pauseScreen: document.getElementById('pause-screen'),
    hud: document.getElementById('hud'),
    scoreDisplay: document.getElementById('score-display'),
    coinsDisplay: document.getElementById('coins-display'),
    hudHighScoreDisplay: document.getElementById('hud-high-score-display'),
    finalScore: document.getElementById('final-score'),
    finalCoins: document.getElementById('final-coins'),
    menuHighScore: document.getElementById('menu-high-score'),
    newHighScoreAlert: document.getElementById('new-high-score-alert'),
    shopScreen: document.getElementById('shop-screen'),
    shopTotalCoins: document.getElementById('shop-total-coins'),
    skinGrid: document.getElementById('skin-grid'),
    shopBtn: document.getElementById('shop-btn'),
    shopBackBtn: document.getElementById('shop-back-btn'),
    settingsScreen: document.getElementById('settings-screen'),
    settingsBtn: document.getElementById('settings-btn'),
    settingsBackBtn: document.getElementById('settings-back-btn'),
    pauseSettingsBtn: document.getElementById('pause-settings-btn'),
    toggleSoundBtn: document.getElementById('toggle-sound-btn')
};

UIElems.menuHighScore.innerText = STATE.highScore;
UIElems.toggleSoundBtn.innerText = STATE.soundEnabled ? "SOUND: ON" : "SOUND: OFF";

// --- Three.js Setup ---
const container = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050510, 0.015);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 4, 8); 
camera.lookAt(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// --- Post-Processing (Bloom) Setup ---
const renderScene = new THREE.RenderPass(scene, camera);
const bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
bloomPass.threshold = 0.2;
bloomPass.strength = 1.5; // Intense neon glow
bloomPass.radius = 0.3;
const composer = new THREE.EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(-10, 20, 10);
scene.add(dirLight);

const blueLight = new THREE.PointLight(0x00f0ff, 1, 50);
blueLight.position.set(5, 2, -10);
scene.add(blueLight);

const purpleLight = new THREE.PointLight(0xbd00ff, 1, 50);
purpleLight.position.set(-5, 2, -20);
scene.add(purpleLight);

// --- Curved Shader Injection ---
function addCurvedMaterial(material) {
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            `
            vec4 mvPosition = vec4( transformed, 1.0 );
            #ifdef USE_INSTANCING
                mvPosition = instanceMatrix * mvPosition;
            #endif
            mvPosition = modelViewMatrix * mvPosition;
            
            // Bend effect
            float dist = length(mvPosition.z);
            mvPosition.y -= dist * dist * 0.0025; // How much curve
            
            gl_Position = projectionMatrix * mvPosition;
            `
        );
    };
}

// --- Materials ---
const neonMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.8, wireframe: true 
});
const obstacleMaterial = new THREE.MeshStandardMaterial({
    color: 0xff003c, emissive: 0xff003c, emissiveIntensity: 0.2
});
const coinMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd700, emissive: 0xccaa00, emissiveIntensity: 0.4, metalness: 0.8, roughness: 0.2
});
const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x111122, roughness: 0.8
});
const powerupMats = {
    flight: new THREE.MeshStandardMaterial({ color: 0xbd00ff, emissive: 0xbd00ff, emissiveIntensity: 1.2, wireframe: true }),
    magnet: new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xffa500, emissiveIntensity: 1.2, wireframe: true }),
    shield: new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 1.2, wireframe: true }),
    dash:   new THREE.MeshStandardMaterial({ color: 0xffeb3b, emissive: 0xffeb3b, emissiveIntensity: 1.2, wireframe: true }),
    multiplier: new THREE.MeshStandardMaterial({ color: 0xff00aa, emissive: 0xff00aa, emissiveIntensity: 1.2, wireframe: true })
};
const personMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x0088cc, roughness: 0.5, metalness: 0.5
});

function applySkin(skinId) {
    const skin = SKINS.find(s => s.id === skinId) || SKINS[0];
    personMaterial.color.setHex(skin.color);
    personMaterial.roughness = skin.roughness;
    personMaterial.metalness = skin.metalness;
    if (skin.emissiveIntensity > 0) {
        personMaterial.emissive.setHex(skin.emissive);
        personMaterial.emissiveIntensity = skin.emissiveIntensity;
    } else {
        personMaterial.emissive.setHex(0x000000);
        personMaterial.emissiveIntensity = 0;
    }
    personMaterial.wireframe = skin.wireframe || false;
}
applySkin(STATE.equippedSkin);
const shieldMaterial = new THREE.MeshStandardMaterial({
    color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 0.5, wireframe: true, transparent: true, opacity: 0.6
});

// Apply curve shader to all materials
[neonMaterial, obstacleMaterial, coinMaterial, groundMaterial, personMaterial, shieldMaterial, ...Object.values(powerupMats)].forEach(addCurvedMaterial);

// --- Environment Setup ---
const gridHelper = new THREE.GridHelper(300, 150, 0xbd00ff, 0x222244);
gridHelper.position.y = 0;
addCurvedMaterial(gridHelper.material);
scene.add(gridHelper);

const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), groundMaterial);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.y = -0.05; 
scene.add(groundPlane);

// Stars Skybox
const starGeo = new THREE.BufferGeometry();
const starPos = [];
for(let i=0; i<600; i++) {
    starPos.push((Math.random() - 0.5) * 300, Math.random() * 50 + 20, (Math.random() - 0.5) * 300);
}
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({color: 0xffffff, size: 0.4});
addCurvedMaterial(starMat);
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// --- Particle System ---
let particles = [];
function createSparks(position, color, count=15) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vels = [];
    for(let i=0;i<count;i++){
        pos[i*3] = position.x + (Math.random()-0.5);
        pos[i*3+1] = position.y + (Math.random()-0.5);
        pos[i*3+2] = position.z + (Math.random()-0.5);
        vels.push(new THREE.Vector3((Math.random()-0.5)*15, Math.random()*20, (Math.random()-0.5)*15));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({color: color, size: 0.3, transparent: true});
    addCurvedMaterial(mat);
    const system = new THREE.Points(geo, mat);
    scene.add(system);
    particles.push({system, vels, age: 0, maxAge: 0.6});
}

// --- Player Setup ---
const playerGroup = new THREE.Group();
playerGroup.position.set(0, 1, 0); 
scene.add(playerGroup);

// Character parts inside a container to rotate easily
const player = new THREE.Group();
playerGroup.add(player);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), personMaterial);
head.position.set(0, 1.0, 0);
player.add(head);

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), personMaterial);
torso.position.set(0, 0.4, 0);
player.add(torso);

const armGeom = new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8);
armGeom.translate(0, -0.4, 0); 
const leftArm = new THREE.Mesh(armGeom, personMaterial);
leftArm.position.set(-0.35, 0.7, 0);
player.add(leftArm);
const rightArm = new THREE.Mesh(armGeom, personMaterial);
rightArm.position.set(0.35, 0.7, 0);
player.add(rightArm);

const legGeom = new THREE.CylinderGeometry(0.12, 0.12, 0.9, 8);
legGeom.translate(0, -0.45, 0); 
const leftLeg = new THREE.Mesh(legGeom, personMaterial);
leftLeg.position.set(-0.15, 0.0, 0);
player.add(leftLeg);
const rightLeg = new THREE.Mesh(legGeom, personMaterial);
rightLeg.position.set(0.15, 0.0, 0);
player.add(rightLeg);

player.userData = { leftArm, rightArm, leftLeg, rightLeg };

// Shield Sphere
const shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), shieldMaterial);
shieldMesh.visible = false;
playerGroup.add(shieldMesh);

// --- Entities ---
let objects = []; 
let time = 0;
const clock = new THREE.Clock();

// --- Player Controls & State ---
const playerState = {
    lane: 0, 
    isJumping: false,
    isSliding: false,
    isFlying: false,
    flightTimer: 0,
    hasMagnet: false,
    magnetTimer: 0,
    hasShield: false,
    hasDash: false,
    dashTimer: 0,
    hasMultiplier: false,
    multiplierTimer: 0,
    colorLevel: 0,
    velocity: 0,
    gravity: -45,
    jumpStrength: 16
};

function movePlayer(direction) {
    if (direction === 'left' && playerState.lane > -1) playerState.lane--;
    if (direction === 'right' && playerState.lane < 1) playerState.lane++;
    
    gsap.to(playerGroup.position, {
        x: playerState.lane * CONFIG.laneWidth,
        duration: 0.2, easing: "power2.out"
    });
}

function jump() {
    if (!playerState.isJumping && !playerState.isSliding && !playerState.isFlying && playerGroup.position.y <= 1.1) {
        SoundFX.jump();
        playerState.isJumping = true;
        playerState.velocity = playerState.jumpStrength;
    }
}

function slide() {
    if (!playerState.isSliding && !playerState.isJumping && !playerState.isFlying && playerGroup.position.y <= 1.1) {
        SoundFX.slide();
        playerState.isSliding = true;
        
        // Scale down to simulate sliding
        gsap.to(player.scale, {
            y: 0.5,
            duration: 0.1,
            ease: "power1.inOut"
        });
        
        playerGroup.position.y = 0.5; // Adjust position so it stays on ground
        
        // Return to normal after delay
        setTimeout(() => {
            if(!STATE.isPlaying) return;
            gsap.to(player.scale, {
                y: 1,
                duration: 0.1,
                ease: "power1.inOut",
                onComplete: () => {
                    playerState.isSliding = false;
                    if(!playerState.isJumping) playerGroup.position.y = 1;
                }
            });
        }, 800);
    }
}

// --- World Generation ---
function spawnObstacle(zPos, lane) {
    const type = Math.random() > 0.6 ? 'laser' : (Math.random() > 0.5 ? 'low' : 'high');
    let mesh;
    
    if (type === 'laser') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 0.2), neonMaterial);
        mesh.position.set(lane * CONFIG.laneWidth, 2, zPos);
        mesh.userData = { type: 'laser', toggleTimer: Math.random()*2, active: true };
    } else if (type === 'low') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), obstacleMaterial);
        mesh.position.set(lane * CONFIG.laneWidth, 0.5, zPos);
        mesh.userData = { type: 'obstacle' };
    } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), obstacleMaterial);
        mesh.position.set(lane * CONFIG.laneWidth, 2, zPos);
        mesh.userData = { type: 'obstacle' };
    }
    
    mesh.userData.boundingBox = new THREE.Box3();
    scene.add(mesh);
    objects.push(mesh);
}

function spawnPowerup(zPos, lane) {
    const typeInt = Math.floor(Math.random() * 5);
    const types = ['flight', 'magnet', 'shield', 'dash', 'multiplier'];
    const pType = types[typeInt];
    
    const mat = powerupMats[pType];
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), mat);
    mesh.position.set(lane * CONFIG.laneWidth, 1.0, zPos);
    mesh.userData = { type: 'powerup', pType: pType, collected: false, boundingBox: new THREE.Box3() };
    scene.add(mesh);
    objects.push(mesh);
}

function spawnCoinRow(zPos, lane, yPos = 1) {
    for(let i=0; i<3; i++) {
        const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), coinMaterial);
        coin.rotation.x = Math.PI / 2;
        coin.position.set(lane * CONFIG.laneWidth, yPos, zPos - (i * 2));
        coin.userData = { type: 'coin', collected: false, boundingBox: new THREE.Box3() };
        scene.add(coin);
        objects.push(coin);
    }
}

let lastSpawnZ = -20;
function generateWorld() {
    while (lastSpawnZ > -CONFIG.spawnDistance) {
        lastSpawnZ -= 10; 
        
        let currentY = playerState.isFlying ? 8 : 1;
        
        if (Math.random() < CONFIG.powerupDensity) {
            const lane = Math.floor(Math.random() * 3) - 1;
            spawnPowerup(lastSpawnZ, lane);
            STATE.powerupsSpawned++;
        } else if (Math.random() < CONFIG.obstacleDensity) {
            const lane = Math.floor(Math.random() * 3) - 1; 
            spawnObstacle(lastSpawnZ, lane);
        } else if (Math.random() < CONFIG.coinDensity) {
            const lane = Math.floor(Math.random() * 3) - 1;
            spawnCoinRow(lastSpawnZ, lane, currentY);
        }
    }
}

// --- Collision Detection ---
const playerBB = new THREE.Box3();
function checkCollisions() {
    playerBB.setFromObject(playerGroup);
    playerBB.expandByScalar(-0.25); 

    for (let i = 0; i < objects.length; i++) {
        let obj = objects[i];
        if (obj.userData.type === 'coin' && obj.userData.collected) continue;
        
        obj.userData.boundingBox.setFromObject(obj);
        
        if (playerBB.intersectsBox(obj.userData.boundingBox)) {
            if (obj.userData.type === 'obstacle') {
                handleObstacleHit(obj);
            } else if (obj.userData.type === 'laser') {
                if (obj.userData.active) handleObstacleHit(obj);
            } else if (obj.userData.type === 'coin') {
                collectCoin(obj);
            } else if (obj.userData.type === 'powerup') {
                collectPowerup(obj);
            }
        }
    }
}

function handleObstacleHit(obj) {
    if (playerState.hasDash) {
        // Destroy obstacle!
        createSparks(obj.position, 0xff003c, 30);
        scene.remove(obj);
        obj.position.y = 1000; // move away
        SoundFX.crash(); // small crash sound but continue
        return;
    }
    
    if (playerState.hasShield) {
        playerState.hasShield = false;
        shieldMesh.visible = false;
        createSparks(playerGroup.position, 0x00f0ff, 40);
        scene.remove(obj);
        obj.position.y = 1000; 
        SoundFX.crash();
        gsap.to(camera.position, {x: camera.position.x + 0.5, duration: 0.1, yoyo: true, repeat: 3});
        return;
    }
    
    gameOver();
}

function collectCoin(coinMesh) {
    coinMesh.userData.collected = true;
    const amount = playerState.hasMultiplier ? 2 : 1;
    STATE.coins += amount;
    UIElems.coinsDisplay.innerText = STATE.coins;
    SoundFX.coin();
    createSparks(coinMesh.position, 0xffd700, 5);
    
    gsap.to(coinMesh.position, {y: 4, duration: 0.3});
    gsap.to(coinMesh.scale, {x: 0, y: 0, z: 0, duration: 0.3, onComplete: () => scene.remove(coinMesh)});
    
    // Check for 100-coin hue shift
    if (STATE.coins > 0 && STATE.coins % 100 === 0) {
        shiftWorldColors();
    }
}

function shiftWorldColors(reset = false) {
    if (reset) {
        playerState.colorLevel = 0;
    } else {
        playerState.colorLevel++;
        SoundFX.powerup(); // Signal level up!
    }
    
    const hueShift = (playerState.colorLevel % 5) * 0.2; // 0, 0.2, 0.4, 0.6, 0.8
    
    function tweenMat(mat, baseHex) {
        const c = new THREE.Color(baseHex);
        c.offsetHSL(hueShift, 0, 0);
        gsap.to(mat.color, { r: c.r, g: c.g, b: c.b, duration: 1.5 });
        if(mat.emissive) {
           gsap.to(mat.emissive, { r: c.r, g: c.g, b: c.b, duration: 1.5 });
        }
    }
    
    tweenMat(obstacleMaterial, 0xff003c);
    tweenMat(shieldMaterial, 0x00f0ff);
    tweenMat(powerupMats.flight, 0xbd00ff);
    tweenMat(powerupMats.magnet, 0xffa500);
    tweenMat(powerupMats.shield, 0x00ff00);
    tweenMat(powerupMats.dash, 0xffeb3b);
    tweenMat(powerupMats.multiplier, 0xff00aa);
}

function collectPowerup(mesh) {
    mesh.userData.collected = true;
    scene.remove(mesh);
    SoundFX.powerup();
    createSparks(mesh.position, mesh.material.color, 20);
    
    const pType = mesh.userData.pType;
    if (pType === 'flight') {
        playerState.isFlying = true;
        playerState.flightTimer = 8;
        playerState.isJumping = false;
        playerState.isSliding = false;
        playerGroup.position.y = 8;
        gsap.from(playerGroup.position, { y: 1, duration: 0.8, ease: "power2.out" });
        gsap.to(camera.position, { y: 12, z: 10, duration: 0.8, ease: "power2.out" });
        
        // Elevate existing coins for flight
        objects.forEach(obj => {
            if (obj.userData.type === 'coin' && !obj.userData.collected && obj.position.z < -5) {
                gsap.to(obj.position, { y: 8, duration: 0.6, ease: "power2.out" });
            }
        });
    } else if (pType === 'magnet') {
        playerState.hasMagnet = true;
        playerState.magnetTimer = 10;
    } else if (pType === 'shield') {
        playerState.hasShield = true;
        shieldMesh.visible = true;
    } else if (pType === 'dash') {
        playerState.hasDash = true;
        playerState.dashTimer = 5;
        // visual FOV effect
        gsap.to(camera, {fov: 90, duration: 0.5, onUpdate: ()=>camera.updateProjectionMatrix()});
    } else if (pType === 'multiplier') {
        playerState.hasMultiplier = true;
        playerState.multiplierTimer = 10;
        gsap.fromTo(UIElems.coinsDisplay, {scale: 2, color: "#ff00aa"}, {scale: 1, color: "#ffd700", duration: 0.5});
    }
}

// --- Game Flow Control ---
function startGame() {
    SoundFX.init();
    STATE.isMenu = false;
    STATE.isPlaying = true;
    STATE.isGameOver = false;
    STATE.isPaused = false;
    
    STATE.score = 0;
    STATE.coins = 0;
    STATE.distance = 0;
    CONFIG.speedMultiplier = 1;
    
    UIElems.scoreDisplay.innerText = '0';
    UIElems.coinsDisplay.innerText = '0';
    UIElems.hudHighScoreDisplay.innerText = STATE.highScore;
    
    // Reset Player
    playerState.lane = 0;
    playerGroup.position.set(0, 1, 0);
    player.rotation.set(0,0,0);
    player.scale.set(1,1,1);
    
    playerState.isJumping = false;
    playerState.isSliding = false;
    playerState.isFlying = false;
    playerState.hasMagnet = false;
    playerState.hasShield = false;
    playerState.hasDash = false;
    playerState.hasMultiplier = false;
    shieldMesh.visible = false;
    
    shiftWorldColors(true); // Reset to base colors
    
    gsap.to(camera, {fov: 60, duration: 0.5, onUpdate: ()=>camera.updateProjectionMatrix()});
    camera.position.set(0, 4, 8);
    
    objects.forEach(obj => scene.remove(obj));
    objects = [];
    particles.forEach(p => scene.remove(p.system));
    particles = [];
    lastSpawnZ = -20;
    generateWorld();
    
    UIElems.mainMenu.classList.add('hidden');
    UIElems.gameOver.classList.add('hidden');
    UIElems.hud.classList.remove('hidden');
    UIElems.newHighScoreAlert.classList.add('hidden');
    
    clock.start();
    refreshMenuFocus(); 
}

function gameOver() {
    SoundFX.crash();
    STATE.isPlaying = false;
    STATE.isGameOver = true;
    
    const finalScore = Math.floor(STATE.distance) + (STATE.coins * 10);
    UIElems.finalScore.innerText = finalScore;
    UIElems.finalCoins.innerText = STATE.coins;

    // Save coins to total
    STATE.totalCoins += STATE.coins;
    localStorage.setItem('neon_runner_total_coins', STATE.totalCoins);
    
    if (finalScore > STATE.highScore) {
        STATE.highScore = finalScore;
        localStorage.setItem('neon_runner_high_score', STATE.highScore);
        UIElems.newHighScoreAlert.classList.remove('hidden');
        UIElems.menuHighScore.innerText = STATE.highScore;
    }
    
    createSparks(playerGroup.position, 0xffffff, 50);
    gsap.to(camera.position, {
        x: camera.position.x + (Math.random() - 0.5) * 4,
        y: camera.position.y + (Math.random() - 0.5) * 4,
        duration: 0.05, yoyo: true, repeat: 10,
        onComplete: () => camera.position.set(0, 4, 8)
    });
    
    setTimeout(() => {
        UIElems.hud.classList.add('hidden');
        UIElems.gameOver.classList.remove('hidden');
        refreshMenuFocus(true);
    }, 1500);
}

function togglePause() {
    if (!STATE.isPlaying && !STATE.isPaused) return; 
    if (STATE.isPaused) {
        STATE.isPaused = false;
        STATE.isPlaying = true;
        clock.start(); 
        UIElems.pauseScreen.classList.add('hidden');
    } else {
        STATE.isPlaying = false;
        STATE.isPaused = true;
        clock.stop();
        UIElems.pauseScreen.classList.remove('hidden');
        refreshMenuFocus(true);
    }
}

function returnToMenu() {
    UIElems.gameOver.classList.add('hidden');
    UIElems.pauseScreen.classList.add('hidden');
    UIElems.hud.classList.add('hidden');
    UIElems.mainMenu.classList.remove('hidden');
    STATE.isMenu = true;
    refreshMenuFocus(true);
}

function refreshMenuFocus(resetIndex = false) {
    if (STATE.focusableElements[STATE.focusedIndex]) {
        STATE.focusableElements[STATE.focusedIndex].classList.remove('keyboard-focused');
    }
    const screens = document.querySelectorAll('.screen');
    let activeScreen = null;
    screens.forEach(s => {
        if (!s.classList.contains('hidden')) activeScreen = s;
    });
    if (activeScreen) {
        STATE.focusableElements = Array.from(activeScreen.querySelectorAll('button:not(.hidden)'));
    } else {
        STATE.focusableElements = [];
    }
    if (resetIndex) STATE.focusedIndex = 0;
    if (STATE.focusableElements[STATE.focusedIndex]) {
        STATE.focusableElements[STATE.focusedIndex].classList.add('keyboard-focused');
    }
}
refreshMenuFocus(true);

// --- Input Handling ---
window.addEventListener('keydown', (e) => {
    SoundFX.init();
    if (!STATE.isPlaying) {
        if (['ArrowUp', 'ArrowDown', 'w', 's', 'Enter'].includes(e.key) || ['ArrowUp', 'ArrowDown', 'W', 'S'].includes(e.key)) {
            if (STATE.focusableElements.length === 0) return;
            const key = e.key.toLowerCase();
            if (key === 'arrowup' || key === 'w') {
                e.preventDefault();
                STATE.focusableElements[STATE.focusedIndex].classList.remove('keyboard-focused');
                STATE.focusedIndex = (STATE.focusedIndex - 1 + STATE.focusableElements.length) % STATE.focusableElements.length;
                STATE.focusableElements[STATE.focusedIndex].classList.add('keyboard-focused');
            } else if (key === 'arrowdown' || key === 's') {
                e.preventDefault();
                STATE.focusableElements[STATE.focusedIndex].classList.remove('keyboard-focused');
                STATE.focusedIndex = (STATE.focusedIndex + 1) % STATE.focusableElements.length;
                STATE.focusableElements[STATE.focusedIndex].classList.add('keyboard-focused');
            } else if (key === 'enter') {
                e.preventDefault();
                STATE.focusableElements[STATE.focusedIndex].click();
            }
        } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
            if (STATE.isPaused) togglePause();
        }
        return;
    }
    switch(e.key.toLowerCase()) {
        case 'a': case 'arrowleft': movePlayer('left'); break;
        case 'd': case 'arrowright': movePlayer('right'); break;
        case 'w': case 'arrowup': case ' ': jump(); break;
        case 's': case 'arrowdown': slide(); break;
        case 'escape': case 'p': togglePause(); break;
    }
});

let touchStartX = 0, touchStartY = 0;
window.addEventListener('touchstart', e => {
    SoundFX.init();
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
}, {passive: true});

window.addEventListener('touchend', e => {
    if (!STATE.isPlaying) return;
    let touchEndX = e.changedTouches[0].screenX, touchEndY = e.changedTouches[0].screenY;
    const diffX = touchEndX - touchStartX;
    const diffY = touchEndY - touchStartY;
    if (Math.abs(diffX) > 40 || Math.abs(diffY) > 40) {
        if (Math.abs(diffX) > Math.abs(diffY)) {
            if (diffX > 0) movePlayer('right');
            else movePlayer('left');
        } else {
            if (diffY > 0) slide(); 
            else jump(); 
        }
    }
});

// --- Shop Logic ---
function openShop() {
    STATE.isMenu = false;
    STATE.isShop = true;
    UIElems.mainMenu.classList.add('hidden');
    UIElems.shopScreen.classList.remove('hidden');
    updateShopUI();
    refreshMenuFocus(true);
}

function closeShop() {
    STATE.isShop = false;
    STATE.isMenu = true;
    UIElems.shopScreen.classList.add('hidden');
    UIElems.mainMenu.classList.remove('hidden');
    refreshMenuFocus(true);
}

window.buySkin = function(skinId) {
    const skin = SKINS.find(s => s.id === skinId);
    if (!skin || STATE.unlockedSkins.includes(skinId)) return;
    
    if (STATE.totalCoins >= skin.price) {
        STATE.totalCoins -= skin.price;
        STATE.unlockedSkins.push(skinId);
        
        localStorage.setItem('neon_runner_total_coins', STATE.totalCoins);
        localStorage.setItem('neon_runner_unlocked_skins', JSON.stringify(STATE.unlockedSkins));
        
        SoundFX.coin();
        window.equipSkin(skinId);
    } else {
        SoundFX.crash(); 
    }
}

window.equipSkin = function(skinId) {
    if (!STATE.unlockedSkins.includes(skinId)) return;
    STATE.equippedSkin = skinId;
    localStorage.setItem('neon_runner_equipped_skin', skinId);
    applySkin(skinId);
    updateShopUI();
}

function updateShopUI() {
    UIElems.shopTotalCoins.innerText = STATE.totalCoins;
    UIElems.skinGrid.innerHTML = '';
    
    SKINS.forEach(skin => {
        const isUnlocked = STATE.unlockedSkins.includes(skin.id);
        const isEquipped = STATE.equippedSkin === skin.id;
        
        const card = document.createElement('div');
        card.className = `skin-card ${isEquipped ? 'equipped' : ''}`;
        
        const hexColor = '#' + skin.color.toString(16).padStart(6, '0');
        
        let actionBtnHTML = '';
        if (isEquipped) {
            actionBtnHTML = `<button class="shop-action-btn btn-equipped">EQUIPPED</button>`;
        } else if (isUnlocked) {
            actionBtnHTML = `<button class="shop-action-btn btn-equip" onclick="window.equipSkin('${skin.id}')">EQUIP</button>`;
        } else {
            actionBtnHTML = `<button class="shop-action-btn btn-buy" onclick="window.buySkin('${skin.id}')">${skin.price} <small>COINS</small></button>`;
        }
        
        card.innerHTML = `
            <div class="skin-preview" style="background: ${hexColor}; ${skin.wireframe ? 'border: 2px dashed #00f0ff;' : ''} ${skin.emissiveIntensity > 0 ? 'box-shadow: 0 0 15px ' + hexColor : ''}"></div>
            <div class="skin-name">${skin.name}</div>
            ${actionBtnHTML}
        `;
        UIElems.skinGrid.appendChild(card);
    });
    refreshMenuFocus(); // Update the button list with new skin buttons
}

// UI Buttons
['start-btn', 'restart-btn'].forEach(id => document.getElementById(id).addEventListener('click', startGame));
document.getElementById('menu-btn').addEventListener('click', returnToMenu);
['pause-btn', 'resume-btn'].forEach(id => document.getElementById(id).addEventListener('click', togglePause));
document.getElementById('quit-btn').addEventListener('click', () => { togglePause(); returnToMenu(); });

UIElems.shopBtn.addEventListener('click', openShop);
UIElems.shopBackBtn.addEventListener('click', closeShop);

// --- Settings Logic ---
function openSettings(from) {
    if(from === 'menu') STATE.isMenu = false;
    STATE.isSettings = true;
    STATE.openedSettingsFrom = from;
    
    if(from === 'menu') UIElems.mainMenu.classList.add('hidden');
    if(from === 'pause') UIElems.pauseScreen.classList.add('hidden');
    
    UIElems.settingsScreen.classList.remove('hidden');
    refreshMenuFocus(true);
}

function closeSettings() {
    STATE.isSettings = false;
    UIElems.settingsScreen.classList.add('hidden');
    
    if (STATE.openedSettingsFrom === 'pause') {
        UIElems.pauseScreen.classList.remove('hidden');
    } else {
        STATE.isMenu = true;
        UIElems.mainMenu.classList.remove('hidden');
    }
    refreshMenuFocus(true);
}

function toggleSound() {
    STATE.soundEnabled = !STATE.soundEnabled;
    localStorage.setItem('neon_runner_sound', STATE.soundEnabled);
    UIElems.toggleSoundBtn.innerText = STATE.soundEnabled ? "SOUND: ON" : "SOUND: OFF";
    if(STATE.soundEnabled) {
        SoundFX.init();
        SoundFX.coin(); 
    }
}

UIElems.settingsBtn.addEventListener('click', () => openSettings('menu'));
UIElems.pauseSettingsBtn.addEventListener('click', () => openSettings('pause'));
UIElems.settingsBackBtn.addEventListener('click', closeSettings);
UIElems.toggleSoundBtn.addEventListener('click', toggleSound);

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// --- Theme Evolution ---
const themes = [
    { prim: new THREE.Color(0x00f0ff), sec: new THREE.Color(0xbd00ff) }, // Cyan Purple
    { prim: new THREE.Color(0x00ff88), sec: new THREE.Color(0x0000ff) }, // Green Blue
    { prim: new THREE.Color(0xffa500), sec: new THREE.Color(0xff003c) }, // Orange Red
];

// --- Main Game Loop ---
function animate() {
    requestAnimationFrame(animate);
    
    if (STATE.isPlaying) {
        const delta = clock.getDelta();
        
        if (CONFIG.speedMultiplier < CONFIG.maxSpeedMultiplier) {
            CONFIG.speedMultiplier += delta * 0.015; 
            if (CONFIG.speedMultiplier > CONFIG.maxSpeedMultiplier) CONFIG.speedMultiplier = CONFIG.maxSpeedMultiplier;
        }
        
        let dashBoost = playerState.hasDash ? 1.5 : 1.0;
        const currentSpeed = CONFIG.gameSpeed * CONFIG.speedMultiplier * dashBoost * delta;
        STATE.distance += currentSpeed;
        
        STATE.score = Math.floor(STATE.distance) + (STATE.coins * 10);
        UIElems.scoreDisplay.innerText = STATE.score;
        if (STATE.score > STATE.highScore) UIElems.hudHighScoreDisplay.innerText = STATE.score;
        
        // Theme Update based on speed
        const progress = (CONFIG.speedMultiplier - 1.0) / (CONFIG.maxSpeedMultiplier - 1.0); // 0 to 1
        let themeIndex = progress < 0.5 ? 0 : 1;
        let lerpFact = progress < 0.5 ? progress * 2 : (progress - 0.5) * 2;
        neonMaterial.color.lerpColors(themes[themeIndex].prim, themes[themeIndex+1].prim, lerpFact);
        blueLight.color.copy(neonMaterial.color);
        gridHelper.material.color.lerpColors(themes[themeIndex].sec, themes[themeIndex+1].sec, lerpFact);
        purpleLight.color.copy(gridHelper.material.color);
        
        // Jump Physics
        if (playerState.isJumping) {
            playerGroup.position.y += playerState.velocity * delta;
            playerState.velocity += playerState.gravity * delta;
            if (playerGroup.position.y <= 1) {
                playerGroup.position.y = 1;
                playerState.isJumping = false;
                playerState.velocity = 0;
            }
        }
        
        time += delta;
        
        // Powerup Timers
        if (playerState.isFlying) {
            playerState.flightTimer -= delta;
            playerGroup.position.y = 8 + Math.sin(time * 5) * 0.2;
            if (playerState.flightTimer <= 0) {
                playerState.isFlying = false;
                gsap.to(playerGroup.position, { y: 1, duration: 0.8, ease: "power2.in" });
                gsap.to(camera.position, { y: 4, z: 8, duration: 0.8, ease: "power2.inOut" });
                
                // Clear high-altitude coins immediately
                objects.forEach(obj => {
                    if (obj.userData.type === 'coin' && obj.position.y > 5 && !obj.userData.collected) {
                        gsap.to(obj.scale, { x: 0, y: 0, z: 0, duration: 0.3, onComplete: () => {
                            scene.remove(obj);
                        }});
                    }
                });
            }
        }
        
        if (playerState.hasMagnet) {
            playerState.magnetTimer -= delta;
            if (playerState.magnetTimer <= 0) playerState.hasMagnet = false;
            
            // Magnetize coins
            objects.forEach(obj => {
                if (obj.userData.type === 'coin' && !obj.userData.collected) {
                    if (obj.position.distanceTo(playerGroup.position) < 25) {
                        obj.position.lerp(playerGroup.position, 0.1);
                    }
                }
            });
        }
        
        if (playerState.hasDash) {
            playerState.dashTimer -= delta;
            createSparks(playerGroup.position, 0xffeb3b, 1); // Trail
            if (playerState.dashTimer <= 0) {
                playerState.hasDash = false;
                gsap.to(camera, {fov: 60, duration: 0.5, onUpdate: ()=>camera.updateProjectionMatrix()});
            }
        }
        
        if (playerState.hasMultiplier) {
            playerState.multiplierTimer -= delta;
            if (playerState.multiplierTimer <= 0) {
                playerState.hasMultiplier = false;
            }
        }

        // Run / Jump / Slide / Fly Animations
        if (playerState.isFlying) {
            player.userData.leftArm.rotation.x = -Math.PI/2 - 0.2;
            player.userData.rightArm.rotation.x = -Math.PI/2 - 0.2;
            player.userData.leftLeg.rotation.x = 0;
            player.userData.rightLeg.rotation.x = 0;
            playerGroup.rotation.x = -Math.PI / 4; 
        } else {
            playerGroup.rotation.x = 0;
            if (!playerState.isJumping && !playerState.isSliding) {
                const speedScale = 0.5 * dashBoost * CONFIG.speedMultiplier; 
                const strideAngle = Math.sin(STATE.distance * speedScale) * 0.8; 
                player.userData.leftArm.rotation.x = strideAngle;
                player.userData.rightArm.rotation.x = -strideAngle;
                player.userData.leftLeg.rotation.x = -strideAngle;
                player.userData.rightLeg.rotation.x = strideAngle;
            } else if (playerState.isJumping) {
                player.userData.leftArm.rotation.x = -Math.PI/4;
                player.userData.rightArm.rotation.x = Math.PI/4;
                player.userData.leftLeg.rotation.x = -Math.PI/6;
                player.userData.rightLeg.rotation.x = Math.PI/6;
            } else if (playerState.isSliding) {
                player.userData.leftArm.rotation.x = Math.PI/2;
                player.userData.rightArm.rotation.x = Math.PI/2;
                player.userData.leftLeg.rotation.x = 0;
                player.userData.rightLeg.rotation.x = 0;
            }
        }
        
        // Move Grid & Objects
        gridHelper.position.z = (STATE.distance % 10); 
        
        for (let i = objects.length - 1; i >= 0; i--) {
            let obj = objects[i];
            obj.position.z += currentSpeed;
            
            if (obj.userData.type === 'coin') obj.rotation.z += delta * 5;
            
            if (obj.userData.type === 'laser') {
                obj.userData.toggleTimer -= delta;
                if(obj.userData.toggleTimer < 0) {
                    obj.userData.toggleTimer = 2.0;
                    obj.userData.active = !obj.userData.active;
                    obj.material.opacity = obj.userData.active ? 1.0 : 0.2;
                    obj.material.transparent = true;
                }
            }
            
            if (obj.position.z > 10) {
                scene.remove(obj);
                objects.splice(i, 1);
            }
        }
        
        // Update Particles
        for(let i=particles.length-1; i>=0; i--) {
            let p = particles[i];
            p.age += delta;
            if(p.age > p.maxAge) {
                scene.remove(p.system);
                p.system.geometry.dispose();
                p.system.material.dispose();
                particles.splice(i, 1);
                continue;
            }
            let positions = p.system.geometry.attributes.position.array;
            for(let j=0; j<p.vels.length; j++) {
                positions[j*3] += p.vels[j].x * delta;
                positions[j*3+1] += p.vels[j].y * delta;
                positions[j*3+2] += p.vels[j].z * delta;
                p.vels[j].y -= 40 * delta; // gravity
            }
            p.system.geometry.attributes.position.needsUpdate = true;
            p.system.material.opacity = 1.0 - (p.age / p.maxAge);
        }
        
        lastSpawnZ += currentSpeed;
        generateWorld();
        checkCollisions();
    }
    
    // Background menu animations
    if (STATE.isMenu || STATE.isGameOver) {
        time += 0.016;
        gridHelper.position.z = (performance.now() * 0.005) % 10;
        
        // Idle breathing animation
        playerGroup.position.y = 1 + Math.sin(time * 3) * 0.05;
        player.userData.leftArm.rotation.x = Math.sin(time * 2) * 0.1;
        player.userData.rightArm.rotation.x = -Math.sin(time * 2) * 0.1;
        
        for (let obj of objects) {
            if (obj.userData.type === 'coin') obj.rotation.z += 0.02;
            obj.position.z += 0.1;
            if (obj.position.z > 10) obj.position.z = -CONFIG.spawnDistance;
        }
    }
    
    // Use Composer for Bloom instead of standard render
    composer.render();
}

animate();
