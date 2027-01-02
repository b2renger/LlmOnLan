const g = document.getElementById('c').getContext('2d');
let x, y = 100;
function draw(time) {
  g.clearRect(0, 0, 300, 200);
  g.fillText('time ' + time, 10, time * 0 + 20);   // no time in the first picture: nothing is said of it
  g.beginPath();
  g.arc(x, y, 20, 0, 7);
  g.fill();
  x += 1;
  requestAnimationFrame(draw);
}
draw();
