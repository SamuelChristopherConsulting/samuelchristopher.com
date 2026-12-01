(function () {
  var form = document.getElementById("contact-form");
  var wrap = document.getElementById("contact-form-wrap");
  var success = document.getElementById("contact-success");
  var errorBox = document.getElementById("contact-error");
  var submit = document.getElementById("contact-submit");
  if (!form || !wrap || !success || !errorBox || !submit) return;

  var AJAX_URL = "https://formsubmit.co/ajax/samuelchristopher.eng@gmail.com";
  var idleLabel = submit.textContent;

  function showSuccess() {
    form.hidden = true;
    errorBox.hidden = true;
    errorBox.textContent = "";
    success.hidden = false;
    wrap.classList.add("is-success");
    if (success.hasAttribute("tabindex")) {
      success.focus();
    } else {
      success.setAttribute("tabindex", "-1");
      success.focus();
    }
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (submit) submit.focus();
  }

  function setPending(pending) {
    submit.disabled = pending;
    submit.textContent = pending ? "Sending..." : idleLabel;
    form.setAttribute("aria-busy", pending ? "true" : "false");
  }

  if (/[?&]sent=1(?:&|$)/.test(window.location.search)) {
    showSuccess();
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    return;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    errorBox.hidden = true;
    errorBox.textContent = "";

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    var honey = form.querySelector('input[name="_honey"]');
    if (honey && honey.value) {
      showSuccess();
      return;
    }

    var data = new FormData(form);
    setPending(true);

    fetch(AJAX_URL, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: data
    })
      .then(function (res) {
        return res.json().then(function (payload) {
          return { ok: res.ok, payload: payload };
        }, function () {
          return { ok: res.ok, payload: null };
        });
      })
      .then(function (result) {
        var payload = result.payload || {};
        var succeeded = payload.success === true || payload.success === "true";
        if (result.ok && succeeded) {
          form.reset();
          showSuccess();
          return;
        }
        showError("Sorry, something went wrong and your message didn't send. Please try again, or email me at samuelchristopher.eng@gmail.com.");
      })
      .catch(function () {
        showError("Sorry, something went wrong and your message didn't send. Please try again, or email me at samuelchristopher.eng@gmail.com.");
      })
      .then(function () {
        setPending(false);
      });
  });
})();
