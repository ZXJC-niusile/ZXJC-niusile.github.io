window.hiddenProperty =
  "hidden" in document
    ? "hidden"
    : "webkitHidden" in document
      ? "webkitHidden"
      : "mozHidden" in document
        ? "mozHidden"
        : null;
window.DIRECTIONS = { UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT", UNDIRECTED: "UNDIRECTED" };
window.isPhone = /Mobile|Android|iOS|iPhone|iPad|iPod|Windows Phone|KFAPWI/i.test(navigator.userAgent);
window.visibilityChangeEvent = window.hiddenProperty
  ? window.hiddenProperty.replace(/hidden/i, "visibilitychange")
  : "visibilitychange";

function getMoveDirection(startX, startY, endX, endY) {
  if (!window.isPhone) return window.DIRECTIONS.UNDIRECTED;
  var dx = endX - startX;
  var dy = endY - startY;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return window.DIRECTIONS.UNDIRECTED;
  var angle = (180 * Math.atan2(dy, dx)) / Math.PI;
  if (angle >= -135 && angle <= -45) return window.DIRECTIONS.UP;
  if (angle > 45 && angle < 135) return window.DIRECTIONS.DOWN;
  if ((angle >= 135 && angle <= 180) || (angle >= -180 && angle < -135)) return window.DIRECTIONS.LEFT;
  if (angle >= -45 && angle <= 45) return window.DIRECTIONS.RIGHT;
  return window.DIRECTIONS.UNDIRECTED;
}

function loadIntro() {
  if (document[window.hiddenProperty] || loadIntro.loaded) return;
  loadIntro.loaded = true;
  setTimeout(function () {
    $(".wrap").classList.add("in");
    setTimeout(function () {
      $(".content-subtitle").innerHTML = "<span>" + Array.from(window.subtitle).join("</span><span>") + "</span>";
    }, 270);
  }, 0);
  // Preload Matrix rain in paused mode shortly after smoke intro paints,
  // so it renders a ready first frame and sleeps at 0% GPU until curtain lifts.
  setTimeout(function () {
    if (!switchPage.switched) mountMatrix(true);
  }, 450);
}

var matrixResumeRequested = false;

function sendMatrixResume(iframe) {
  try {
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({ type: "matrix:resume" }, "*");
    }
  } catch (e) {}
}

function mountMatrix(startPaused) {
  var iframe = document.getElementById("matrixBg");
  if (!iframe) return;
  if (!startPaused) {
    matrixResumeRequested = true;
  }
  if (!iframe.getAttribute("src") && iframe.dataset.src) {
    iframe.addEventListener("load", function () {
      if (matrixResumeRequested) {
        sendMatrixResume(iframe);
        setTimeout(function () {
          sendMatrixResume(iframe);
        }, 120);
      }
    });
    iframe.src = startPaused ? iframe.dataset.src + "&paused=true" : iframe.dataset.src;
  } else if (!startPaused) {
    sendMatrixResume(iframe);
  }
}

function switchPage() {
  if (switchPage.switched) return;
  mountMatrix(false);
  var els = {
    intro: $(".content-intro"),
    path: $(".shape-wrap path"),
    shape: $("svg.shape"),
  };
  els.shape.style.transformOrigin = "50% 0%";
  anime({ targets: els.intro, duration: 1100, easing: "easeInOutSine", translateY: "-200vh" });
  anime({
    targets: els.shape,
    scaleY: [
      { value: [0.8, 1.8], duration: 550, easing: "easeInQuad" },
      { value: 1, duration: 550, easing: "easeOutQuad" },
    ],
  });
  anime({
    targets: els.path,
    duration: 1100,
    easing: "easeOutQuad",
    d: els.path.getAttribute("pathdata:id"),
    complete: function () {
      if (window.canvas) {
        cancelAnimationFrame(window.animationID);
        window.animationID = null;
        if (typeof window.__disposeSmoke === "function") window.__disposeSmoke();
        if (window.canvas.parentElement) window.canvas.parentElement.removeChild(window.canvas);
        window.canvas = null;
      }
    },
  });
  switchPage.switched = true;
}

function loadMain() {
  if (loadMain.loaded) return;
  loadMain.loaded = true;
  setTimeout(function () {
    $(".card-inner").classList.add("in");
  }, 400);
}

function loadAll() {
  if (loadAll.loaded) return;
  loadAll.loaded = true;
  switchPage();
  loadMain();
}

window.addEventListener(window.visibilityChangeEvent, loadIntro);
window.addEventListener("DOMContentLoaded", loadIntro);

var enterEl = $(".enter");
enterEl.addEventListener(
  "pointerenter",
  function () {
    mountMatrix(false);
  },
  { passive: true }
);
enterEl.addEventListener("click", loadAll);
enterEl.addEventListener("touchenter", loadAll);
document.body.addEventListener("mousewheel", loadAll, { passive: true });
$(".arrow").addEventListener("mouseenter", loadAll);

if (window.isPhone) {
  document.addEventListener(
    "touchstart",
    function (e) {
      window.startx = e.touches[0].pageX;
      window.starty = e.touches[0].pageY;
    },
    { passive: true }
  );
  document.addEventListener(
    "touchend",
    function (e) {
      var endX = e.changedTouches[0].pageX;
      var endY = e.changedTouches[0].pageY;
      if (getMoveDirection(window.startx, window.starty, endX, endY) === window.DIRECTIONS.UP) {
        loadAll();
      }
    },
    { passive: true }
  );
}
