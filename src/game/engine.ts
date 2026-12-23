import {
  DIFFICULTIES,
  FIELD_BOTTOM,
  FIELD_H,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  FIELD_W,
  GOAL_BOTTOM,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_TOP,
  KITS,
  OPPONENTS,
  PITCH_HEIGHT,
  PITCH_WIDTH,
} from './constants';
import { soundEngine } from './sound';
import {
  DifficultyId,
  GameState,
  HudSnapshot,
  KitId,
  MatchStats,
  OpponentId,
} from './types';

interface Vec2 {
  x: number;
  y: number;
}

interface PlayerEntity {
  id: string;
  name: string;
  number: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  radius: number;
  animPhase: number;
  stunTimer: number;
  role: 'yamal' | 'pedri' | 'lewy' | 'defender' | 'rival_gk' | 'barca_gk';
  homeX: number;
  homeY: number;
  diveTimer: number;
  diveDirY: number;
  passHoldTimer: number;
}

interface BallEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number; // visual height for arc
  vz: number;
  curve: number; // lateral curve acceleration
  spinAngle: number;
  radius: number;
  ownerId: string | null;
  pickupLockTimer: number;
  lastKickerId: string | null;
  isSuperShot: boolean;
  isShotFromTikiTaka: boolean;
  trail: Array<{ x: number; y: number; alpha: number; superShot: boolean }>;
}

interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  shape: 'rect' | 'circle';
}

interface PowerUp {
  x: number;
  y: number;
  kind: 'star' | 'boots';
  life: number;
  pulse: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onStateChange: (state: GameState) => void;
  onMatchFinish: (stats: MatchStats) => void;
}

