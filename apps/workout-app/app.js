// app.js: everything you see and click. It reads data through storage.js and
// does math through logic.js, but never touches localStorage itself.

// ---------- Tabs ----------
// Each tab button controls the panel named in its aria-controls attribute.
// Showing a tab = mark its button selected and un-hide its panel.
function showTab(tabButton) {
  document.querySelectorAll('[role="tab"]').forEach((button) => {
    const isThisOne = button === tabButton;
    button.setAttribute('aria-selected', String(isThisOne));
    document.getElementById(button.getAttribute('aria-controls')).hidden = !isThisOne;
  });
}

document.querySelectorAll('[role="tab"]').forEach((button) => {
  button.addEventListener('click', () => showTab(button));
});
