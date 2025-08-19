class BottleShootingGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Game state
        this.gameRunning = false;
        this.gamePaused = false;
        this.soundEnabled = true;
        
        // Game variables
        this.score = 0;
        this.level = 1;
        this.bottlesShot = 0;
        this.timeLeft = 60;
        this.bottleSpeed = 1;
        
        // Game objects
        this.bottles = [];
        this.bullets = [];
        this.particles = [];
        this.powerUps = [];
        
        // Crosshair
        this.crosshair = { x: 0, y: 0 };
        
        // On-screen controls
        this.onScreenControls = {
            aimStick: {
                active: false,
                centerX: 0,
                centerY: 0,
                currentX: 0,
                currentY: 0,
                radius: 50,
                stickRadius: 20
            },
            fireButton: {
                pressed: false,
                lastFireTime: 0,
                fireRate: 200 // milliseconds between shots
            }
        };
        
        // Timers
        this.gameTimer = null;
        this.bottleSpawnTimer = null;
        this.lastTime = 0;
        
        // Bottle types
        this.bottleTypes = [
            { color: '#8B4513', points: 10, size: 30 },    // Brown bottle
            { color: '#228B22', points: 15, size: 25 },    // Green bottle
            { color: '#4169E1', points: 20, size: 20 },    // Blue bottle (smaller, more points)
            { color: '#FFD700', points: 50, size: 15 }     // Gold bottle (rare, small, high points)
        ];
        
        this.setupEventListeners();
        this.setupOnScreenControls();
        this.loadHighScore();
    }

    setupEventListeners() {
        this.canvas.addEventListener('click', (e) => this.shoot(e));
        this.canvas.addEventListener('mousemove', (e) => this.updateCrosshair(e));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;
            this.shoot({ offsetX: x, offsetY: y });
        });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            this.crosshair.x = touch.clientX - rect.left;
            this.crosshair.y = touch.clientY - rect.top;
        });
    }

    updateCrosshair(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.crosshair.x = e.clientX - rect.left;
        this.crosshair.y = e.clientY - rect.top;
    }

    startGame() {
        this.gameRunning = true;
        this.gamePaused = false;
        this.score = 0;
        this.level = 1;
        this.bottlesShot = 0;
        this.timeLeft = 60;
        this.bottleSpeed = 1;
        
        this.bottles = [];
        this.bullets = [];
        this.particles = [];
        this.powerUps = [];
        
        document.getElementById('gameOver').style.display = 'none';
        
        // Start timers
        this.gameTimer = setInterval(() => {
            if (!this.gamePaused) {
                this.timeLeft--;
                this.updateUI();
                if (this.timeLeft <= 0) {
                    this.endGame();
                }
            }
        }, 1000);
        
        this.bottleSpawnTimer = setInterval(() => {
            if (!this.gamePaused && this.gameRunning) {
                this.spawnBottle();
            }
        }, 2000 - (this.level * 100)); // Faster spawning at higher levels
        
        // Start game loop
        this.lastTime = performance.now();
        this.gameLoop();
        
        this.updateUI();
    }

    pauseGame() {
        this.gamePaused = !this.gamePaused;
    }

    endGame() {
        this.gameRunning = false;
        this.gamePaused = false;
        
        clearInterval(this.gameTimer);
        clearInterval(this.bottleSpawnTimer);
        
        // Update high score
        const highScore = localStorage.getItem('bottleGameHighScore') || 0;
        if (this.score > highScore) {
            localStorage.setItem('bottleGameHighScore', this.score);
        }
        
        // Show game over screen
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalLevel').textContent = this.level;
        document.getElementById('finalBottles').textContent = this.bottlesShot;
        document.getElementById('gameOver').style.display = 'block';
    }

    spawnBottle() {
        const bottleType = this.getRandomBottleType();
        const bottle = {
            x: Math.random() * (this.canvas.width - bottleType.size),
            y: -bottleType.size,
            width: bottleType.size,
            height: bottleType.size * 1.5,
            speed: this.bottleSpeed + Math.random() * 2,
            type: bottleType,
            rotation: 0,
            rotationSpeed: (Math.random() - 0.5) * 0.2
        };
        
        this.bottles.push(bottle);
    }

    getRandomBottleType() {
        const rand = Math.random();
        if (rand < 0.5) return this.bottleTypes[0];      // 50% brown
        if (rand < 0.75) return this.bottleTypes[1];     // 25% green
        if (rand < 0.95) return this.bottleTypes[2];     // 20% blue
        return this.bottleTypes[3];                      // 5% gold
    }

    shoot(e) {
        if (!this.gameRunning || this.gamePaused) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const targetX = e.offsetX;
        const targetY = e.offsetY;
        
        // Create bullet
        const bullet = {
            x: this.canvas.width / 2,
            y: this.canvas.height - 50,
            targetX: targetX,
            targetY: targetY,
            speed: 8,
            radius: 3
        };
        
        // Calculate direction
        const dx = targetX - bullet.x;
        const dy = targetY - bullet.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        bullet.vx = (dx / distance) * bullet.speed;
        bullet.vy = (dy / distance) * bullet.speed;
        
        this.bullets.push(bullet);
        
        this.playSound('shoot');
    }

    gameLoop(currentTime) {
        if (!this.gameRunning) return;
        
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;
        
        if (!this.gamePaused) {
            this.update(deltaTime);
        }
        
        this.render();
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    update(deltaTime) {
        // Update bottles
        for (let i = this.bottles.length - 1; i >= 0; i--) {
            const bottle = this.bottles[i];
            bottle.y += bottle.speed;
            bottle.rotation += bottle.rotationSpeed;
            
            // Remove bottles that are off screen
            if (bottle.y > this.canvas.height) {
                this.bottles.splice(i, 1);
            }
        }
        
        // Update bullets
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const bullet = this.bullets[i];
            bullet.x += bullet.vx;
            bullet.y += bullet.vy;
            
            // Remove bullets that are off screen
            if (bullet.x < 0 || bullet.x > this.canvas.width || 
                bullet.y < 0 || bullet.y > this.canvas.height) {
                this.bullets.splice(i, 1);
                continue;
            }
            
            // Check collision with bottles
            for (let j = this.bottles.length - 1; j >= 0; j--) {
                const bottle = this.bottles[j];
                if (this.checkCollision(bullet, bottle)) {
                    // Hit!
                    this.score += bottle.type.points;
                    this.bottlesShot++;
                    
                    // Create particles
                    this.createExplosion(bottle.x + bottle.width/2, bottle.y + bottle.height/2, bottle.type.color);
                    
                    // Remove bullet and bottle
                    this.bullets.splice(i, 1);
                    this.bottles.splice(j, 1);
                    
                    // Check level progression
                    if (this.bottlesShot % 10 === 0) {
                        this.level++;
                        this.bottleSpeed += 0.5;
                        this.timeLeft += 10; // Bonus time
                        
                        // Restart bottle spawning with new speed
                        clearInterval(this.bottleSpawnTimer);
                        this.bottleSpawnTimer = setInterval(() => {
                            if (!this.gamePaused && this.gameRunning) {
                                this.spawnBottle();
                            }
                        }, Math.max(500, 2000 - (this.level * 100)));
                    }
                    
                    this.playSound('hit');
                    break;
                }
            }
        }
        
        // Update particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const particle = this.particles[i];
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vy += 0.2; // gravity
            particle.life--;
            
            if (particle.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
        
        this.updateUI();
    }

    checkCollision(bullet, bottle) {
        return bullet.x >= bottle.x && 
               bullet.x <= bottle.x + bottle.width &&
               bullet.y >= bottle.y && 
               bullet.y <= bottle.y + bottle.height;
    }

    createExplosion(x, y, color) {
        for (let i = 0; i < 8; i++) {
            const particle = {
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8,
                life: 30,
                color: color,
                size: Math.random() * 4 + 2
            };
            this.particles.push(particle);
        }
    }

    render() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw background elements
        this.drawBackground();
        
        // Draw bottles
        this.bottles.forEach(bottle => this.drawBottle(bottle));
        
        // Draw bullets
        this.bullets.forEach(bullet => this.drawBullet(bullet));
        
        // Draw particles
        this.particles.forEach(particle => this.drawParticle(particle));
        
        // Draw crosshair
        this.drawCrosshair();
        
        // Draw gun
        this.drawGun();
        
        if (this.gamePaused) {
            this.drawPauseScreen();
        }
    }

    drawBackground() {
        // Ground
        this.ctx.fillStyle = '#8B4513';
        this.ctx.fillRect(0, this.canvas.height - 100, this.canvas.width, 100);
        
        // Clouds
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        for (let i = 0; i < 3; i++) {
            const x = (i * 300) + 50;
            const y = 50 + (i * 20);
            this.drawCloud(x, y);
        }
    }

    drawCloud(x, y) {
        this.ctx.beginPath();
        this.ctx.arc(x, y, 20, 0, Math.PI * 2);
        this.ctx.arc(x + 20, y, 25, 0, Math.PI * 2);
        this.ctx.arc(x + 40, y, 20, 0, Math.PI * 2);
        this.ctx.arc(x + 20, y - 15, 18, 0, Math.PI * 2);
        this.ctx.fill();
    }

    drawBottle(bottle) {
        this.ctx.save();
        this.ctx.translate(bottle.x + bottle.width/2, bottle.y + bottle.height/2);
        this.ctx.rotate(bottle.rotation);
        
        // Bottle body
        this.ctx.fillStyle = bottle.type.color;
        this.ctx.fillRect(-bottle.width/2, -bottle.height/2, bottle.width, bottle.height);
        
        // Bottle neck
        this.ctx.fillStyle = this.darkenColor(bottle.type.color);
        this.ctx.fillRect(-bottle.width/4, -bottle.height/2 - 10, bottle.width/2, 10);
        
        // Label
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.fillRect(-bottle.width/3, -bottle.height/4, bottle.width * 2/3, bottle.height/3);
        
        // Shine effect
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.fillRect(-bottle.width/2 + 2, -bottle.height/2 + 2, bottle.width/4, bottle.height - 4);
        
        this.ctx.restore();
    }

    darkenColor(color) {
        // Simple color darkening
        const colors = {
            '#8B4513': '#654321',
            '#228B22': '#1a6b1a',
            '#4169E1': '#2c4aa3',
            '#FFD700': '#ccaa00'
        };
        return colors[color] || color;
    }

    drawBullet(bullet) {
        this.ctx.beginPath();
        this.ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = '#FFD700';
        this.ctx.fill();
        
        // Bullet trail
        this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(bullet.x - bullet.vx, bullet.y - bullet.vy);
        this.ctx.lineTo(bullet.x, bullet.y);
        this.ctx.stroke();
    }

    drawParticle(particle) {
        this.ctx.globalAlpha = particle.life / 30;
        this.ctx.fillStyle = particle.color;
        this.ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
        this.ctx.globalAlpha = 1;
    }

    drawCrosshair() {
        if (!this.gameRunning) return;
        
        const size = 20;
        this.ctx.strokeStyle = 'red';
        this.ctx.lineWidth = 2;
        
        // Cross lines
        this.ctx.beginPath();
        this.ctx.moveTo(this.crosshair.x - size, this.crosshair.y);
        this.ctx.lineTo(this.crosshair.x + size, this.crosshair.y);
        this.ctx.moveTo(this.crosshair.x, this.crosshair.y - size);
        this.ctx.lineTo(this.crosshair.x, this.crosshair.y + size);
        this.ctx.stroke();
        
        // Center circle
        this.ctx.beginPath();
        this.ctx.arc(this.crosshair.x, this.crosshair.y, 5, 0, Math.PI * 2);
        this.ctx.stroke();
    }

    drawGun() {
        const gunX = this.canvas.width / 2;
        const gunY = this.canvas.height - 30;
        
        // Gun barrel
        this.ctx.fillStyle = '#4a4a4a';
        this.ctx.fillRect(gunX - 15, gunY - 40, 30, 50);
        
        // Gun handle
        this.ctx.fillStyle = '#8B4513';
        this.ctx.fillRect(gunX - 10, gunY - 20, 20, 30);
        
        // Gun sight
        this.ctx.fillStyle = '#FFD700';
        this.ctx.fillRect(gunX - 2, gunY - 45, 4, 8);
    }

    drawPauseScreen() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.fillStyle = 'white';
        this.ctx.font = '48px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('PAUSED', this.canvas.width / 2, this.canvas.height / 2);
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('bottleCount').textContent = this.bottlesShot;
        document.getElementById('timer').textContent = this.timeLeft;
    }

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
    }

    playSound(type) {
        if (!this.soundEnabled) return;
        
        // Create audio context for sound effects
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        switch(type) {
            case 'shoot':
                oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(400, this.audioContext.currentTime + 0.1);
                gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.1);
                oscillator.start();
                oscillator.stop(this.audioContext.currentTime + 0.1);
                break;
            case 'hit':
                oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
                oscillator.frequency.exponentialRampToValueAtTime(600, this.audioContext.currentTime + 0.2);
                gainNode.gain.setValueAtTime(0.4, this.audioContext.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.2);
                oscillator.start();
                oscillator.stop(this.audioContext.currentTime + 0.2);
                break;
        }
    }

    setupOnScreenControls() {
        const leftPad = document.getElementById('leftPad');
        const aimStick = document.getElementById('aimStick');
        const fireButton = document.getElementById('fireButton');
        
        // Get control pad position
        const updateControlPositions = () => {
            const leftPadRect = leftPad.getBoundingClientRect();
            this.onScreenControls.aimStick.centerX = leftPadRect.left + leftPadRect.width / 2;
            this.onScreenControls.aimStick.centerY = leftPadRect.top + leftPadRect.height / 2;
        };
        
        // Update positions on resize
        window.addEventListener('resize', updateControlPositions);
        updateControlPositions();
        
        // Aim stick controls
        const handleAimStart = (e) => {
            if (!this.gameRunning || this.gamePaused) return;
            e.preventDefault();
            this.onScreenControls.aimStick.active = true;
            leftPad.style.background = 'rgba(0, 0, 0, 0.5)';
        };
        
        const handleAimMove = (e) => {
            if (!this.onScreenControls.aimStick.active) return;
            e.preventDefault();
            
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            
            const deltaX = clientX - this.onScreenControls.aimStick.centerX;
            const deltaY = clientY - this.onScreenControls.aimStick.centerY;
            const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
            
            const maxDistance = this.onScreenControls.aimStick.radius - this.onScreenControls.aimStick.stickRadius;
            const clampedDistance = Math.min(distance, maxDistance);
            
            if (distance > 0) {
                this.onScreenControls.aimStick.currentX = (deltaX / distance) * clampedDistance;
                this.onScreenControls.aimStick.currentY = (deltaY / distance) * clampedDistance;
            }
            
            // Update stick position
            const stickX = 30 + this.onScreenControls.aimStick.currentX;
            const stickY = 30 + this.onScreenControls.aimStick.currentY;
            aimStick.style.left = stickX + 'px';
            aimStick.style.top = stickY + 'px';
            
            // Update crosshair based on stick position
            const canvasRect = this.canvas.getBoundingClientRect();
            const normalizedX = this.onScreenControls.aimStick.currentX / maxDistance;
            const normalizedY = this.onScreenControls.aimStick.currentY / maxDistance;
            
            this.crosshair.x = (this.canvas.width / 2) + (normalizedX * this.canvas.width * 0.4);
            this.crosshair.y = (this.canvas.height / 2) + (normalizedY * this.canvas.height * 0.4);
        };
        
        const handleAimEnd = (e) => {
            if (!this.onScreenControls.aimStick.active) return;
            e.preventDefault();
            
            this.onScreenControls.aimStick.active = false;
            this.onScreenControls.aimStick.currentX = 0;
            this.onScreenControls.aimStick.currentY = 0;
            
            // Reset stick position
            aimStick.style.left = '30px';
            aimStick.style.top = '30px';
            leftPad.style.background = 'rgba(0, 0, 0, 0.3)';
        };
        
        // Mouse events for aim stick
        aimStick.addEventListener('mousedown', handleAimStart);
        document.addEventListener('mousemove', handleAimMove);
        document.addEventListener('mouseup', handleAimEnd);
        
        // Touch events for aim stick
        aimStick.addEventListener('touchstart', handleAimStart);
        document.addEventListener('touchmove', handleAimMove);
        document.addEventListener('touchend', handleAimEnd);
        
        // Fire button controls
        const handleFireStart = (e) => {
            if (!this.gameRunning || this.gamePaused) return;
            e.preventDefault();
            this.onScreenControls.fireButton.pressed = true;
            fireButton.style.background = 'rgba(255, 100, 100, 1)';
            fireButton.style.transform = 'scale(0.95)';
            this.shootFromControls();
        };
        
        const handleFireEnd = (e) => {
            e.preventDefault();
            this.onScreenControls.fireButton.pressed = false;
            fireButton.style.background = 'rgba(255, 50, 50, 0.8)';
            fireButton.style.transform = 'scale(1)';
        };
        
        // Fire button events
        fireButton.addEventListener('mousedown', handleFireStart);
        fireButton.addEventListener('mouseup', handleFireEnd);
        fireButton.addEventListener('touchstart', handleFireStart);
        fireButton.addEventListener('touchend', handleFireEnd);
        
        // Continuous firing while button is held
        this.fireInterval = setInterval(() => {
            if (this.onScreenControls.fireButton.pressed && this.gameRunning && !this.gamePaused) {
                const currentTime = Date.now();
                if (currentTime - this.onScreenControls.fireButton.lastFireTime > this.onScreenControls.fireButton.fireRate) {
                    this.shootFromControls();
                }
            }
        }, 50);
    }
    
    shootFromControls() {
        if (!this.gameRunning || this.gamePaused) return;
        
        const currentTime = Date.now();
        if (currentTime - this.onScreenControls.fireButton.lastFireTime < this.onScreenControls.fireButton.fireRate) {
            return;
        }
        
        this.onScreenControls.fireButton.lastFireTime = currentTime;
        
        // Create bullet aimed at crosshair position
        const bullet = {
            x: this.canvas.width / 2,
            y: this.canvas.height - 50,
            targetX: this.crosshair.x,
            targetY: this.crosshair.y,
            speed: 8,
            radius: 3
        };
        
        // Calculate direction
        const dx = bullet.targetX - bullet.x;
        const dy = bullet.targetY - bullet.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 0) {
            bullet.vx = (dx / distance) * bullet.speed;
            bullet.vy = (dy / distance) * bullet.speed;
            
            this.bullets.push(bullet);
            this.playSound('shoot');
        }
    }

    loadHighScore() {
        const highScore = localStorage.getItem('bottleGameHighScore') || 0;
        // Could display high score in UI if desired
    }
}

// Initialize game
const game = new BottleShootingGame();

// Auto-start the first game
window.addEventListener('load', () => {
    game.startGame();
});
