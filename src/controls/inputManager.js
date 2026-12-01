import { soundEngine } from '../audio/soundEngine.js';

export class InputManager {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.keys = {};
    this.dpad = { up: false, down: false, left: false, right: false };

    // Floating virtual joystick state
    this.joystickTouchId = null;
    this.joystickOrigin = { x: 0, y: 0 };
    this.joystickVec = { x: 0, y: 0 }; // x: steer (-1..1), y: throttle (-1..1)
    this.maxRadius = 52;

    this.camoToggled = false;
    this.strikeQueued = false;
    this.scentQueued = false;

    this.joyBaseEl = document.getElementById('joystick-base');
    this.joyKnobEl = document.getElementById('joystick-knob');

    this.bindKeyboard();
    this.bindTouchCanvas();
    this.bindButtons();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      soundEngine.unlock();
      this.keys[e.code] = true;

      if (e.code === 'Space') {
        e.preventDefault();
        this.strikeQueued = true;
      }
      if (e.code === 'KeyC') {
        this.camoToggled = !this.camoToggled;
        this.callbacks.onCamoToggle?.(this.camoToggled);
      }
      if (e.code === 'KeyT') {
        this.scentQueued = true;
      }
      if (e.code === 'KeyV') {
        this.callbacks.onCameraCycle?.();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  bindTouchCanvas() {
    const startTouch = (e) => {
      soundEngine.unlock();
      for (const touch of e.changedTouches) {
        // Left 62% of screen spawns floating joystick
        if (touch.clientX < window.innerWidth * 0.62 && this.joystickTouchId === null) {
          this.joystickTouchId = touch.identifier;
          this.joystickOrigin = { x: touch.clientX, y: touch.clientY };
          if (this.joyBaseEl) {
            this.joyBaseEl.style.display = 'block';
            this.joyBaseEl.style.left = `${touch.clientX}px`;
            this.joyBaseEl.style.top = `${touch.clientY}px`;
          }
          if (this.joyKnobEl) {
            this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
          }
          this.updateJoystick(touch.clientX, touch.clientY);
        } else if (touch.clientX >= window.innerWidth * 0.62) {
          // Tapping directly on right-side canvas aims/strikes at tapped 3D spot!
          this.callbacks.onCanvasTap?.(touch.clientX, touch.clientY);
        }
      }
    };

    const moveTouch = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.joystickTouchId) {
          e.preventDefault();
          this.updateJoystick(touch.clientX, touch.clientY);
        }
      }
    };

    const endTouch = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === this.joystickTouchId) {
          this.joystickTouchId = null;
          this.joystickVec = { x: 0, y: 0 };
          if (this.joyBaseEl) this.joyBaseEl.style.display = 'none';
        }
      }
    };

    this.canvas.addEventListener('touchstart', startTouch, { passive: false });
    window.addEventListener('touchmove', moveTouch, { passive: false });
    window.addEventListener('touchend', endTouch, { passive: false });
    window.addEventListener('touchcancel', endTouch, { passive: false });

    // Also allow desktop mouse click on canvas to unlock audio / tap prey
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        soundEngine.unlock();
        this.callbacks.onCanvasTap?.(e.clientX, e.clientY);
      }
    });
  }

  updateJoystick(cx, cy) {
    const dx = cx - this.joystickOrigin.x;
    const dy = cy - this.joystickOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);

    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    }

    this.joystickVec.x = kx / this.maxRadius; // +right, -left
    this.joystickVec.y = -ky / this.maxRadius; // +forward, -slow/back
  }

  bindButtons() {
    // D-pad tactile buttons
    document.querySelectorAll('.dpad-btn').forEach((btn) => {
      const dir = btn.dataset.dir;
      const setDir = (val, e) => {
        if (e) e.preventDefault();
        soundEngine.unlock();
        this.dpad[dir] = val;
        btn.classList.toggle('active', val);
      };
      btn.addEventListener('pointerdown', (e) => setDir(true, e));
      btn.addEventListener('pointerup', (e) => setDir(false, e));
      btn.addEventListener('pointerleave', () => setDir(false));
      btn.addEventListener('pointercancel', () => setDir(false));
    });

    const strikeBtn = document.getElementById('btn-strike');
    if (strikeBtn) {
      const triggerStrike = (e) => {
        e.preventDefault();
        soundEngine.unlock();
        this.strikeQueued = true;
      };
      strikeBtn.addEventListener('pointerdown', triggerStrike);
    }

    const camoBtn = document.getElementById('btn-camo');
    if (camoBtn) {
      camoBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        soundEngine.unlock();
        this.camoToggled = !this.camoToggled;
        this.callbacks.onCamoToggle?.(this.camoToggled);
      });
    }

    const scentBtn = document.getElementById('btn-scent');
    if (scentBtn) {
      scentBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        soundEngine.unlock();
        this.scentQueued = true;
      });
    }
  }

  getSteeringInput() {
    let steer = 0;
    let throttle = 0;
    let sprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);

    if (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.dpad.left) steer -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight'] || this.dpad.right) steer += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp'] || this.dpad.up) throttle += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown'] || this.dpad.down) throttle -= 0.7;

    if (Math.abs(this.joystickVec.x) > 0.08 || Math.abs(this.joystickVec.y) > 0.08) {
      steer = this.joystickVec.x;
      throttle = this.joystickVec.y;
      if (Math.hypot(this.joystickVec.x, this.joystickVec.y) > 0.88) {
        sprint = true;
      }
    }

    return {
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-0.8, Math.min(1, throttle)),
      sprint
    };
  }

  consumeStrike() {
    const q = this.strikeQueued;
    this.strikeQueued = false;
    return q;
  }

  consumeScent() {
    const q = this.scentQueued;
    this.scentQueued = false;
    return q;
  }
}
