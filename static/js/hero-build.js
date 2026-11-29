/* CRVU WOW — шкала этапов сборки под видео первого экрана.

   Пока идёт assembly.mp4, отмечает текущий этап (пол → каркас → облицовка → мебель → свет → готово) по
   секундам из data-at и заполняет тонкую линию. Когда сборка переходит в петлю, шкала заполнена целиком и
   появляется «Смотреть сборку ещё раз» — сборка проигрывается заново и снова переходит в петлю с того же
   кадра (0,1 с), как в первый раз (main.js). Запуск видео — в main.js; здесь только шкала и повтор.
   Без скрипта, при уменьшении движения или «экономии трафика» видео не играет: шкала остаётся
   заполненной (готовый стенд на постере), кнопки повтора нет. */
(function () {
  "use strict";

  const build = document.querySelector("[data-build]");
  const media = build && build.querySelector("[data-hero-media]");
  if (!media) return;
  const assembly = media.querySelector("[data-hero-assembly]");
  const loop = media.querySelector("[data-hero-loop]");
  const steps = Array.from(build.querySelectorAll("[data-build-steps] li"));
  const fill = build.querySelector("[data-build-fill]");
  const replay = build.querySelector("[data-build-replay]");
  if (!assembly || !loop || !steps.length) return;

  const starts = steps.map((li) => Number(li.dataset.at) || 0);
  let frame = 0;

  function paint(time, total) {
    steps.forEach((li, i) => {
      const next = i + 1 < starts.length ? starts[i + 1] : Infinity;
      li.classList.toggle("is-done", time >= next);
      li.classList.toggle("is-active", time >= starts[i] && time < next);
    });
    if (fill) fill.style.setProperty("--progress", Math.min(1, total ? time / total : 0).toFixed(4));
  }

  function complete() {
    cancelAnimationFrame(frame);
    steps.forEach((li) => {
      li.classList.add("is-done");
      li.classList.remove("is-active");
    });
    if (fill) fill.style.setProperty("--progress", "1");
    build.classList.remove("is-live");
    // Повтор — только если сборка уже загружена и играла
    if (replay && assembly.hasAttribute("src") && assembly.played.length) replay.hidden = false;
  }

  function tick() {
    if (media.dataset.stage === "assembly") {
      paint(assembly.currentTime, assembly.duration || 0);
      frame = requestAnimationFrame(tick);
    } else {
      complete();
    }
  }

  function start() {
    build.classList.add("is-live");
    if (replay) replay.hidden = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  assembly.addEventListener("playing", start);
  // main.js запускает сборку раньше, чем подключается этот файл: событие «playing» могло уже пройти
  if (media.dataset.stage === "assembly") start();
  // Сборка не смогла начаться или прервалась — шкала как у готового стенда
  assembly.addEventListener("error", complete);

  if (replay) {
    replay.addEventListener("click", () => {
      replay.hidden = true;
      loop.pause();
      media.dataset.stage = "assembly";
      media.classList.add("is-assembling");
      assembly.currentTime = 0;
      const started = assembly.play();
      if (started && typeof started.catch === "function") started.catch(() => finish());
      assembly.addEventListener("ended", finish, { once: true });
    });
  }

  // Сборка закончилась — петля продолжает с кадра 0,1 с, как после первой сборки
  function finish() {
    loop.currentTime = Number(loop.dataset.start) || 0;
    const started = loop.play();
    if (started && typeof started.catch === "function") started.catch(() => {});
    media.dataset.stage = "loop";
    media.classList.remove("is-assembling");
    assembly.pause();
  }
})();
