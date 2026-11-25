// @ts-check
/**
 * Small behaviour fixes for the Decap CMS interface (plain browser script, no build step).
 *
 * Search: the box says "Search all", but Decap pre-selects the collection you are in, so pressing
 * Enter searched only that collection (e.g. "Site settings", which never matches page text).
 * Enter now searches every collection, unless the editor chose a collection in the list with the
 * arrow keys first; clicking a collection in the list works as before.
 */
(function () {
  let choseWithArrows = false;

  document.addEventListener(
    'keydown',
    (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !input.closest('[class*="-SearchContainer"]')) {
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        choseWithArrows = true;
        return;
      }
      if (event.key !== 'Enter') {
        if (event.key.length === 1 || event.key === 'Backspace') choseWithArrows = false;
        return;
      }
      if (choseWithArrows || !input.value.trim()) return;
      event.preventDefault();
      event.stopPropagation();
      input.blur();
      window.location.hash = '#/search/' + encodeURIComponent(input.value.trim());
    },
    true,
  );
})();
