/* CRVU WOW — окно проекта поверх шторки «Портфолио».

   Карточка портфолио открывает <dialog id="project-dialog"> того же размера и на том же месте, что сама
   шторка: прямоугольник берётся с шторки на экране (на телефоне это та же шторка-лист снизу). Шторка под окном
   не перерисовывается — её прокрутка, вкладка года и фильтры остаются как были. «Предыдущий» и «Следующий
   проект» меняют содержимое окна, не меняя его размер; длинное содержимое прокручивается внутри окна.

   Закрыть — кнопка «Закрыть», Esc (сам <dialog>) или щелчок мимо окна. Фокус возвращается на карточку
   показанного проекта (или на ту, с которой открыли), прокрутка шторки при этом не сдвигается.

   Адрес: открытое окно — /project/<id> (ссылкой можно поделиться, «Назад» закрывает окно). Содержимое —
   фрагмент /project/<id>/panel; он разбирается DOMParser, скрипты в нём не выполняются. Без скрипта карточка —
   обычная ссылка на /project/<id>, где окно уже открыто. */
(function () {
  "use strict";

  const dialog = document.querySelector("[data-project-dialog]");
  if (!dialog || typeof dialog.showModal !== "function" || !window.fetch) return;

  const sheet = document.getElementById(dialog.dataset.sheetId);
  const portfolioUrl = dialog.dataset.portfolioUrl;
  const errorText = dialog.dataset.error || "Не удалось загрузить проект.";
  const cache = new Map();
  let opener = null;        // карточка, с которой открыли окно
  let pushed = false;       // окно добавило запись в историю — закрытие возвращается по ней назад
  let fromHistory = false;  // окно закрывает «Назад» браузера — историю не трогаем
  let silent = false;       // служебное закрытие при запуске — без уборки
  let ticket = 0;           // последняя загрузка: ответ на устаревший запрос не показывается

  function panelUrl(id) {
    return dialog.dataset.panelUrl.replace("__id__", encodeURIComponent(id));
  }

  function projectIdFromPath(pathname) {
    const parts = pathname.replace(/\/+$/, "").split("/");
    return parts[parts.length - 2] === "project" ? decodeURIComponent(parts[parts.length - 1]) : null;
  }

  /* Размер и место — как у шторки «Портфолио». Шторка может ещё выезжать (переход transform):
     на время замера переход выключается, и прямоугольник — уже конечный */
  function fit() {
    if (!sheet) return;
    const transition = sheet.style.transition;
    sheet.style.transition = "none";
    const r = sheet.getBoundingClientRect();
    sheet.style.transition = transition;
    dialog.style.setProperty("--pd-top", r.top + "px");
    dialog.style.setProperty("--pd-left", r.left + "px");
    dialog.style.setProperty("--pd-width", r.width + "px");
    dialog.style.setProperty("--pd-height", r.height + "px");
  }

  function showError() {
    let status = dialog.querySelector("[data-project-status]");
    if (!status) {
      status = document.createElement("p");
      status.className = "pd-status";
      status.setAttribute("role", "alert");
      status.dataset.projectStatus = "";
      dialog.prepend(status);
    }
    status.textContent = errorText;
    if (!dialog.querySelector("[data-project-panel]")) {
      // Пустое окно с ошибкой — всё равно с кнопкой «Закрыть»
      const close = document.createElement("button");
      close.type = "button";
      close.className = "btn btn-quiet";
      close.dataset.projectClose = "";
      close.textContent = "Закрыть";
      status.after(close);
      close.focus();
    }
  }

  function place(panel) {
    dialog.replaceChildren(document.importNode(panel, true));
    dialog.scrollTop = 0;
    const title = dialog.querySelector("#project-title");
    if (title) title.focus({ preventScroll: true });
  }

  function load(id) {
    const mine = ++ticket;
    dialog.setAttribute("aria-busy", "true");
    const request = cache.has(id) ? Promise.resolve(cache.get(id)) :
      fetch(panelUrl(id), { headers: { Accept: "text/html" }, credentials: "same-origin" })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.text();
        })
        .then((text) => {
          cache.set(id, text);
          return text;
        });
    return request.then((text) => {
      if (mine !== ticket) return false;
      const panel = new DOMParser().parseFromString(text, "text/html").querySelector("[data-project-panel]");
      if (!panel) throw new Error("panel");
      place(panel);
      return true;
    }).catch(() => {
      if (mine === ticket) showError();
      return false;
    }).finally(() => {
      if (mine === ticket) dialog.removeAttribute("aria-busy");
    });
  }

  function open(id, link) {
    if (!dialog.open) {
      opener = link || null;
      fit();
      dialog.showModal();
    }
    return load(id);
  }

  /* Карточка открывает окно; «Предыдущий» / «Следующий» в окне — меняют проект в нём же */
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-project-link]");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const inside = dialog.contains(link);
    if (!inside && !(sheet && sheet.contains(link))) return;     // карточки главной — обычный переход
    event.preventDefault();
    const id = link.dataset.projectLink;
    const url = link.getAttribute("href");
    if (inside) {
      history.replaceState({ project: id }, "", url);
      load(id);
    } else {
      history.pushState({ project: id }, "", url);
      pushed = true;
      open(id, link);
    }
  });

  dialog.addEventListener("click", (event) => {
    const close = event.target.closest("[data-project-close]");
    if (close) {
      event.preventDefault();
      dialog.close();
      return;
    }
    // Щелчок мимо окна (по затемнению) закрывает его
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      const outside = event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
      if (outside) dialog.close();
    }
  });

  function returnFocus() {
    const shown = dialog.querySelector("[data-project-panel]");
    const id = shown ? shown.dataset.projectId : null;
    const card = sheet && id ? sheet.querySelector('a[data-project-link="' + CSS.escape(id) + '"]') : null;
    const target = card && card.offsetParent !== null ? card : opener;
    if (target && document.contains(target)) target.focus({ preventScroll: true });
  }

  dialog.addEventListener("close", () => {
    if (silent) {
      silent = false;
      return;
    }
    ticket++;
    if (fromHistory) {
      fromHistory = false;
      returnFocus();
      return;
    }
    if (pushed && history.state && history.state.project) {
      // Назад по своей записи: адрес снова /portfolio, шторка та же. Фокус — после того, как шторка
      // (main.js) обработает переход
      pushed = false;
      history.back();
      window.addEventListener("popstate", returnFocus, { once: true });
      return;
    }
    if (projectIdFromPath(location.pathname)) {
      history.replaceState({ sheet: dialog.dataset.sheetId }, "", portfolioUrl);
    }
    returnFocus();
  });

  window.addEventListener("popstate", () => {
    const id = projectIdFromPath(location.pathname);
    if (id) {
      if (dialog.open) load(id);
      else open(id, null);
    } else if (dialog.open) {
      fromHistory = true;
      pushed = false;
      dialog.close();
    }
  });

  window.addEventListener("resize", () => {
    if (dialog.open) fit();
  });

  /* Прямая ссылка /project/<id>: сервер уже вывел окно (без скрипта — обычным блоком). Со скриптом оно
     становится модальным — фокус внутри, Esc закрывает, страница под ним недоступна */
  if (dialog.hasAttribute("open")) {
    const id = projectIdFromPath(location.pathname);
    silent = true;
    dialog.close();
    fit();
    dialog.showModal();
    opener = sheet && id ? sheet.querySelector('a[data-project-link="' + CSS.escape(id) + '"]') : null;
    history.replaceState({ project: id }, "", location.href);
    const title = dialog.querySelector("#project-title");
    if (title) title.focus({ preventScroll: true });
    // Шторка под окном ещё выезжает — размер уточняется, когда она встанет
    if (sheet) sheet.addEventListener("transitionend", fit, { once: true });
  }
})();