export class CampNouEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private difficultyId: DifficultyId = 'mlodzik';
  private kitId: KitId = 'blaugrana';
  private opponentId: OpponentId = 'madryt';

  private state: GameState = 'TITLE_MENU';
  private rafId: number | null = null;
  private lastTimestamp = 0;

  private matchTimeElapsed = 0;
  private celebrationTimer = 0;
  private screenShake = 0;
  private goalNetRippleRight = 0;
  private goalNetRippleLeft = 0;
  private crowdExcitement = 0;
  private hudSyncTimer = 0;

  private superCharge = 30;
  private skillTimer = 0;
  private skillCooldownTimer = 0;
  private turboTimer = 0;
  private tikiTakaWindowTimer = 0;
  private combo = 0;
  private comboTimer = 0;

  private stats: MatchStats = this.createEmptyStats();
  private lastBanner: HudSnapshot['lastBanner'] = null;

  private yamal!: PlayerEntity;
  private teammates: PlayerEntity[] = [];
  private defenders: PlayerEntity[] = [];
  private rivalGk!: PlayerEntity;
  private barcaGk!: PlayerEntity;
  private ball!: BallEntity;

  private callouts: FloatingCallout[] = [];
  private particles: Particle[] = [];
  private powerUps: PowerUp[] = [];
  private powerUpSpawnTimer = 6;

  // Input state
  private keys = new Set<string>();
  private mousePos: Vec2 = { x: FIELD_RIGHT - 40, y: PITCH_HEIGHT / 2 };
  private mouseUsedRecently = false;
  private chargingShot = false;
  private chargeTime = 0;
  private touchMoveVec: Vec2 = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.resetEntitiesForKickoff(true);
    this.bindEvents();
  }

  private createEmptyStats(): MatchStats {
    return {
      barcaGoals: 0,
      rivalGoals: 0,
      points: 0,
      topCornerGoals: 0,
      nutmegs: 0,
      tikiTakaGoals: 0,
      superGoals: 0,
      shotsOnTarget: 0,
      bestCombo: 0,
    };
  }

  public configure(
    difficultyId: DifficultyId,
    kitId: KitId,
    opponentId: OpponentId
  ) {
    this.difficultyId = difficultyId;
    this.kitId = kitId;
    this.opponentId = opponentId;
  }

  public startMatch() {
    this.stats = this.createEmptyStats();
    this.matchTimeElapsed = 0;
    this.celebrationTimer = 0;
    this.superCharge = 35;
    this.skillTimer = 0;
    this.skillCooldownTimer = 0;
    this.turboTimer = 0;
    this.tikiTakaWindowTimer = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.lastBanner = null;
    this.callouts = [];
    this.particles = [];
    this.powerUps = [];
    this.powerUpSpawnTimer = 7;
    this.chargingShot = false;
    this.chargeTime = 0;
    this.goalNetRippleLeft = 0;
    this.goalNetRippleRight = 0;
    this.crowdExcitement = 0.25;

    this.resetEntitiesForKickoff(true);
    this.setState('PLAYING');
    soundEngine.playWhistle('start');
    this.addCallout(
      PITCH_WIDTH / 2,
      PITCH_HEIGHT / 2 - 64,
      'GRAMY! VISCA EL BARÇA!',
      '#EDBB00',
      1.25
    );
    this.emitHud();
    this.startLoop();
  }

  public pause() {
    if (this.state === 'PLAYING') {
      this.chargingShot = false;
      this.chargeTime = 0;
      this.setState('PAUSED');
    }
  }

  public resume() {
    if (this.state === 'PAUSED') {
      this.lastTimestamp = performance.now();
      this.setState('PLAYING');
      this.startLoop();
    }
  }

  public stopToMenu() {
    this.stopLoop();
    this.chargingShot = false;
    this.keys.clear();
    this.touchMoveVec = { x: 0, y: 0 };
    this.setState('TITLE_MENU');
  }

  public destroy() {
    this.stopLoop();
    this.unbindEvents();
  }

  // External touch / button actions
  public setTouchMove(dx: number, dy: number) {
    this.touchMoveVec = { x: dx, y: dy };
  }

  public triggerSkillMove() {
    if (this.state !== 'PLAYING') return;
    if (this.skillCooldownTimer > 0) return;

    this.skillTimer = 0.45;
    this.skillCooldownTimer = 1.75;

    let stunnedAny = false;
    for (const def of this.defenders) {
      const dist = Math.hypot(def.x - this.yamal.x, def.y - this.yamal.y);
      if (dist < 92 && def.stunTimer <= 0) {
        def.stunTimer = 1.4;
        stunnedAny = true;
        // If defender held the ball, Yamal steals it cleanly!
        if (this.ball.ownerId === def.id) {
          this.ball.ownerId = this.yamal.id;
          this.ball.pickupLockTimer = 0.22;
        }
        this.stats.nutmegs += 1;
        this.bumpCombo();
        const mult = DIFFICULTIES[this.difficultyId].scoreMultiplier;
        const pts = Math.round(150 * mult);
        this.stats.points += pts;
        this.superCharge = Math.min(100, this.superCharge + 24);
        this.addCallout(def.x, def.y - 26, `SIATKA! +${pts}`, '#EDBB00', 1.15);
        this.spawnSparkBurst(def.x, def.y, '#EDBB00', 12);
      }
    }

    if (!stunnedAny) {
      this.addCallout(
        this.yamal.x,
        this.yamal.y - 30,
        'ZWÓD 10!',
        '#60A5FA',
        0.95
      );
      this.spawnSparkBurst(this.yamal.x, this.yamal.y, '#EDBB00', 8);
    }

    soundEngine.playSkillMove(stunnedAny);
    this.emitHud();
  }

  public triggerTikiTakaPass() {
    if (this.state !== 'PLAYING') return;
    if (this.ball.ownerId !== this.yamal.id) return;

    // Pick nearest teammate in good position
    let best = this.teammates[0];
    let bestScore = -Infinity;
    for (const mate of this.teammates) {
      const d = Math.hypot(mate.x - this.yamal.x, mate.y - this.yamal.y);
      const score = mate.x * 0.4 - Math.abs(d - 240);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return;

    const dx = best.x - this.yamal.x;
    const dy = best.y - this.yamal.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = 640;

    this.ball.ownerId = null;
    this.ball.pickupLockTimer = 0.14;
    this.ball.lastKickerId = this.yamal.id;
    this.ball.vx = (dx / dist) * speed;
    this.ball.vy = (dy / dist) * speed;
    this.ball.vz = 40;
    this.ball.curve = 0;
    this.ball.isSuperShot = false;
    this.ball.isShotFromTikiTaka = false;

    this.yamal.facing = Math.atan2(dy, dx);
    soundEngine.playPass();
    this.addCallout(
      this.yamal.x,
      this.yamal.y - 28,
      `DO ${best.name.toUpperCase()}!`,
      '#93C5FD',
      0.95
    );
  }

  public triggerQuickShot(power = 0.78) {
    if (this.state !== 'PLAYING') return;
    if (this.ball.ownerId !== this.yamal.id) return;
    this.fireYamalShot(power, false);
  }

  public triggerSuper304() {
    if (this.state !== 'PLAYING') return;
    if (this.superCharge < 100) return;

    // Magnetically pull ball if close enough, or require possession
    const distBall = Math.hypot(
      this.ball.x - this.yamal.x,
      this.ball.y - this.yamal.y
    );
    if (this.ball.ownerId !== this.yamal.id && distBall > 140) {
      this.addCallout(
        this.yamal.x,
        this.yamal.y - 32,
        'PRZEJMIJ PIŁKĘ!',
        '#F87171',
        0.95
      );
      return;
    }

    this.ball.ownerId = this.yamal.id;
    this.superCharge = 0;
    this.fireYamalShot(1.0, true);
    this.emitHud();
  }

  private setState(next: GameState) {
    this.state = next;
    this.callbacks.onStateChange(next);
  }

  private resetEntitiesForKickoff(barcaHasBall: boolean) {
    const diff = DIFFICULTIES[this.difficultyId];
    const cy = PITCH_HEIGHT / 2;

    this.yamal = {
      id: 'yamal',
      name: 'Yamal',
      number: '10',
      x: FIELD_LEFT + FIELD_W * 0.42,
      y: cy + 28,
      vx: 0,
      vy: 0,
      facing: 0,
      radius: 19,
      animPhase: 0,
      stunTimer: 0,
      role: 'yamal',
      homeX: FIELD_LEFT + FIELD_W * 0.42,
      homeY: cy,
      diveTimer: 0,
      diveDirY: 0,
      passHoldTimer: 0,
    };

    this.teammates = [
      {
        id: 'pedri',
        name: 'Pedri',
        number: '8',
        x: FIELD_LEFT + FIELD_W * 0.34,
        y: cy - 125,
        vx: 0,
        vy: 0,
        facing: 0,
        radius: 17,
        animPhase: 0,
        stunTimer: 0,
        role: 'pedri',
        homeX: FIELD_LEFT + FIELD_W * 0.48,
        homeY: cy - 145,
        diveTimer: 0,
        diveDirY: 0,
        passHoldTimer: 0,
      },
      {
        id: 'lewy',
        name: 'Lewy',
        number: '9',
        x: FIELD_LEFT + FIELD_W * 0.64,
        y: cy - 75,
        vx: 0,
        vy: 0,
        facing: 0,
        radius: 18,
        animPhase: 0,
        stunTimer: 0,
        role: 'lewy',
        homeX: FIELD_LEFT + FIELD_W * 0.74,
        homeY: cy - 85,
        diveTimer: 0,
        diveDirY: 0,
        passHoldTimer: 0,
      },
    ];

    const defenderFormations: Array<[number, number, string]> = [
      [0.64, 0.34, '4'],
      [0.68, 0.68, '2'],
      [0.79, 0.5, '5'],
      [0.57, 0.52, '6'],
      [0.82, 0.28, '3'],
    ];

    this.defenders = [];
    for (let i = 0; i < diff.defenderCount; i++) {
      const [fx, fy, num] = defenderFormations[i];
      const hx = FIELD_LEFT + FIELD_W * fx;
      const hy = FIELD_TOP + FIELD_H * fy;
      this.defenders.push({
        id: `def_${i}`,
        name: 'Obrońca',
        number: num,
        x: hx,
        y: hy,
        vx: 0,
        vy: 0,
        facing: Math.PI,
        radius: 18,
        animPhase: i * 1.1,
        stunTimer: 0,
        role: 'defender',
        homeX: hx,
        homeY: hy,
        diveTimer: 0,
        diveDirY: 0,
        passHoldTimer: 0,
      });
    }

    this.rivalGk = {
      id: 'rival_gk',
      name: 'Bramkarz',
      number: '1',
      x: FIELD_RIGHT - 26,
      y: cy,
      vx: 0,
      vy: 0,
      facing: Math.PI,
      radius: 19,
      animPhase: 0,
      stunTimer: 0,
      role: 'rival_gk',
      homeX: FIELD_RIGHT - 26,
      homeY: cy,
      diveTimer: 0,
      diveDirY: 0,
      passHoldTimer: 0,
    };

    this.barcaGk = {
      id: 'barca_gk',
      name: 'Szczęsny',
      number: '25',
      x: FIELD_LEFT + 28,
      y: cy,
      vx: 0,
      vy: 0,
      facing: 0,
      radius: 19,
      animPhase: 0,
      stunTimer: 0,
      role: 'barca_gk',
      homeX: FIELD_LEFT + 28,
      homeY: cy,
      diveTimer: 0,
      diveDirY: 0,
      passHoldTimer: 0,
    };

    this.ball = {
      x: barcaHasBall ? this.yamal.x + 22 : FIELD_LEFT + FIELD_W * 0.56,
      y: barcaHasBall ? this.yamal.y : cy,
      vx: 0,
      vy: 0,
      z: 0,
      vz: 0,
      curve: 0,
      spinAngle: 0,
      radius: 9.5,
      ownerId: barcaHasBall ? this.yamal.id : null,
      pickupLockTimer: 0,
      lastKickerId: null,
      isSuperShot: false,
      isShotFromTikiTaka: false,
      trail: [],
    };
  }

  private startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;

      if (this.state === 'PLAYING' || this.state === 'GOAL_CELEBRATION') {
        this.update(dt);
      }
      this.render();

      if (this.state === 'PLAYING' || this.state === 'GOAL_CELEBRATION') {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private update(dt: number) {
    // Decay visual effects
    this.screenShake = Math.max(0, this.screenShake - dt * 24);
    this.goalNetRippleRight = Math.max(0, this.goalNetRippleRight - dt * 1.4);
    this.goalNetRippleLeft = Math.max(0, this.goalNetRippleLeft - dt * 1.4);
    this.crowdExcitement = Math.max(0.18, this.crowdExcitement - dt * 0.45);

    this.updateParticles(dt);
    this.updateCallouts(dt);

    if (this.state === 'GOAL_CELEBRATION') {
      this.celebrationTimer -= dt;
      // Yamal joyful jump spin during celebration
      this.yamal.animPhase += dt * 14;
      this.ball.vx *= Math.pow(0.08, dt);
      this.ball.vy *= Math.pow(0.08, dt);
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      if (this.celebrationTimer <= 0) {
        this.lastBanner = null;
        this.resetEntitiesForKickoff(true);
        this.setState('PLAYING');
        this.emitHud();
      }
      return;
    }

    // Match timer
    const diff = DIFFICULTIES[this.difficultyId];
    this.matchTimeElapsed += dt;
    if (this.matchTimeElapsed >= diff.matchSeconds) {
      this.matchTimeElapsed = diff.matchSeconds;
      soundEngine.playWhistle('end');
      this.setState('GAME_OVER');
      this.emitHud();
      this.callbacks.onMatchFinish({ ...this.stats });
      return;
    }

    // Cooldowns & buffs
    if (this.skillTimer > 0) this.skillTimer = Math.max(0, this.skillTimer - dt);
    if (this.skillCooldownTimer > 0) {
      this.skillCooldownTimer = Math.max(0, this.skillCooldownTimer - dt);
    }
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.tikiTakaWindowTimer > 0) {
      this.tikiTakaWindowTimer = Math.max(0, this.tikiTakaWindowTimer - dt);
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Passive slight Super 304 trickle while dribbling forward
    if (this.ball.ownerId === this.yamal.id && this.yamal.vx > 40) {
      this.superCharge = Math.min(100, this.superCharge + dt * 4.5);
    }

    // Shot charge
    if (this.chargingShot && this.ball.ownerId === this.yamal.id) {
      this.chargeTime = Math.min(0.85, this.chargeTime + dt);
    } else if (this.chargingShot && this.ball.ownerId !== this.yamal.id) {
      this.chargingShot = false;
      this.chargeTime = 0;
    }

    this.updateYamal(dt);
    this.updateTeammates(dt);
    this.updateDefenders(dt);
    this.updateGoalkeepers(dt);
    this.updatePowerUps(dt);
    this.updateBall(dt);

    // Periodic HUD sync (12Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateYamal(dt: number) {
    let ix = this.touchMoveVec.x;
    let iy = this.touchMoveVec.y;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const mag = Math.hypot(ix, iy);
    if (mag > 0.01) {
      ix /= Math.max(1, mag);
      iy /= Math.max(1, mag);
    }

    let speed = 294;
    if (this.turboTimer > 0) speed = 376;
    if (this.skillTimer > 0) speed = 455;
    if (this.chargingShot) speed *= 0.68;

    const targetVx = ix * speed;
    const targetVy = iy * speed;
    const accel = 14;
    this.yamal.vx += (targetVx - this.yamal.vx) * Math.min(1, accel * dt);
    this.yamal.vy += (targetVy - this.yamal.vy) * Math.min(1, accel * dt);

    this.yamal.x += this.yamal.vx * dt;
    this.yamal.y += this.yamal.vy * dt;

    // Keep Yamal inside stadium bounds
    this.yamal.x = Math.max(
      FIELD_LEFT + 14,
      Math.min(FIELD_RIGHT - 14, this.yamal.x)
    );
    this.yamal.y = Math.max(
      FIELD_TOP + 14,
      Math.min(FIELD_BOTTOM - 14, this.yamal.y)
    );

    const actualSpeed = Math.hypot(this.yamal.vx, this.yamal.vy);
    if (actualSpeed > 18) {
      this.yamal.facing = Math.atan2(this.yamal.vy, this.yamal.vx);
      this.yamal.animPhase += dt * (actualSpeed * 0.045);
    }

    if (this.skillTimer > 0 && Math.random() < 0.65) {
      this.particles.push({
        x: this.yamal.x - Math.cos(this.yamal.facing) * 14,
        y: this.yamal.y - Math.sin(this.yamal.facing) * 14,
        vx: (Math.random() - 0.5) * 45,
        vy: (Math.random() - 0.5) * 45,
        size: 4 + Math.random() * 4,
        color: Math.random() < 0.6 ? '#EDBB00' : '#A50044',
        life: 0.32,
        maxLife: 0.32,
        rotation: Math.random() * Math.PI,
        vRot: 6,
        shape: 'circle',
      });
    }
  }

  private updateTeammates(dt: number) {
    for (const mate of this.teammates) {
      if (this.ball.ownerId === mate.id) {
        mate.passHoldTimer -= dt;
        mate.vx *= 0.86;
        mate.vy *= 0.86;
        if (mate.passHoldTimer <= 0) {
          // Return Tiki-Taka pass ahead of Yamal!
          const leadX = Math.min(
            FIELD_RIGHT - 90,
            this.yamal.x + this.yamal.vx * 0.32 + 48
          );
          const leadY = Math.max(
            FIELD_TOP + 55,
            Math.min(FIELD_BOTTOM - 55, this.yamal.y + this.yamal.vy * 0.25)
          );
          const dx = leadX - mate.x;
          const dy = leadY - mate.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const speed = Math.min(620, Math.max(430, dist * 2.1));

          this.ball.ownerId = null;
          this.ball.pickupLockTimer = 0.12;
          this.ball.lastKickerId = mate.id;
          this.ball.vx = (dx / dist) * speed;
          this.ball.vy = (dy / dist) * speed;
          this.ball.vz = 28;
          this.ball.curve = 0;
          this.tikiTakaWindowTimer = 3.8;
          this.superCharge = Math.min(100, this.superCharge + 18);
          this.bumpCombo();

          const pts = Math.round(
            100 * DIFFICULTIES[this.difficultyId].scoreMultiplier
          );
          this.stats.points += pts;
          soundEngine.playPass();
          this.addCallout(
            mate.x,
            mate.y - 26,
            `TIKI-TAKA! +${pts}`,
            '#38BDF8',
            1.1
          );
        }
        continue;
      }

      // Smart support positioning relative to Yamal
      let targetX = mate.homeX;
      let targetY = mate.homeY;

      if (mate.role === 'pedri') {
        targetX = Math.max(
          FIELD_LEFT + 160,
          Math.min(FIELD_RIGHT - 240, this.yamal.x - 45)
        );
        targetY =
          this.yamal.y > PITCH_HEIGHT / 2
            ? Math.max(FIELD_TOP + 85, this.yamal.y - 170)
            : Math.min(FIELD_BOTTOM - 85, this.yamal.y + 170);
      } else if (mate.role === 'lewy') {
        targetX = Math.max(
          FIELD_LEFT + FIELD_W * 0.52,
          Math.min(FIELD_RIGHT - 135, this.yamal.x + 175)
        );
        targetY =
          this.yamal.y > PITCH_HEIGHT / 2
            ? PITCH_HEIGHT / 2 - 92
            : PITCH_HEIGHT / 2 + 92;
      }

      const dx = targetX - mate.x;
      const dy = targetY - mate.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const spd = Math.min(220, dist * 2.4);
        mate.vx = (dx / dist) * spd;
        mate.vy = (dy / dist) * spd;
        mate.x += mate.vx * dt;
        mate.y += mate.vy * dt;
        mate.facing = Math.atan2(mate.vy, mate.vx);
        mate.animPhase += dt * 7;
      } else {
        mate.facing = Math.atan2(this.ball.y - mate.y, this.ball.x - mate.x);
      }
    }
  }

  private updateDefenders(dt: number) {
    const diff = DIFFICULTIES[this.difficultyId];

    // Identify closest non-stunned defender to press the ball carrier
    let presserId: string | null = null;
    let minD = Infinity;
    for (const def of this.defenders) {
      if (def.stunTimer > 0) continue;
      const d = Math.hypot(def.x - this.ball.x, def.y - this.ball.y);
      if (d < minD) {
        minD = d;
        presserId = def.id;
      }
    }

    for (const def of this.defenders) {
      if (def.stunTimer > 0) {
        def.stunTimer = Math.max(0, def.stunTimer - dt);
        def.vx *= 0.85;
        def.vy *= 0.85;
        continue;
      }

      // If this defender owns the ball, counter-attack toward Barcelona's left goal!
      if (this.ball.ownerId === def.id) {
        const goalTargetX = FIELD_LEFT + 90;
        const goalTargetY = PITCH_HEIGHT / 2;
        const dx = goalTargetX - def.x;
        const dy = goalTargetY - def.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const spd = diff.defenderSpeed * 0.96;

        def.vx = (dx / dist) * spd;
        def.vy = (dy / dist) * spd;
        def.x += def.vx * dt;
        def.y += def.vy * dt;
        def.facing = Math.atan2(def.vy, def.vx);
        def.animPhase += dt * 9;

        // Shoot at Barcelona's goal if close enough!
        if (def.x < FIELD_LEFT + 260) {
          const aimY =
            PITCH_HEIGHT / 2 + (Math.random() - 0.5) * (GOAL_HEIGHT * 0.72);
          const sdx = FIELD_LEFT - 10 - def.x;
          const sdy = aimY - def.y;
          const sdist = Math.max(1, Math.hypot(sdx, sdy));
          this.ball.ownerId = null;
          this.ball.pickupLockTimer = 0.25;
          this.ball.lastKickerId = def.id;
          this.ball.vx = (sdx / sdist) * 520;
          this.ball.vy = (sdy / sdist) * 520;
          this.ball.vz = 50;
          this.ball.curve = 0;
          this.ball.isSuperShot = false;
          soundEngine.playKick(0.65, false);
        }

        // Can Yamal steal the ball back?
        const distYamal = Math.hypot(this.yamal.x - def.x, this.yamal.y - def.y);
        if (distYamal < 36) {
          this.ball.ownerId = this.yamal.id;
          this.ball.pickupLockTimer = 0.2;
          def.stunTimer = 0.85;
          soundEngine.playPass();
          this.addCallout(this.yamal.x, this.yamal.y - 28, 'ODBIÓR!', '#34D399', 1);
        }
        continue;
      }

      // Otherwise defend space or press the ball
      let targetX = def.homeX;
      let targetY = def.homeY;
      let moveSpeed = diff.defenderSpeed * 0.82;

      if (def.id === presserId) {
        targetX = this.ball.x;
        targetY = this.ball.y;
        moveSpeed = diff.defenderSpeed;
      } else {
        // Shift zone smoothly toward ball
        targetX = Math.max(
          FIELD_LEFT + FIELD_W * 0.36,
          Math.min(FIELD_RIGHT - 90, def.homeX * 0.62 + this.ball.x * 0.38)
        );
        targetY = Math.max(
          FIELD_TOP + 52,
          Math.min(FIELD_BOTTOM - 52, def.homeY * 0.65 + this.ball.y * 0.35)
        );
      }

      const dx = targetX - def.x;
      const dy = targetY - def.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        def.vx = (dx / dist) * moveSpeed;
        def.vy = (dy / dist) * moveSpeed;
        def.x += def.vx * dt;
        def.y += def.vy * dt;
        def.facing = Math.atan2(def.vy, def.vx);
        def.animPhase += dt * 8;
      }

      // Prevent defender overlap
      for (const other of this.defenders) {
        if (other.id === def.id) continue;
        const ox = def.x - other.x;
        const oy = def.y - other.y;
        const od = Math.hypot(ox, oy);
        if (od > 0 && od < 42) {
          def.x += (ox / od) * (42 - od) * 0.3;
          def.y += (oy / od) * (42 - od) * 0.3;
        }
      }

      // Check tackle on Yamal (never works while Yamal is performing Skill Move!)
      if (this.ball.ownerId === this.yamal.id && this.skillTimer <= 0) {
        const distYamal = Math.hypot(this.yamal.x - def.x, this.yamal.y - def.y);
        if (distYamal < 30 && this.ball.pickupLockTimer <= 0) {
          this.ball.ownerId = def.id;
          this.ball.pickupLockTimer = 0.25;
          this.chargingShot = false;
          this.chargeTime = 0;
          this.combo = 0;
          soundEngine.playSave();
          this.addCallout(def.x, def.y - 26, 'STRATA!', '#F87171', 0.95);
        }
      }
    }
  }

  private updateGoalkeepers(dt: number) {
    const diff = DIFFICULTIES[this.difficultyId];

    // 1. Rival goalkeeper (right goal)
    this.updateSingleKeeper(
      this.rivalGk,
      dt,
      FIELD_RIGHT - 26,
      diff.keeperSpeed,
      diff.keeperReaction,
      true
    );

    // 2. Wojciech Szczęsny #25 (left Barça goal — strong heroic keeper!)
    this.updateSingleKeeper(
      this.barcaGk,
      dt,
      FIELD_LEFT + 28,
      250,
      0.92,
      false
    );
  }

  private updateSingleKeeper(
    gk: PlayerEntity,
    dt: number,
    lineX: number,
    speed: number,
    reaction: number,
    isRightGoal: boolean
  ) {
    gk.x += (lineX - gk.x) * Math.min(1, dt * 8);

    if (gk.diveTimer > 0) {
      gk.diveTimer = Math.max(0, gk.diveTimer - dt);
      gk.y += gk.diveDirY * speed * 1.35 * dt;
    } else {
      // Predict ball Y when shot heads toward this goal
      let targetY = this.ball.y;
      const incoming = isRightGoal ? this.ball.vx > 180 : this.ball.vx < -180;
      if (incoming && this.ball.ownerId === null) {
        const timeToGoal = Math.abs((lineX - this.ball.x) / this.ball.vx);
        if (timeToGoal < 1.1) {
          const predictedY =
            this.ball.y +
            this.ball.vy * timeToGoal +
            0.5 * this.ball.curve * timeToGoal * timeToGoal * (reaction * 0.55);
          targetY = predictedY;

          // Trigger dramatic dive for fast shots
          const dy = targetY - gk.y;
          if (Math.abs(dy) > 34 && timeToGoal < 0.42 && !this.ball.isSuperShot) {
            gk.diveTimer = 0.34;
            gk.diveDirY = Math.sign(dy);
          }
        }
      } else {
        targetY = PITCH_HEIGHT / 2 + (this.ball.y - PITCH_HEIGHT / 2) * 0.45;
      }

      const clampedTarget = Math.max(
        GOAL_TOP + 20,
        Math.min(GOAL_BOTTOM - 20, targetY)
      );
      const dy = clampedTarget - gk.y;
      const maxStep = speed * dt;
      if (Math.abs(dy) <= maxStep) {
        gk.y = clampedTarget;
      } else {
        gk.y += Math.sign(dy) * maxStep;
      }
    }

    gk.y = Math.max(GOAL_TOP + 16, Math.min(GOAL_BOTTOM - 16, gk.y));
    gk.facing = isRightGoal ? Math.PI : 0;

    // Save collision check
    if (this.ball.ownerId === null) {
      const dist = Math.hypot(this.ball.x - gk.x, this.ball.y - gk.y);
      const reach = gk.diveTimer > 0 ? 31 : 25;
      // Super 304 shot blasts right past the rival goalkeeper!
      const canSave = !(isRightGoal && this.ball.isSuperShot);
      if (dist < reach && canSave && this.ball.pickupLockTimer <= 0) {
        soundEngine.playSave();
        this.screenShake = 5;
        this.ball.pickupLockTimer = 0.25;
        this.ball.isSuperShot = false;
        this.ball.curve = 0;

        if (isRightGoal) {
          // Rival keeper parries the ball back out into midfield
          this.ball.vx = -320 - Math.random() * 110;
          this.ball.vy = (this.ball.y - gk.y) * 9 + (Math.random() - 0.5) * 180;
          this.ball.vz = 70;
          this.addCallout(gk.x - 36, gk.y - 26, 'OBRONA!', '#CBD5E1', 1);
        } else {
          // Szczęsny saves and fires a crisp counter pass toward Yamal!
          const dx = this.yamal.x - gk.x;
          const dy = this.yamal.y - gk.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          this.ball.vx = (dx / d) * 520;
          this.ball.vy = (dy / d) * 520;
          this.ball.vz = 65;
          this.addCallout(
            gk.x + 54,
            gk.y - 28,
            'SZCZĘSNY BRONI!',
            '#34D399',
            1.15
          );
          this.spawnSparkBurst(gk.x, gk.y, '#34D399', 10);
        }
      }
    }
  }

  private updatePowerUps(dt: number) {
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0 && this.powerUps.length < 2) {
      this.powerUpSpawnTimer = 10 + Math.random() * 4;
      const kind = Math.random() < 0.6 ? 'star' : 'boots';
      this.powerUps.push({
        x: FIELD_LEFT + FIELD_W * (0.28 + Math.random() * 0.52),
        y: FIELD_TOP + 72 + Math.random() * (FIELD_H - 144),
        kind,
        life: 11,
        pulse: 0,
      });
    }

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.life -= dt;
      p.pulse += dt * 5;
      if (p.life <= 0) {
        this.powerUps.splice(i, 1);
        continue;
      }

      const dist = Math.hypot(this.yamal.x - p.x, this.yamal.y - p.y);
      if (dist < 34) {
        soundEngine.playPowerUp();
        this.spawnSparkBurst(p.x, p.y, '#EDBB00', 14);
        if (p.kind === 'star') {
          this.superCharge = Math.min(100, this.superCharge + 34);
          this.stats.points += 120;
          this.addCallout(p.x, p.y - 20, 'ZŁOTA MOC +120!', '#EDBB00', 1.1);
        } else {
          this.turboTimer = 5.5;
          this.stats.points += 80;
          this.addCallout(p.x, p.y - 20, 'TURBO SPRINT!', '#38BDF8', 1.1);
        }
        this.powerUps.splice(i, 1);
        this.emitHud();
      }
    }
  }

  private updateBall(dt: number) {
    if (this.ball.pickupLockTimer > 0) {
      this.ball.pickupLockTimer = Math.max(0, this.ball.pickupLockTimer - dt);
    }

    // Ball carried by an owner
    if (this.ball.ownerId) {
      const owner = this.findEntityById(this.ball.ownerId);
      if (owner) {
        const offset = owner.radius + 7;
        const bob = Math.sin(owner.animPhase * 2) * 2.5;
        this.ball.x = owner.x + Math.cos(owner.facing) * (offset + bob);
        this.ball.y = owner.y + Math.sin(owner.facing) * (offset + bob);
        this.ball.z = 0;
        this.ball.vx = owner.vx;
        this.ball.vy = owner.vy;
        this.ball.spinAngle += Math.hypot(owner.vx, owner.vy) * dt * 0.04;
        this.ball.trail = [];
        return;
      } else {
        this.ball.ownerId = null;
      }
    }

    // Free-moving ball physics with Yamal Magnus curve!
    this.ball.vy += this.ball.curve * dt;
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    // Height arc
    if (this.ball.z > 0 || this.ball.vz !== 0) {
      this.ball.z += this.ball.vz * dt;
      this.ball.vz -= 290 * dt;
      if (this.ball.z <= 0) {
        this.ball.z = 0;
        this.ball.vz = Math.abs(this.ball.vz) > 45 ? -this.ball.vz * 0.35 : 0;
      }
    }

    // Grass friction
    const drag = this.ball.isSuperShot ? 0.65 : 0.34;
    const damp = Math.pow(drag, dt);
    this.ball.vx *= damp;
    this.ball.vy *= damp;
    this.ball.curve *= Math.pow(0.42, dt);
    this.ball.spinAngle += Math.hypot(this.ball.vx, this.ball.vy) * dt * 0.045;

    // Ball trail
    const spd = Math.hypot(this.ball.vx, this.ball.vy);
    if (spd > 210) {
      this.ball.trail.push({
        x: this.ball.x,
        y: this.ball.y - this.ball.z * 0.35,
        alpha: 0.9,
        superShot: this.ball.isSuperShot,
      });
      if (this.ball.trail.length > 16) this.ball.trail.shift();
    }
    for (let i = this.ball.trail.length - 1; i >= 0; i--) {
      this.ball.trail[i].alpha -= dt * 3.2;
      if (this.ball.trail[i].alpha <= 0) this.ball.trail.splice(i, 1);
    }

    // Check GOALS!
    const insideGoalMouthY =
      this.ball.y > GOAL_TOP + 6 && this.ball.y < GOAL_BOTTOM - 6;

    if (this.ball.x > FIELD_RIGHT + 6 && insideGoalMouthY) {
      this.handleBarcaGoal();
      return;
    }
    if (this.ball.x < FIELD_LEFT - 6 && insideGoalMouthY) {
      this.handleRivalGoal();
      return;
    }

    // Goalpost metallic clang checks
    const posts: Vec2[] = [
      { x: FIELD_RIGHT, y: GOAL_TOP },
      { x: FIELD_RIGHT, y: GOAL_BOTTOM },
      { x: FIELD_LEFT, y: GOAL_TOP },
      { x: FIELD_LEFT, y: GOAL_BOTTOM },
    ];
    for (const post of posts) {
      const dx = this.ball.x - post.x;
      const dy = this.ball.y - post.y;
      const d = Math.hypot(dx, dy);
      if (d < this.ball.radius + 7) {
        const nx = dx / Math.max(1, d);
        const ny = dy / Math.max(1, d);
        const dot = this.ball.vx * nx + this.ball.vy * ny;
        this.ball.vx = (this.ball.vx - 2 * dot * nx) * 0.72;
        this.ball.vy = (this.ball.vy - 2 * dot * ny) * 0.72;
        this.ball.x = post.x + nx * (this.ball.radius + 8);
        this.ball.y = post.y + ny * (this.ball.radius + 8);
        this.ball.isSuperShot = false;
        soundEngine.playPostHit();
        this.screenShake = 6;
        this.addCallout(post.x - 30, post.y - 18, 'SŁUPEK!', '#FBBF24', 1.15);
      }
    }

    // Field wall bounces (keeps arcade action fast with zero boring throw-ins!)
    if (this.ball.y < FIELD_TOP + this.ball.radius) {
      this.ball.y = FIELD_TOP + this.ball.radius;
      this.ball.vy = Math.abs(this.ball.vy) * 0.74;
    } else if (this.ball.y > FIELD_BOTTOM - this.ball.radius) {
      this.ball.y = FIELD_BOTTOM - this.ball.radius;
      this.ball.vy = -Math.abs(this.ball.vy) * 0.74;
    }

    if (!insideGoalMouthY) {
      if (this.ball.x < FIELD_LEFT + this.ball.radius) {
        this.ball.x = FIELD_LEFT + this.ball.radius;
        this.ball.vx = Math.abs(this.ball.vx) * 0.74;
        this.ball.isSuperShot = false;
      } else if (this.ball.x > FIELD_RIGHT - this.ball.radius) {
        this.ball.x = FIELD_RIGHT - this.ball.radius;
        this.ball.vx = -Math.abs(this.ball.vx) * 0.74;
        this.ball.isSuperShot = false;
      }
    }

    // Ball pickup by Yamal, Teammates, or Defenders
    if (this.ball.pickupLockTimer <= 0) {
      // Priority 1: Yamal picks up easily
      const dYamal = Math.hypot(
        this.ball.x - this.yamal.x,
        this.ball.y - this.yamal.y
      );
      if (dYamal < 34) {
        this.ball.ownerId = this.yamal.id;
        this.ball.isSuperShot = false;
        return;
      }

      // Priority 2: Teammate traps Yamal's pass
      for (const mate of this.teammates) {
        if (this.ball.lastKickerId === mate.id) continue;
        const dMate = Math.hypot(this.ball.x - mate.x, this.ball.y - mate.y);
        if (dMate < 34) {
          this.ball.ownerId = mate.id;
          this.ball.isSuperShot = false;
          mate.passHoldTimer = 0.28;
          soundEngine.playPass();
          return;
        }
      }

      // Priority 3: Defender intercepts (unless Super 304 shot!)
      if (!this.ball.isSuperShot) {
        for (const def of this.defenders) {
          if (def.stunTimer > 0) continue;
          const dDef = Math.hypot(this.ball.x - def.x, this.ball.y - def.y);
          if (dDef < 26) {
            this.ball.ownerId = def.id;
            this.ball.pickupLockTimer = 0.16;
            soundEngine.playPass();
            return;
          }
        }
      }
    }
  }

  private computeAimVector(): { dirX: number; dirY: number; curve: number } {
    let targetX = FIELD_RIGHT + 14;
    let targetY = PITCH_HEIGHT / 2;

    if (this.mouseUsedRecently) {
      targetX = this.mousePos.x;
      targetY = this.mousePos.y;
    } else {
      // Smart keyboard auto-aim into the far corner (Yamal's trademark!)
      const topCornerY = GOAL_TOP + 26;
      const bottomCornerY = GOAL_BOTTOM - 26;
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
        targetY = topCornerY;
      } else if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
        targetY = bottomCornerY;
      } else {
        targetY = this.yamal.y > PITCH_HEIGHT / 2 ? topCornerY : bottomCornerY;
      }
    }

    const dx = targetX - this.yamal.x;
    const dy = targetY - this.yamal.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const dirX = dx / dist;
    const dirY = dy / dist;

    // Authentic left-footed Yamal curler: cutting inside from bottom curls up, from top curls down
    let curve = 0;
    if (dirX > 0.25) {
      if (this.yamal.y > PITCH_HEIGHT / 2 + 25) {
        curve = -340; // classic right-wing curler toward far top corner!
      } else if (this.yamal.y < PITCH_HEIGHT / 2 - 25) {
        curve = 310;
      } else {
        curve = targetY < PITCH_HEIGHT / 2 ? -210 : 210;
      }
    }

    return { dirX, dirY, curve };
  }

  private fireYamalShot(power: number, isSuper: boolean) {
    const clampedPower = Math.max(0.55, Math.min(1, power));
    let { dirX, dirY, curve } = this.computeAimVector();

    if (isSuper) {
      // Super 304 always locks onto the open corner of the opponent's goal!
      const openCornerY =
        this.rivalGk.y > PITCH_HEIGHT / 2 ? GOAL_TOP + 24 : GOAL_BOTTOM - 24;
      const dx = FIELD_RIGHT + 18 - this.yamal.x;
      const dy = openCornerY - this.yamal.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      dirX = dx / d;
      dirY = dy / d;
      curve = openCornerY < PITCH_HEIGHT / 2 ? -390 : 390;
    }

    const speed = isSuper ? 1020 : 590 + clampedPower * 330;
    this.ball.ownerId = null;
    this.ball.pickupLockTimer = 0.2;
    this.ball.lastKickerId = this.yamal.id;
    this.ball.vx = dirX * speed;
    this.ball.vy = dirY * speed;
    this.ball.vz = isSuper ? 105 : 55 + clampedPower * 45;
    this.ball.curve = curve * clampedPower;
    this.ball.isSuperShot = isSuper;
    this.ball.isShotFromTikiTaka = this.tikiTakaWindowTimer > 0;
    this.yamal.facing = Math.atan2(dirY, dirX);

    this.stats.shotsOnTarget += 1;
    soundEngine.playKick(clampedPower, isSuper);

    if (isSuper) {
      this.screenShake = 10;
      this.spawnSparkBurst(this.yamal.x, this.yamal.y, '#EDBB00', 22);
      this.addCallout(
        this.yamal.x,
        this.yamal.y - 38,
        'SUPER STRZAŁ 304!',
        '#EDBB00',
        1.35
      );
    } else if (Math.abs(curve) > 260) {
      this.addCallout(
        this.yamal.x,
        this.yamal.y - 30,
        'PODKRĘCONY!',
        '#FDE047',
        1.0
      );
    }
  }

  private handleBarcaGoal() {
    const diff = DIFFICULTIES[this.difficultyId];
    this.stats.barcaGoals += 1;
    this.bumpCombo();

    const isTopCorner =
      this.ball.y < GOAL_TOP + 46 || this.ball.y > GOAL_BOTTOM - 46;
    const isSuper = this.ball.isSuperShot;
    const isTikiTaka = this.ball.isShotFromTikiTaka;

    let goalPoints = 300;
    let subtitle = 'Lamine Yamal #10 trafia dla FC Barcelony!';

    if (isSuper) {
      this.stats.superGoals += 1;
      goalPoints += 350;
      subtitle = 'Niesamowity Super Strzał 304 w stylu Yamala!';
    } else if (isTopCorner) {
      this.stats.topCornerGoals += 1;
      goalPoints += 250;
      subtitle = 'SAMO OKIENKO! Bramkarz bez szans!';
    }

    if (isTikiTaka) {
      this.stats.tikiTakaGoals += 1;
      goalPoints += 200;
      subtitle = 'Akcja Tiki-Taka prosto z La Masii!';
    }

    const finalPoints = Math.round(goalPoints * diff.scoreMultiplier);
    this.stats.points += finalPoints;
    this.superCharge = Math.min(100, this.superCharge + 22);

    this.goalNetRippleRight = 1.0;
    this.crowdExcitement = 1.0;
    this.screenShake = 12;
    this.celebrationTimer = 1.95;

    this.lastBanner = {
      title: isTopCorner ? 'GOOOOL! OKIENKO!' : 'GOOOOL! 304!',
      subtitle: `${subtitle} (+${finalPoints} pkt)`,
      tone: isSuper || isTopCorner ? 'gold' : 'blaugrana',
    };

    soundEngine.playGoalRoar(true);
    this.spawnGoalConfetti(FIELD_RIGHT - 20, this.ball.y);
    this.setState('GOAL_CELEBRATION');
    this.emitHud();
  }

  private handleRivalGoal() {
    const rival = OPPONENTS[this.opponentId];
    this.stats.rivalGoals += 1;
    this.combo = 0;
    this.goalNetRippleLeft = 1.0;
    this.screenShake = 9;
    this.celebrationTimer = 1.65;

    this.lastBanner = {
      title: `GOL DLA ${rival.shortCode}`,
      subtitle: 'Nie poddawaj się — odrabiamy straty!',
      tone: 'rival',
    };

    soundEngine.playGoalRoar(false);
    this.setState('GOAL_CELEBRATION');
    this.emitHud();
  }

  private bumpCombo() {
    this.combo += 1;
    this.comboTimer = 6.5;
    if (this.combo > this.stats.bestCombo) {
      this.stats.bestCombo = this.combo;
    }
  }

  private findEntityById(id: string): PlayerEntity | null {
    if (this.yamal.id === id) return this.yamal;
    for (const t of this.teammates) if (t.id === id) return t;
    for (const d of this.defenders) if (d.id === id) return d;
    if (this.rivalGk.id === id) return this.rivalGk;
    if (this.barcaGk.id === id) return this.barcaGk;
    return null;
  }

  private addCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ) {
    this.callouts.push({
      x: Math.max(110, Math.min(PITCH_WIDTH - 110, x)),
      y: Math.max(80, Math.min(PITCH_HEIGHT - 70, y)),
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
  }

  private spawnSparkBurst(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 10,
        shape: 'circle',
      });
    }
  }

  private spawnGoalConfetti(originX: number, originY: number) {
    const colors = ['#004D98', '#A50044', '#EDBB00', '#FFFFFF'];
    for (let i = 0; i < 65; i++) {
      const ang = Math.PI + (Math.random() - 0.5) * 2.2;
      const spd = 140 + Math.random() * 380;
      this.particles.push({
        x: originX,
        y: originY + (Math.random() - 0.5) * 90,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 1.3 + Math.random() * 0.8,
        maxLife: 2.1,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 14,
        shape: 'rect',
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.35, dt);
      p.vy *= Math.pow(0.35, dt);
      p.rotation += p.vRot * dt;
    }
  }

  private updateCallouts(dt: number) {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 32 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  private emitHud() {
    const diff = DIFFICULTIES[this.difficultyId];
    const matchMinute = Math.min(
      90,
      Math.floor((this.matchTimeElapsed / diff.matchSeconds) * 90)
    );
    this.callbacks.onHudUpdate({
      barcaGoals: this.stats.barcaGoals,
      rivalGoals: this.stats.rivalGoals,
      points: this.stats.points,
      matchMinute,
      superCharge: Math.round(this.superCharge),
      skillCooldown: Math.max(0, Math.min(1, 1 - this.skillCooldownTimer / 1.75)),
      combo: this.combo,
      hasBall: this.ball.ownerId === this.yamal.id,
      tikiTakaActive: this.tikiTakaWindowTimer > 0,
      lastBanner: this.lastBanner,
    });
  }

  // ===================== RENDERING =====================
  private render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(sx, sy);
    }

    this.drawStadiumAndPitch(ctx);
    this.drawPowerUps(ctx);
    this.drawAimAndPassGuides(ctx);
    this.drawEntities(ctx);
    this.drawBall(ctx);
    this.drawGoalFrames(ctx);
    this.drawParticles(ctx);
    this.drawCallouts(ctx);

    ctx.restore();
  }

  private drawStadiumAndPitch(ctx: CanvasRenderingContext2D) {
    // Deep stadium surround
    ctx.fillStyle = '#0A1628';
    ctx.fillRect(0, 0, PITCH_WIDTH, PITCH_HEIGHT);

    // Animated Blaugrana crowd strips along top and bottom borders
    const t = performance.now() * 0.006;
    const bounceAmp = 1.5 + this.crowdExcitement * 7;
    const crowdColors = ['#004D98', '#A50044', '#EDBB00', '#1D4ED8', '#9F1239'];
    for (let x = 24; x < PITCH_WIDTH - 24; x += 22) {
      const idx = Math.floor(x / 22);
      const bobTop = Math.sin(t + idx * 0.9) * bounceAmp;
      const bobBot = Math.cos(t + idx * 0.7) * bounceAmp;
      ctx.fillStyle = crowdColors[idx % crowdColors.length];
      ctx.beginPath();
      ctx.arc(x, 22 + bobTop, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = crowdColors[(idx + 2) % crowdColors.length];
      ctx.beginPath();
      ctx.arc(x, PITCH_HEIGHT - 22 + bobBot, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Perimeter LED advertising ribbon (Barça authentic)
    ctx.fillStyle = '#004D98';
    ctx.fillRect(FIELD_LEFT, FIELD_TOP - 14, FIELD_W / 2, 8);
    ctx.fillStyle = '#A50044';
    ctx.fillRect(FIELD_LEFT + FIELD_W / 2, FIELD_TOP - 14, FIELD_W / 2, 8);

    ctx.fillStyle = '#A50044';
    ctx.fillRect(FIELD_LEFT, FIELD_BOTTOM + 6, FIELD_W / 2, 8);
    ctx.fillStyle = '#004D98';
    ctx.fillRect(FIELD_LEFT + FIELD_W / 2, FIELD_BOTTOM + 6, FIELD_W / 2, 8);

    // Lush mowed grass stripes
    const stripeCount = 12;
    const stripeW = FIELD_W / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#15803D' : '#166534';
      ctx.fillRect(FIELD_LEFT + i * stripeW, FIELD_TOP, stripeW + 1, FIELD_H);
    }

    // Subtle Camp Nou center emblem water-cut on grass
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 66px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CAMP NOU', PITCH_WIDTH / 2, PITCH_HEIGHT / 2);
    ctx.restore();

    // Crisp white chalk pitch lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 3;

    // Outer boundary
    ctx.strokeRect(FIELD_LEFT, FIELD_TOP, FIELD_W, FIELD_H);

    // Halfway line & center circle
    const midX = PITCH_WIDTH / 2;
    const midY = PITCH_HEIGHT / 2;
    ctx.beginPath();
    ctx.moveTo(midX, FIELD_TOP);
    ctx.lineTo(midX, FIELD_BOTTOM);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, 82, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(midX, midY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Left & right penalty boxes
    const penW = 166;
    const penH = 340;
    const sixW = 62;
    const sixH = 190;

    ctx.strokeRect(FIELD_LEFT, midY - penH / 2, penW, penH);
    ctx.strokeRect(FIELD_LEFT, midY - sixH / 2, sixW, sixH);
    ctx.beginPath();
    ctx.arc(FIELD_LEFT + 118, midY, 68, -0.78, 0.78);
    ctx.stroke();

    ctx.strokeRect(FIELD_RIGHT - penW, midY - penH / 2, penW, penH);
    ctx.strokeRect(FIELD_RIGHT - sixW, midY - sixH / 2, sixW, sixH);
    ctx.beginPath();
    ctx.arc(FIELD_RIGHT - 118, midY, 68, Math.PI - 0.78, Math.PI + 0.78);
    ctx.stroke();

    // Penalty spots
    ctx.beginPath();
    ctx.arc(FIELD_LEFT + 118, midY, 4, 0, Math.PI * 2);
    ctx.arc(FIELD_RIGHT - 118, midY, 4, 0, Math.PI * 2);
    ctx.fill();

    // Corner flags
    const flagWave = Math.sin(t * 1.4) * 3;
    const corners: Array<[number, number, number]> = [
      [FIELD_LEFT, FIELD_TOP, 1],
      [FIELD_RIGHT, FIELD_TOP, -1],
      [FIELD_LEFT, FIELD_BOTTOM, 1],
      [FIELD_RIGHT, FIELD_BOTTOM, -1],
    ];
    for (const [cx, cy, dir] of corners) {
      ctx.fillStyle = '#EDBB00';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dir * 14, cy + flagWave);
      ctx.lineTo(cx, cy + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawGoalFrames(ctx: CanvasRenderingContext2D) {
    // Draw animated nets & sturdy white goalposts over ball so goals look deep & tactile
    const drawGoal = (isRight: boolean, ripple: number) => {
      const gx = isRight ? FIELD_RIGHT : FIELD_LEFT - GOAL_DEPTH;
      const bulge = ripple * 12 * Math.sin(performance.now() * 0.045);

      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      if (isRight) {
        ctx.moveTo(FIELD_RIGHT, GOAL_TOP);
        ctx.quadraticCurveTo(
          FIELD_RIGHT + GOAL_DEPTH + bulge,
          PITCH_HEIGHT / 2,
          FIELD_RIGHT + GOAL_DEPTH,
          GOAL_TOP + 12
        );
        ctx.lineTo(FIELD_RIGHT + GOAL_DEPTH + bulge * 0.7, GOAL_BOTTOM - 12);
        ctx.lineTo(FIELD_RIGHT, GOAL_BOTTOM);
      } else {
        ctx.moveTo(FIELD_LEFT, GOAL_TOP);
        ctx.lineTo(gx - bulge * 0.7, GOAL_TOP + 12);
        ctx.lineTo(gx - bulge * 0.7, GOAL_BOTTOM - 12);
        ctx.lineTo(FIELD_LEFT, GOAL_BOTTOM);
      }
      ctx.closePath();
      ctx.fill();

      // Net mesh grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.2;
      for (let y = GOAL_TOP + 14; y < GOAL_BOTTOM; y += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + GOAL_DEPTH, y);
        ctx.stroke();
      }
      for (let x = gx + 10; x < gx + GOAL_DEPTH; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_TOP);
        ctx.lineTo(x, GOAL_BOTTOM);
        ctx.stroke();
      }

      // Frame posts
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.strokeRect(gx, GOAL_TOP, GOAL_DEPTH, GOAL_HEIGHT);

      // Post caps
      ctx.fillStyle = '#FFFFFF';
      const postX = isRight ? FIELD_RIGHT : FIELD_LEFT;
      ctx.beginPath();
      ctx.arc(postX, GOAL_TOP, 5.5, 0, Math.PI * 2);
      ctx.arc(postX, GOAL_BOTTOM, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawGoal(true, this.goalNetRippleRight);
    drawGoal(false, this.goalNetRippleLeft);
  }

  private drawPowerUps(ctx: CanvasRenderingContext2D) {
    for (const p of this.powerUps) {
      const bob = Math.sin(p.pulse) * 4;
      ctx.save();
      ctx.translate(p.x, p.y + bob);

      // Soft glowing halo
      ctx.fillStyle =
        p.kind === 'star'
          ? 'rgba(237, 187, 0, 0.28)'
          : 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(p.pulse * 1.4) * 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.kind === 'star' ? '#EDBB00' : '#0EA5E9';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#081020';
      ctx.font = '800 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'star' ? '304' : '⚡', 0, 0.5);
      ctx.restore();
    }
  }

  private drawAimAndPassGuides(ctx: CanvasRenderingContext2D) {
    if (this.state !== 'PLAYING') return;

    // Subtle pass target ring on open Barça teammate when Yamal has ball
    if (this.ball.ownerId === this.yamal.id) {
      for (const mate of this.teammates) {
        ctx.save();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mate.x, mate.y, mate.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Curved shot trajectory preview while charging!
    if (this.chargingShot && this.ball.ownerId === this.yamal.id) {
      const power = Math.min(1, 0.45 + this.chargeTime * 0.72);
      const { dirX, dirY, curve } = this.computeAimVector();
      const speed = 590 + power * 330;

      ctx.save();
      let px = this.yamal.x + dirX * 22;
      let py = this.yamal.y + dirY * 22;
      let vx = dirX * speed;
      let vy = dirY * speed;
      let c = curve * power;

      for (let i = 0; i < 14; i++) {
        const step = 0.036;
        vy += c * step;
        px += vx * step;
        py += vy * step;
        vx *= 0.96;
        vy *= 0.96;
        c *= 0.96;

        const ratio = 1 - i / 14;
        ctx.fillStyle =
          power > 0.85
            ? `rgba(237, 187, 0, ${ratio * 0.92})`
            : `rgba(255, 255, 255, ${ratio * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.6 + ratio * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Power charge arc around Yamal
      ctx.strokeStyle = power > 0.85 ? '#EDBB00' : '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(
        this.yamal.x,
        this.yamal.y,
        this.yamal.radius + 11,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * power
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEntities(ctx: CanvasRenderingContext2D) {
    const kit = KITS[this.kitId];
    const rival = OPPONENTS[this.opponentId];

    // Draw Szczęsny #25
    this.drawPlayerSprite(ctx, this.barcaGk, {
      primary: '#22C55E',
      secondary: '#15803D',
      numberColor: '#FFFFFF',
      skin: '#F2C6A0',
      hair: '#4A3525',
      isYamal: false,
      highlightRing: null,
    });

    // Draw Rival GK
    this.drawPlayerSprite(ctx, this.rivalGk, {
      primary: '#F97316',
      secondary: '#C2410C',
      numberColor: '#FFFFFF',
      skin: '#E8B892',
      hair: '#27272A',
      isYamal: false,
      highlightRing: null,
    });

    // Draw Pedri #8 & Lewandowski #9
    for (const mate of this.teammates) {
      this.drawPlayerSprite(ctx, mate, {
        primary: kit.primary,
        secondary: kit.secondary,
        numberColor: kit.numberColor,
        skin: '#F1C5A0',
        hair: mate.role === 'pedri' ? '#2B1F16' : '#3B281B',
        isYamal: false,
        highlightRing:
          this.ball.ownerId === mate.id ? '#38BDF8' : null,
      });
    }

    // Draw Rival Defenders
    for (const def of this.defenders) {
      this.drawPlayerSprite(ctx, def, {
        primary: rival.jerseyPrimary,
        secondary: rival.jerseySecondary,
        numberColor: rival.numberColor,
        skin: '#E0AC84',
        hair: '#1E293B',
        isYamal: false,
        highlightRing:
          this.ball.ownerId === def.id ? '#EF4444' : null,
      });
    }

    // Draw Lamine Yamal #10 on top!
    const yamalRing =
      this.skillTimer > 0
        ? '#EDBB00'
        : this.tikiTakaWindowTimer > 0
        ? '#38BDF8'
        : this.turboTimer > 0
        ? '#34D399'
        : 'rgba(237, 187, 0, 0.78)';

    this.drawPlayerSprite(ctx, this.yamal, {
      primary: kit.primary,
      secondary: kit.secondary,
      numberColor: kit.numberColor,
      skin: '#B6774C',
      hair: '#181412',
      isYamal: true,
      highlightRing: yamalRing,
    });
  }

  private drawPlayerSprite(
    ctx: CanvasRenderingContext2D,
    p: PlayerEntity,
    style: {
      primary: string;
      secondary: string;
      numberColor: string;
      skin: string;
      hair: string;
      isYamal: boolean;
      highlightRing: string | null;
    }
  ) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 12, p.radius * 0.95, p.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Highlight ring underfoot
    if (style.highlightRing) {
      ctx.strokeStyle = style.highlightRing;
      ctx.lineWidth = style.isYamal ? 3 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 2, p.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Animated boots / running feet
    const stride = Math.sin(p.animPhase * 2) * 5;
    ctx.fillStyle = style.isYamal ? '#F43F5E' : '#1E293B';
    ctx.beginPath();
    ctx.arc(-6 + stride, 11, 4.2, 0, Math.PI * 2);
    ctx.arc(6 - stride, 11, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Jersey torso with Blaugrana-style stripes
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = style.primary;
    ctx.fillRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);

    ctx.fillStyle = style.secondary;
    ctx.fillRect(-p.radius + 5, -p.radius, 7, p.radius * 2);
    ctx.fillRect(p.radius - 12, -p.radius, 7, p.radius * 2);
    ctx.restore();

    // Crisp outline
    ctx.strokeStyle = style.isYamal ? '#EDBB00' : 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = style.isYamal ? 2.6 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Jersey number on torso
    ctx.fillStyle = style.numberColor;
    ctx.font = `800 ${style.isYamal ? 14 : 12}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.number, 0, 5);

    // Head + hair facing direction
    const hx = Math.cos(p.facing) * 3;
    const hy = -9 + Math.sin(p.facing) * 2;
    ctx.fillStyle = style.skin;
    ctx.beginPath();
    ctx.arc(hx, hy, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Curly/styled hair crown (Yamal's distinctive curls!)
    ctx.fillStyle = style.hair;
    if (style.isYamal) {
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(hx + i * 2.8, hy - 5.5 + Math.abs(i) * 0.7, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(hx, hy - 2.5, 7.6, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Stunned spinning stars above defender after Yamal's Elastico!
    if (p.stunTimer > 0) {
      const spin = performance.now() * 0.01;
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#EDBB00';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, -22 + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Clean player nameplate for Barça stars
    if (style.isYamal || p.role === 'pedri' || p.role === 'lewy' || p.role === 'barca_gk') {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8, 16, 32, 0.72)';
      const label = style.isYamal ? 'YAMAL 10' : p.name.toUpperCase();
      const w = ctx.measureText(label).width + 10;
      ctx.fillRect(-w / 2, p.radius + 9, w, 15);
      ctx.fillStyle = style.isYamal ? '#EDBB00' : '#F8FAFC';
      ctx.fillText(label, 0, p.radius + 20);
    }

    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D) {
    // Draw blazing trail
    for (const tr of this.ball.trail) {
      ctx.save();
      ctx.globalAlpha = tr.alpha * 0.55;
      ctx.fillStyle = tr.superShot ? '#EDBB00' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, this.ball.radius * (0.45 + tr.alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const visualY = this.ball.y - this.ball.z * 0.36;
    const scale = 1 + this.ball.z * 0.006;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(
      this.ball.x,
      this.ball.y + 6,
      this.ball.radius * 0.95,
      this.ball.radius * 0.45,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Super 304 golden aura
    if (this.ball.isSuperShot) {
      ctx.fillStyle = 'rgba(237, 187, 0, 0.42)';
      ctx.beginPath();
      ctx.arc(this.ball.x, visualY, this.ball.radius * scale * 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Classic white-and-navy pentagon football
    ctx.save();
    ctx.translate(this.ball.x, visualY);
    ctx.scale(scale, scale);
    ctx.rotate(this.ball.spinAngle);

    ctx.fillStyle = this.ball.isSuperShot ? '#FEF08A' : '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, this.ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pentagon patches
    ctx.fillStyle = this.ball.isSuperShot ? '#A50044' : '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 7.4, Math.sin(a) * 7.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D) {
    for (const c of this.callouts) {
      const alpha = Math.min(1, c.life / (c.maxLife * 0.35));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(24 * c.scale)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 16, 32, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }

  // ===================== EVENTS =====================
  private toPitchCoords(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = PITCH_WIDTH / Math.max(1, rect.width);
    const scaleY = PITCH_HEIGHT / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(e.code)
    ) {
      if (this.state === 'PLAYING' || this.state === 'GOAL_CELEBRATION') {
        e.preventDefault();
      }
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === 'PLAYING') this.pause();
      else if (this.state === 'PAUSED') this.resume();
      return;
    }

    if (this.state !== 'PLAYING') return;

    this.keys.add(e.code);

    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.triggerSkillMove();
    } else if (e.code === 'KeyQ') {
      this.triggerTikiTakaPass();
    } else if (e.code === 'KeyF') {
      this.triggerSuper304();
    } else if (e.code === 'KeyE' || e.code === 'Enter') {
      this.mouseUsedRecently = false;
      if (this.ball.ownerId === this.yamal.id && !this.chargingShot) {
        this.chargingShot = true;
        this.chargeTime = 0;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if ((e.code === 'KeyE' || e.code === 'Enter') && this.chargingShot) {
      const power = 0.55 + Math.min(0.45, this.chargeTime * 0.65);
      this.chargingShot = false;
      this.chargeTime = 0;
      if (this.ball.ownerId === this.yamal.id) {
        this.fireYamalShot(power, false);
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      this.mousePos = this.toPitchCoords(e.clientX, e.clientY);
      this.mouseUsedRecently = true;
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.state !== 'PLAYING') return;
    if (e.pointerType !== 'mouse') return;

    this.mousePos = this.toPitchCoords(e.clientX, e.clientY);
    this.mouseUsedRecently = true;

    if (e.button === 2) {
      this.triggerTikiTakaPass();
      return;
    }

    if (e.button === 0 && this.ball.ownerId === this.yamal.id) {
      this.chargingShot = true;
      this.chargeTime = 0;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (this.chargingShot) {
      const power = 0.56 + Math.min(0.44, this.chargeTime * 0.65);
      this.chargingShot = false;
      this.chargeTime = 0;
      if (this.ball.ownerId === this.yamal.id) {
        this.fireYamalShot(power, false);
      }
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.state === 'PLAYING') {
      e.preventDefault();
    }
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private unbindEvents() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }
}
