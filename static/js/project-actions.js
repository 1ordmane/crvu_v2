/* CRVU WOW — «Обсудить похожий проект» на странице проекта (/project/<id>).

   Кнопка — ссылка на «Контакты»: без скрипта она ведёт туда. Со скриптом открывает ту же форму заявки,
   что кнопка в шапке (window.CRVU.openRequest из main.js), и подставляет в сообщение название проекта.
   Текст, который посетитель уже написал сам, не затирается. */
(function () {
  "use strict";

  let lastPrefill = "";

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-discuss-project]");
    if (!button || !window.CRVU || typeof window.CRVU.openRequest !== "function") return;
    event.preventDefault();
    const field = document.querySelector("[data-request-form] [name='message']");
    const current = field ? field.value.trim() : "";
    const message = button.dataset.message || "";
    // Своё сообщение посетителя не заменяем; прежнюю подстановку — заменяем
    if (!current || current === lastPrefill) {
      lastPrefill = message;
      window.CRVU.openRequest(message);
    } else {
      window.CRVU.openRequest();
    }
  });
})();
