/* CRVU WOW — уведомление о cookies и галочка согласия на обработку персональных данных (content/legal.json).

   Уведомление: при загрузке проверяется localStorage — если отметки data-storage-item нет, уведомление
   показывается; кнопка скрывает его и сохраняет время нажатия (секунды), больше оно не появляется. Если
   localStorage недоступен, уведомление показывается, а кнопка просто скрывает его. Сайт не ставит cookie
   и не подключает счётчики — уведомление ничего не включает и не выключает.

   Галочка согласия (data-consent) обязательна и не отмечена заранее: не отмечена — форма не отправляется,
   под ней сообщение. В форме заявки это проверяет браузер (required, reportValidity в main.js), в форме
   калькулятора — main.js через window.CRVU.consentOk и сервер (/request/design записывает версию согласия). */
(function () {
  "use strict";

  /* ---------- Уведомление о cookies ---------- */
  const notice = document.querySelector("[data-cookie-notice]");
  if (notice) {
    const key = notice.dataset.storageItem;
    let seen = null;
    try {
      seen = localStorage.getItem(key);
    } catch (error) {
      seen = null;
    }
    if (!seen) notice.hidden = false;
    const ok = notice.querySelector("[data-cookie-ok]");
    if (ok) {
      ok.addEventListener("click", (event) => {
        notice.hidden = true;
        try {
          localStorage.setItem(key, String(Math.floor(Date.now() / 1000)));
        } catch (error) {
          // Без localStorage уведомление появится снова при следующей загрузке — как в источнике
        }
        event.preventDefault();
      });
    }
  }

  /* ---------- Галочка согласия ---------- */
  function errorFor(box) {
    const id = box.getAttribute("aria-describedby");
    return id ? document.getElementById(id) : null;
  }

  function showError(box, on) {
    const error = errorFor(box);
    if (error) error.hidden = !on;
    if (on) box.setAttribute("aria-invalid", "true");
    else box.removeAttribute("aria-invalid");
    box.setCustomValidity(box.checked ? "" : box.dataset.requiredError || "");
  }

  document.querySelectorAll("[data-consent]").forEach((box) => {
    // Сообщение браузера при reportValidity — тот же текст, что под галочкой
    box.addEventListener("invalid", () => showError(box, true));
    box.addEventListener("change", () => showError(box, !box.checked && box.getAttribute("aria-invalid") === "true"));
    showError(box, false);
  });

  window.CRVU = window.CRVU || {};
  /* Для форм с novalidate: true — галочка отмечена (или её нет); иначе показывает ошибку.
     focus — перевести фокус на галочку */
  window.CRVU.consentOk = function (form, focus) {
    const box = form.querySelector("[data-consent]");
    if (!box || box.checked) {
      if (box) showError(box, false);
      return true;
    }
    showError(box, true);
    if (focus) box.focus();
    return false;
  };
})();
