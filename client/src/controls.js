import { clamp } from "../../shared/game.js";

export class Controls {
  constructor(canvas, graphics, sendAction) {
    this.keys = new Set();

    this.touch = {
      x: 0,
      z: 0
    };

    this.enabled = false;

    const actions = {
      KeyE: "grab",
      KeyF: "use",
      KeyQ: "throw",
      Space: "jump",
      KeyR: "swap"
    };

    window.addEventListener("keydown", e => {
      if (!this.enabled) return;

      this.keys.add(e.code);

      if (actions[e.code]) {
        e.preventDefault();

        if (!e.repeat) {
          sendAction(actions[e.code]);
        }
      }
    });

    window.addEventListener("keyup", e => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();

      this.touch.x = 0;
      this.touch.z = 0;
    });

    document.querySelectorAll("[data-action]")
      .forEach(button => {
        button.addEventListener("pointerdown", e => {
          e.preventDefault();

          if (this.enabled) {
            sendAction(button.dataset.action);
          }
        });
      });

    this.setupJoystick();
    this.setupCamera(canvas, graphics);
    this.setupFullscreen();
  }

  setupJoystick() {
    const stick = document.querySelector("#stick");
    const knob = document.querySelector("#knob");

    let pointer = null;

    const move = e => {
      if (e.pointerId !== pointer) return;

      const rect = stick.getBoundingClientRect();

      const dx = e.clientX - rect.left - rect.width / 2;
      const dy = e.clientY - rect.top - rect.height / 2;

      const radius = rect.width * 0.32;

      const length = Math.max(
        radius,
        Math.hypot(dx, dy)
      );

      this.touch.x = dx / length;
      this.touch.z = dy / length;

      knob.style.transform =
        `translate(${this.touch.x * radius}px,
                   ${this.touch.z * radius}px)`;
    };

    stick.addEventListener("pointerdown", e => {
      if (pointer !== null) return;

      pointer = e.pointerId;

      stick.setPointerCapture(pointer);

      move(e);
    });

    stick.addEventListener("pointermove", move);

    const reset = e => {
      if (e.pointerId !== pointer) return;

      pointer = null;

      this.touch.x = 0;
      this.touch.z = 0;

      knob.style.transform = "";
    };

    stick.addEventListener("pointerup", reset);
    stick.addEventListener("pointercancel", reset);
    stick.addEventListener("lostpointercapture", reset);
  }

  setupCamera(canvas, graphics) {
    let drag = null;

    canvas.addEventListener("pointerdown", e => {
      if (!this.enabled || drag) return;

      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY
      };

      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;

      graphics.cameraAngle -=
        (e.clientX - drag.x) * 0.008;

      graphics.cameraHeight = clamp(
        graphics.cameraHeight +
        (e.clientY - drag.y) * 0.04,
        2.5,
        12
      );

      drag.x = e.clientX;
      drag.y = e.clientY;
    });

    const stop = e => {
      if (drag?.id === e.pointerId) {
        drag = null;
      }
    };

    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
    canvas.addEventListener("lostpointercapture", stop);
  }

  setupFullscreen() {
    const button = document.querySelector("#fullscreen");

    button.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await document.documentElement
            .requestFullscreen();

          try {
            await screen.orientation?.lock?.("landscape");
          } catch {
            // Orientation locking is optional.
          }
        }
      } catch {
        button.textContent = "N/A";
      }
    });
  }

  read() {
    if (!this.enabled) {
      return { x: 0, z: 0 };
    }

    let x = this.touch.x;
    let z = this.touch.z;

    if (this.keys.has("KeyW")) z -= 1;
    if (this.keys.has("KeyS")) z += 1;
    if (this.keys.has("KeyA")) x -= 1;
    if (this.keys.has("KeyD")) x += 1;

    return {
      x: clamp(x, -1, 1),
      z: clamp(z, -1, 1)
    };
  }
      }
