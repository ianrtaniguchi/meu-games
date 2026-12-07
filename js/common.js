(() => {
  "use strict";

  const LANGUAGE_KEY = "tg_language";

  function startLoop(update, draw) {
    let previousTime = 0;

    function frame(timestamp) {
      const deltaTime = previousTime
        ? Math.min((timestamp - previousTime) / 1000, 0.05)
        : 0;
      previousTime = timestamp;
      update(deltaTime);
      draw();
      window.requestAnimationFrame(frame);
    }

    window.requestAnimationFrame(frame);
  }

  function scaleCanvas(canvas, context, width, height) {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
    canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }

  function attachSwipe(element, onSwipe, threshold) {
    let start = null;
    const minimumDistance = threshold || 24;

    element.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
      start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      element.setPointerCapture(event.pointerId);
    });

    element.addEventListener("pointerup", (event) => {
      if (!start || event.pointerId !== start.pointerId) return;
      const deltaX = event.clientX - start.x;
      const deltaY = event.clientY - start.y;
      start = null;
      if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < minimumDistance) return;
      onSwipe(Math.abs(deltaX) > Math.abs(deltaY)
        ? (deltaX > 0 ? "right" : "left")
        : (deltaY > 0 ? "down" : "up"), event);
    });

    element.addEventListener("pointercancel", () => {
      start = null;
    });
  }

  function getLanguage() {
    try {
      return window.localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "pt";
    } catch (error) {
      return "pt";
    }
  }

  function setLanguage(language) {
    const normalized = language === "en" ? "en" : "pt";
    try {
      window.localStorage.setItem(LANGUAGE_KEY, normalized);
    } catch (error) {
      return normalized;
    }
    return normalized;
  }

  function readBest(key) {
    try {
      const value = Number(window.localStorage.getItem(key));
      return Number.isFinite(value) && value >= 0 ? value : 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest(key, score) {
    try {
      window.localStorage.setItem(key, String(score));
    } catch (error) {
      return false;
    }
    return true;
  }

  window.TGCommon = {
    attachSwipe,
    getLanguage,
    readBest,
    saveBest,
    scaleCanvas,
    setLanguage,
    startLoop
  };
})();
