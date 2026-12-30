// add.js — "Post a Place" form for Roommate Finder (Project G).
// Shared storage contract with list.js and change.js:
//   localStorage["places"] = [{ id, area, rent, seats }, ...]
// After a successful save we call window.renderPlaces() and dispatch "placesUpdated".

(() => {
  "use strict";

  const STORAGE_KEY = "places";

  const MESSAGES = {
    areaRequired: "Please enter an area.",
    rentRequired: "Please enter the rent per seat.",
    rentInvalid: "Rent must be greater than 0.",
    seatsRequired: "Please enter the number of empty seats.",
    seatsInvalid: "Empty seats must be a positive whole number.",
    success: "Place posted successfully!",
    saveError: "Unable to save your post. Please try again."
  };

  const FIELD_CONFIG = {
    area: {
      id: "area",
      label: "Area",
      placeholder: "e.g. Mirpur 10, Dhaka",
      type: "text"
    },
    rent: {
      id: "rent",
      label: "Rent per Seat (৳)",
      placeholder: "e.g. 3500",
      type: "number",
      min: "0",
      step: "any",
      inputMode: "decimal"
    },
    seats: {
      id: "seats",
      label: "Empty Seats",
      placeholder: "e.g. 2",
      type: "number",
      min: "1",
      step: "1",
      inputMode: "numeric"
    }
  };

  const FIELD_KEYS = ["area", "rent", "seats"];

  let isSubmitting = false;
  let form;
  let feedbackEl;
  let submitButton;
  const fields = {};

  // ---------------------------------------------------------------------------
  // Styling: minimal scoped feedback styles always; full form styles only when
  // index.html does not already provide a styled form.
  // ---------------------------------------------------------------------------

  function addStyleElement(id, css) {
    if (document.getElementById(id)) return;
    const styles = document.createElement("style");
    styles.id = id;
    styles.textContent = css;
    document.head.append(styles);
  }

  function injectFeedbackStyles() {
    addStyleElement("add-place-feedback-styles", `
      .add-place-form .field-error {
        margin: 0;
        color: var(--danger, #dc2626);
        font-size: 0.85rem;
      }
      .add-place-form .field-error:empty,
      .add-place-form .form-message:empty {
        display: none;
      }
      .add-place-form input.is-invalid,
      .add-place-form input[aria-invalid="true"] {
        border-color: var(--danger, #dc2626);
      }
      .add-place-form .form-message.is-success {
        color: var(--ap-success, #15803d);
      }
      .add-place-form .form-message.is-error {
        color: var(--danger, #b91c1c);
      }
      .add-place-form button[type="submit"]:disabled {
        opacity: 0.65;
        cursor: not-allowed;
      }
    `);
  }

  function injectFormStyles() {
    addStyleElement("add-place-styles", `
      .add-place-section[data-add-place-created="true"] {
        max-width: 680px;
        margin: 1.5rem auto;
        padding: 1.5rem;
        background: var(--surface, #ffffff);
        border: 1px solid var(--border, #e2e8f0);
        border-radius: 12px;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.06);
        color: var(--text, #1f2937);
      }
      .add-place-section[data-add-place-created="true"] > h2 {
        margin: 0 0 1rem;
        font-size: 1.35rem;
      }
      .add-place-form {
        color: var(--text, #1f2937);
        font-family: inherit;
      }
      .add-place-form .form-row {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
      }
      .add-place-form .form-field {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        margin-bottom: 1rem;
      }
      .add-place-form label {
        font-size: 0.95rem;
        font-weight: 600;
      }
      .add-place-form input {
        box-sizing: border-box;
        width: 100%;
        padding: 0.65rem 0.75rem;
        border: 1px solid var(--input-border, #cbd5e1);
        border-radius: 8px;
        background: var(--surface, #ffffff);
        color: inherit;
        font: inherit;
      }
      .add-place-form .form-message {
        margin: 0.25rem 0 0.75rem;
        font-size: 0.92rem;
        font-weight: 600;
      }
      .add-place-form button[type="submit"] {
        width: 100%;
        padding: 0.75rem 1rem;
        border: 0;
        border-radius: 8px;
        background: var(--accent, #2563eb);
        color: var(--accent-text, #ffffff);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .add-place-form button[type="submit"]:hover:not(:disabled) {
        background: var(--accent-hover, #1d4ed8);
      }
      @media (max-width: 560px) {
        .add-place-section[data-add-place-created="true"] {
          margin: 1rem;
          padding: 1.15rem;
        }
        .add-place-form .form-row {
          grid-template-columns: 1fr;
          gap: 0;
        }
      }
    `);
  }

  // ---------------------------------------------------------------------------
  // DOM setup: adopt an existing form when present, otherwise build one
  // ---------------------------------------------------------------------------

  function uniqueId(preferredId) {
    if (!document.getElementById(preferredId)) return preferredId;
    return "add-place-" + preferredId;
  }

  function isFormField(element, formElement) {
    if (!element || (element.tagName !== "INPUT" && element.tagName !== "TEXTAREA")) return false;
    // Never mistake list.js's search box for the Area input.
    if (/search/i.test(element.id) || /search/i.test(element.name)) return false;
    return formElement.contains(element) || element.form === formElement;
  }

  function findField(formElement, key) {
    const byId = document.getElementById(FIELD_CONFIG[key].id);
    if (isFormField(byId, formElement)) return byId;

    const byName = Array.from(document.querySelectorAll('[name="' + key + '"]'))
      .find(element => isFormField(element, formElement));
    return byName || null;
  }

  function findExistingForm() {
    const byId = document.getElementById("add-place-form");
    if (byId && byId.tagName === "FORM") return byId;

    return Array.from(document.querySelectorAll("form")).find(formElement =>
      FIELD_KEYS.some(key => findField(formElement, key))
    ) || null;
  }

  function createSection() {
    let section = document.getElementById("add-place-section");
    if (section) return section;

    section = document.createElement("section");
    section.id = "add-place-section";
    section.classList.add("add-place-section");
    section.setAttribute("aria-labelledby", "add-place-title");
    section.dataset.addPlaceCreated = "true";

    const title = document.createElement("h2");
    title.id = uniqueId("add-place-title");
    title.textContent = "Post a Place";
    section.append(title);

    const parent = document.querySelector("main") || document.body;
    const anchor = document.getElementById("areaSearch") || document.getElementById("placeList");
    if (anchor && anchor.parentElement === parent) {
      parent.insertBefore(section, anchor);
    } else {
      parent.append(section);
    }
    return section;
  }

  function buildField(key) {
    const config = FIELD_CONFIG[key];
    const wrapper = document.createElement("div");
    wrapper.className = "form-field";

    const label = document.createElement("label");
    const input = document.createElement("input");
    const id = uniqueId(config.id);
    label.htmlFor = id;
    label.textContent = config.label;
    input.id = id;
    input.name = key;

    const errorEl = document.createElement("p");
    errorEl.id = id + "-error";
    errorEl.className = "field-error";
    errorEl.setAttribute("role", "alert");

    wrapper.append(label, input, errorEl);
    return { wrapper, input, errorEl };
  }

  function ensureLabel(input, key) {
    const existingLabel = Array.from(document.querySelectorAll("label"))
      .find(label => label.htmlFor === input.id);
    if (existingLabel) return;

    const label = document.createElement("label");
    label.htmlFor = input.id;
    label.textContent = FIELD_CONFIG[key].label;
    input.before(label);
  }

  function ensureErrorElement(formElement, input) {
    const errorId = input.id + "-error";
    let errorEl = document.getElementById(errorId);
    if (!errorEl || !formElement.contains(errorEl)) {
      errorEl = document.createElement("p");
      errorEl.id = errorId;
      errorEl.className = "field-error";
      errorEl.setAttribute("role", "alert");
      input.after(errorEl);
    }

    const describedBy = input.getAttribute("aria-describedby");
    if (!describedBy) {
      input.setAttribute("aria-describedby", errorEl.id);
    } else if (!describedBy.split(/\s+/).includes(errorEl.id)) {
      input.setAttribute("aria-describedby", describedBy + " " + errorEl.id);
    }
    return errorEl;
  }

  function configureInput(input, key) {
    const config = FIELD_CONFIG[key];
    input.type = config.type;
    input.placeholder = config.placeholder;
    input.required = true;
    if (config.min !== undefined) input.min = config.min;
    if (config.step !== undefined) input.step = config.step;
    if (config.inputMode !== undefined) input.setAttribute("inputmode", config.inputMode);
  }

  function ensureFields(formElement, isNewForm) {
    FIELD_KEYS.forEach(key => {
      let input = findField(formElement, key);
      if (!input) {
        const created = buildField(key);
        if (isNewForm) {
          formElement.append(created.wrapper);
        } else {
          const button = formElement.querySelector('button[type="submit"], input[type="submit"]');
          if (button) button.before(created.wrapper);
          else formElement.append(created.wrapper);
        }
        input = created.input;
      }
      configureInput(input, key);
      ensureLabel(input, key);
      fields[key] = { input, errorEl: ensureErrorElement(formElement, input) };
    });

    // Put rent and seats side by side on desktop in the generated form.
    if (isNewForm) {
      const row = document.createElement("div");
      row.className = "form-row";
      fields.rent.input.closest(".form-field").before(row);
      row.append(
        fields.rent.input.closest(".form-field"),
        fields.seats.input.closest(".form-field")
      );
    }
  }

  function ensureFeedback(formElement) {
    feedbackEl = document.getElementById("form-message") ||
      document.getElementById("formMessage") ||
      formElement.querySelector(".form-message, [role='status'], [data-form-message]");
    if (!feedbackEl) {
      feedbackEl = document.createElement("p");
      feedbackEl.id = uniqueId("form-message");
      feedbackEl.className = "form-message";
      const button = formElement.querySelector('button[type="submit"], input[type="submit"]');
      if (button) button.before(feedbackEl);
      else formElement.append(feedbackEl);
    }
    feedbackEl.classList.add("form-message");
    feedbackEl.setAttribute("role", "status");
    feedbackEl.setAttribute("aria-live", "polite");
  }

  function ensureSubmitButton(formElement) {
    submitButton = document.getElementById("submit-place") ||
      formElement.querySelector('button[type="submit"], input[type="submit"]');
    if (!submitButton) {
      submitButton = document.createElement("button");
      submitButton.type = "submit";
      formElement.append(submitButton);
    }
    if (submitButton.tagName === "BUTTON") {
      submitButton.type = "submit";
      submitButton.textContent = "Post a Place";
    } else {
      submitButton.value = "Post a Place";
    }
    if (!submitButton.id) submitButton.id = uniqueId("submit-place");
  }

  function setupForm() {
    injectFeedbackStyles();

    const existingForm = findExistingForm();
    const isNewForm = !existingForm;
    if (isNewForm) {
      injectFormStyles();
      form = document.createElement("form");
      form.id = uniqueId("add-place-form");
      createSection().append(form);
    } else {
      form = existingForm;
    }

    form.classList.add("add-place-form");
    // Let our custom inline messages handle validation instead of browser popups.
    form.noValidate = true;

    ensureFields(form, isNewForm);
    ensureFeedback(form);
    ensureSubmitButton(form);
    // Reuse the site's primary button style when index.html is present.
    if (!isNewForm && submitButton.tagName === "BUTTON") {
      submitButton.classList.add("btn-primary");
    }

    if (form.dataset.addPlaceBound === "true") return;
    form.dataset.addPlaceBound = "true";

    form.addEventListener("submit", handleSubmit);
    FIELD_KEYS.forEach(key => {
      fields[key].input.addEventListener("input", () => {
        if (fields[key].input.getAttribute("aria-invalid") === "true") {
          clearFieldError(key);
        }
        setFeedback("", null);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Validation and feedback
  // ---------------------------------------------------------------------------

  function setFieldError(key, message) {
    const field = fields[key];
    field.input.classList.add("is-invalid");
    field.input.setAttribute("aria-invalid", "true");
    field.errorEl.textContent = message;
  }

  function clearFieldError(key) {
    const field = fields[key];
    field.input.classList.remove("is-invalid");
    field.input.removeAttribute("aria-invalid");
    field.errorEl.textContent = "";
  }

  function setFeedback(message, type) {
    feedbackEl.textContent = message;
    feedbackEl.classList.toggle("is-success", type === "success");
    feedbackEl.classList.toggle("is-error", type === "error");
  }

  function validateForm() {
    const errors = [];
    const area = fields.area.input.value.trim();
    let rent = null;
    let seats = null;

    if (!area) {
      errors.push({ key: "area", message: MESSAGES.areaRequired });
    }

    const rentRaw = fields.rent.input.value.trim();
    if (!rentRaw) {
      errors.push({ key: "rent", message: MESSAGES.rentRequired });
    } else {
      rent = Number(rentRaw);
      if (!Number.isFinite(rent) || rent <= 0) {
        errors.push({ key: "rent", message: MESSAGES.rentInvalid });
        rent = null;
      }
    }

    const seatsRaw = fields.seats.input.value.trim();
    if (!seatsRaw) {
      errors.push({ key: "seats", message: MESSAGES.seatsRequired });
    } else {
      seats = Number(seatsRaw);
      if (!Number.isInteger(seats) || seats <= 0) {
        errors.push({ key: "seats", message: MESSAGES.seatsInvalid });
        seats = null;
      }
    }

    return { errors, values: errors.length ? null : { area, rent, seats } };
  }

  function showErrors(errors) {
    FIELD_KEYS.forEach(clearFieldError);
    errors.forEach(error => setFieldError(error.key, error.message));
    if (errors.length) fields[errors[0].key].input.focus();
  }

  function setSubmitting(submitting) {
    isSubmitting = submitting;
    submitButton.disabled = submitting;
  }

  // ---------------------------------------------------------------------------
  // Storage (single source of truth: localStorage["places"])
  // ---------------------------------------------------------------------------

  function readPlaces() {
    if (typeof localStorage === "undefined") {
      throw new Error("localStorage is unavailable");
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw === "") return [];

    const places = JSON.parse(raw);
    if (!Array.isArray(places)) {
      throw new Error("Stored places data is not an array");
    }
    return places;
  }

  function createUniqueId(existingPlaces) {
    const usedIds = new Set(existingPlaces.map(place => place && place.id));
    let id;
    do {
      id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "place-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    } while (usedIds.has(id));
    return id;
  }

  function savePlace(values) {
    // Read first: malformed JSON throws before any write, protecting existing data.
    const places = readPlaces();
    const newPlace = {
      id: createUniqueId(places),
      area: values.area,
      rent: values.rent,
      seats: values.seats
    };
    places.push(newPlace); // Append without overwriting existing records.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places));
    return newPlace;
  }

  // ---------------------------------------------------------------------------
  // Submission
  // ---------------------------------------------------------------------------

  function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitting(true);

    try {
      const result = validateForm();
      if (result.errors.length) {
        showErrors(result.errors);
        setFeedback("", null);
        setSubmitting(false);
        return;
      }

      let savedPlace;
      try {
        savedPlace = savePlace(result.values);
      } catch (error) {
        // Storage is missing, blocked, full, or holds malformed JSON: keep form values.
        setFeedback(MESSAGES.saveError, "error");
        setSubmitting(false);
        return;
      }

      // list.js exposes window.renderPlaces(); listeners may also use "placesUpdated".
      try {
        window.renderPlaces?.();
      } catch (error) {
        // A rendering problem must not hide a successful save.
        console.warn("Could not refresh the place list:", error);
      }
      window.dispatchEvent(new CustomEvent("placesUpdated", { detail: { place: savedPlace } }));

      form.reset();
      FIELD_KEYS.forEach(clearFieldError);
      setFeedback(MESSAGES.success, "success");
      fields.area.input.focus();

      // Brief lock to prevent an accidental double click or double Enter.
      setTimeout(() => setSubmitting(false), 400);
    } catch (error) {
      setFeedback(MESSAGES.saveError, "error");
      setSubmitting(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupForm, { once: true });
  } else {
    setupForm();
  }
})();
