// Phone-only bottom bar: shown once the hero button scrolls away, hidden while the signup form is on screen.
(function () {
  var bar = document.querySelector('.sticky-cta');
  var hero = document.querySelector('.hero');
  var form = document.getElementById('zapis');
  if (!bar || !hero || !form || !('IntersectionObserver' in window)) return;
  var heroVisible = true, formVisible = false;
  function update() { bar.hidden = heroVisible || formVisible; }
  new IntersectionObserver(function (e) { heroVisible = e[0].isIntersecting; update(); }).observe(hero);
  new IntersectionObserver(function (e) { formVisible = e[0].isIntersecting; update(); }).observe(form);
})();
